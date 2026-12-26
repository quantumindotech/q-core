const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { verifyWOTS, sha256Hex, hashChain } = require("./pqc_research_module");
const { verifyStatelessPQC } = require("./uny_stateless_pqc");
const { SparseMerkleStateDB } = require("./uqy_merkle_state_db");
const { NativeQMC6Engine, ASSET_REGISTRY } = require("./qmc6_native_module");

const genesisPath = path.join(__dirname, "../genesis/uqy_genesis.json");
const genesis = JSON.parse(fs.readFileSync(genesisPath, "utf8"));
const CHAIN_ID = genesis.config.chainId;
const CHAIN_ID_HEX = "0x" + CHAIN_ID.toString(16);
const DECIMALS = genesis.config.qstateConsensus.decimals;
const GENESIS_GOV = "0x5e2839a02b9031180c3de7c376fe96118db6d71e";

const ALLOWED_METHODS = new Set([
  "eth_chainId", "eth_blockNumber", "eth_getBalance", "eth_call",
  "eth_sendRawTransaction", "eth_getTransactionCount", "net_version",
  "web3_clientVersion", "uqy_getPqcKeyHash", "uqy_getStateRoot", "uqy_bindPqcKey",
  "qmc6_getBalances", "qmc6_verifySolvency", "qmc6_getMatoState", "uqy_getMerkleProof", "eth_getProof",
]);

class UQYNodeLab {
  constructor() {
    this.accounts = new Map();
    this.blocks = [];
    this.qmc6 = new NativeQMC6Engine(GENESIS_GOV);
    this.qmc6Enabled = true;

    for (const [addr, data] of Object.entries(genesis.alloc || {})) {
      this.accounts.set(addr.toLowerCase(), {
        balance: BigInt(data.balance),
        nonce: 0n,
        pqcPublicKeyHash: data.pqcPublicKeyHash || null,
      });
    }
    for (let id = 1; id <= 5; id++) {
      this.qmc6.mintNativeUtility(GENESIS_GOV, GENESIS_GOV, id, 10_000_00000000n);
    }

    const initialStateRoot = this.computeStateRoot();
    const genesisCanonical = JSON.stringify({ chainId: CHAIN_ID, timestamp: genesis.timestamp, stateRoot: initialStateRoot });
    this.blocks.push({
      number: 0n, parentHash: "0x" + "0".repeat(64), stateRoot: initialStateRoot,
      hash: "0x" + crypto.createHash("sha256").update(genesisCanonical).digest("hex"),
      transactions: [], timestamp: BigInt(genesis.timestamp),
    });
  }

  getAccount(address) {
    const norm = address.toLowerCase();
    if (!this.accounts.has(norm)) this.accounts.set(norm, { balance: 0n, nonce: 0n, pqcPublicKeyHash: null });
    return this.accounts.get(norm);
  }

  registerAccountPQC(address, initialPQCHash) {
    const acc = this.getAccount(address);
    if (acc.pqcPublicKeyHash) throw new Error("PQC_ALREADY_BOUND");
    if (!/^0x[0-9a-fA-F]{64}$/.test(String(initialPQCHash || ""))) throw new Error("INVALID_PQC_HASH");
    acc.pqcPublicKeyHash = initialPQCHash;
  }

  isValidAddress(addr) { return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr); }

  canonicalizeTx(tx) {
    return JSON.stringify({
      chainId: Number(tx.chainId), from: String(tx.from).toLowerCase(), to: String(tx.to).toLowerCase(),
      nonce: BigInt(tx.nonce).toString(), value: BigInt(tx.value || 0n).toString(),
      fee: BigInt(tx.fee || 1000n).toString(), nextPQCPublicKeyHash: tx.nextPQCPublicKeyHash || "",
      bindPQCPublicKeyHash: tx.bindPQCPublicKeyHash || "", qmc6Action: tx.qmc6Action || null,
    });
  }

  computeTxSigningHash(tx) { return "0x" + crypto.createHash("sha256").update(this.canonicalizeTx(tx)).digest("hex"); }
  computeDeterministicTxHash(tx) {
    return "0x" + crypto.createHash("sha256").update(JSON.stringify({ core: this.canonicalizeTx(tx), pqcSignature: tx.pqcSignature || [] })).digest("hex");
  }


  buildSparseMerkleTree() {
    const smt = new SparseMerkleStateDB();
    for (const [addr, acc] of this.accounts.entries()) {
      smt.set(`account:${addr.toLowerCase()}`, JSON.stringify({
        balance: acc.balance.toString(),
        nonce: acc.nonce.toString(),
        pqcPublicKeyHash: acc.pqcPublicKeyHash || null,
      }));
    }
    for (const [k, bal] of this.qmc6.balances.entries()) {
      smt.set(`qmc6:${k.toLowerCase()}`, bal.toString());
    }
    return smt;
  }

  getMerkleProof(address, qmc6AssetId = null) {
    const norm = String(address || "").toLowerCase();
    if (!this.isValidAddress(norm)) throw new Error("INVALID_ADDRESS");
    const smt = this.buildSparseMerkleTree();
    const merkleStateRoot = smt.computeRoot();
    const key = (qmc6AssetId === null || qmc6AssetId === undefined)
      ? `account:${norm}`
      : `qmc6:${norm}:${Number(qmc6AssetId)}`;
    const proof = smt.generateProof(key);
    return {
      blockNumber: "0x" + BigInt(this.blocks.length - 1).toString(16),
      stateRoot: this.blocks[this.blocks.length - 1].stateRoot,
      merkleStateRoot,
      proof,
    };
  }

  computeStateRoot() {
    const keys = Array.from(this.accounts.keys()).sort();
    const entries = keys.map(k => {
      const a = this.accounts.get(k);
      return `${k}:${a.balance.toString()}:${a.nonce.toString()}:${a.pqcPublicKeyHash || "null"}`;
    });
    if (!this.qmc6Enabled) {
      return "0x" + crypto.createHash("sha256").update(entries.join("|")).digest("hex");
    }
    return "0x" + crypto.createHash("sha256").update(entries.join("|") + "||QMC6:" + this.qmc6.computeQmc6Root()).digest("hex");
  }

  _snapshotAccounts() {
    const s = new Map();
    for (const [k, v] of this.accounts.entries()) s.set(k, { ...v });
    return { accounts: s, qmc6: this.qmc6.exportState(), qmc6Enabled: this.qmc6Enabled };
  }

  _restoreSnapshot(snap) {
    if (snap instanceof Map) { this.accounts = snap; return; }
    this.accounts = snap.accounts;
    this.qmc6.importState(snap.qmc6);
    if (typeof snap.qmc6Enabled === "boolean") this.qmc6Enabled = snap.qmc6Enabled;
  }

  processTransaction(tx, blockTimestamp = null) {
    const backup = this._snapshotAccounts();
    try {
      if (Number(tx.chainId) !== CHAIN_ID) throw new Error(`REPLAY_PROTECTION: Invalid chainId ${tx.chainId}, expected ${CHAIN_ID}`);
      if (!this.isValidAddress(tx.from) || !this.isValidAddress(tx.to)) throw new Error("INVALID_ADDRESS");
      const sender = this.getAccount(tx.from);
      const recipient = this.getAccount(tx.to);
      if (BigInt(tx.nonce) !== sender.nonce) throw new Error(`INVALID_NONCE: Expected ${sender.nonce}, got ${tx.nonce}`);

      if (tx.bindPQCPublicKeyHash) this.registerAccountPQC(tx.from, tx.bindPQCPublicKeyHash);
      if (sender.pqcPublicKeyHash) {
        if (!tx.pqcSignature) throw new Error("PQC_REQUIRED: Missing pqcSignature");
        if (tx.pqcSignature && !Array.isArray(tx.pqcSignature) && tx.pqcSignature.scheme) {
          if (!verifyStatelessPQC(this.computeTxSigningHash(tx), tx.pqcSignature, sender.pqcPublicKeyHash)) {
            throw new Error("PQC_SIGNATURE_INVALID: Stateless PQC verification failed");
          }
        } else {
          if (!tx.nextPQCPublicKeyHash) throw new Error("PQC_REQUIRED: Missing pqcSignature or nextPQCPublicKeyHash");
          if (!/^0x[0-9a-fA-F]{64}$/.test(tx.nextPQCPublicKeyHash) || tx.nextPQCPublicKeyHash === sender.pqcPublicKeyHash) throw new Error("PQC_INVALID_ROTATION");
          if (!verifyWOTS(this.computeTxSigningHash(tx), tx.pqcSignature, sender.pqcPublicKeyHash)) throw new Error("PQC_SIGNATURE_INVALID: WOTS+ verification failed");
        }
      }

      const value = BigInt(tx.value || 0n);
      const fee = BigInt(tx.fee || 1000n);
      if (value < 0n || fee < 0n) throw new Error("INVALID_AMOUNT");
      if (sender.balance < value + fee) throw new Error(`INSUFFICIENT_FUNDS: Balance ${sender.balance} < required ${value + fee}`);

      const prev = this.blocks[this.blocks.length - 1];
      const ts = blockTimestamp !== null ? BigInt(blockTimestamp) : prev.timestamp + 3n;

      
      if (tx.qmc6Action) {
        this.qmc6Enabled = true;
        this.qmc6.executeSignedAction(tx.from, tx.qmc6Action, ts);
      }

      sender.balance -= (value + fee);
      sender.nonce += 1n;
      if (sender.pqcPublicKeyHash && tx.nextPQCPublicKeyHash) sender.pqcPublicKeyHash = tx.nextPQCPublicKeyHash;
      recipient.balance += value;
      const coinbase = this.getAccount(tx.coinbase || GENESIS_GOV);
      coinbase.balance += fee;

      const txHash = this.computeDeterministicTxHash(tx);
      const newStateRoot = this.computeStateRoot();
      const header = JSON.stringify({ number: (prev.number + 1n).toString(), parentHash: prev.hash, stateRoot: newStateRoot, txHash, timestamp: ts.toString() });
      this.blocks.push({
        number: prev.number + 1n, parentHash: prev.hash, stateRoot: newStateRoot,
        hash: "0x" + crypto.createHash("sha256").update(header).digest("hex"),
        transactions: [{ hash: txHash, ...tx }], timestamp: ts,
      });
      return txHash;
    } catch (e) {
      this._restoreSnapshot(backup);
      throw e;
    }
  }

  handleRpcRequest(payload) {
    const { jsonrpc, id, method, params = [] } = payload;
    if (jsonrpc !== "2.0" || !method) return { jsonrpc: "2.0", id: id || null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 Request" } };
    if (!ALLOWED_METHODS.has(method)) return { jsonrpc: "2.0", id, error: { code: -32601, message: `RPC_FIREWALL_BLOCKED: Method '${method}' is forbidden` } };
    try {
      let result;
      switch (method) {
        case "eth_chainId": result = CHAIN_ID_HEX; break;
        case "net_version": result = CHAIN_ID.toString(); break;
        case "web3_clientVersion": result = "Q-CORE/UQY-QMC6-Node/v0.4.0-unified"; break;
        case "eth_blockNumber": result = "0x" + BigInt(this.blocks.length - 1).toString(16); break;
        case "eth_getBalance": result = "0x" + (this.getAccount(params[0]).balance * 10000000000n).toString(16); break;
        case "eth_getTransactionCount": result = "0x" + this.getAccount(params[0]).nonce.toString(16); break;
        case "uqy_getPqcKeyHash": result = this.getAccount(params[0]).pqcPublicKeyHash; break;
        case "uqy_bindPqcKey": {
          const [addr, pqcHash] = params;
          if (!this.isValidAddress(addr)) throw new Error("INVALID_ADDRESS");
          if (!/^0x[0-9a-fA-F]{64}$/.test(String(pqcHash || ""))) throw new Error("INVALID_PQC_HASH");
          this.registerAccountPQC(addr, pqcHash);
          result = { address: addr.toLowerCase(), pqcPublicKeyHash: pqcHash, status: "PQC_BOUND" };
          break;
        }
        case "uqy_getStateRoot": result = this.blocks[this.blocks.length - 1].stateRoot; break;
        case "qmc6_getBalances": {
          const addr = params[0] || GENESIS_GOV;
          const out = {};
          for (let i = 0; i <= 5; i++) out[ASSET_REGISTRY[i].ticker] = this.qmc6.getBalance(addr, i).toString();
          result = out;
          break;
        }
        case "qmc6_verifySolvency": {
          const reserves = {};
          for (let i = 1; i <= 5; i++) reserves[ASSET_REGISTRY[i].ticker] = this.qmc6.getLockedReserve(i).toString();
          result = { totalBackedQMCSupply: this.qmc6.totalBackedQMCSupply.toString(), lockedReserves: reserves, qmc6StateRoot: this.qmc6.computeQmc6Root() };
          break;
        }
        case "qmc6_getMatoState": result = this.qmc6.exportState(); break;
        case "uqy_getMerkleProof": {
          result = this.getMerkleProof(params[0], params[1] !== undefined ? params[1] : null);
          break;
        }
        case "eth_getProof": {
          const mp = this.getMerkleProof(params[0], null);
          const acc = this.getAccount(params[0]);
          result = {
            address: String(params[0]).toLowerCase(),
            balance: "0x" + (acc.balance * 10000000000n).toString(16),
            nonce: "0x" + acc.nonce.toString(16),
            codeHash: "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
            storageHash: mp.merkleStateRoot,
            accountProof: mp.proof.siblings,
            storageProof: [],
            merkleProofPayload: mp.proof,
          };
          break;
        }
        case "eth_call": result = "0x"; break;
        case "eth_sendRawTransaction": {
          const raw = params[0];
          const txObj = typeof raw === "string" && raw.startsWith("0x") ? JSON.parse(Buffer.from(raw.slice(2), "hex").toString("utf8")) : raw;
          const acc = this.accounts.get(String(txObj.from || "").toLowerCase());
          if (!acc || (!acc.pqcPublicKeyHash && !txObj.bindPQCPublicKeyHash)) throw new Error("PQC_REQUIRED: JSON tx rejected for unbound account");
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
