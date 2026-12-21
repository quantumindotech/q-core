const assert = require("assert");
const { UQYNodeLab } = require("./uqy_node_lab");

const GENESIS_ADDR = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const USER_B_ADDR  = "0x37D50ded7362b9392817B9cA9b7f783E30ecF9ED";

function encodeRawTx(txObj) {
  return "0x" + Buffer.from(JSON.stringify(txObj), "utf8").toString("hex");
}

console.log("=== MENJALANKAN UNIT TEST OTOMATIS UQY NODE LAB (CYCLE I - STAGE 4) ===");
const node = new UQYNodeLab();
let passed = 0;

// Test 1: Chain ID Check (180810 -> 0x2c24a)
{
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 1, method: "eth_chainId" });
  assert.strictEqual(res.result, "0x2c24a", "Chain ID harus 0x2c24a (180810)");
  console.log("✅ [PASS 1/7] eth_chainId mengembalikan 0x2c24a (180810)");
  passed++;
}

// Test 2: RPC Firewall Allowlist (Block admin_*, debug_*, personal_*)
{
  const blockedMethods = ["admin_nodeInfo", "debug_traceBlock", "personal_listAccounts", "eth_sendTransaction"];
  for (const m of blockedMethods) {
    const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 2, method: m });
    assert.ok(res.error && res.error.message.includes("RPC_FIREWALL_BLOCKED"), `Metode ${m} harus diblokir!`);
  }
  console.log("✅ [PASS 2/7] RPC Middleware memblokir metode sensitif (admin_*, debug_*, personal_*, eth_sendTransaction)");
  passed++;
}

// Test 3: Genesis Balance Verification (0x16345785d8a0000 = 100,000,000,000,000,000 units = 1,000,000,000.00000000 UTY)
{
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 3, method: "eth_getBalance", params: [GENESIS_ADDR] });
  assert.strictEqual(BigInt(res.result), 100000000000000000n, "Saldo genesis UTY tidak sesuai");
  console.log("✅ [PASS 3/7] Saldo Genesis UTY (8 desimal) terbaca presisi: 1,000,000,000.00000000 UTY");
  passed++;
}

// Test 4: Valid UTY Transfer (10.50000000 UTY = 1,050,000,000 units) + Fee (0.00001000 UTY = 1,000 units)
{
  const rawTx = encodeRawTx({
    chainId: 180810,
    from: GENESIS_ADDR,
    to: USER_B_ADDR,
    nonce: 0,
    value: "1050000000", // 10.5 UTY (8 decimals)
    fee: "1000",         // 0.00001 UTY
  });
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 4, method: "eth_sendRawTransaction", params: [rawTx] });
  assert.ok(res.result && res.result.startsWith("0x"), "Transaksi valid harus menghasilkan txHash");

  const balB = node.handleRpcRequest({ jsonrpc: "2.0", id: 41, method: "eth_getBalance", params: [USER_B_ADDR] });
  assert.strictEqual(BigInt(balB.result), 1050000000n, "Saldo penerima harus bertambah 10.50000000 UTY");

  const nonceA = node.handleRpcRequest({ jsonrpc: "2.0", id: 42, method: "eth_getTransactionCount", params: [GENESIS_ADDR] });
  assert.strictEqual(BigInt(nonceA.result), 1n, "Nonce pengirim harus naik menjadi 1");
  console.log("✅ [PASS 4/7] Transaksi 10.50000000 UTY sukses, saldo & nonce (0 -> 1) terbarui akurat");
  passed++;
}

// Test 5: Replay Protection (Reject transaction from Chain ID 1 or 1800)
{
  const replayTx = encodeRawTx({
    chainId: 1, // Ethereum Mainnet replay attempt
    from: GENESIS_ADDR,
    to: USER_B_ADDR,
    nonce: 1,
    value: "100000000",
    fee: "1000",
  });
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 5, method: "eth_sendRawTransaction", params: [replayTx] });
  assert.ok(res.error && res.error.message.includes("REPLAY_PROTECTION"), "Replay attack lintas Chain ID harus ditolak!");
  console.log("✅ [PASS 5/7] Replay Protection aktif: transaksi Chain ID 1 ditolak keras");
  passed++;
}

// Test 6: Invalid / Duplicate Nonce Rejection
{
  const badNonceTx = encodeRawTx({
    chainId: 180810,
    from: GENESIS_ADDR,
    to: USER_B_ADDR,
    nonce: 0, // Nonce 0 sudah terpakai
    value: "100000000",
    fee: "1000",
  });
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 6, method: "eth_sendRawTransaction", params: [badNonceTx] });
  assert.ok(res.error && res.error.message.includes("INVALID_NONCE"), "Nonce ganda harus ditolak!");
  console.log("✅ [PASS 6/7] Validasi Nonce aktif: pengulangan nonce 0 ditolak");
  passed++;
}

// Test 7: Insufficient Funds Rejection
{
  const overdrawTx = encodeRawTx({
    chainId: 180810,
    from: USER_B_ADDR,
    to: GENESIS_ADDR,
    nonce: 0,
    value: "999999999999999999", // Melebihi saldo 10.5 UTY milik USER_B
    fee: "1000",
  });
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 7, method: "eth_sendRawTransaction", params: [overdrawTx] });
  assert.ok(res.error && res.error.message.includes("INSUFFICIENT_FUNDS"), "Saldo kurang harus ditolak!");
  console.log("✅ [PASS 7/7] Validasi Saldo aktif: transaksi melebihi saldo UTY ditolak");
  passed++;
}

console.log("----------------------------------------------------");
console.log(`🎉 HASIL UNIT TEST CYCLE I LAB: ${passed}/7 LULUS SEMPURNA!`);
console.log("----------------------------------------------------");
