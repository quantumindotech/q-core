const assert = require("assert");
const { QCoreIntegratedRuntime } = require("./uqy_integrated_rpc");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const MER = "0x1111111111111111111111111111111111111111";
const rt = new QCoreIntegratedRuntime();

// 1. Cek Chain ID & Saldo Genesis UTY (6,283,185,310 UTY)
assert.strictEqual(rt.dispatch({ method: "eth_chainId" }).result, "0x2c24a");
const balHex = rt.dispatch({ method: "eth_getBalance", params: [GOV] }).result;
assert.strictEqual(BigInt(balHex), 6283185310_000000000000000000n);

// 2. Cek Konversi 1:1 KOPI (ID 1) -> Master QMC (ID 0) via RPC
const conv = rt.dispatch({
  method: "qmc6_convertToQMC",
  params: [{ account: GOV, utilityId: 1, amount: "50000000000" }], // 500 KOPI
});
assert.strictEqual(conv.result.status, "CONVERTED_1_TO_1");
assert.strictEqual(conv.result.newQMCBalance, "50000000000");

// 3. Cek Settlement Utilitas 360 PPM (0.036%) via RPC
const settle = rt.dispatch({
  method: "qmc6_settleUtility",
  params: [{ payer: GOV, merchant: MER, utilityId: 2, grossAmount: "100000000000" }], // 1,000 EDU
});
assert.strictEqual(settle.result.totalFee, "36000000"); // 0.36 EDU

// 4. Cek Solvency Vault via RPC
const solv = rt.dispatch({ method: "qmc6_verifySolvency" }).result;
assert.strictEqual(solv.totalBackedQMCSupply, "50000000000");

console.log("🎉 INTEGRATED RPC TEST (UTY-UNY-UQY + QMC6): 4/4 LULUS SEMPURNA!");
