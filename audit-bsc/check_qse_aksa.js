const BSC_RPC = "https://bsc-rpc.publicnode.com";
const QSE_ADDR  = "0x4B53bBA2B3a9A2f724FC280197Cd441b4DEf625a";
const QREG_ADDR = "0x5916f9615078888f882DCaa5788C591243a13b08";
const AKSA_ADDR = "0xCb654A71450DEc41CF9501373DD86164A7D49BD4";
const QSDT_ADDR = "0x3446704A41C555Eaa20214E189403Aa634221b77";
const USDT_ADDR = "0x55d398326f99059fF775485246999027B3197955";

async function rpcCall(method, params) {
  const res = await fetch(BSC_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json.result;
}

function pad32(hex) {
  return hex.toLowerCase().replace(/^0x/, "").padStart(64, "0");
}

async function getERC20Balance(tokenAddr, holderAddr) {
  // selector balanceOf(address) = 0x70a08231
  const data = "0x70a08231" + pad32(holderAddr);
  const raw = await rpcCall("eth_call", [{ to: tokenAddr, data }, "latest"]);
  return BigInt(raw);
}

async function getERC20Decimals(tokenAddr) {
  // selector decimals() = 0x313ce567
  const raw = await rpcCall("eth_call", [{ to: tokenAddr, data: "0x313ce567" }, "latest"]);
  return Number(BigInt(raw));
}

async function main() {
  console.log("=== AUDIT READ-ONLY: QSE & AKSA DI BNB SMART CHAIN (CHAIN ID 56) ===");

  const [qseCode, qregCode, aksaCode] = await Promise.all([
    rpcCall("eth_getCode", [QSE_ADDR, "latest"]),
    rpcCall("eth_getCode", [QREG_ADDR, "latest"]),
    rpcCall("eth_getCode", [AKSA_ADDR, "latest"]),
  ]);

  console.log("1. Keberadaan Bytecode Kontrak (BSC Mainnet):");
  console.log("   - QSE  (0x4B53...25a) :", qseCode.length > 4 ? `✅ AKTIF (${(qseCode.length - 2) / 2} bytes)` : "❌ KOSONG");
  console.log("   - Q-Reg(0x5916...b08) :", qregCode.length > 4 ? `✅ AKTIF (${(qregCode.length - 2) / 2} bytes)` : "❌ KOSONG");
  console.log("   - AKSA (0xCb65...BD4) :", aksaCode.length > 4 ? `✅ AKTIF (${(aksaCode.length - 2) / 2} bytes)` : "❌ KOSONG");

  const [aksaDec, usdtDec, aksaInQse, usdtInQse, qsdtInQse] = await Promise.all([
    getERC20Decimals(AKSA_ADDR),
    getERC20Decimals(USDT_ADDR),
    getERC20Balance(AKSA_ADDR, QSE_ADDR),
    getERC20Balance(USDT_ADDR, QSE_ADDR),
    getERC20Balance(QSDT_ADDR, QSE_ADDR),
  ]);

  console.log("\n2. Saldo Reserve di Dalam Kontrak QuantumSwapEngine (QSE):");
  console.log(`   - Saldo AKSA di QSE   : ${aksaInQse.toString()} raw units (decimals: ${aksaDec})`);
  console.log(`   - Saldo USDT di QSE   : ${usdtInQse.toString()} raw units (decimals: ${usdtDec})`);
  console.log(`   - Saldo QSDT di QSE   : ${qsdtInQse.toString()} raw units`);

  // Probe common rate/pair mapping getters on QSE (e.g., rates(address), exchangeRates(address), supportedTokens(address))
  const probeSelectors = [
    { name: "rates(address)", sig: "0x59261653" },
    { name: "exchangeRates(address)", sig: "0x66188463" },
    { name: "supportedTokens(address)", sig: "0x49b036c6" },
    { name: "tokenRates(address)", sig: "0x978bbdb9" },
  ];

  console.log("\n3. Pengecekan Konfigurasi Rute AKSA di QSE:");
  for (const p of probeSelectors) {
    try {
      const res = await rpcCall("eth_call", [{ to: QSE_ADDR, data: p.sig + pad32(AKSA_ADDR) }, "latest"]);
      if (res && res !== "0x") {
        console.log(`   - ${p.name} untuk AKSA -> ${res} (BigInt: ${BigInt(res)})`);
      }
    } catch {
      // Abaikan jika selector tidak cocok dengan ABI kontrak
    }
  }
  console.log("=================================================================");
}

main().catch(err => console.error("❌ Gagal terhubung ke RPC BSC:", err.message));
