const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const genesisPath = path.join(__dirname, "../genesis/uqy_genesis.json");
const genesis = JSON.parse(fs.readFileSync(genesisPath, "utf8"));

const CHAIN_ID = genesis.config.chainId; // 180810
const CHAIN_ID_HEX = "0x" + CHAIN_ID.toString(16); // 0x2c24a
const DECIMALS = genesis.config.qstateConsensus.decimals; // 8

const ALLOWED_METHODS = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_getBalance",
  "eth_call",
  "eth_sendRawTransaction",
  "eth_getTransactionCount",
  "net_version",
  "web3_clientVersion",
  "uqy_getPqcKeyHash", // Native PQC inspection method
]);

function sha256Hex(hexStr) {
  const clean = hexStr.startsWith("0x") ? hexStr.slice(2) : hexStr;
  return "0x" + crypto.createHash("sha256").update(Buffer.from(clean, "hex")).digest("hex");
}

function hashChain(startHex, steps) {
  let cur = startHex;
  for (let i = 0; i < steps; i++) {
    cur = sha256Hex(cur);
  }
  return cur;
}

// Native WOTS+ (67 chunks, w=16) Verification Engine
function verifyWOTSSignature(msgHashHex, signatureArray, expectedPubKeyHash) {
  if (!Array.isArray(signatureArray) || signatureArray.length !== 67) {
    return false;
  }

  const cleanMsg = msgHashHex.startsWith("0x") ? msgHashHex.slice(2) : msgHashHex;
  const msgBigInt = BigInt("0x" + cleanMsg);
  const computedPubKeys = [];
  let checksum = 0;

  for (let i = 0; i < 64; i++) {
    const nibble = Number((msgBigInt >> BigInt(252 - i * 4)) & 0x0Fn);
    checksum += (15 - nibble);
    computedPubKeys.push(hashChain(signatureArray[i], 15 - nibble));
  }

  for (let i = 0; i < 3; i++) {
    const cNibble = (checksum >> (8 - i * 4)) & 0x0F;
    computedPubKeys.push(hashChain(signatureArray[64 + i], 15 - cNibble));
  }

  const concatenated = computedPubKeys.map(k => k.slice(2)).join("");
  const reconstructedRoot = sha256Hex(concatenated);
  return reconstructedRoot === expectedPubKeyHash;
}

class UQYNodeLab {
  constructor() {
    this.accounts = new Map();
    this.blocks = [];

    for (const [addr, data] of Object.entries(genesis.alloc || {})) {
      const normalized = addr.toLowerCase();
      this.accounts.set(normalized, {
        balance: BigInt(data.balance),
        nonce: 0n,
        pqcPublicKeyHash: data.pqcPublicKeyHash || null,
      });
    }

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
      this.accounts.set(norm, { balance: 0n, nonce: 0n, pqcPublicKeyHash: null });
    }
    return this.accounts.get(norm);
  }

  // Bind initial PQC Root Hash to an account (Cycle II Lab helper)
  registerAccountPQC(address, initialPQCHash) {
    const acc = this.getAccount(address);
    if (acc.pqcPublicKeyHash) {
      throw new Error("PQC_ALREADY_BOUND: Account already has an active PQC root");
    }
    acc.pqcPublicKeyHash = initialPQCHash;
  }

  isValidAddress(addr) {
    return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr);
  }

  computeTxSigningHash(tx) {
    const payload = `${CHAIN_ID}:${tx.from.toLowerCase()}:${tx.to.toLowerCase()}:${tx.nonce}:${tx.value}:${tx.fee || "1000"}:${tx.nextPQCPublicKeyHash || ""}`;
    return "0x" + crypto.createHash("sha256").update(payload).digest("hex");
  }

  processTransaction(tx) {
    if (Number(tx.chainId) !== CHAIN_ID) {
      throw new Error(`REPLAY_PROTECTION: Invalid chainId ${tx.chainId}, expected ${CHAIN_ID}`);
    }
    if (!this.isValidAddress(tx.from) || !this.isValidAddress(tx.to)) {
      throw new Error("INVALID_ADDRESS: Malformed sender or recipient address");
    }

    const sender = this.getAccount(tx.from);
    const recipient = this.getAccount(tx.to);

    const txNonce = BigInt(tx.nonce);
    if (txNonce !== sender.nonce) {
      throw new Error(`INVALID_NONCE: Expected ${sender.nonce}, got ${txNonce}`);
    }

    // Native Post-Quantum Signature Verification & Mandatory Key Rotation (Cycle II Bridge)
    if (sender.pqcPublicKeyHash) {
      if (!tx.pqcSignature || !tx.nextPQCPublicKeyHash) {
        throw new Error("PQC_REQUIRED: Account protected by WOTS+ requires pqcSignature and nextPQCPublicKeyHash");
      }
      if (!/^0x[0-9a-fA-F]{64}$/.test(tx.nextPQCPublicKeyHash) || tx.nextPQCPublicKeyHash === sender.pqcPublicKeyHash) {
        throw new Error("PQC_INVALID_ROTATION: Must provide a fresh 32-byte nextPQCPublicKeyHash");
      }

      const signingHash = this.computeTxSigningHash(tx);
      const isValidPQC = verifyWOTSSignature(signingHash, tx.pqcSignature, sender.pqcPublicKeyHash);
      if (!isValidPQC) {
        throw new Error("PQC_SIGNATURE_INVALID: WOTS+ verification failed");
      }
    }

    const value = BigInt(tx.value);
    const fee = BigInt(tx.fee || 1000n);
    if (value < 0n || fee < 0n) {
      throw new Error("INVALID_AMOUNT: Negative value or fee");
    }

    const totalCost = value + fee;
    if (sender.balance < totalCost) {
      throw new Error(`INSUFFICIENT_FUNDS: Balance ${sender.balance} < required ${totalCost}`);
    }

    // Commit State Transition + Atomic PQC Key Rotation
    sender.balance -= totalCost;
    sender.nonce += 1n;
    if (sender.pqcPublicKeyHash) {
      sender.pqcPublicKeyHash = tx.nextPQCPublicKeyHash;
    }
    recipient.balance += value;

    const txHash = "0x" + crypto.createHash("sha256").update(JSON.stringify(tx) + Date.now()).digest("hex");
    this.blocks.push({
      number: BigInt(this.blocks.length),
      hash: "0x" + crypto.createHash("sha256").update(txHash).digest("hex"),
      transactions: [{ hash: txHash, ...tx }],
      timestamp: BigInt(Math.floor(Date.now() / 1000)),
    });

    return txHash;
  }

  handleRpcRequest(payload) {
    const { jsonrpc, id, method, params = [] } = payload;
    if (jsonrpc !== "2.0" || !method) {
      return { jsonrpc: "2.0", id: id || null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 Request" } };
    }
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
          result = "Q-CORE/UQY-Node-Lab/v0.2.0-cycle2-pqc";
          break;
        case "eth_blockNumber":
          result = "0x" + BigInt(this.blocks.length - 1).toString(16);
          break;
        case "eth_getBalance":
          result = "0x" + this.getAccount(params[0]).balance.toString(16);
          break;
        case "eth_getTransactionCount":
          result = "0x" + this.getAccount(params[0]).nonce.toString(16);
          break;
        case "uqy_getPqcKeyHash":
          result = this.getAccount(params[0]).pqcPublicKeyHash;
          break;
        case "eth_call":
          result = "0x";
          break;
        case "eth_sendRawTransaction": {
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

module.exports = { UQYNodeLab, CHAIN_ID, CHAIN_ID_HEX, DECIMALS, sha256Hex, hashChain };
