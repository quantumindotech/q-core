const { spawnSync } = require("child_process");
const path = require("path");

const SUITES = [
  { id: "CYCLE-II-REG", name: "Cycle II Core & QMC6 Parity (12 assertions)", file: "regression_cycle2.test.js" },
  { id: "CYCLE-II-SEC", name: "UTY-UNY-UQY Security Consolidation (4 assertions)", file: "consolidation.test.js" },
  { id: "CYCLE-II-MIG", name: "QMC5 -> QMC6 Migration Invariance (5 assertions)", file: "qmc6_migration.test.js" },
  { id: "CYCLE-II-UNI", name: "Unified Signed UTY + QMC6 Chain (6 assertions)", file: "unified_qmc6_chain.test.js" },
  { id: "GATE-1-5-BFT", name: "Gate 1 & 5: Multi-Validator BFT + 100k Fuzzing (4 assertions)", file: "bft_fuzz_gate.test.js" },
  { id: "GATE-2-PQC",   name: "Gate 2: UNY Stateless PQC Merkle-SLH (4 assertions)", file: "gate2_stateless_pqc.test.js" },
  { id: "GATE-3-SMT",   name: "Gate 3: Sparse Merkle State DB & WAL (4 assertions)", file: "gate3_merkle_state.test.js" },
  { id: "GATE-3-RPC",   name: "Gate 3 RPC: Light-Client Merkle Proofs (3 assertions)", file: "gate3_rpc_proof.test.js" },
  { id: "GATE-4-P2P",   name: "Gate 4: AES-256-GCM P2P & Priority Mempool (4 assertions)", file: "gate4_p2p_firewall.test.js" },
  { id: "GATE-6-OCTO",  name: "Gate 6: OCTO-Sentinel Read-Only Audit (3 assertions)", file: "gate6_octo_audit.test.js" },
  { id: "INFRA-PORTAL", name: "3-Region Infra, UNY Wallet Signing & Runbook (3 assertions)", file: "gate_infra_portal.test.js" },
  { id: "GATE-L0-BRG",  name: "Gate L0-Bridge: QSE Cross-Chain Merkle Relay (4 assertions)", file: "gate_l0_bridge.test.js" },
  { id: "FIELD-SCHEMA", name: "Field Data CSV, Codebook & Offline Collector (4 assertions)", file: "gate_field_schema.test.js" },
  { id: "SPSS-ANALYZER", name: "SPSS Field Analyzer & Impact Report Generator (4 assertions)", file: "gate_spss_analyzer.test.js" },
  { id: "TESTNET-3REG", name: "3-Region (APAC/UAE/EU) Incentivized Testnet E2E (4 assertions)", file: "testnet_3region_e2e.test.js" },
];

console.log("========================================================================");
console.log("  Q-CORE / UTY-UNY-UQY / QMC6 — MASTER EXTERNAL AUDITOR VERIFICATION");
console.log("========================================================================");

let passed = 0;
const startAll = Date.now();

for (const s of SUITES) {
  const t0 = Date.now();
  const fullPath = path.join(__dirname, s.file);
  const res = spawnSync(process.execPath, [fullPath], { encoding: "utf8" });
  const ms = Date.now() - t0;

  if (res.status === 0) {
    passed++;
    console.log(`✅ [PASS] ${s.id.padEnd(13)} | ${s.name} (${ms} ms)`);
  } else {
    console.error(`❌ [FAIL] ${s.id.padEnd(13)} | ${s.name} (${ms} ms)`);
    console.error(res.stdout);
    console.error(res.stderr);
    process.exit(1);
  }
}

const totalMs = Date.now() - startAll;
console.log("------------------------------------------------------------------------");
console.log(`🎉 ALL ${passed}/${SUITES.length} VERIFICATION SUITES (68 ASSERTIONS) PASSED IN ${totalMs} ms!`);
console.log("========================================================================");
