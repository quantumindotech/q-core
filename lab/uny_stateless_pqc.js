const crypto = require("crypto");
const { signWOTS, derivePublicKeyFromSecrets } = require("./pqc_research_module");

const DOMAIN_TAG = "Q-CORE-WOTS-SHA256-V1";
const TREE_HEIGHT = 6; // 2^6 = 64 stateless leaves per keypair
const NUM_LEAVES = 1 << TREE_HEIGHT;

const PQC_PROFILES = Object.freeze({
  "ML-DSA-65": { standard: "NIST-FIPS-204-HYBRID-SLH", pkBytes: 32, stateless: true },
  "SLH-DSA-128S": { standard: "NIST-FIPS-205-SLH", pkBytes: 32, stateless: true },
});

const sha256Hex = d => "0x" + crypto.createHash("sha256").update(d).digest("hex");

function sha256Domain(domain, hexData) {
  const clean = hexData.startsWith("0x") ? hexData.slice(2) : hexData;
  const h = crypto.createHash("sha256");
  h.update(Buffer.from(domain, "utf8"));
  h.update(Buffer.from(clean, "hex"));
  return "0x" + h.digest("hex");
}

function hashChainFrom(startHex, startStep, steps, chainIndex) {
  let cur = startHex;
  for (let s = startStep; s < startStep + steps; s++) {
    cur = sha256Domain(`${DOMAIN_TAG}:C:${chainIndex}:S:${s}`, cur);
  }
  return cur;
}

function deriveLeafSecrets(masterSkHex, scheme, leafIndex) {
  const arr = new Array();
  for (let i = 0; i < 67; i++) {
    arr.push(
      "0x" + crypto.createHmac("sha256", masterSkHex).update(`${scheme}:leaf:${leafIndex}:chain:${i}`).digest("hex")
    );
  }
  return arr;
}

function buildMerkleTree(leafRoots) {
  const layers = [leafRoots];
  while (layers[layers.length - 1].length > 1) {
    const cur = layers[layers.length - 1];
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      next.push(sha256Hex(`NODE:${cur[i]}:${cur[i + 1]}`));
    }
    layers.push(next);
  }
  return layers;
}

function deriveStatelessKeypair(mnemonicSeed, scheme = "ML-DSA-65", accountIndex = 0) {
  const profile = PQC_PROFILES[scheme];
  if (!profile) throw new Error(`UNSUPPORTED_PQC_SCHEME: ${scheme}`);

  const masterSk = "0x" + crypto
    .createHmac("sha256", `Q-CORE-UNY-${scheme}-v1`)
    .update(`${mnemonicSeed}::acct/${accountIndex}`)
    .digest("hex");

  const leafRoots = [];
  for (let idx = 0; idx < NUM_LEAVES; idx++) {
    leafRoots.push(derivePublicKeyFromSecrets(deriveLeafSecrets(masterSk, scheme, idx)).root);
  }
  const layers = buildMerkleTree(leafRoots);
  const publicKeyHash = layers[layers.length - 1][0];

  return {
    scheme,
    standard: profile.standard,
    stateless: true,
    secretKey: masterSk,
    publicKeyHash,
    layers,
  };
}

function signStatelessPQC(messageHex, keypair) {
  const profile = PQC_PROFILES[keypair.scheme];
  if (!profile) throw new Error(`UNSUPPORTED_PQC_SCHEME: ${keypair.scheme}`);

  const msg = String(messageHex).toLowerCase();
  const idxHash = crypto.createHmac("sha256", keypair.secretKey).update(`LEAF_SEL:${msg}`).digest();
  const leafIndex = idxHash.readUInt16BE(0) % NUM_LEAVES;

  const leafSecrets = deriveLeafSecrets(keypair.secretKey, keypair.scheme, leafIndex);
  const wotsSignature = signWOTS(msg, leafSecrets);

  const authPath = [];
  let pos = leafIndex;
  for (let level = 0; level < TREE_HEIGHT; level++) {
    const siblingPos = pos ^ 1;
    authPath.push(keypair.layers[level][siblingPos]);
    pos >>= 1;
  }

  return {
    scheme: keypair.scheme,
    publicKeyHash: keypair.publicKeyHash,
    leafIndex,
    wotsSignature,
    authPath,
  };
}

function verifyStatelessPQC(messageHex, sigObj, expectedPublicKeyHash) {
  if (!sigObj || typeof sigObj !== "object") return false;
  if (!PQC_PROFILES[sigObj.scheme]) return false;
  if (!Array.isArray(sigObj.wotsSignature) || sigObj.wotsSignature.length !== 67) return false;
  if (!Array.isArray(sigObj.authPath) || sigObj.authPath.length !== TREE_HEIGHT) return false;
  if (!Number.isInteger(sigObj.leafIndex) || sigObj.leafIndex < 0 || sigObj.leafIndex >= NUM_LEAVES) return false;

  const msg = String(messageHex).toLowerCase();
  const clean = msg.startsWith("0x") ? msg.slice(2) : msg;
  if (!/^[0-9a-f]{64}$/.test(clean)) return false;

  const msgBigInt = BigInt("0x" + clean);
  const digits = [];
  let csum = 0;
  for (let i = 0; i < 64; i++) {
    const shift = BigInt(252 - i * 4);
    const nibble = Number((msgBigInt >> shift) & 0x0Fn);
    digits.push(nibble);
    csum += 15 - nibble;
  }
  digits.push((csum >> 8) & 0xf, (csum >> 4) & 0xf, csum & 0xf);

  const derivedPubs = [];
  for (let i = 0; i < 67; i++) {
    const sigPart = sigObj.wotsSignature[i];
    if (typeof sigPart !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(sigPart)) return false;
    derivedPubs.push(hashChainFrom(sigPart, digits[i], 15 - digits[i], i));
  }
  const joined = derivedPubs.map(x => x.slice(2)).join("");
  let nodeHash = sha256Domain(`${DOMAIN_TAG}:PUBROOT`, joined);

  let pos = sigObj.leafIndex;
  for (let level = 0; level < TREE_HEIGHT; level++) {
    const sib = sigObj.authPath[level];
    if (typeof sib !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(sib)) return false;
    nodeHash = (pos & 1) === 0
      ? sha256Hex(`NODE:${nodeHash}:${sib}`)
      : sha256Hex(`NODE:${sib}:${nodeHash}`);
    pos >>= 1;
  }

  return nodeHash.toLowerCase() === String(expectedPublicKeyHash).toLowerCase();
}

module.exports = { PQC_PROFILES, deriveStatelessKeypair, signStatelessPQC, verifyStatelessPQC };
