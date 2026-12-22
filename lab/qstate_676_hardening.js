const assert = require("assert");
const crypto = require("crypto");

class QSTATEConsensusSim {
  constructor(totalValidators) {
    this.N = totalValidators;
    this.fMax = Math.floor((this.N - 1) / 3);
    this.quorumTarget = Math.ceil(this.N * 0.67);
    this.validators = new Map();
    this.slashed = new Set();

    for (let i = 0; i < this.N; i++) {
      const region = i % 3 === 0 ? "APAC" : (i % 3 === 1 ? "UAE" : "USA");
      this.validators.set(`VAL-${i}`, { id: `VAL-${i}`, region, active: true });
    }
  }

  verifyQuorumIntersection() {
    const minOverlap = (2 * this.quorumTarget) - this.N;
    return {
      N: this.N,
      fMax: this.fMax,
      quorumTarget: this.quorumTarget,
      minOverlap,
      safeAgainstSplit: minOverlap > this.fMax,
    };
  }

  runRound(height, votes, onlineRegions = ["APAC", "UAE", "USA"]) {
    const seenVotes = new Map();
    const tally = new Map();

    for (const v of votes) {
      const val = this.validators.get(v.validatorId);
      if (!val || !val.active || this.slashed.has(v.validatorId)) continue;
      if (!onlineRegions.includes(val.region)) continue;

      if (seenVotes.has(v.validatorId)) {
        const prevHash = seenVotes.get(v.validatorId);
        if (prevHash !== v.blockHash) {
          this.slashed.add(v.validatorId);
          val.active = false;
          tally.set(prevHash, (tally.get(prevHash) || 1) - 1);
          continue;
        }
      } else {
        seenVotes.set(v.validatorId, v.blockHash);
        tally.set(v.blockHash, (tally.get(v.blockHash) || 0) + 1);
      }
    }

    let finalizedHash = null;
    let highestVotes = 0;
    for (const [bHash, count] of tally.entries()) {
      if (count > highestVotes) highestVotes = count;
      if (count >= this.quorumTarget) finalizedHash = bHash;
    }

    return {
      height,
      finalized: finalizedHash !== null,
      finalizedHash,
      highestVotes,
      quorumRequired: this.quorumTarget,
      slashedCount: this.slashed.size,
    };
  }
}

console.log("=== QSTATE 676 VALIDATOR SIMULATION HARDENING (OFFLINE LAB) ===");

const sizes = new Array(4, 7, 10, 676);
for (const size of sizes) {
  const sim = new QSTATEConsensusSim(size);
  const q = sim.verifyQuorumIntersection();
  assert.strictEqual(q.safeAgainstSplit, true);
  console.log(`✅ [N=${q.N}] f_max=${q.fMax} | Quorum(67%)=${q.quorumTarget} | MinOverlap=${q.minOverlap}`);
}

const sim676 = new QSTATEConsensusSim(676);
const blockA = "0x" + crypto.createHash("sha256").update("BLOCK_1_VALID").digest("hex");
const blockB = "0x" + crypto.createHash("sha256").update("BLOCK_1_FORK").digest("hex");

const votesR1 = [];
for (let i = 0; i < 460; i++) votesR1.push({ validatorId: `VAL-${i}`, blockHash: blockA });
for (let i = 0; i < 5; i++) votesR1.push({ validatorId: `VAL-${i}`, blockHash: blockB });

const r1 = sim676.runRound(1, votesR1);
assert.strictEqual(r1.finalized, true);
assert.strictEqual(r1.finalizedHash, blockA);
assert.strictEqual(r1.highestVotes, 455);
assert.strictEqual(r1.slashedCount, 5);
console.log("✅ [PASS EQUIVOCATION] 5 validator ganda di-slash; 455 suara sah capai kuorum 453");

const votesPart = [];
for (let i = 0; i < 676; i++) votesPart.push({ validatorId: `VAL-${i}`, blockHash: blockA });

const rPart = sim676.runRound(2, votesPart, ["APAC"]);
assert.strictEqual(rPart.finalized, false);
console.log(`✅ [PASS PARTITION] APAC terisolasi (${rPart.highestVotes}/${rPart.quorumRequired} suara), berhenti aman (no fork)`);

const rHeal = sim676.runRound(2, votesPart, ["APAC", "UAE", "USA"]);
assert.strictEqual(rHeal.finalized, true);
assert.strictEqual(rHeal.finalizedHash, blockA);
console.log(`✅ [PASS RECOVERY] APAC+UAE+USA pulih (${rHeal.highestVotes}/${rHeal.quorumRequired} suara), finalitas aktif`);
