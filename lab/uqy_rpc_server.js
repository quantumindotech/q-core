const http = require("http");
const fs = require("fs");
const path = require("path");
const { UQYNodeLab } = require("./uqy_node_lab");
const node = new UQYNodeLab();
const statePath = path.join(__dirname, "../data/uqy_state.json");
try {
  if (fs.existsSync(statePath)) {
    const d = JSON.parse(fs.readFileSync(statePath, "utf8"));
    node.accounts = new Map(d.accounts.map(([a,v]) => [a,{balance:BigInt(v.balance),nonce:BigInt(v.nonce),pqcPublicKeyHash:v.pqcPublicKeyHash||null}]));
    node.blocks = d.blocks.map(b => ({...b,number:BigInt(b.number),timestamp:BigInt(b.timestamp)}));
    console.log("State dimuat, block", node.blocks.length - 1);
  }
} catch (e) { console.error("STATE_LOAD_FAILED", e.message); process.exit(1); }
function saveState() {
  fs.mkdirSync(path.dirname(statePath), {recursive:true});
  const d = {accounts:Array.from(node.accounts.entries()).map(([a,v])=>[a,{balance:v.balance.toString(),nonce:v.nonce.toString(),pqcPublicKeyHash:v.pqcPublicKeyHash}]),blocks:node.blocks.map(b=>({...b,number:b.number.toString(),timestamp:b.timestamp.toString()}))};
  fs.writeFileSync(statePath + ".tmp", JSON.stringify(d,null,2));
  fs.renameSync(statePath + ".tmp", statePath);
}
const server = http.createServer((req,res) => {
  let body = "";
  req.on("data", c => body += c);
  req.on("end", () => {
    try {
      const rpc = JSON.parse(body || "{}");
      const out = node.handleRpcRequest(rpc);
      if (rpc.method === "eth_sendRawTransaction" && out.result) saveState();
      res.writeHead(200, {"Content-Type":"application/json"});
      res.end(JSON.stringify(out));
    } catch (e) {
      res.writeHead(200, {"Content-Type":"application/json"});
      res.end(JSON.stringify({jsonrpc:"2.0",id:null,error:{code:-32603,message:String(e.message)}}));
    }
  });
});
server.listen(8545, "127.0.0.1", () => console.log("UQY Lab RPC jalan di http://127.0.0.1:8545"));
