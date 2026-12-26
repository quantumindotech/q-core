const assert = require("assert");
const crypto = require("crypto");
const { BFTValidatorNode } = require("./uqy_bft_consensus");
const { QSEL0MerkleBridge } = require("./qse_l0_merkle_bridge");
const { deriveStatelessKeypair, signStatelessPQC } = require("./uny_stateless_pqc");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const RECIPIENT = "0x7777777777777777777777777777777777777777";

function run() {
  console.log("=== GATE L0-BRIDGE: UJI RELAY MERKLE LINTAS-RANTAI (QSE-BRIDGE) ===");

  const specs = [
    { id: "APAC-JKT-1", region: "Jakarta", secret: "sec-jkt" },
    { id: "APAC-SGP-2", region: "Singapore", secret: "sec-sgp" },
    { id: "UAE-DXB-1",  region: "Dubai", secret: "sec-dxb" },
    { id: "EU-FRA-1",   region: "Frankfurt", secret: "sec-fra" },
  ];
  const secrets = new Map();
  const makeValSet = () => {
    const m = new Map();
    for (const s of specs) {
      m.set(s.id, { region: s.region, publicKey: crypto.createHash("sha256").update("PUB:" + s.secret).digest("hex"), stake: 1000_00000000n, slashed: false });
      secrets.set(s.id, s.secret);
    }
    return m;
  };

  const jkt = new BFTValidatorNode("APAC-JKT-1", "Jakarta", "sec-jkt", makeValSet());
  const sgp = new BFTValidatorNode("APAC-SGP-2", "Singapore", "sec-sgp", makeValSet());
  const dxb = new BFTValidatorNode("UAE-DXB-1", "Dubai", "sec-dxb", makeValSet());

  const bridge = new QSEL0MerkleBridge({
    sourceChainId: 180810,
    targetChainId: 56,
    validatorSet: makeValSet(),
    maxWindowLimit: 500_00000000n,
  });

  // 1. Konversi 300 KOPI -> 300 QMC di UQY & finalisasi lewat BFT 3/4
  const wallet = deriveStatelessKeypair("bridge operator village coop", "ML-DSA-65", 0);
  const tx = {
    chainId: 180810, from: GOV, to: GOV, nonce: 0, value: "0", fee: "1000",
    bindPQCPublicKeyHash: wallet.publicKeyHash,
    qmc6Action: { type: "CONVERT_TO_QMC", utilityId: 1, amount: "30000000000" }, // 300 QMC
  };
  tx.pqcSignature = signStatelessPQC(jkt.engine.computeTxSigningHash(tx), wallet);
  const prop = jkt.proposeNextBlock([tx], 0);
  const votes = [jkt, sgp, dxb].map(v => ({
    height: prop.height, round: 0, phase: "PRECOMMIT", validatorId: v.id,
    blockHash: prop.blockHash, stateRoot: prop.stateRoot,
    signature: v.signVote(prop.height, 0, "PRECOMMIT", prop.blockHash, prop.stateRoot),
  }));
  jkt.commitFinalizedBlock(prop, votes, secrets);

  const mp = jkt.engine.getMerkleProof(GOV, 0); // QMC balance = 300.00000000
  const header = {
    chainId: 180810,
    height: prop.height,
    blockHash: prop.blockHash,
    stateRoot: prop.stateRoot,
    merkleStateRoot: mp.merkleStateRoot,
  };

  // 2. Tolak header tanpa kuorum BFT (hanya 1 tanda tangan)
  assert.throws(() => bridge.submitVerifiedSourceHeader(header, [votes[0]], secrets), /BRIDGE_BFT_QUORUM_NOT_MET/);
  // Terima header sah dengan kuorum BFT 3/4
  assert.strictEqual(bridge.submitVerifiedSourceHeader(header, votes, secrets), true);
  console.log("✅ [PASS 1/4] Header blok UQY diverifikasi kuorum BFT 3/4 & header tanpa kuorum ditolak");

  // 3. Tolak bukti Merkle palsu (nominal diubah 1 unit terkecil)
  const forgedProof = { ...mp.proof, value: "30000000001" };
  assert.throws(() => bridge.claimBridgedRelease({
    height: prop.height, recipient: RECIPIENT, amountUnits: "10000000000", merkleProof: forgedProof, lockNonce: 1,
  }), /BRIDGE_INVALID_MERKLE_PROOF/);
  console.log("✅ [PASS 2/4] Pemalsuan bukti Sparse Merkle Tree (SMT-256) ditolak");

  // 4. Klaim pelepasan lintas-rantai sah (100 QMC) + tolak replay klaim ganda
  const receipt = bridge.claimBridgedRelease({
    height: prop.height, recipient: RECIPIENT, amountUnits: "10000000000", merkleProof: mp.proof, lockNonce: 1,
  });
  assert.strictEqual(receipt.releasedUnits, "10000000000");
  assert.strictEqual(bridge.mintedWrappedSupply, 10000000000n);

  assert.throws(() => bridge.claimBridgedRelease({
    height: prop.height, recipient: RECIPIENT, amountUnits: "10000000000", merkleProof: mp.proof, lockNonce: 1,
  }), /BRIDGE_REPLAY_DETECTED/);
  console.log("✅ [PASS 3/4] Klaim lintas-rantai 100 QMC sukses & anti-replay lintas-chain memblokir klaim ganda");

  // 5. Tolak klaim melebihi plafon likuiditas jendela (Rate Cap Circuit Breaker)
  assert.throws(() => bridge.claimBridgedRelease({
    height: prop.height, recipient: RECIPIENT, amountUnits: "45000000000", merkleProof: mp.proof, lockNonce: 2,
  }), /BRIDGE_WINDOW_RATE_CAP_EXCEEDED/);
  console.log("✅ [PASS 4/4] Plafon batas likuiditas jendela (Circuit Breaker) aktif");

  console.log("----------------------------------------------------");
  console.log("🎉 GATE L0-BRIDGE (QSE MERKLE CROSS-CHAIN RELAY): 4/4 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run();
