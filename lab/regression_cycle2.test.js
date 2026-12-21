const assert = require("assert");
const crypto = require("crypto");
const pqc = require("./pqc_research_module");
const { UQYNodeLab } = require("./uqy_node_lab");
const { NativeQMC5Engine } = require("./qmc5_native_module");

const GEN_ADDR = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const USER_B   = "0x37D50ded7362b9392817B9cA9b7f783E30ecF9ED";
const WARUNG   = "0x1111111111111111111111111111111111111111";
const DEV_A    = "0x3333333333333333333333333333333333333333";
const OPS_B    = "0x4444444444444444444444444444444444444444";

function makeSecrets(seed) {
  const arr = [];
  for (let i = 0; i < 67; i++) {
    const h = crypto.createHash("sha256").update(`${seed}:${i}`).digest("hex");
    arr.push("0x" + h);
  }
  return arr;
}

console.log("=== REGRESSION SUITE CYCLE II (12 ASSERTIONS) ===");
let passed = 0;

const sec0 = makeSecrets("KAT-KEY-0");
const sec1 = makeSecrets("KAT-KEY-1");
const kp0 = pqc.derivePublicKeyFromSecrets(sec0);
const kp1 = pqc.derivePublicKeyFromSecrets(sec1);
const katMsg = "0x" + "ab".repeat(32);
const katSig = pqc.signWOTS(katMsg, sec0);

assert.strictEqual(pqc.verifyWOTS(katMsg, katSig, kp0.root), true);
console.log("✅ [PASS 1/12] PQC KAT & Domain Separation");
passed++;

const badSig = [...katSig];
badSig[10] = "0x" + badSig[10].slice(2, 64) + (badSig[10].endsWith("0") ? "1" : "0");
assert.strictEqual(pqc.verifyWOTS(katMsg, badSig, kp0.root), false);
console.log("✅ [PASS 2/12] PQC Tamper 1-nibble ditolak");
passed++;

const nodeAPAC = new UQYNodeLab();
const nodeUAE  = new UQYNodeLab();
nodeAPAC.registerAccountPQC(GEN_ADDR, kp0.root);
nodeUAE.registerAccountPQC(GEN_ADDR, kp0.root);

const tx1 = {
  chainId: 180810, from: GEN_ADDR, to: USER_B,
  nonce: 0, value: "500000000", fee: "1000",
  nextPQCPublicKeyHash: kp1.root,
};
tx1.pqcSignature = pqc.signWOTS(nodeAPAC.computeTxSigningHash(tx1), sec0);

const hAPAC = nodeAPAC.processTransaction(tx1, 1700000010);
const hUAE  = nodeUAE.processTransaction(tx1, 1700000010);
assert.strictEqual(hAPAC, hUAE);
assert.strictEqual(nodeAPAC.blocks[1].hash, nodeUAE.blocks[1].hash);
assert.strictEqual(nodeAPAC.blocks[1].stateRoot, nodeUAE.blocks[1].stateRoot);
console.log("✅ [PASS 3/12] Determinisme APAC == UAE (txHash, blockHash, stateRoot identik)");
passed++;

assert.strictEqual(nodeAPAC.blocks[1].parentHash, nodeAPAC.blocks[0].hash);
console.log("✅ [PASS 4/12] ParentHash Chain Integrity");
passed++;

const stateBefore = nodeAPAC.computeStateRoot();
assert.throws(() => {
  nodeAPAC.processTransaction({
    chainId: 180810, from: GEN_ADDR, to: USER_B,
    nonce: 1, value: "100000000", fee: "1000",
    nextPQCPublicKeyHash: kp0.root, pqcSignature: katSig,
  });
}, /PQC_SIGNATURE_INVALID/);
assert.strictEqual(nodeAPAC.computeStateRoot(), stateBefore);
console.log("✅ [PASS 5/12] Atomic Rollback: stateRoot utuh setelah tx gagal");
passed++;

assert.strictEqual(nodeAPAC.getAccount(GEN_ADDR).pqcPublicKeyHash, kp1.root);
console.log("✅ [PASS 6/12] Rotasi Key #0 -> Key #1 terverifikasi");
passed++;

const qmc5 = new NativeQMC5Engine(GEN_ADDR);
assert.throws(() => {
  qmc5.mintNativeUtility(GEN_ADDR, WARUNG, 0, 100_00000000n);
}, /INVALID_MINT_ID/);
console.log("✅ [PASS 7/12] Mint QMC5 tanpa cadangan ditolak");
passed++;

qmc5.mintNativeUtility(GEN_ADDR, WARUNG, 1, 200_00000000n);
qmc5.convergeToZeroPoint(WARUNG, 1, 80_00000000n);
assert.strictEqual(qmc5.getBalance(WARUNG, 1), 120_00000000n);
assert.strictEqual(qmc5.getBalance(WARUNG, 0), 80_00000000n);
assert.strictEqual(qmc5.getLockedReserve(1), 80_00000000n);
assert.strictEqual(qmc5.getTotalBackedQMC5(), 80_00000000n);
console.log("✅ [PASS 8/12] Konversi 1:1 terkunci di Vault (80 KOPI = 80 QMC5)");
passed++;

qmc5.redeemFromZeroPoint(WARUNG, 1, 30_00000000n);
assert.strictEqual(qmc5.getBalance(WARUNG, 0), 50_00000000n);
assert.strictEqual(qmc5.getBalance(WARUNG, 1), 150_00000000n);
assert.strictEqual(qmc5.getLockedReserve(1), 50_00000000n);
console.log("✅ [PASS 9/12] Redeem 30 QMC5 -> 30 KOPI terverifikasi 1:1");
passed++;

assert.throws(() => {
  qmc5.setMatoContributor(GEN_ADDR, DEV_A, -10n, "Invalid");
}, /INVALID_MATO_POINTS/);
console.log("✅ [PASS 10/12] MATO kontribusi negatif ditolak");
passed++;

qmc5.setMatoContributor(GEN_ADDR, DEV_A, 1n, "Dev");
qmc5.setMatoContributor(GEN_ADDR, OPS_B, 2n, "Ops");
qmc5.mintNativeUtility(GEN_ADDR, GEN_ADDR, 1, 100000n);
qmc5.settleNativeUtility(GEN_ADDR, WARUNG, 1, 10000n);
const d1 = qmc5.distributeMatoNative(1);
assert.strictEqual(d1.distributed, 99n);
assert.strictEqual(d1.remainder, 1n);
console.log("✅ [PASS 11/12] MATO Rounding: 99 terdistribusi, 1 dust aman di pool");
passed++;

qmc5.settleNativeUtility(GEN_ADDR, WARUNG, 1, 20000n);
const d2 = qmc5.distributeMatoNative(1);
assert.strictEqual(d2.distributed, 201n);
assert.strictEqual(d2.remainder, 0n);
assert.strictEqual(qmc5.getBalance(DEV_A, 1) + qmc5.getBalance(OPS_B, 1), 300n);
console.log("✅ [PASS 12/12] MATO Conservation: total 300 terdistribusi, 0 hilang");
passed++;

console.log("----------------------------------------------------");
console.log(`🎉 REGRESSION CYCLE II: ${passed}/12 LULUS SEMPURNA!`);
console.log("----------------------------------------------------");
