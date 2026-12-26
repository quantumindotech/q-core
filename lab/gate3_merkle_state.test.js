const assert = require("assert");
const fs = require("fs");
const { SparseMerkleStateDB } = require("./uqy_merkle_state_db");

function run() {
  console.log("=== GATE 3: UJI SPARSE MERKLE STATE DB & LIGHT-CLIENT PROOF ===");

  // 1. Determinisme urutan penyisipan (200 akun UTY & QMC6)
  const db1 = new SparseMerkleStateDB();
  const db2 = new SparseMerkleStateDB();
  const pairs = [];
  for (let i = 0; i < 200; i++) {
    const addr = "0x" + (i + 1).toString(16).padStart(40, "0");
    pairs.push([`uty:${addr}`, JSON.stringify({ balance: (BigInt(i + 1) * 100_00000000n).toString(), nonce: i })]);
    pairs.push([`qmc6:${addr}:0`, (BigInt(i + 1) * 250_00000000n).toString()]);
  }

  for (const [k, v] of pairs) db1.set(k, v);
  for (let i = pairs.length - 1; i >= 0; i--) db2.set(pairs[i][0], pairs[i][1]);

  const root1 = db1.computeRoot();
  const root2 = db2.computeRoot();
  assert.strictEqual(root1, root2, "Merkle root harus deterministik tanpa bergantung urutan insert");
  console.log("✅ [PASS 1/4] Determinisme SMT-256 pada 400 leaf UTY & QMC6 terverifikasi:", root1.slice(0, 18) + "...");

  // 2. Pembuktian Light-Client (Inklusi & Non-Inklusi)
  const targetKey = "qmc6:0x0000000000000000000000000000000000000001:0";
  const proofValid = db1.generateProof(targetKey);
  assert.strictEqual(SparseMerkleStateDB.verifyProof(root1, proofValid), true);

  const nonMemberProof = db1.generateProof("qmc6:0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef:0");
  assert.strictEqual(nonMemberProof.value, null);
  assert.strictEqual(SparseMerkleStateDB.verifyProof(root1, nonMemberProof), true);
  console.log("✅ [PASS 2/4] Light-client Merkle proof (inklusi & non-inklusi) terverifikasi valid");

  // 3. Tolak pemalsuan nilai saldo walau hanya 1 unit terkecil (0.00000001 QMC)
  const forgedProof = { ...proofValid, value: "25000000001" };
  assert.strictEqual(SparseMerkleStateDB.verifyProof(root1, forgedProof), false);
  console.log("✅ [PASS 3/4] Pemalsuan bukti saldo 1 unit terkecil ditolak oleh Light-Client Verifier");

  // 4. Write-Ahead Log (WAL) Incremental Append-Only & Crash Recovery
  const walFile = "/tmp/uqy_smt_gate3.wal";
  fs.rmSync(walFile, { force: true });
  try {
    const dbWal = new SparseMerkleStateDB(walFile);
    for (let i = 0; i < 50; i++) {
      dbWal.set(`kopi:desa_${i}`, (1000_00000000n + BigInt(i)).toString());
    }
    const expectedRoot = dbWal.computeRoot();

    // Simulasi crash & pemulihan dari WAL
    const recoveredDb = new SparseMerkleStateDB(walFile);
    assert.strictEqual(recoveredDb.computeRoot(), expectedRoot);
    assert.strictEqual(recoveredDb.get("kopi:desa_49"), "100000000049");
    console.log("✅ [PASS 4/4] Incremental Append-Only WAL & crash recovery pulih 100% identik");
  } finally {
    fs.rmSync(walFile, { force: true });
  }

  console.log("----------------------------------------------------");
  console.log("🎉 GATE 3 (SPARSE MERKLE STATE DB & PROOF): 4/4 LULUS SEMPURNA!");
  console.log("----------------------------------------------------");
}

run();
