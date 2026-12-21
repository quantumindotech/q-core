const assert = require("assert");
const { NativeQMC5Engine } = require("./qmc5_native_module");

const QSTATE_GOV  = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const WARUNG_KOPI = "0x1111111111111111111111111111111111111111";
const PEMBELI_AI  = "0x2222222222222222222222222222222222222222";
const WORKER_DEV  = "0x3333333333333333333333333333333333333333";
const WORKER_OPS  = "0x4444444444444444444444444444444444444444";

console.log("=== MENJALANKAN UNIT TEST NATIVE QMC5 & MATO ENGINE (LAYER 1) ===");
const qmc5 = new NativeQMC5Engine(QSTATE_GOV);
let passed = 0;

// Test 1: Mint 1,000.00000000 KOPI (ID 1) & 500.00000000 SKLH (ID 2)
qmc5.mintNativeUtility(QSTATE_GOV, PEMBELI_AI, 1, 1000_00000000n);
qmc5.mintNativeUtility(QSTATE_GOV, PEMBELI_AI, 2, 500_00000000n);
assert.strictEqual(qmc5.getBalance(PEMBELI_AI, 1), 1000_00000000n);
console.log("✅ [PASS 1/6] Native Minting 8-desimal untuk Koin Utilitas (KOPI & SKLH) sukses");
passed++;

// Test 2: Inclusive Settlement (AI/Human pays 100.00000000 KOPI -> 99 KOPI to Warung, 1 KOPI to MATO Pool)
const tx = qmc5.settleNativeUtility(PEMBELI_AI, WARUNG_KOPI, 1, 100_00000000n);
assert.strictEqual(tx.merchantNet, 99_00000000n);
assert.strictEqual(tx.matoShare, 1_00000000n);
assert.strictEqual(qmc5.getBalance(WARUNG_KOPI, 1), 99_00000000n);
assert.strictEqual(qmc5.getMatoPool(1), 1_00000000n);
console.log("✅ [PASS 2/6] Settlement Utilitas KOPI sukses: 99 KOPI ke merchant, 1 KOPI otomatis masuk Kolam MATO");
passed++;

// Test 3: Zero-Point Convergence (Warung converts 50 KOPI -> 50 QMC5 Master ID 0)
const conv = qmc5.convergeToZeroPoint(WARUNG_KOPI, 1, 50_00000000n);
assert.strictEqual(qmc5.getBalance(WARUNG_KOPI, 1), 49_00000000n);
assert.strictEqual(conv.newQMC5Balance, 50_00000000n);
console.log("✅ [PASS 3/6] Konvergensi Titik 0 (50 KOPI -> 50 QMC5 ID 0) terverifikasi 1:1");
passed++;

// Test 4: Register Organic Volunteer MATO Shares (60% Core Dev, 40% Field Ops)
qmc5.setMatoContributor(QSTATE_GOV, WORKER_DEV, 60n, "Core-Engineer");
qmc5.setMatoContributor(QSTATE_GOV, WORKER_OPS, 40n, "Community-Ops");
assert.strictEqual(qmc5.totalMatoPoints, 100n);
console.log("✅ [PASS 4/6] Pendaftaran bobot jerih payah MATO (60:40) tercatat di state Layer 1");
passed++;

// Test 5: Proportional MATO Distribution (1.00000000 KOPI -> 0.6 KOPI Dev, 0.4 KOPI Ops)
const dist = qmc5.distributeMatoNative(1);
assert.strictEqual(qmc5.getBalance(WORKER_DEV, 1), 60000000n); // 0.60000000 KOPI
assert.strictEqual(qmc5.getBalance(WORKER_OPS, 1), 40000000n); // 0.40000000 KOPI
assert.strictEqual(dist.remainder, 0n);
console.log("✅ [PASS 5/6] Distribusi MATO proporsional (0.60 KOPI & 0.40 KOPI) tuntas tanpa sisa");
passed++;

// Test 6: Unauthorized Mint Rejection
assert.throws(() => {
  qmc5.mintNativeUtility(WARUNG_KOPI, WARUNG_KOPI, 1, 1000n);
}, /QSTATE_ONLY/);
console.log("✅ [PASS 6/6] Keamanan tata kelola aktif: pencetakan ilegal di luar QSTATE ditolak");
passed++;

console.log("----------------------------------------------------");
console.log(`🎉 HASIL UNIT TEST NATIVE QMC5 & MATO: ${passed}/6 LULUS SEMPURNA!`);
console.log("----------------------------------------------------");
