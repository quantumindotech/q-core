const assert = require("assert");
const http = require("http");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");
const pqc = require("./pqc_research_module");
const { UQYNodeLab } = require("./uqy_node_lab");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const MER = "0x1111111111111111111111111111111111111111";

function makeSecrets(seed) {
  const arr = new Array();
  for (let i = 0; i < 67; i++) {
    arr.push("0x" + crypto.createHash("sha256").update(`${seed}:${i}`).digest("hex"));
  }
  return arr;
}

function rpcPost(port, method, params = new Array()) {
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
      const r = await rpcPost(port, "eth_chainId", new Array());
      if (r && r.result === "0x2c24a") return;
    } catch {}
    await new Promise(r => setTimeout(r, 80));
  }
  throw new Error(`RPC port ${port} failed readiness check`);
}

async function run() {
  console.log("=== TAHAP C: UJI KETAHANAN INTEGRASI TUNGGAL UTY + QMC6 ===");
  const stateA = "/tmp/uqy_unified_nodeA.json";
  const stateB = "/tmp/uqy_unified_nodeB.json";
  fs.rmSync(stateA, { force: true });
  fs.rmSync(stateB, { force: true });

  const s0 = makeSecrets("GOV-PQC-0");
  const s1 = makeSecrets("GOV-PQC-1");
  const s2 = makeSecrets("GOV-PQC-2");
  const kp0 = pqc.derivePublicKeyFromSecrets(s0);
  const kp1 = pqc.derivePublicKeyFromSecrets(s1);
  const kp2 = pqc.derivePublicKeyFromSecrets(s2);

  let nodeA = spawn("node", new Array("lab/uqy_rpc_server.js"), {
    env: { ...process.env, PORT: "18560", STATE: stateA, NAME: "node-A" },
  });
  await waitForRpcReady(18560);

  try {
    // 1. Firewall menolak uqy_bindPqcKey & mutasi QMC6 tanpa signature
    const blockedBind = await rpcPost(18560, "uqy_bindPqcKey", new Array(GOV, kp0.root));
    const blockedMut = await rpcPost(18560, "qmc6_convertToQMC", new Array({ account: GOV, utilityId: 1, amount: "25000000000" }));
    assert.ok(blockedBind.error && blockedBind.error.message.includes("RPC_FIREWALL_BLOCKED"));
    assert.ok(blockedMut.error && blockedMut.error.message.includes("RPC_FIREWALL_BLOCKED"));
    console.log("✅ [PASS 1/6] RPC firewall memblokir uqy_bindPqcKey & mutasi QMC6 tanpa signature");

    // 2. Transaksi QMC6 tanpa signature ditolak (PQC_REQUIRED)
    const unsignedTx = {
      chainId: 180810, from: GOV, to: GOV, nonce: 0, value: "0", fee: "1000",
      qmc6Action: { type: "CONVERT_TO_QMC", utilityId: 1, amount: "25000000000" },
    };
    const rejUnsigned = await rpcPost(18560, "eth_sendRawTransaction", new Array(unsignedTx));
    assert.ok(rejUnsigned.error && rejUnsigned.error.message.includes("PQC_REQUIRED"));
    console.log("✅ [PASS 2/6] Transaksi QMC6 tanpa signature ditolak (PQC_REQUIRED)");

    // 3. Konversi 250 KOPI -> 250 QMC bertanda tangan WOTS+ (bind kp0 -> rotate kp1) masuk blok #1 & receipt valid
    const helper = new UQYNodeLab();
    const txConv = {
      chainId: 180810, from: GOV, to: GOV, nonce: 0, value: "0", fee: "1000",
      bindPQCPublicKeyHash: kp0.root,
      nextPQCPublicKeyHash: kp1.root,
      qmc6Action: { type: "CONVERT_TO_QMC", utilityId: 1, amount: "25000000000" },
    };
    txConv.pqcSignature = pqc.signWOTS(helper.computeTxSigningHash(txConv), s0);

    const convRes = await rpcPost(18560, "eth_sendRawTransaction", new Array(txConv));
    const convHash = convRes.result;
    assert.ok(convHash && convHash.startsWith("0x"));

    const receipt = await rpcPost(18560, "eth_getTransactionReceipt", new Array(convHash));
    assert.strictEqual(receipt.result.status, "0x1");
    assert.strictEqual(receipt.result.blockNumber, "0x1");
    console.log("✅ [PASS 3/6] Konversi 250 KOPI -> 250 QMC bertanda tangan masuk blok #1 & receipt valid");

    // 4. Tolak replay transaksi (nonce 0 yang sama)
    const replayRes = await rpcPost(18560, "eth_sendRawTransaction", new Array(txConv));
    assert.ok(replayRes.error && replayRes.error.message.includes("INVALID_NONCE"));
    console.log("✅ [PASS 4/6] Replay protection menolak transaksi ulang");

    // 5. Settlement 1,000 EDU (360 PPM MATO) + Restart Node A & verifikasi seluruh state
    const txSettle = {
      chainId: 180810, from: GOV, to: MER, nonce: 1, value: "0", fee: "1000",
      nextPQCPublicKeyHash: kp2.root,
      qmc6Action: { type: "SETTLE_UTILITY", merchant: MER, utilityId: 2, amount: "100000000000" },
    };
    txSettle.pqcSignature = pqc.signWOTS(helper.computeTxSigningHash(txSettle), s1);
    const settleRes = await rpcPost(18560, "eth_sendRawTransaction", new Array(txSettle));
    assert.ok(settleRes.result && settleRes.result.startsWith("0x"));

    const utyBefore = (await rpcPost(18560, "eth_getBalance", new Array(GOV))).result;
    const rootBefore = (await rpcPost(18560, "uqy_getStateRoot", new Array())).result;
    const matoBefore = JSON.stringify((await rpcPost(18560, "qmc6_getMatoState", new Array())).result);

    nodeA.kill();
    await new Promise(r => setTimeout(r, 250));

    nodeA = spawn("node", new Array("lab/uqy_rpc_server.js"), {
      env: { ...process.env, PORT: "18560", STATE: stateA, NAME: "node-A-restarted" },
    });
    await waitForRpcReady(18560);

    const utyAfter = (await rpcPost(18560, "eth_getBalance", new Array(GOV))).result;
    const rootAfter = (await rpcPost(18560, "uqy_getStateRoot", new Array())).result;
    const matoAfter = JSON.stringify((await rpcPost(18560, "qmc6_getMatoState", new Array())).result);
    const balsAfter = (await rpcPost(18560, "qmc6_getBalances", new Array(GOV))).result;

    assert.strictEqual(utyAfter, utyBefore);
    assert.strictEqual(rootAfter, rootBefore);
    assert.strictEqual(matoAfter, matoBefore);
    assert.strictEqual(balsAfter.QMC, "25000000000");
    assert.strictEqual(balsAfter.KOPI, "975000000000");
    console.log("✅ [PASS 5/6] Restart node selesai: UTY, QMC6, seluruh state MATO, & stateRoot utuh 100%");

    // 6. Sinkronisasi Node B (Follower) dari Node A via catchUp dari genesis bersih
    const nodeB = spawn("node", new Array("lab/uqy_rpc_server.js"), {
      env: { ...process.env, PORT: "18561", PEERS: "http://127.0.0.1:18560", STATE: stateB, NAME: "node-B" },
    });
    await waitForRpcReady(18561);
    await new Promise(r => setTimeout(r, 400));

    try {
      const rootB = (await rpcPost(18561, "uqy_getStateRoot", new Array())).result;
      const topB = (await rpcPost(18561, "eth_blockNumber", new Array())).result;
      const balsB = (await rpcPost(18561, "qmc6_getBalances", new Array(GOV))).result;
      assert.strictEqual(topB, "0x2");
      assert.strictEqual(rootB, rootAfter);
      assert.strictEqual(balsB.QMC, "25000000000");
      console.log("✅ [PASS 6/6] Node B sinkron ke block #2 via catchUp dengan stateRoot & saldo QMC6 identik");
    } finally {
      nodeB.kill();
    }
  } finally {
    nodeA.kill();
    fs.rmSync(stateA, { force: true });
    fs.rmSync(stateB, { force: true });
  }

  console.log("----------------------------------------------------");
  console.log("🎉 TAHAP C (UNIFIED UTY + QMC6 CHAIN TEST): 6/6 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run().catch(e => { console.error("❌ GAGAL:", e); process.exit(1); });
