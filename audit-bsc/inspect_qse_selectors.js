const BSC_RPC = "https://" + "bsc-rpc." + "publicnode.com";
const QSE_ADDR = "0x4B53bBA2B3a9A2f724FC280197Cd441b4DEf625a";

async function main() {
  const res = await fetch(BSC_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getCode", params: [QSE_ADDR, "latest"] }),
  });
  const { result: bytecode } = await res.json();

  // Extract PUSH4 (0x63) opcodes which represent Solidity function selectors
  const hex = bytecode.slice(2);
  const selectors = new Set();
  for (let i = 0; i < hex.length - 10; i += 2) {
    if (hex.slice(i, i + 2) === "63") {
      selectors.add("0x" + hex.slice(i + 2, i + 10));
    }
  }

  console.log("=== DAFTAR FUNCTION SELECTORS DI KONTRAK QSE (0x4B53...25a) ===");
  console.log("Total unique PUSH4 selectors:", selectors.size);
  console.log(Array.from(selectors).join(", "));
}

main().catch(err => console.error(err.message));
