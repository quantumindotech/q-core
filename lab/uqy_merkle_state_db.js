const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const DEPTH = 256;

function sha256Buf(buf) {
  return crypto.createHash("sha256").update(buf).digest();
}

function keyToPathBits(keyStr) {
  const h = sha256Buf(Buffer.from(String(keyStr), "utf8"));
  const bits = new Array(DEPTH);
  for (let i = 0; i < 32; i++) {
    const byte = h[i];
    for (let b = 0; b < 8; b++) {
      bits[i * 8 + b] = (byte >> (7 - b)) & 1;
    }
  }
  return bits;
}

// Precompute empty subtree hashes from leaf (level 256) up to root (level 0)
const ZERO_HASHES = new Array(DEPTH + 1);
ZERO_HASHES[DEPTH] = sha256Buf(Buffer.from("Q-CORE-SMT-EMPTY-LEAF-V1", "utf8"));
for (let lvl = DEPTH - 1; lvl >= 0; lvl--) {
  ZERO_HASHES[lvl] = sha256Buf(Buffer.concat([Buffer.from([0x01]), ZERO_HASHES[lvl + 1], ZERO_HASHES[lvl + 1]]));
}

class SparseMerkleStateDB {
  constructor(walPath = null) {
    this.leaves = new Map(); // keyStr -> valueStr
    this.walPath = walPath;
    if (walPath && fs.existsSync(walPath)) {
      this._recoverFromWal();
    }
  }

  _leafHash(keyStr, valStr) {
    if (valStr === null || valStr === undefined) return ZERO_HASHES[DEPTH];
    return sha256Buf(Buffer.concat([
      Buffer.from([0x00]),
      sha256Buf(Buffer.from(String(keyStr), "utf8")),
      sha256Buf(Buffer.from(String(valStr), "utf8")),
    ]));
  }

  get(keyStr) {
    return this.leaves.has(keyStr) ? this.leaves.get(keyStr) : null;
  }

  set(keyStr, valStr) {
    if (valStr === null || valStr === undefined) {
      this.leaves.delete(keyStr);
    } else {
      this.leaves.set(keyStr, String(valStr));
    }
    if (this.walPath) {
      fs.mkdirSync(path.dirname(this.walPath), { recursive: true });
      fs.appendFileSync(this.walPath, JSON.stringify([keyStr, valStr === undefined ? null : String(valStr)]) + "\n");
    }
  }

  _recoverFromWal() {
    const lines = fs.readFileSync(this.walPath, "utf8").split("\n").filter(Boolean);
    for (const ln of lines) {
      const [k, v] = JSON.parse(ln);
      if (v === null) this.leaves.delete(k);
      else this.leaves.set(k, v);
    }
  }

  _computeSubtree(entries, level) {
    if (entries.length === 0) return ZERO_HASHES[level];
    if (level === DEPTH) {
      const [k, v] = entries[0];
      return this._leafHash(k, v);
    }
    const left = [];
    const right = [];
    for (const item of entries) {
      if (item[2][level] === 0) left.push(item);
      else right.push(item);
    }
    const lHash = this._computeSubtree(left, level + 1);
    const rHash = this._computeSubtree(right, level + 1);
    return sha256Buf(Buffer.concat([Buffer.from([0x01]), lHash, rHash]));
  }

  computeRoot() {
    const entries = [];
    for (const [k, v] of this.leaves.entries()) {
      entries.push([k, v, keyToPathBits(k)]);
    }
    return "0x" + this._computeSubtree(entries, 0).toString("hex");
  }

  generateProof(targetKey) {
    const targetBits = keyToPathBits(targetKey);
    const all = [];
    for (const [k, v] of this.leaves.entries()) {
      all.push([k, v, keyToPathBits(k)]);
    }

    const siblings = new Array(DEPTH);
    let current = all;
    for (let lvl = 0; lvl < DEPTH; lvl++) {
      const left = [];
      const right = [];
      for (const item of current) {
        if (item[2][lvl] === 0) left.push(item);
        else right.push(item);
      }
      if (targetBits[lvl] === 0) {
        siblings[lvl] = "0x" + this._computeSubtree(right, lvl + 1).toString("hex");
        current = left;
      } else {
        siblings[lvl] = "0x" + this._computeSubtree(left, lvl + 1).toString("hex");
        current = right;
      }
    }

    return {
      key: targetKey,
      value: this.get(targetKey),
      siblings, // top-down (level 0 .. 255)
    };
  }

  static verifyProof(rootHex, proof) {
    if (!proof || !Array.isArray(proof.siblings) || proof.siblings.length !== DEPTH) return false;
    const bits = keyToPathBits(proof.key);
    let cur = proof.value === null || proof.value === undefined
      ? ZERO_HASHES[DEPTH]
      : sha256Buf(Buffer.concat([
          Buffer.from([0x00]),
          sha256Buf(Buffer.from(String(proof.key), "utf8")),
          sha256Buf(Buffer.from(String(proof.value), "utf8")),
        ]));

    for (let lvl = DEPTH - 1; lvl >= 0; lvl--) {
      const sibHex = proof.siblings[lvl];
      if (typeof sibHex !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(sibHex)) return false;
      const sib = Buffer.from(sibHex.slice(2), "hex");
      cur = bits[lvl] === 0
        ? sha256Buf(Buffer.concat([Buffer.from([0x01]), cur, sib]))
        : sha256Buf(Buffer.concat([Buffer.from([0x01]), sib, cur]));
    }

    return ("0x" + cur.toString("hex")).toLowerCase() === String(rootHex).toLowerCase();
  }
}

module.exports = { SparseMerkleStateDB, DEPTH };
