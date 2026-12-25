const http = require("http");
const fs = require("fs");
const path = require("path");
const { UQYNodeLab } = require("./uqy_node_lab");
const { NativeQMC6Engine, ASSET_REGISTRY } = require("./qmc6_native_module");
const GENESIS_GOV = "0x5E2839A02B9031180C3DE7C376Fe96118DB6d71E";
const { parseEthTx, keccak256 } = require("./eth_tx");
const node = new UQYNodeLab();
const qmc6 = new NativeQMC6Engine(GENESIS_GOV);
for (let id = 1; id <= 5; id++) {
  qmc6.mintNativeUtility(GENESIS_GOV, GENESIS_GOV, id, 10_000_00000000n);
}
const PORT = Number(process.env.PORT || 8545);
const PEER = process.env.PEER || "";
const PEERS = (process.env.PEERS || process.env.PEER || "").split(",").map(x=>x.trim()).filter(Boolean);
const NAME = process.env.NAME || ("node-" + PORT);
const statePath = process.env.STATE || path.join(__dirname, "../data/uqy_state.json");
try {
  if (fs.existsSync(statePath)) {
    const d = JSON.parse(fs.readFileSync(statePath, "utf8"));
    node.accounts = new Map(d.accounts.map(([a,v]) => [a,{balance:BigInt(v.balance),nonce:BigInt(v.nonce),pqcPublicKeyHash:v.pqcPublicKeyHash||null}]));
    node.blocks = d.blocks.map(b => ({...b,number:BigInt(b.number),timestamp:BigInt(b.timestamp)}));
    if (d.qmc6) {
      qmc6.balances = new Map(d.qmc6.balances.map(([k, v]) => [k, BigInt(v)]));
      qmc6.lockedUtilityReserve = new Map(d.qmc6.lockedUtilityReserve.map(([k, v]) => [Number(k), BigInt(v)]));
      qmc6.totalBackedQMCSupply = BigInt(d.qmc6.totalBackedQMCSupply || "0");
      qmc6.pillar6CultureReserve = new Map((d.qmc6.pillar6CultureReserve || []).map(([k, v]) => [Number(k), BigInt(v)]));
      qmc6.pillar9TreasuryReserve = new Map((d.qmc6.pillar9TreasuryReserve || []).map(([k, v]) => [Number(k), BigInt(v)]));
      qmc6.totalMatoPoints = BigInt(d.qmc6.totalMatoPoints || "0");
    }
    console.log(NAME, "state dimuat, block", node.blocks.length - 1);
  }
} catch (e) { console.error("STATE_LOAD_FAILED", e.message); process.exit(1); }
function saveState() {
  fs.mkdirSync(path.dirname(statePath), {recursive:true});
  const d = {
    accounts: Array.from(node.accounts.entries()).map(([a,v]) => [a, {balance:v.balance.toString(), nonce:v.nonce.toString(), pqcPublicKeyHash:v.pqcPublicKeyHash}]),
    blocks: node.blocks.map(b => ({...b, number:b.number.toString(), timestamp:b.timestamp.toString()})),
    qmc6: {
      balances: Array.from(qmc6.balances.entries()).map(([k, v]) => [k, v.toString()]),
      lockedUtilityReserve: Array.from(qmc6.lockedUtilityReserve.entries()).map(([k, v]) => [k, v.toString()]),
      totalBackedQMCSupply: qmc6.totalBackedQMCSupply.toString(),
      pillar6CultureReserve: Array.from(qmc6.pillar6CultureReserve.entries()).map(([k, v]) => [k, v.toString()]),
      pillar9TreasuryReserve: Array.from(qmc6.pillar9TreasuryReserve.entries()).map(([k, v]) => [k, v.toString()]),
      totalMatoPoints: qmc6.totalMatoPoints.toString(),
    }
  };
  fs.writeFileSync(statePath + ".tmp", JSON.stringify(d,null,2));
  fs.renameSync(statePath + ".tmp", statePath);
}

function hex(n) { return "0x" + BigInt(n).toString(16); }
function findTx(hash) {
  for (const b of node.blocks) {
    const i = b.transactions.findIndex(t => t.hash === hash);
    if (i >= 0) return {tx: b.transactions[i], block: b, index: i};
  }
  return null;
}
function extraMethod(rpc) {
  const params = rpc.params || [];
  switch (rpc.method) {
    case "eth_getCode": return "0x";
    case "eth_feeHistory": return {oldestBlock: "0x0", baseFeePerGas: ["0x0","0x0"], gasUsedRatio: [0]};
    case "eth_getBlockByHash": {
      const b = node.blocks.find(x => x.hash === params[0]);
      if (!b) return null;
      return {number: hex(b.number), hash: b.hash, parentHash: b.parentHash, stateRoot: b.stateRoot, timestamp: hex(b.timestamp), transactions: b.transactions.map(t => t.hash), miner: "0x0000000000000000000000000000000000000000", gasUsed: "0x5208", gasLimit: "0x1c9c380", difficulty: "0x0", extraData: "0x"};
    }
    case "eth_gasPrice": return "0x0";
    case "eth_getBalance": return hex(node.getAccount(params[0]).balance * 10000000000n);
    case "eth_estimateGas": return "0x5208";
    case "eth_getBlockByNumber": {
      const n = params[0] === "latest" ? node.blocks.length - 1 : Number(BigInt(params[0]));
      const b = node.blocks[n];
      if (!b) return null;
      return {number: hex(b.number), hash: b.hash, parentHash: b.parentHash, stateRoot: b.stateRoot, timestamp: hex(b.timestamp), transactions: params[1] ? b.transactions.map(t => t.hash) : b.transactions.map(t => t.hash), miner: "0x0000000000000000000000000000000000000000", gasUsed: "0x5208", gasLimit: "0x1c9c380", difficulty: "0x0", extraData: "0x"};
    }
    case "eth_getTransactionByHash": {
      const f = findTx(params[0]);
      if (!f) return null;
      return {hash: f.tx.hash, blockHash: f.block.hash, blockNumber: hex(f.block.number), transactionIndex: hex(f.index), from: f.tx.from, to: f.tx.to, value: hex(BigInt(f.tx.value) * 10000000000n), nonce: hex(f.tx.nonce), gas: "0x5208", gasPrice: "0x0", input: "0x", chainId: hex(f.tx.chainId)};
    }
    case "eth_getTransactionReceipt": {
      const f = findTx(params[0]);
      if (!f) return null;
      return {transactionHash: f.tx.hash, transactionIndex: hex(f.index), blockHash: f.block.hash, blockNumber: hex(f.block.number), from: f.tx.from, to: f.tx.to, cumulativeGasUsed: "0x5208", gasUsed: "0x5208", contractAddress: null, logs: [], logsBloom: "0x" + "0".repeat(512), status: "0x1", effectiveGasPrice: "0x0"};
    }
  }
  return undefined;
}
const server = http.createServer((req,res) => {
  let body = "";
  req.on("data", c => body += c);
  req.on("end", () => {
    try {
      const rpc = JSON.parse(body || "{}"); console.log("RPC_IN", Array.isArray(rpc)?rpc.map(r=>r.method):rpc.method);
      if (rpc.method === "eth_sendRawTransaction") {
        const raw = rpc.params[0];
        const txt = Buffer.from(raw.slice(2), "hex").toString("utf8");
        if (!txt.startsWith("{")) {
          try {
            const t = parseEthTx(raw); console.log('ETH_TX', raw, JSON.stringify(t,(k,v)=>typeof v==='bigint'?v.toString():v));
            const SCALE = 10000000000n;
            const fee = t.gasPrice * 21000n / SCALE;
            const senderAcc = node.getAccount(t.from);
            if (senderAcc && senderAcc.pqcPublicKeyHash) throw new Error("PQC_BOUND_ACCOUNT_REQUIRES_WOTS");
            const txObj = {chainId:t.chainId, from:t.from, to:t.to, nonce:t.nonce.toString(), value:(t.value / SCALE).toString(), fee:fee.toString()};
            node.processTransaction(txObj);
            const ethHash = "0x" + keccak256(Buffer.from(raw.slice(2), "hex")).toString("hex");
            node.blocks[node.blocks.length-1].transactions[0].hash = ethHash; node.blocks[node.blocks.length-1].transactions[0].raw = raw;
              for (const P of PEERS) fetch(P, {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({jsonrpc:"2.0", id:1, method:"uqy_gossipTx", params:[raw, ethHash]})}).then(r=>r.text()).then(t=>console.log("GOSSIP->", P, t)).catch(e=>console.log("GOSSIP_FAILED", e.message));
            saveState();
            res.writeHead(200, {"Content-Type":"application/json"});
            return res.end(JSON.stringify({jsonrpc:"2.0", id:rpc.id, result:ethHash}));
          } catch (e) {
            res.writeHead(200, {"Content-Type":"application/json"});
            return res.end(JSON.stringify({jsonrpc:"2.0", id:rpc.id, error:{code:-32000, message:String(e.message)}}));
          }
        }
      }
      if (rpc.method === "uqy_getBlocks") {
        const MAX_BLOCK_BATCH = 50;
        const params = rpc.params || [];
        const from = Number(params[0]);
        const to = Number(params[1]);
        if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from) {
          throw new Error("INVALID_BLOCK_RANGE: Expected integer 0 <= from <= to");
        }
        if ((to - from + 1) > MAX_BLOCK_BATCH) {
          throw new Error(`BLOCK_RANGE_EXCEEDED: Max ${MAX_BLOCK_BATCH} blocks per request`);
        }
        const out = node.blocks.slice(from, to + 1).map(b => ({
          number: Number(b.number),
          parentHash: b.parentHash,
          hash: b.hash,
          stateRoot: b.stateRoot,
          timestamp: b.timestamp.toString(),
          transactions: b.transactions,
        }));
        res.writeHead(200, {"Content-Type":"application/json"});
        return res.end(JSON.stringify({jsonrpc:"2.0", id:rpc.id, result:out}));
      }
      if (rpc.method === "uqy_gossipTx") {

        const [raw, ethHash] = rpc.params;
        if (typeof raw !== "string" || !raw.startsWith("0x")) throw new Error("GOSSIP_REJECTED: raw signed tx required");
        const t = parseEthTx(raw);
        const computed = "0x" + keccak256(Buffer.from(raw.slice(2), "hex")).toString("hex");
        if (computed !== ethHash) throw new Error("GOSSIP_REJECTED: hash mismatch");
        const SCALE = 10000000000n;
        const senderAcc = node.getAccount(t.from);
        if (senderAcc && senderAcc.pqcPublicKeyHash) throw new Error("GOSSIP_REJECTED: PQC_BOUND_ACCOUNT_REQUIRES_WOTS");
        const txObj = {chainId:t.chainId, from:t.from, to:t.to, nonce:t.nonce.toString(), value:(t.value / SCALE).toString(), fee:(t.gasPrice * 21000n / SCALE).toString()};

        if (findTx(ethHash)) { res.writeHead(200, {"Content-Type":"application/json"}); return res.end(JSON.stringify({jsonrpc:"2.0", id:rpc.id, result:"duplicate"})); }

        node.processTransaction(txObj);

        node.blocks[node.blocks.length-1].transactions[0].hash = ethHash; node.blocks[node.blocks.length-1].transactions[0].raw = raw;

        saveState();

        console.log(NAME, "SYNC block", node.blocks.length - 1, node.blocks[node.blocks.length-1].hash, node.blocks[node.blocks.length-1].stateRoot);

        res.writeHead(200, {"Content-Type":"application/json"});

        return res.end(JSON.stringify({jsonrpc:"2.0", id:rpc.id, result:"synced"}));

      }

      if (rpc.method && rpc.method.startsWith("qmc6_")) {
        const p = rpc.params || [];
        let resData;
        if (rpc.method === "qmc6_getBalances") {
          const addr = p[0] || GENESIS_GOV;
          resData = {};
          for (let i = 0; i <= 5; i++) resData[ASSET_REGISTRY[i].ticker] = qmc6.getBalance(addr, i).toString();
        } else if (rpc.method === "qmc6_convertToQMC") {
          const { account, utilityId, amount } = p[0];
          qmc6.convergeToZeroPoint(account, utilityId, BigInt(amount));
          saveState();
          resData = { status: "CONVERTED_1_TO_1", qmcBalance: qmc6.getBalance(account, 0).toString(), lockedReserve: qmc6.getLockedReserve(utilityId).toString() };
        } else if (rpc.method === "qmc6_redeemFromQMC") {
          const { account, targetUtilityId, amount } = p[0];
          qmc6.redeemFromZeroPoint(account, targetUtilityId, BigInt(amount));
          saveState();
          resData = { status: "REDEEMED_1_TO_1", remainingQMC: qmc6.getBalance(account, 0).toString(), utilityBalance: qmc6.getBalance(account, targetUtilityId).toString() };
        } else if (rpc.method === "qmc6_settleUtility") {
          const { payer, merchant, utilityId, grossAmount } = p[0];
          const tx = qmc6.settleUtilityPayment(payer, merchant, utilityId, BigInt(grossAmount));
          saveState();
          resData = { utilityId: tx.utilityId, merchantNet: tx.merchantNet.toString(), totalFee: tx.totalFee.toString() };
        } else if (rpc.method === "qmc6_verifySolvency") {
          const reserves = {};
          for (let i = 1; i <= 5; i++) reserves[ASSET_REGISTRY[i].ticker] = qmc6.getLockedReserve(i).toString();
          resData = { totalBackedQMCSupply: qmc6.totalBackedQMCSupply.toString(), lockedReserves: reserves };
        } else {
          throw new Error("UNKNOWN_QMC6_METHOD");
        }
        res.writeHead(200, {"Content-Type":"application/json"});
        return res.end(JSON.stringify({jsonrpc:"2.0", id:rpc.id, result:resData}));
      }

      const ex = extraMethod(rpc);
      const out = ex !== undefined ? {jsonrpc:"2.0", id: rpc.id, result: ex} : node.handleRpcRequest(rpc);
      if (rpc.method === "eth_sendRawTransaction" && out.result) saveState();
      res.writeHead(200, {"Content-Type":"application/json"});
      res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(200, {"Content-Type":"application/json"});
      res.end(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32603,message:String(e.message)}}));
    }
  });
});
async function rpcCall(url, method, params) {
  const r = await fetch(url, {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({jsonrpc:"2.0", id:1, method, params})});
  return (await r.json()).result;
}
async function catchUp() {
  const MAX_BATCH = 50;
  for (const P of PEERS) {
    const backupAccounts = node._snapshotAccounts();
    const backupBlocksLen = node.blocks.length;
    try {
      const peerTop = parseInt(await rpcCall(P, "eth_blockNumber", []), 16);
      const mine = node.blocks.length - 1;
      if (peerTop <= mine) continue;

      let cursor = mine + 1;
      let lastPeerBlock = null;
      while (cursor <= peerTop) {
        const endBatch = Math.min(cursor + MAX_BATCH - 1, peerTop);
        const blocks = await rpcCall(P, "uqy_getBlocks", [cursor, endBatch]);
        if (!Array.isArray(blocks) || blocks.length === 0) {
          throw new Error("CATCHUP_REJECTED: Empty block batch from peer");
        }
        for (const b of blocks) {
          lastPeerBlock = b;
          for (const t of b.transactions) {
            if (findTx(t.hash)) continue;
            if (t.raw) {
              const pt = parseEthTx(t.raw);
              const senderAcc = node.getAccount(pt.from);
              if (senderAcc && senderAcc.pqcPublicKeyHash) {
                throw new Error("CATCHUP_REJECTED: PQC_BOUND_ACCOUNT_REQUIRES_WOTS");
              }
              const computed = "0x" + keccak256(Buffer.from(t.raw.slice(2), "hex")).toString("hex");
              if (computed !== t.hash) throw new Error("CATCHUP_REJECTED: hash mismatch");
              const SCALE = 10000000000n;
              node.processTransaction({
                chainId: pt.chainId,
                from: pt.from,
                to: pt.to,
                nonce: pt.nonce.toString(),
                value: (pt.value / SCALE).toString(),
                fee: (pt.gasPrice * 21000n / SCALE).toString(),
              });
              node.blocks[node.blocks.length - 1].transactions[0].raw = t.raw;
            } else if (t.pqcSignature) {
              node.processTransaction({
                chainId: t.chainId,
                from: t.from,
                to: t.to,
                nonce: t.nonce,
                value: t.value,
                fee: t.fee,
                pqcSignature: t.pqcSignature,
                nextPQCPublicKeyHash: t.nextPQCPublicKeyHash,
              });
            } else {
              throw new Error("CATCHUP_REJECTED: unsigned legacy tx " + t.hash);
            }
            node.blocks[node.blocks.length - 1].transactions[0].hash = t.hash;
          }
          // Verify per-block stateRoot & hash parity against peer
          const localTip = node.blocks[node.blocks.length - 1];
          if (localTip.stateRoot !== b.stateRoot || localTip.hash !== b.hash) {
            throw new Error(`CATCHUP_STATE_MISMATCH at block ${b.number}: local ${localTip.stateRoot} != peer ${b.stateRoot}`);
          }
        }
        cursor = endBatch + 1;
      }

      saveState();
      const last = node.blocks[node.blocks.length - 1];
      console.log(NAME, "CATCHUP block", node.blocks.length - 1, last.hash, "MATCH");
      return;
    } catch (e) {
      // Atomic Rollback: restore exact pre-catchUp accounts & block chain
      node.accounts = backupAccounts;
      node.blocks.length = backupBlocksLen;
      console.log("CATCHUP_ROLLBACK", P, e.message);
    }
  }
}
server.listen(PORT, "127.0.0.1", () => { console.log(NAME, "UQY Lab RPC jalan di http://127.0.0.1:" + PORT, PEERS.length ? "peers " + PEERS.join(",") : ""); catchUp(); });
