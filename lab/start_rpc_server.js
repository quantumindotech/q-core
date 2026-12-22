const http = require("http");
const { UQYNodeLab } = require("./uqy_node_lab");

const node = new UQYNodeLab();
const PORT = 8545;
const DISPLAY_SCALE = 10_000_000_000n; // Konversi 8 desimal UTY ke 18 desimal tampilan EVM MetaMask

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  if (req.method !== "POST") {
    res.writeHead(405, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "POST required" }));
  }

  let body = "";
  req.on("data", chunk => (body += chunk));
  req.on("end", () => {
    try {
      const payload = JSON.parse(body);
      const handleOne = (item) => {
        const resp = node.handleRpcRequest(item);
        if (item.method === "eth_getBalance" && resp.result) {
          resp.result = "0x" + (BigInt(resp.result) * DISPLAY_SCALE).toString(16);
        }
        return resp;
      };
      const out = Array.isArray(payload) ? payload.map(handleOne) : handleOne(payload);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out));
    } catch {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
    }
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("🟢 Q-CORELAB RPC ACTIVE: http://127.0.0.1:8545 | ChainID: 180810 (0x2c24a) | Coin: UTY");
});
