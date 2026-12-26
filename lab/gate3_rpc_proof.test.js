const assert = require("assert");
const http = require("http");
const fs = require("fs");
const { spawn } = require("child_process");
const { deriveStatelessKeypair, signStatelessPQC } = require("./uny_stateless_pqc");
const { SparseMerkleStateDB } = require("./uqy_merkle_state_db");
const { UQYNodeLab } = require("./uqy_node_lab");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const WARUNG = "0x3333333333333333333333333333333333333333";

function rpcPost(port, method, params = []) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
    const req = http.request(
      { hostname: "127.0.0.1", port, method: "POST", headers: { "Content-Type": "application/json" } },
      res => {
        let d = "";
        res.on("data", c => (d += c));
        res.on("end", () => resolve(JSON.parse(d)));
      }
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

async function waitForRpcReady(port, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await rpcPost(port, "eth_chainId", []);
      if (r && r.result === "0x2c24a") return;
    } catch {}
    await new Promise(r => setTimeout(r, 80));
  }
  throw new Error(`RPC port ${port} failed readiness check`);
}

async function run() {
  console.log("=== INTEGRASI GATE 2 + GATE 3: LIGHT-CLIENT RPC MERKLE PROOF ===");
  const statePath = "/tmp/uqy_merkle_rpc_test.json";
  fs.rmSync(statePath, { force: true });

  const srv = spawn("node", ["lab/uqy_rpc_server.js"], {
    env: { ...process.env, PORT: "18575", STATE: statePath, NAME: "node-merkle" },
  });
  await waitForRpcReady(18575);

  try {
    // 1. Warga desa menandatangani transaksi stateless ML-DSA-65 bayar 50 KOPI ke WARUNG lewat HTTP RPC
    const wallet = deriveStatelessKeypair("dompet warga desa cianjur", "ML-DSA-65", 0);
    const helper = new UQYNodeLab();
    const tx = {
      chainId: 180810, from: GOV, to: WARUNG, nonce: 0, value: "0", fee: "1000",
      bindPQCPublicKeyHash: wallet.publicKeyHash,
      qmc6Action: { type: "SETTLE_UTILITY", merchant: WARUNG, utilityId: 1, amount: "5000000000" }, // 50 KOPI
    };
    tx.pqcSignature = signStatelessPQC(helper.computeTxSigningHash(tx), wallet);

    const txRes = await rpcPost(18575, "eth_sendRawTransaction", [tx]);
    assert.ok(txRes.result && txRes.result.startsWith("0x"));

    // 2. Ponsel ringan WARUNG meminta uqy_getMerkleProof atas saldo KOPI (utilityId=1) miliknya lewat RPC
    const proofRes = await rpcPost(18575, "uqy_getMerkleProof", [WARUNG, 1]);
    const mp = proofRes.result;
    assert.strictEqual(mp.blockNumber, "0x1");
    // 50 KOPI (5,000,000,000) - 0.036% fee (1,800,000) = 4,998,200,000
    assert.strictEqual(mp.proof.value, "4998200000");
    assert.strictEqual(SparseMerkleStateDB.verifyProof(mp.merkleStateRoot, mp.proof), true);
    console.log("✅ [PASS 1/3] Light-client memverifikasi bukti saldo KOPI (49.98200000) lewat RPC uqy_getMerkleProof");

    // 3. Verifikasi eth_getProof kompatibel standar EVM & tolak pemalsuan bukti
    const ethProof = (await rpcPost(18575, "eth_getProof", [WARUNG, [], "latest"])).result;
    assert.strictEqual(SparseMerkleStateDB.verifyProof(ethProof.storageHash, ethProof.merkleProofPayload), true);
    const forged = { ...mp.proof, value: "9999999999" };
    assert.strictEqual(SparseMerkleStateDB.verifyProof(mp.merkleStateRoot, forged), false);
    console.log("✅ [PASS 2/3] eth_getProof valid & pemalsuan nilai proof dari RPC ditolak");
    console.log("✅ [PASS 3/3] End-to-end Stateless PQC + QMC6 + SMT-256 Proof lewat HTTP RPC terverifikasi");
  } finally {
    srv.kill();
    fs.rmSync(statePath, { force: true });
  }

  console.log("----------------------------------------------------");
  console.log("🎉 LIGHT-CLIENT RPC MERKLE PROOF: 3/3 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run().catch(e => { console.error("❌ GAGAL:", e); process.exit(1); });
