const crypto = require("crypto");
const DOMAIN_TAG = "Q-CORE-WOTS-SHA256-V1";

function sha256Domain(domain, hexData) {
  const clean = hexData.startsWith("0x") ? hexData.slice(2) : hexData;
  const h = crypto.createHash("sha256");
  h.update(Buffer.from(domain, "utf8"));
  h.update(Buffer.from(clean, "hex"));
  return "0x" + h.digest("hex");
}

function hashChain(startHex, steps, chainIndex) {
  let cur = startHex;
  for (let s = 0; s < steps; s++) {
    const tag = `${DOMAIN_TAG}:C:${chainIndex}:S:${s}`;
    cur = sha256Domain(tag, cur);
  }
  return cur;
}

function derivePublicKeyFromSecrets(secrets) {
  if (!Array.isArray(secrets) || secrets.length !== 67) {
    throw new Error("WOTS_INVALID_SECRET_LENGTH");
  }
  const pubChunks = secrets.map((sec, idx) => hashChain(sec, 15, idx));
  const joined = pubChunks.map(x => x.slice(2)).join("");
  const root = sha256Domain(`${DOMAIN_TAG}:PUBROOT`, joined);
  return { pubChunks, root };
}

function signWOTS(msgHashHex, secrets) {
  const clean = msgHashHex.startsWith("0x") ? msgHashHex.slice(2) : msgHashHex;
  const msgBigInt = BigInt("0x" + clean);
  const sig = [];
  let checksum = 0;

  for (let i = 0; i < 64; i++) {
    const shift = BigInt(252 - i * 4);
    const nibble = Number((msgBigInt >> shift) & 0x0Fn);
    checksum += (15 - nibble);
    sig.push(hashChain(secrets[i], nibble, i));
  }
  for (let i = 0; i < 3; i++) {
    const cNibble = (checksum >> (8 - i * 4)) & 0x0F;
    sig.push(hashChain(secrets[64 + i], cNibble, 64 + i));
  }
  return sig;
}

function verifyWOTS(msgHashHex, sigArr, expectedRoot) {
  if (!Array.isArray(sigArr) || sigArr.length !== 67) return false;
  const clean = msgHashHex.startsWith("0x") ? msgHashHex.slice(2) : msgHashHex;
  const msgBigInt = BigInt("0x" + clean);
  const pubs = [];
  let checksum = 0;

  for (let i = 0; i < 64; i++) {
    const shift = BigInt(252 - i * 4);
    const nibble = Number((msgBigInt >> shift) & 0x0Fn);
    checksum += (15 - nibble);
    // Remaining steps start from 'nibble' up to 14!
    let cur = sigArr[i];
    for (let s = nibble; s < 15; s++) {
      cur = sha256Domain(`${DOMAIN_TAG}:C:${i}:S:${s}`, cur);
    }
    pubs.push(cur);
  }
  for (let i = 0; i < 3; i++) {
    const cNibble = (checksum >> (8 - i * 4)) & 0x0F;
    let cur = sigArr[64 + i];
    for (let s = cNibble; s < 15; s++) {
      cur = sha256Domain(`${DOMAIN_TAG}:C:${64 + i}:S:${s}`, cur);
    }
    pubs.push(cur);
  }

  const joined = pubs.map(x => x.slice(2)).join("");
  const root = sha256Domain(`${DOMAIN_TAG}:PUBROOT`, joined);
  return root === expectedRoot;
}

module.exports = { DOMAIN_TAG, derivePublicKeyFromSecrets, signWOTS, verifyWOTS };
