const assert = require("assert");
const http = require("http");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");
const pqc = require("./pqc_research_module");
const { UQYNodeLab } = require("./uqy_node_lab");

const PRIMARY = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const RECEIVER = "0x37D50ded7362b9392817B9cA9b7f783E30ecF9ED";

function makeSecrets(seed) {
  const arr = [];
  for (let i = 0; i < 67; i++) {
    const h = crypto.createHash("sha256").update(`${seed}:${i}`).digest("hex");
    arr.push("0x" + h);
  }
  return arr;
}

function rpcPost(port, method, params = []) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
    const opts = {
      hostname: "127.0.0.1",
      port,
      method: "POST",
      headers: { "Content-Type": "application/json" },
    };
    const req = http.request(opts, res => {
      let data = "";
      res.on("data", c => (data += c));
      res.on("end", () => resolve(JSON.parse(data)));
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

async function run() {
  console.log("=== UJI KONSOLIDASI KEAMANAN UTY-UNY-UQY ===");
  let passed = 0;

  const node = new UQYNodeLab();
  const s0 = makeSecrets("PRIMARY-KEY-0");
  const s1 = makeSecrets("PRIMARY-KEY-1");
  const kp0 = pqc.derivePublicKeyFromSecrets(s0);
  const kp1 = pqc.derivePublicKeyFromSecrets(s1);

  const bindRes = node.handleRpcRequest({
    jsonrpc: "2.0", id: 1, method: "uqy_bindPqcKey", params: [PRIMARY, kp0.root],
  });
  assert.strictEqual(bindRes.result.status, "PQC_BOUND");

  const rebindRes = node.handleRpcRequest({
    jsonrpc: "2.0", id: 2, method: "uqy_bindPqcKey", params: [PRIMARY, kp1.root],
  });
  assert.ok(rebindRes.error.message.includes("PQC_ALREADY_BOUND"));
  console.log("✅ [PASS 1/4] Pengikatan PQC akun utama & anti-timpa kunci terverifikasi");
  passed++;

  const tx = {
    chainId: 180810, from: PRIMARY, to: RECEIVER,
    nonce: 0, value: "100000000", fee: "1000",
    nextPQCPublicKeyHash: kp1.root,
  };
  tx.pqcSignature = pqc.signWOTS(node.computeTxSigningHash(tx), s0);
  const txRes = node.handleRpcRequest({
    jsonrpc: "2.0", id: 3, method: "eth_sendRawTransaction", params: [tx],
  });
  assert.ok(txRes.result && txRes.result.startsWith("0x"));
  assert.strictEqual(node.getAccount(PRIMARY).pqcPublicKeyHash, kp1.root);
  console.log("✅ [PASS 2/4] Transaksi WOTS+ akun utama & rotasi kunci sukses");
  passed++;

  const testState = "/tmp/uqy_cons_state.json";
  fs.rmSync(testState, { force: true });
  const srv = spawn("node", ["lab/uqy_rpc_server.js"], {
    env: { ...process.env, PORT: "18545", STATE: testState, NAME: "test-node" },
  });
  await new Promise(r => setTimeout(r, 600));

  try {
    const over = await rpcPost(18545, "uqy_getBlocks", [0, 60]);
    assert.ok(over.error.message.includes("BLOCK_RANGE_EXCEEDED"));
    const valid = await rpcPost(18545, "uqy_getBlocks", [0, 0]);
    assert.strictEqual(valid.result.length, 1);
    console.log("✅ [PASS 3/4] Pembatasan uqy_getBlocks (maks 50 blok) aktif");
    passed++;

    const mockPeer = http.createServer((req, res) => {
      let b = "";
      req.on("data", c => (b += c));
      req.on("end", () => {
        const rpc = JSON.parse(b);
        let result;
        if (rpc.method === "eth_blockNumber") result = "0x1";
        if (rpc.method === "uqy_getBlocks") {
          const fakeNode = new UQYNodeLab();
          fakeNode.processTransaction({
            chainId: 180810, from: PRIMARY, to: RECEIVER,
            nonce: 0, value: "50000000", fee: "1000",
          });
          const blk = fakeNode.blocks[1];
          result = [{
            number: 1,
            parentHash: blk.parentHash,
            hash: blk.hash,
            stateRoot: "0x" + "f".repeat(64),
            timestamp: blk.timestamp.toString(),
            transactions: blk.transactions,
          }];
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result }));
      });
    });
    await new Promise(r => mockPeer.listen(18546, "127.0.0.1", r));

    const followState = "/tmp/uqy_follow_state.json";
    fs.rmSync(followState, { force: true });
    let logBuf = "";
    const follower = spawn("node", ["lab/uqy_rpc_server.js"], {
      env: { ...process.env, PORT: "18547", PEERS: "http://127.0.0.1:18546", STATE: followState, NAME: "follower" },
    });
    follower.stdout.on("data", d => (logBuf += d.toString()));
    await new Promise(r => setTimeout(r, 800));

    const top = await rpcPost(18547, "eth_blockNumber", []);
    assert.strictEqual(top.result, "0x0");
    assert.ok(logBuf.includes("CATCHUP_ROLLBACK"));
    console.log("✅ [PASS 4/4] Atomic Rollback saat catchUp mismatch terverifikasi");
    passed++;

    follower.kill();
    mockPeer.close();
  } finally {
    srv.kill();
    fs.rmSync(testState, { force: true });
    fs.rmSync("/tmp/uqy_follow_state.json", { force: true });
  }

  console.log(`🎉 KONSOLIDASI KEAMANAN UTY-UNY-UQY: ${passed}/4 LULUS SEMPURNA!`);
}

run().catch(err => {
  console.error("❌ TEST GAGAL:", err);
  process.exit(1);
});
