const crypto = require("crypto");

class AuthenticatedP2PChannel {
  constructor(nodeId, networkSecret, maxClockSkewSec = 30) {
    this.nodeId = nodeId;
    this.key = crypto.createHash("sha256").update(`Q-CORE-P2P-NET:${networkSecret}`).digest();
    this.maxClockSkewSec = maxClockSkewSec;
    this.seenNonces = new Set();
  }

  sealMessage(payloadObj, nowSec = Math.floor(Date.now() / 1000)) {
    const iv = crypto.randomBytes(12);
    const packetId = crypto.randomBytes(16).toString("hex");
    const envelope = JSON.stringify({
      sender: this.nodeId,
      packetId,
      ts: Number(nowSec),
      payload: payloadObj,
    });
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const enc = Buffer.concat([cipher.update(envelope, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      v: 1,
      iv: iv.toString("hex"),
      tag: tag.toString("hex"),
      ct: enc.toString("hex"),
    };
  }

  openMessage(sealed, nowSec = Math.floor(Date.now() / 1000)) {
    if (!sealed || sealed.v !== 1 || !sealed.iv || !sealed.tag || !sealed.ct) {
      throw new Error("P2P_MALFORMED_ENVELOPE");
    }
    let plain;
    try {
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        this.key,
        Buffer.from(sealed.iv, "hex")
      );
      decipher.setAuthTag(Buffer.from(sealed.tag, "hex"));
      plain = Buffer.concat([
        decipher.update(Buffer.from(sealed.ct, "hex")),
        decipher.final(),
      ]).toString("utf8");
    } catch {
      throw new Error("P2P_AUTH_FAILED: Invalid MAC or network key");
    }

    const parsed = JSON.parse(plain);
    if (Math.abs(Number(nowSec) - Number(parsed.ts)) > this.maxClockSkewSec) {
      throw new Error("P2P_STALE_PACKET: Timestamp outside allowed window");
    }
    if (this.seenNonces.has(parsed.packetId)) {
      throw new Error("P2P_REPLAY_PACKET: Duplicate packetId");
    }
    this.seenNonces.add(parsed.packetId);
    return parsed;
  }
}

class IPRateLimiter {
  constructor(capacity = 20, refillPerSec = 20) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.buckets = new Map();
  }

  allow(ip, nowMs = Date.now()) {
    const key = String(ip || "unknown");
    let b = this.buckets.get(key);
    if (!b) {
      b = { tokens: this.capacity, lastMs: nowMs };
      this.buckets.set(key, b);
    }
    const elapsedSec = Math.max(0, (nowMs - b.lastMs) / 1000);
    b.tokens = Math.min(this.capacity, b.tokens + elapsedSec * this.refillPerSec);
    b.lastMs = nowMs;

    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  }
}

class PriorityMempool {
  constructor({ minFee = 1000n, maxPoolSize = 1000, maxPerSender = 4 } = {}) {
    this.minFee = BigInt(minFee);
    this.maxPoolSize = Number(maxPoolSize);
    this.maxPerSender = Number(maxPerSender);
    this.entries = new Map(); // txHash -> { tx, fee, sender, nonce, addedAt }
  }

  add(txHash, tx, nowMs = Date.now()) {
    if (this.entries.has(txHash)) throw new Error("MEMPOOL_DUPLICATE_TX");
    const fee = BigInt(tx.fee || 0n);
    if (fee < this.minFee) {
      throw new Error(`MEMPOOL_FEE_TOO_LOW: Fee ${fee} < minimum ${this.minFee}`);
    }

    const sender = String(tx.from || "").toLowerCase();
    let senderCount = 0;
    for (const item of this.entries.values()) {
      if (item.sender === sender) senderCount++;
    }
    if (senderCount >= this.maxPerSender) {
      throw new Error(`MEMPOOL_SENDER_CAP_EXCEEDED: Max ${this.maxPerSender} pending txs per account`);
    }

    if (this.entries.size >= this.maxPoolSize) {
      let lowestHash = null;
      let lowestFee = null;
      for (const [h, item] of this.entries.entries()) {
        if (lowestFee === null || item.fee < lowestFee) {
          lowestFee = item.fee;
          lowestHash = h;
        }
      }
      const requiredBump = (lowestFee * 110n) / 100n;
      if (fee < requiredBump) {
        throw new Error(`MEMPOOL_FULL_FEE_TOO_LOW: Needs >= ${requiredBump} to evict lowest`);
      }
      this.entries.delete(lowestHash);
    }

    this.entries.set(txHash, {
      tx,
      fee,
      sender,
      nonce: BigInt(tx.nonce || 0n),
      addedAt: nowMs,
    });
    return true;
  }

  popTopBatch(limit = 50) {
    const sorted = Array.from(this.entries.entries()).sort((a, b) => {
      if (b[1].fee !== a[1].fee) return b[1].fee > a[1].fee ? 1 : -1;
      if (a[1].nonce !== b[1].nonce) return a[1].nonce < b[1].nonce ? -1 : 1;
      return a[1].addedAt - b[1].addedAt;
    });
    const picked = sorted.slice(0, limit);
    for (const [h] of picked) this.entries.delete(h);
    return picked.map(([hash, item]) => ({ hash, ...item }));
  }

  size() {
    return this.entries.size;
  }
}

module.exports = { AuthenticatedP2PChannel, IPRateLimiter, PriorityMempool };
