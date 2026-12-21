const assert = require("assert");
const crypto = require("crypto");
const { UQYNodeLab, sha256Hex, hashChain } = require("./uqy_node_lab");

const GENESIS_ADDR = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const USER_B_ADDR  = "0x37D50ded7362b9392817B9cA9b7f783E30ecF9ED";

function encodeRawTx(txObj) {
  return "0x" + Buffer.from(JSON.stringify(txObj), "utf8").toString("hex");
}

function generateLabWOTSKeypair() {
  const priv = [];
  const pub = [];
  for (let i = 0; i < 67; i++) {
    const secret = "0x" + crypto.randomBytes(32).toString("hex");
    priv.push(secret);
    pub.push(hashChain(secret, 15));
  }
  const root = sha256Hex(pub.map(k => k.slice(2)).join(""));
  return { priv, pub, root };
}

function signLabWOTS(msgHashHex, keypair) {
  const cleanMsg = msgHashHex.startsWith("0x") ? msgHashHex.slice(2) : msgHashHex;
  const msgBigInt = BigInt("0x" + cleanMsg);
  const sig = [];
  let checksum = 0;

  for (let i = 0; i < 64; i++) {
    const nibble = Number((msgBigInt >> BigInt(252 - i * 4)) & 0x0Fn);
    checksum += (15 - nibble);
    sig.push(hashChain(keypair.priv[i], nibble));
  }
  for (let i = 0; i < 3; i++) {
    const cNibble = (checksum >> (8 - i * 4)) & 0x0F;
    sig.push(hashChain(keypair.priv[64 + i], cNibble));
  }
  return sig;
}

console.log("=== MENJALANKAN UNIT TEST UQY NODE + NATIVE PQC WOTS+ (CYCLE II BRIDGE) ===");
const node = new UQYNodeLab();
let passed = 0;

// Test 1-5: Standard Cycle I Rules
assert.strictEqual(node.handleRpcRequest({ jsonrpc: "2.0", id: 1, method: "eth_chainId" }).result, "0x2c24a");
passed++;
assert.ok(node.handleRpcRequest({ jsonrpc: "2.0", id: 2, method: "admin_nodeInfo" }).error.message.includes("RPC_FIREWALL_BLOCKED"));
passed++;
assert.strictEqual(BigInt(node.handleRpcRequest({ jsonrpc: "2.0", id: 3, method: "eth_getBalance", params: [GENESIS_ADDR] }).result), 100000000000000000n);
passed++;
assert.ok(node.handleRpcRequest({
  jsonrpc: "2.0", id: 4, method: "eth_sendRawTransaction",
  params: [encodeRawTx({ chainId: 1, from: GENESIS_ADDR, to: USER_B_ADDR, nonce: 0, value: "100", fee: "1000" })]
}).error.message.includes("REPLAY_PROTECTION"));
passed++;
assert.ok(node.handleRpcRequest({
  jsonrpc: "2.0", id: 5, method: "eth_sendRawTransaction",
  params: [encodeRawTx({ chainId: 180810, from: USER_B_ADDR, to: GENESIS_ADDR, nonce: 0, value: "100", fee: "1000" })]
}).error.message.includes("INSUFFICIENT_FUNDS"));
passed++;
console.log("✅ [PASS 1-5/9] Aturan dasar Cycle I (ChainID 180810, Firewall RPC, Saldo 8-desimal, Replay & Saldo) lulus");

// Bind PQC Rotary Keys (#0 and #1) to Genesis Account
const pqcKey0 = generateLabWOTSKeypair();
const pqcKey1 = generateLabWOTSKeypair();
node.registerAccountPQC(GENESIS_ADDR, pqcKey0.root);

// Test 6: Reject unsigned transaction on PQC-protected native account
{
  const unsignedTx = { chainId: 180810, from: GENESIS_ADDR, to: USER_B_ADDR, nonce: 0, value: "500000000", fee: "1000" };
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 6, method: "eth_sendRawTransaction", params: [encodeRawTx(unsignedTx)] });
  assert.ok(res.error && res.error.message.includes("PQC_REQUIRED"), "Transaksi tanpa PQC harus ditolak!");
  console.log("✅ [PASS 6/9] Akun terlindung PQC menolak transaksi tanpa tanda tangan WOTS+");
  passed++;
}

// Test 7: Reject forged/invalid WOTS+ signature
{
  const forgedTx = {
    chainId: 180810, from: GENESIS_ADDR, to: USER_B_ADDR, nonce: 0,
    value: "500000000", fee: "1000",
    nextPQCPublicKeyHash: pqcKey1.root,
    pqcSignature: pqcKey1.priv, // Salah kunci (memakai Key #1 padahal aktif Key #0)
  };
  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 7, method: "eth_sendRawTransaction", params: [encodeRawTx(forgedTx)] });
  assert.ok(res.error && res.error.message.includes("PQC_SIGNATURE_INVALID"), "Tanda tangan PQC palsu harus ditolak!");
  console.log("✅ [PASS 7/9] Tanda tangan WOTS+ palsu/salah kunci ditolak keras oleh node");
  passed++;
}

// Test 8: Valid WOTS+ Signed Native UTY Transaction + Automatic Key Rotation (Key #0 -> Key #1)
{
  const validPqcTx = {
    chainId: 180810,
    from: GENESIS_ADDR,
    to: USER_B_ADDR,
    nonce: 0,
    value: "2500000000", // 25.00000000 UTY
    fee: "1000",
    nextPQCPublicKeyHash: pqcKey1.root,
  };
  const signingHash = node.computeTxSigningHash(validPqcTx);
  validPqcTx.pqcSignature = signLabWOTS(signingHash, pqcKey0);

  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 8, method: "eth_sendRawTransaction", params: [encodeRawTx(validPqcTx)] });
  assert.ok(res.result && res.result.startsWith("0x"), "Transaksi PQC valid harus sukses");

  const activeHashAfter = node.handleRpcRequest({ jsonrpc: "2.0", id: 81, method: "uqy_getPqcKeyHash", params: [GENESIS_ADDR] }).result;
  assert.strictEqual(activeHashAfter, pqcKey1.root, "Kunci aktif akun harus otomatis berotasi ke Key #1!");
  console.log("✅ [PASS 8/9] Transaksi 25.00000000 UTY bertanda tangan WOTS+ sukses & kunci otomatis berotasi (Key #0 -> Key #1)");
  passed++;
}

// Test 9: Reject reuse of spent PQC Key #0 (Forward Secrecy Verification)
{
  const replayKey0Tx = {
    chainId: 180810, from: GENESIS_ADDR, to: USER_B_ADDR, nonce: 1,
    value: "100000000", fee: "1000",
    nextPQCPublicKeyHash: pqcKey0.root,
  };
  const signingHash = node.computeTxSigningHash(replayKey0Tx);
  replayKey0Tx.pqcSignature = signLabWOTS(signingHash, pqcKey0);

  const res = node.handleRpcRequest({ jsonrpc: "2.0", id: 9, method: "eth_sendRawTransaction", params: [encodeRawTx(replayKey0Tx)] });
  assert.ok(res.error && res.error.message.includes("PQC_SIGNATURE_INVALID"), "Kunci PQC bekas pakai tidak boleh bisa dipakai ulang!");
  console.log("✅ [PASS 9/9] Forward Secrecy terverifikasi: Key #0 yang sudah terpakai ditolak permanen");
  passed++;
}

console.log("----------------------------------------------------");
console.log(`🎉 HASIL UJI JEMBATAN CYCLE II (NATIVE UTY + WOTS+): ${passed}/9 LULUS SEMPURNA!`);
console.log("----------------------------------------------------");
