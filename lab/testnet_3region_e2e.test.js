const assert = require("assert");
const crypto = require("crypto");
const { BFTValidatorNode } = require("./uqy_bft_consensus");
const { deriveStatelessKeypair, signStatelessPQC } = require("./uny_stateless_pqc");
const { AuthenticatedP2PChannel, IPRateLimiter, PriorityMempool } = require("./uqy_p2p_mempool_firewall");
const { SparseMerkleStateDB } = require("./uqy_merkle_state_db");
const { OctoAuditSentinel } = require("./octo_audit_sentinel");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const WARUNG_DESA = "0x5555555555555555555555555555555555555555";
const KOPERASI_EDU = "0x6666666666666666666666666666666666666666";

function run() {
  console.log("=== SIMULASI INCENTIVIZED PUBLIC TESTNET 3-WILAYAH (APAC / UAE / EU) ===");

  // 1. Inisialisasi 4 Validator Lintas Wilayah + Kanal P2P Terenkripsi AES-256-GCM
  const specs = [
    { id: "APAC-JKT-1", region: "Jakarta-APAC", secret: "val-secret-jkt-1" },
    { id: "APAC-SGP-2", region: "Singapore-APAC", secret: "val-secret-sgp-2" },
    { id: "UAE-DXB-1",  region: "Dubai-UAE", secret: "val-secret-dxb-1" },
    { id: "EU-FRA-1",   region: "Frankfurt-EU", secret: "val-secret-fra-1" },
  ];
  const NET_KEY = "Q-CORE-TESTNET-3REGION-2027";
  const secretMap = new Map();
  const validators = new Map();
  const p2pChannels = new Map();

  for (const s of specs) {
    const valSet = new Map();
    for (const item of specs) {
      valSet.set(item.id, {
        region: item.region,
        publicKey: crypto.createHash("sha256").update("PUB:" + item.secret).digest("hex"),
        stake: 5000_00000000n,
        slashed: false,
      });
      secretMap.set(item.id, item.secret);
    }
    validators.set(s.id, new BFTValidatorNode(s.id, s.region, s.secret, valSet));
    p2pChannels.set(s.id, new AuthenticatedP2PChannel(s.id, NET_KEY));
  }

  const jkt = validators.get("APAC-JKT-1");
  const sgp = validators.get("APAC-SGP-2");
  const dxb = validators.get("UAE-DXB-1");
  const fra = validators.get("EU-FRA-1");

  // 2. Simulasi Trafik Publik: Warga Desa (Stateless ML-DSA-65) + Penyerang Spam DDoS
  const limiter = new IPRateLimiter(10, 10);
  const mempool = new PriorityMempool({ minFee: 1000n, maxPoolSize: 100, maxPerSender: 4 });
  const citizenWallet = deriveStatelessKeypair("frasa pemulihan warga desa merdeka 2027", "ML-DSA-65", 0);

  // Blokir banjir DDoS dari IP penyerang
  const nowMs = Date.now();
  for (let i = 0; i < 10; i++) assert.strictEqual(limiter.allow("198.51.100.99", nowMs), true);
  assert.strictEqual(limiter.allow("198.51.100.99", nowMs), false);

  // Transaksi 1: Konversi 1.000 KOPI -> 1.000 QMC (1:1 Reserve Backing)
  const tx1 = {
    chainId: 180810, from: GOV, to: GOV, nonce: 0, value: "0", fee: "2000",
    bindPQCPublicKeyHash: citizenWallet.publicKeyHash,
    qmc6Action: { type: "CONVERT_TO_QMC", utilityId: 1, amount: "100000000000" },
  };
  tx1.pqcSignature = signStatelessPQC(jkt.engine.computeTxSigningHash(tx1), citizenWallet);

  // Transaksi 2: Pembayaran Mikro Warung Desa 50 KOPI (360 PPM Tesla 3:6:9) — Kunci Publik Sama (Stateless!)
  const tx2 = {
    chainId: 180810, from: GOV, to: WARUNG_DESA, nonce: 1, value: "0", fee: "1500",
    qmc6Action: { type: "SETTLE_UTILITY", merchant: WARUNG_DESA, utilityId: 1, amount: "5000000000" },
  };
  tx2.pqcSignature = signStatelessPQC(jkt.engine.computeTxSigningHash(tx2), citizenWallet);

  // Transaksi 3: Pembayaran Pendidikan Sekolah Desa 200 EDU — Kunci Publik Sama (Stateless!)
  const tx3 = {
    chainId: 180810, from: GOV, to: KOPERASI_EDU, nonce: 2, value: "0", fee: "1200",
    qmc6Action: { type: "SETTLE_UTILITY", merchant: KOPERASI_EDU, utilityId: 2, amount: "20000000000" },
  };
  tx3.pqcSignature = signStatelessPQC(jkt.engine.computeTxSigningHash(tx3), citizenWallet);

  mempool.add("0xtx1", tx1, nowMs + 1);
  mempool.add("0xtx2", tx2, nowMs + 2);
  mempool.add("0xtx3", tx3, nowMs + 3);
  assert.strictEqual(mempool.size(), 3);
  console.log("✅ [PASS 1/4] P2P Firewall memblokir IP DDoS & Mempool mengurutkan 3 transaksi PQC Stateless");

  // 3. Eksekusi 3 Putaran Konsensus BFT Lintas Wilayah (APAC -> UAE -> EU) lewat Kanal Terenkripsi AES-256-GCM
  const orderedBatch = mempool.popTopBatch(10);
  const nowSec = Math.floor(Date.now() / 1000);

  for (let roundIdx = 0; roundIdx < orderedBatch.length; roundIdx++) {
    const proposer = [jkt, dxb, fra][roundIdx % 3];
    const prop = proposer.proposeNextBlock([orderedBatch[roundIdx].tx], 0);

    // Siarkan proposal melalui kanal P2P terenkripsi AES-256-GCM
    const sealedProp = p2pChannels.get(proposer.id).sealMessage(prop, nowSec + roundIdx);
    const votes = [];
    for (const v of validators.values()) {
      const opened = p2pChannels.get(v.id).openMessage(sealedProp, nowSec + roundIdx);
      assert.strictEqual(opened.payload.blockHash, prop.blockHash);
      votes.push({
        height: prop.height, round: 0, phase: "PRECOMMIT", validatorId: v.id,
        blockHash: prop.blockHash, stateRoot: prop.stateRoot,
        signature: v.signVote(prop.height, 0, "PRECOMMIT", prop.blockHash, prop.stateRoot),
      });
    }

    for (const v of validators.values()) {
      v.commitFinalizedBlock(prop, votes, secretMap);
    }
  }

  const allRoots = new Set(Array.from(validators.values()).map(v => v.engine.computeStateRoot()));
  assert.strictEqual(allRoots.size, 1, "Seluruh validator APAC, UAE, & EU harus memiliki stateRoot identik");
  assert.strictEqual(fra.engine.blocks.length, 4); // Genesis + 3 blok BFT
  console.log("✅ [PASS 2/4] 3 blok transaksi BFT terenkripsi P2P final serentak di APAC, UAE, & EU");

  // 4. Pembuktian Saldo Ringan (Light-Client SMT-256) untuk Warung Desa & Sekolah Desa dari Node EU-FRA-1
  const mpWarung = fra.engine.getMerkleProof(WARUNG_DESA, 1); // 50 KOPI - 0.036% = 49.98200000
  assert.strictEqual(mpWarung.proof.value, "4998200000");
  assert.strictEqual(SparseMerkleStateDB.verifyProof(mpWarung.merkleStateRoot, mpWarung.proof), true);

  const mpEdu = fra.engine.getMerkleProof(KOPERASI_EDU, 2); // 200 EDU - 0.036% = 199.92800000
  assert.strictEqual(mpEdu.proof.value, "19992800000");
  assert.strictEqual(SparseMerkleStateDB.verifyProof(mpEdu.merkleStateRoot, mpEdu.proof), true);
  console.log("✅ [PASS 3/4] Light-Client SMT-256 memverifikasi saldo Warung & Sekolah Desa dari node Frankfurt-EU");

  // 5. Audit Otonom Lintas Wilayah oleh Agen OCTO-Sentinel
  const octo = new OctoAuditSentinel("OCTO-3REGION-SENTINEL");
  for (const v of validators.values()) {
    const rep = octo.auditNodeState(v.engine);
    assert.strictEqual(rep.status, "PASS_HEALTHY");
    assert.strictEqual(rep.qmcSolvency.totalBackedQMCSupply, "100000000000");
    assert.strictEqual(rep.qmcSolvency.sumLockedReserves, "100000000000");
  }
  console.log("✅ [PASS 4/4] OCTO-Sentinel mengaudit keempat node (APAC/UAE/EU): 100% PASS_HEALTHY & 1:1 Solvency");

  console.log("----------------------------------------------------");
  console.log("🎉 INCENTIVIZED PUBLIC TESTNET 3-REGION E2E: 4/4 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run();
