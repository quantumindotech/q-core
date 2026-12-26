const assert = require("assert");
const { deriveStatelessKeypair, signStatelessPQC, verifyStatelessPQC } = require("./uny_stateless_pqc");
const { UQYNodeLab } = require("./uqy_node_lab");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const WARUNG = "0x2222222222222222222222222222222222222222";

function run() {
  console.log("=== GATE 2: UJI PQC STATELESS DOMPET UNY (MERKLE-SLH / ML-DSA PROFILE) ===");

  // 1. Pemulihan deterministik dari satu frasa pemulihan warga desa (ganti ponsel -> kunci tetap sama)
  const mnemonic = "padi kopi jamu sekolah gotong royong desa mandiri nusantara";
  const phone1 = deriveStatelessKeypair(mnemonic, "ML-DSA-65", 0);
  const phone2 = deriveStatelessKeypair(mnemonic, "ML-DSA-65", 0);
  assert.strictEqual(phone1.publicKeyHash, phone2.publicKeyHash);
  console.log("✅ [PASS 1/4] Pemulihan deterministik PQC stateless dari satu frasa desa identik");

  // 2. Uji SLH-DSA-128S untuk brankas koperasi
  const coopVault = deriveStatelessKeypair("brankas koperasi qmc6 utama", "SLH-DSA-128S", 0);
  const msgSample = "0x" + "ab".repeat(32);
  const sigVault = signStatelessPQC(msgSample, coopVault);
  assert.strictEqual(verifyStatelessPQC(msgSample, sigVault, coopVault.publicKeyHash), true);
  assert.strictEqual(verifyStatelessPQC("0x" + "cd".repeat(32), sigVault, coopVault.publicKeyHash), false);
  console.log("✅ [PASS 2/4] Profil SLH-DSA-128S brankas koperasi terverifikasi asimetris murni");

  // 3. Eksekusi 3 transaksi beruntun di UQYNodeLab menggunakan KUNCI PUBLIK YANG SAMA (100% Stateless, tanpa rotasi!)
  const node = new UQYNodeLab();
  for (let nonce = 0; nonce < 3; nonce++) {
    const tx = {
      chainId: 180810,
      from: GOV,
      to: WARUNG,
      nonce,
      value: "0",
      fee: "1000",
      bindPQCPublicKeyHash: nonce === 0 ? phone1.publicKeyHash : "",
      qmc6Action: { type: "SETTLE_UTILITY", merchant: WARUNG, utilityId: 1, amount: "100000000" },
    };
    tx.pqcSignature = signStatelessPQC(node.computeTxSigningHash(tx), phone1);
    const txHash = node.processTransaction(tx);
    assert.ok(txHash && txHash.startsWith("0x"));
  }
  assert.strictEqual(node.getAccount(GOV).pqcPublicKeyHash, phone1.publicKeyHash);
  assert.strictEqual(node.blocks.length, 4);
  console.log("✅ [PASS 3/4] 3 transaksi beruntun dengan kunci publik PQC stateless yang sama sukses tanpa rotasi");

  // 4. Tolak tanda tangan palsu / pesan yang dimodifikasi
  const tamperedTx = {
    chainId: 180810, from: GOV, to: WARUNG, nonce: 3, value: "500000000", fee: "1000",
  };
  tamperedTx.pqcSignature = signStatelessPQC(node.computeTxSigningHash({ ...tamperedTx, value: "0" }), phone1);
  assert.throws(() => node.processTransaction(tamperedTx), /PQC_SIGNATURE_INVALID/);
  console.log("✅ [PASS 4/4] Pemalsuan nominal transaksi ditolak (PQC_SIGNATURE_INVALID)");

  console.log("----------------------------------------------------");
  console.log("🎉 GATE 2 (UNY STATELESS PQC): 4/4 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run();
