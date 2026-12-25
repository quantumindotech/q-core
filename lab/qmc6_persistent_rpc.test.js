const assert = require("assert");
const http = require("http");
const fs = require("fs");
const { spawn } = require("child_process");

const GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";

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

async function run() {
  const stateFile = "/tmp/uqy_qmc6_persist.json";
  fs.rmSync(stateFile, { force: true });

  // 1. Start node instance #1, convert 250 KOPI -> 250 QMC, then stop server
  let srv = spawn("node", ["lab/uqy_rpc_server.js"], {
    env: { ...process.env, PORT: "18555", STATE: stateFile, NAME: "persist-node-1" },
  });
  await new Promise(r => setTimeout(r, 600));

  const conv = await rpcPost(18555, "qmc6_convertToQMC", [{ account: GOV, utilityId: 1, amount: "25000000000" }]);
  assert.strictEqual(conv.result.status, "CONVERTED_1_TO_1");
  assert.strictEqual(conv.result.qmcBalance, "25000000000");
  srv.kill();
  await new Promise(r => setTimeout(r, 300));

  // 2. Restart node instance #2 on same state file & verify both UTY and QMC6 survived restart
  srv = spawn("node", ["lab/uqy_rpc_server.js"], {
    env: { ...process.env, PORT: "18555", STATE: stateFile, NAME: "persist-node-2" },
  });
  await new Promise(r => setTimeout(r, 600));

  try {
    const utyBal = await rpcPost(18555, "eth_getBalance", [GOV]);
    assert.ok(BigInt(utyBal.result) > 0n, "Saldo UTY native harus tetap terbaca");

    const qmcBals = await rpcPost(18555, "qmc6_getBalances", [GOV]);
    assert.strictEqual(qmcBals.result.QMC, "25000000000", "Saldo 250 QMC harus tetap tersimpan setelah restart!");
    assert.strictEqual(qmcBals.result.KOPI, "975000000000", "Sisa 9,750 KOPI harus tetap tersimpan!");

    console.log("🎉 PERSISTENT RPC TEST (UTY + QMC6 SURVIVED RESTART): LULUS SEMPURNA!");
  } finally {
    srv.kill();
    fs.rmSync(stateFile, { force: true });
  }
}

run().catch(e => { console.error("❌ GAGAL:", e); process.exit(1); });
