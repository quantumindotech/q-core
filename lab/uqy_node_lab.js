const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// Load Genesis Specification
const genesisPath = path.join(__dirname, "../genesis/uqy_genesis.json");
const genesis = JSON.parse(fs.readFileSync(genesisPath, "utf8"));

const CHAIN_ID = genesis.config.chainId; // 180810
const CHAIN_ID_HEX = "0x" + CHAIN_ID.toString(16); // 0x2c24a
const DECIMALS = genesis.config.qstateConsensus.decimals; // 8

// Strict JSON-RPC Allowlist (Section 7 of QSTATE_CONSENSUS_SPEC.md)
const ALLOWED_METHODS = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_getBalance",
  "eth_call",
  "eth_sendRawTransaction",
  "eth_getTransactionCount",
  "net_version",
  "web3_clientVersion",
]);

class UQYNodeLab {
  constructor() {
    this.accounts = new Map();
    this.blocks = [];
    this.mempool = [];

    // Initialize Genesis Allocations (8-decimal UTY base units)
    for (const [addr, data] of Object.entries(genesis.alloc || {})) {
      const normalized = addr.toLowerCase();
      this.accounts.set(normalized, {
        balance: BigInt(data.balance),
        nonce: 0n,
      });
    }

    // Genesis Block #0
    this.blocks.push({
      number: 0n,
      hash: "0x" + crypto.createHash("sha256").update(JSON.stringify(genesis)).digest("hex"),
      transactions: [],
      timestamp: BigInt(genesis.timestamp),
    });
  }

  getAccount(address) {
    const norm = address.toLowerCase();
    if (!this.accounts.has(norm)) {
      this.accounts.set(norm, { balance: 0n, nonce: 0n });
    }
    return this.accounts.get(norm);
  }

  isValidAddress(addr) {
    return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr);
  }

  // Transaction Validation & Execution (Section 6 of QSTATE_CONSENSUS_SPEC.md)
  processTransaction(tx) {
    // 1. Replay Protection: Strict Chain ID Check (180810)
    if (Number(tx.chainId) !== CHAIN_ID) {
      throw new Error(`REPLAY_PROTECTION: Invalid chainId ${tx.chainId}, expected ${CHAIN_ID}`);
    }

    // 2. Address Format Check
    if (!this.isValidAddress(tx.from) || !this.isValidAddress(tx.to)) {
      throw new Error("INVALID_ADDRESS: Malformed sender or recipient address");
    }

    const sender = this.getAccount(tx.from);
    const recipient = this.getAccount(tx.to);

    // 3. Nonce Check
    const txNonce = BigInt(tx.nonce);
    if (txNonce !== sender.nonce) {
      throw new Error(`INVALID_NONCE: Expected ${sender.nonce}, got ${txNonce}`);
    }

    // 4. Value & Fee Check (8-decimal UTY integer units)
    const value = BigInt(tx.value);
    const fee = BigInt(tx.fee || 1000n); // default 0.00001000 UTY fee
    if (value < 0n || fee < 0n) {
      throw new Error("INVALID_AMOUNT: Negative value or fee");
    }

    const totalCost = value + fee;
    if (sender.balance < totalCost) {
      throw new Error(`INSUFFICIENT_FUNDS: Balance ${sender.balance} < required ${totalCost}`);
    }

    // Execute State Transition
    sender.balance -= totalCost;
    sender.nonce += 1n;
    recipient.balance += value;

    const txHash = "0x" + crypto.createHash("sha256").update(JSON.stringify(tx) + Date.now()).digest("hex");
    const blockNum = BigInt(this.blocks.length);

    this.blocks.push({
      number: blockNum,
      hash: "0x" + crypto.createHash("sha256").update(txHash).digest("hex"),
      transactions: [{ hash: txHash, ...tx }],
      timestamp: BigInt(Math.floor(Date.now() / 1000)),
    });

    return txHash;
  }

  // JSON-RPC Middleware & Dispatcher
  handleRpcRequest(payload) {
    const { jsonrpc, id, method, params = [] } = payload;

    if (jsonrpc !== "2.0" || !method) {
      return { jsonrpc: "2.0", id: id || null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 Request" } };
    }

    // Middleware Filter: Block any method outside strict allowlist
    if (!ALLOWED_METHODS.has(method)) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `RPC_FIREWALL_BLOCKED: Method '${method}' is forbidden` },
      };
    }

    try {
      let result;
      switch (method) {
        case "eth_chainId":
          result = CHAIN_ID_HEX;
          break;
        case "net_version":
          result = CHAIN_ID.toString();
          break;
        case "web3_clientVersion":
          result = "Q-CORE/UQY-Node-Lab/v0.1.0-cycle1";
          break;
        case "eth_blockNumber":
          result = "0x" + BigInt(this.blocks.length - 1).toString(16);
          break;
        case "eth_getBalance": {
          const acc = this.getAccount(params[0]);
          result = "0x" + acc.balance.toString(16);
          break;
        }
        case "eth_getTransactionCount": {
          const acc = this.getAccount(params[0]);
          result = "0x" + acc.nonce.toString(16);
          break;
        }
        case "eth_call":
          result = "0x";
          break;
        case "eth_sendRawTransaction": {
          // Accepts structured lab JSON or hex-encoded JSON payload for offline lab verification
          const raw = params[0];
          const txObj = typeof raw === "string" && raw.startsWith("0x")
            ? JSON.parse(Buffer.from(raw.slice(2), "hex").toString("utf8"))
            : raw;
          result = this.processTransaction(txObj);
          break;
        }
      }
      return { jsonrpc: "2.0", id, result };
    } catch (err) {
      return { jsonrpc: "2.0", id, error: { code: -32000, message: err.message } };
    }
  }
}

// Start local HTTP server if executed directly (localhost only, never 0.0.0.0)
if (require.main === module) {
  const node = new UQYNodeLab();
  const PORT = 8545;
  const server = http.createServer((req, res) => {
    if (req.method !== "POST") {
      res.writeHead(405, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "POST only" }));
    }
    let body = "";
    req.on("data", chunk => (body += chunk));
    req.on("end", () => {
      try {
        const parsed = JSON.parse(body);
        const response = node.handleRpcRequest(parsed);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(response));
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }));
      }
    });
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log(`🟢 UQY Local Lab Node listening on http://127.0.0.1:${PORT} (ChainID: ${CHAIN_ID} / ${CHAIN_ID_HEX}, UTY Decimals: ${DECIMALS})`);
  });
}

module.exports = { UQYNodeLab, CHAIN_ID, CHAIN_ID_HEX, DECIMALS };
