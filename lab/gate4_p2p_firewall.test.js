const assert = require("assert");
const { AuthenticatedP2PChannel, IPRateLimiter, PriorityMempool } = require("./uqy_p2p_mempool_firewall");

function run() {
  console.log("=== GATE 4: UJI P2P TERAUTENTIKASI & MEMPOOL ANTI-SPAM FIREWALL ===");

  // 1. Enkripsi & autentikasi P2P AES-256-GCM + tolak kunci jaringan palsu & replay paket
  const peerA = new AuthenticatedP2PChannel("APAC-1", "Q-CORE-MAINNET-CLUSTER-KEY-2027");
  const peerB = new AuthenticatedP2PChannel("UAE-1", "Q-CORE-MAINNET-CLUSTER-KEY-2027");
  const rogue = new AuthenticatedP2PChannel("ROGUE", "WRONG-KEY");

  const now = 1766715600;
  const sealed = peerA.sealMessage({ type: "PROPOSAL", height: 10 }, now);
  const opened = peerB.openMessage(sealed, now + 2);
  assert.strictEqual(opened.sender, "APAC-1");
  assert.strictEqual(opened.payload.height, 10);

  assert.throws(() => rogue.openMessage(sealed, now + 2), /P2P_AUTH_FAILED/);
  assert.throws(() => peerB.openMessage(sealed, now + 3), /P2P_REPLAY_PACKET/);
  assert.throws(() => peerB.openMessage(peerA.sealMessage({ type: "OLD" }, now - 100), now), /P2P_STALE_PACKET/);
  console.log("✅ [PASS 1/4] Kanal P2P AES-256-GCM terautentikasi; kunci palsu, replay, & paket kadaluarsa ditolak");

  // 2. Per-IP Rate Limiter menahan banjir DDoS RPC/P2P
  const limiter = new IPRateLimiter(5, 5); // max 5 burst
  const t0 = 1000000;
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(limiter.allow("203.0.113.42", t0), true);
  }
  assert.strictEqual(limiter.allow("203.0.113.42", t0), false, "Request ke-6 pada detik yang sama harus diblokir");
  assert.strictEqual(limiter.allow("198.51.100.7", t0), true, "IP jujur lain tetap dilayani normal");
  console.log("✅ [PASS 2/4] Per-IP Token-Bucket Rate Limiter memblokir banjir DDoS tanpa mengganggu IP jujur");

  // 3. Mempool Anti-Spam: Tolak fee di bawah minimum & batasi spam per-akun (maxPerSender)
  const pool = new PriorityMempool({ minFee: 1000n, maxPoolSize: 3, maxPerSender: 2 });
  const spammer = "0x9999999999999999999999999999999999999999";
  assert.throws(() => pool.add("0xlow", { from: spammer, nonce: 0, fee: "500" }), /MEMPOOL_FEE_TOO_LOW/);

  pool.add("0xsp1", { from: spammer, nonce: 0, fee: "1000" }, 100);
  pool.add("0xsp2", { from: spammer, nonce: 1, fee: "1000" }, 101);
  assert.throws(() => pool.add("0xsp3", { from: spammer, nonce: 2, fee: "2000" }), /MEMPOOL_SENDER_CAP_EXCEEDED/);
  console.log("✅ [PASS 3/4] Mempool firewall menolak fee spam & membatasi kuota pending per akun");

  // 4. Priority Queue & Eviction saat mempool penuh (transaksi warga dengan fee >= 110% menggusur spam)
  const citizen1 = "0x1111111111111111111111111111111111111111";
  const citizen2 = "0x2222222222222222222222222222222222222222";
  pool.add("0xcit1", { from: citizen1, nonce: 0, fee: "1500" }, 102); // pool penuh (3/3)
  assert.throws(() => pool.add("0xcit_low", { from: citizen2, nonce: 0, fee: "1050" }, 103), /MEMPOOL_FULL_FEE_TOO_LOW/);
  pool.add("0xcit_high", { from: citizen2, nonce: 0, fee: "2500" }, 104); // menggusur 0xsp1 (1000)

  const batch = pool.popTopBatch(2);
  assert.strictEqual(batch[0].hash, "0xcit_high");
  assert.strictEqual(batch[1].hash, "0xcit1");
  console.log("✅ [PASS 4/4] Antrean prioritas gas & fee-bump eviction bekerja presisi saat mempool penuh");

  console.log("----------------------------------------------------");
  console.log("🎉 GATE 4 (P2P TRANSPORT & MEMPOOL FIREWALL): 4/4 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run();
