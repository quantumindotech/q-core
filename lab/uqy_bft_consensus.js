const crypto = require("crypto");
const { UQYNodeLab, CHAIN_ID } = require("./uqy_node_lab");

class BFTValidatorNode {
  constructor(id, region, secretKeyHex, validatorSet) {
    this.id = id;
    this.region = region;
    this.secretKey = secretKeyHex;
    this.publicKey = crypto.createHash("sha256").update("PUB:" + secretKeyHex).digest("hex");
    this.validatorSet = validatorSet; // Map<id, { region, publicKey, stake, slashed }>
    this.engine = new UQYNodeLab();
    this.finalizedCommits = new Map(); // height -> { blockHash, stateRoot, signatures }
    this.seenVotes = new Map(); // `${height}:${round}:${phase}:${validatorId}` -> blockHash
    this.slashedEvidence = [];
  }

  signVote(height, round, phase, blockHash, stateRoot) {
    const payload = `${CHAIN_ID}:${height}:${round}:${phase}:${blockHash}:${stateRoot}:${this.id}`;
    return crypto.createHmac("sha256", this.secretKey).update(payload).digest("hex");
  }

  static verifyVoteSignature(validatorSecret, height, round, phase, blockHash, stateRoot, validatorId, sig) {
    const expected = crypto
      .createHmac("sha256", validatorSecret)
      .update(`${CHAIN_ID}:${height}:${round}:${phase}:${blockHash}:${stateRoot}:${validatorId}`)
      .digest("hex");
    return expected === sig;
  }

  activeValidators() {
    const list = [];
    for (const [id, info] of this.validatorSet.entries()) {
      if (!info.slashed && info.stake > 0n) list.push({ id, ...info });
    }
    return list;
  }

  quorumThreshold() {
    const n = this.activeValidators().length;
    return Math.floor((2 * n) / 3) + 1;
  }

  recordAndCheckEquivocation(vote) {
    const key = `${vote.height}:${vote.round}:${vote.phase}:${vote.validatorId}`;
    const prevHash = this.seenVotes.get(key);
    if (prevHash && prevHash !== vote.blockHash) {
      const val = this.validatorSet.get(vote.validatorId);
      if (val && !val.slashed) {
        val.slashed = true;
        val.stake = 0n;
        this.slashedEvidence.push({
          validatorId: vote.validatorId,
          height: vote.height,
          round: vote.round,
          hashA: prevHash,
          hashB: vote.blockHash,
        });
      }
      throw new Error(`BFT_EQUIVOCATION_SLASHED: Validator ${vote.validatorId} double-voted at height ${vote.height}`);
    }
    this.seenVotes.set(key, vote.blockHash);
  }

  proposeNextBlock(txs, round = 0, timestamp = null) {
    const backup = this.engine._snapshotAccounts();
    const prevLen = this.engine.blocks.length;
    try {
      const tip = this.engine.blocks[prevLen - 1];
      const ts = timestamp !== null ? BigInt(timestamp) : tip.timestamp + 3n;
      const height = Number(tip.number) + 1;

      const applied = [];
      for (const tx of txs) {
        const h = this.engine.processTransaction(tx, ts);
        applied.push({ ...tx, hash: h });
      }

      // If multiple txs were in batch, consolidate into single candidate block for BFT round
      const endTip = this.engine.blocks[this.engine.blocks.length - 1];
      const candidateStateRoot = endTip.stateRoot;
      const blockCanonical = JSON.stringify({
        chainId: CHAIN_ID,
        height,
        round,
        proposer: this.id,
        parentHash: tip.hash,
        stateRoot: candidateStateRoot,
        txHashes: applied.map(x => x.hash),
        timestamp: ts.toString(),
      });
      const candidateHash = "0x" + crypto.createHash("sha256").update(blockCanonical).digest("hex");

      // Roll back speculative execution until BFT quorum (>= 2/3) commits the block
      this.engine._restoreSnapshot(backup);
      this.engine.blocks.length = prevLen;

      return {
        height,
        round,
        proposer: this.id,
        parentHash: tip.hash,
        blockHash: candidateHash,
        stateRoot: candidateStateRoot,
        timestamp: ts.toString(),
        transactions: txs,
      };
    } catch (e) {
      this.engine._restoreSnapshot(backup);
      this.engine.blocks.length = prevLen;
      throw e;
    }
  }

  commitFinalizedBlock(proposal, precommitVotes, secretLookup) {
    const tip = this.engine.blocks[this.engine.blocks.length - 1];
    const expectedHeight = Number(tip.number) + 1;
    if (proposal.height !== expectedHeight) {
      throw new Error(`BFT_HEIGHT_MISMATCH: Expected ${expectedHeight}, got ${proposal.height}`);
    }
    if (proposal.parentHash !== tip.hash) {
      throw new Error("BFT_PARENT_HASH_MISMATCH");
    }

    const validSigners = new Set();
    for (const v of precommitVotes) {
      if (v.height !== proposal.height || v.round !== proposal.round || v.phase !== "PRECOMMIT") continue;
      this.recordAndCheckEquivocation(v);
      const valInfo = this.validatorSet.get(v.validatorId);
      if (!valInfo || valInfo.slashed || valInfo.stake <= 0n) continue;
      if (v.blockHash !== proposal.blockHash || v.stateRoot !== proposal.stateRoot) continue;
      const sec = secretLookup.get(v.validatorId);
      if (!sec) continue;
      if (!BFTValidatorNode.verifyVoteSignature(sec, v.height, v.round, "PRECOMMIT", proposal.blockHash, proposal.stateRoot, v.validatorId, v.signature)) {
        throw new Error(`BFT_INVALID_VOTE_SIG from ${v.validatorId}`);
      }
      validSigners.add(v.validatorId);
    }

    const needed = this.quorumThreshold();
    if (validSigners.size < needed) {
      throw new Error(`BFT_QUORUM_NOT_MET: Got ${validSigners.size}/${needed} valid precommits`);
    }

    // Execute transactions deterministically and verify stateRoot matches BFT committed stateRoot
    const backup = this.engine._snapshotAccounts();
    const prevLen = this.engine.blocks.length;
    try {
      const ts = BigInt(proposal.timestamp);
      for (const tx of proposal.transactions) {
        this.engine.processTransaction(tx, ts);
      }
      const computedRoot = this.engine.computeStateRoot();
      if (computedRoot !== proposal.stateRoot) {
        throw new Error(`BFT_STATEROOT_DIVERGENCE: local ${computedRoot} != committed ${proposal.stateRoot}`);
      }
      // Lock block hash to BFT finalized blockHash
      this.engine.blocks[this.engine.blocks.length - 1].hash = proposal.blockHash;
      this.finalizedCommits.set(proposal.height, {
        blockHash: proposal.blockHash,
        stateRoot: proposal.stateRoot,
        signers: Array.from(validSigners).sort(),
      });
      return true;
    } catch (e) {
      this.engine._restoreSnapshot(backup);
      this.engine.blocks.length = prevLen;
      throw e;
    }
  }
}

module.exports = { BFTValidatorNode };
