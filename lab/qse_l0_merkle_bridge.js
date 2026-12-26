const crypto = require("crypto");
const { SparseMerkleStateDB } = require("./uqy_merkle_state_db");
const { BFTValidatorNode } = require("./uqy_bft_consensus");
const { CHAIN_ID } = require("./uqy_node_lab");

class QSEL0MerkleBridge {
  constructor({ sourceChainId = CHAIN_ID, targetChainId = 56, validatorSet, maxWindowLimit = 100_000_00000000n } = {}) {
    this.sourceChainId = Number(sourceChainId);
    this.targetChainId = Number(targetChainId);
    this.validatorSet = validatorSet; // Map<id, { publicKey, stake, slashed }>
    this.maxWindowLimit = BigInt(maxWindowLimit);
    this.verifiedHeaders = new Map(); // height -> { blockHash, stateRoot, merkleStateRoot }
    this.processedPackets = new Set(); // bridgePacketId -> prevents cross-chain replay
    this.mintedWrappedSupply = 0n;
    this.paused = false;
  }

  quorumThreshold() {
    let active = 0;
    for (const info of this.validatorSet.values()) {
      if (!info.slashed && info.stake > 0n) active++;
    }
    return Math.floor((2 * active) / 3) + 1;
  }

  submitVerifiedSourceHeader(header, precommitVotes, secretLookup) {
    if (this.paused) throw new Error("BRIDGE_PAUSED_BY_SENTINEL");
    if (Number(header.chainId) !== this.sourceChainId) {
      throw new Error(`BRIDGE_INVALID_SOURCE_CHAIN: Expected ${this.sourceChainId}, got ${header.chainId}`);
    }
    if (!/^0x[0-9a-fA-F]{64}$/.test(header.merkleStateRoot || "")) {
      throw new Error("BRIDGE_MISSING_MERKLE_ROOT");
    }

    const validSigners = new Set();
    for (const v of precommitVotes) {
      if (v.height !== header.height || v.phase !== "PRECOMMIT") continue;
      if (v.blockHash !== header.blockHash || v.stateRoot !== header.stateRoot) continue;
      const valInfo = this.validatorSet.get(v.validatorId);
      if (!valInfo || valInfo.slashed || valInfo.stake <= 0n) continue;
      const sec = secretLookup.get(v.validatorId);
      if (!sec) continue;
      const ok = BFTValidatorNode.verifyVoteSignature(
        sec, v.height, v.round || 0, "PRECOMMIT", header.blockHash, header.stateRoot, v.validatorId, v.signature
      );
      if (ok) validSigners.add(v.validatorId);
    }

    const needed = this.quorumThreshold();
    if (validSigners.size < needed) {
      throw new Error(`BRIDGE_BFT_QUORUM_NOT_MET: Got ${validSigners.size}/${needed}`);
    }

    this.verifiedHeaders.set(header.height, {
      blockHash: header.blockHash,
      stateRoot: header.stateRoot,
      merkleStateRoot: header.merkleStateRoot,
      signers: Array.from(validSigners).sort(),
    });
    return true;
  }

  claimBridgedRelease({ height, recipient, amountUnits, merkleProof, lockNonce }) {
    if (this.paused) throw new Error("BRIDGE_PAUSED_BY_SENTINEL");
    const hdr = this.verifiedHeaders.get(height);
    if (!hdr) throw new Error(`BRIDGE_UNVERIFIED_HEADER_HEIGHT: ${height}`);

    const amount = BigInt(amountUnits);
    if (amount <= 0n) throw new Error("BRIDGE_INVALID_AMOUNT");
    if (this.mintedWrappedSupply + amount > this.maxWindowLimit) {
      throw new Error("BRIDGE_WINDOW_RATE_CAP_EXCEEDED");
    }

    // 1. Verify cryptographic Sparse Merkle Proof against BFT-finalized merkleStateRoot
    if (!SparseMerkleStateDB.verifyProof(hdr.merkleStateRoot, merkleProof)) {
      throw new Error("BRIDGE_INVALID_MERKLE_PROOF");
    }
    if (BigInt(merkleProof.value || 0n) < amount) {
      throw new Error("BRIDGE_INSUFFICIENT_LOCKED_PROOF_VALUE");
    }

    // 2. Enforce strict cross-chain replay protection
    const packetId = "0x" + crypto.createHash("sha256")
      .update(`${this.sourceChainId}->${this.targetChainId}:${height}:${merkleProof.key}:${recipient.toLowerCase()}:${lockNonce}`)
      .digest("hex");

    if (this.processedPackets.has(packetId)) {
      throw new Error("BRIDGE_REPLAY_DETECTED: Packet already claimed");
    }

    this.processedPackets.add(packetId);
    this.mintedWrappedSupply += amount;

    return {
      packetId,
      sourceChainId: this.sourceChainId,
      targetChainId: this.targetChainId,
      height,
      recipient: recipient.toLowerCase(),
      releasedUnits: amount.toString(),
      merkleStateRoot: hdr.merkleStateRoot,
    };
  }
}

module.exports = { QSEL0MerkleBridge };
