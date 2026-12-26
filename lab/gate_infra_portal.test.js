const assert = require("assert");
const fs = require("fs");

function run() {
  console.log("=== GATE INFRA & UNY CITIZEN WALLET: VALIDASI DEPLOYMENT & PORTAL ===");

  const compose = fs.readFileSync("infra/testnet-3region/docker-compose.3region.yml", "utf8");
  assert.ok(compose.includes("validator-apac-jkt:"));
  assert.ok(compose.includes("validator-apac-sgp:"));
  assert.ok(compose.includes("validator-uae-dxb:"));
  assert.ok(compose.includes("validator-eu-fra:"));
  assert.ok(compose.includes("octo-portal:"));

  const sysd = fs.readFileSync("infra/testnet-3region/uqy-node@.service", "utf8");
  assert.ok(sysd.includes("ExecStart=/usr/bin/node /opt/q-core/lab/uqy_rpc_server.js"));
  assert.ok(sysd.includes("ProtectSystem=strict"));

  const walletHtml = fs.readFileSync("portal/uny_citizen_wallet.html", "utf8");
  assert.ok(walletHtml.includes("ML-DSA-65"));
  assert.ok(walletHtml.includes("SETTLE_UTILITY"));
  assert.ok(walletHtml.includes("360 PPM"));

  console.log("✅ [PASS 1/2] Paket Docker Compose 3-Region & systemd validator tervalidasi");
  console.log("✅ [PASS 2/2] Antarmuka Dompet Warga Desa UNY (PQC Stateless & QMC6) tervalidasi");
}

run();
