const assert = require("assert");
const { UQYNodeLab } = require("./uqy_node_lab");
const { OctoAuditSentinel } = require("./octo_audit_sentinel");
const { deriveStatelessKeypair, signStatelessPQC } = require("./uny_stateless_pqc");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const WARUNG = "0x4444444444444444444444444444444444444444";

function run() {
  console.log("=== GATE 6: UJI SANDBOX AGEN PENGAWAS OCTO & AUDIT INVARIAN ===");

  const node = new UQYNodeLab();
  const octo = new OctoAuditSentinel("OCTO-TAB-SANDBOX-01");
  const wallet = deriveStatelessKeypair("akun uji koperasi sandbox octo", "ML-DSA-65", 0);

  // 1. Eksekusi transaksi konversi 500 KOPI -> 500 QMC + settlement 100 EDU
  const tx1 = {
    chainId: 180810, from: GOV, to: GOV, nonce: 0, value: "0", fee: "1000",
    bindPQCPublicKeyHash: wallet.publicKeyHash,
    qmc6Action: { type: "CONVERT_TO_QMC", utilityId: 1, amount: "50000000000" }, // 500 KOPI -> 500 QMC
  };
  tx1.pqcSignature = signStatelessPQC(node.computeTxSigningHash(tx1), wallet);
  node.processTransaction(tx1);

  const tx2 = {
    chainId: 180810, from: GOV, to: WARUNG, nonce: 1, value: "0", fee: "1000",
    qmc6Action: { type: "SETTLE_UTILITY", merchant: WARUNG, utilityId: 2, amount: "10000000000" }, // 100 EDU
  };
  tx2.pqcSignature = signStatelessPQC(node.computeTxSigningHash(tx2), wallet);
  node.processTransaction(tx2);

  const rootBeforeAudit = node.computeStateRoot();

  // 2. OCTO melakukan audit sandbox read-only
  const rep1 = octo.auditNodeState(node);
  assert.strictEqual(rep1.mode, "SANDBOX_READ_ONLY");
  assert.strictEqual(rep1.status, "PASS_HEALTHY");
  assert.strictEqual(rep1.qmcSolvency.totalBackedQMCSupply, "50000000000");
  assert.strictEqual(rep1.qmcSolvency.sumLockedReserves, "50000000000");
  assert.strictEqual(node.computeStateRoot(), rootBeforeAudit, "OCTO read-only tidak boleh mengubah state");
  console.log("✅ [PASS 1/3] OCTO-Sentinel memverifikasi solvabilitas 1:1 (500 QMC) & Merkle state sehat:", rep1.reportHash.slice(0, 18) + "...");

  // 3. Simulasi anomali / korupsi cadangan -> OCTO langsung membunyikan alarm CRITICAL
  node.qmc6.totalBackedQMCSupply += 1n; // Simulasi anomali 0.00000001 QMC tanpa cadangan
  const rep2 = octo.auditNodeState(node);
  assert.strictEqual(rep2.status, "ALERT_BREACH_DETECTED");
  assert.strictEqual(rep2.findings[0].code, "INVARIANT_1_TO_1_RESERVE_MISMATCH");
  console.log("✅ [PASS 2/3] OCTO-Sentinel mendeteksi penyimpangan cadangan 1 unit terkecil (INVARIANT_1_TO_1_RESERVE_MISMATCH)");

  // Pulihkan & pastikan audit kembali PASS_HEALTHY
  node.qmc6.totalBackedQMCSupply -= 1n;
  const rep3 = octo.auditNodeState(node);
  assert.strictEqual(rep3.status, "PASS_HEALTHY");
  assert.strictEqual(octo.auditReports.length, 3);
  console.log("✅ [PASS 3/3] Jejak riwayat laporan audit OCTO tercatat deterministik (3 laporan)");

  console.log("----------------------------------------------------");
  console.log("🎉 GATE 6 (OCTO SANDBOX SENTINEL & AUDIT PACKAGE): 3/3 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run();
