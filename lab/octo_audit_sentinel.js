const crypto = require("crypto");
const { QMC6_CONSTANTS, ASSET_REGISTRY } = require("./qmc6_native_module");
const { SparseMerkleStateDB } = require("./uqy_merkle_state_db");

class OctoAuditSentinel {
  constructor(agentId = "OCTO-SENTINEL-SANDBOX-01") {
    this.agentId = agentId;
    this.mode = "SANDBOX_READ_ONLY";
    this.auditReports = [];
  }

  auditNodeState(nodeLab) {
    const findings = [];
    const qmc6 = nodeLab.qmc6;

    // 1. Check 1:1 Reserve Backing Invariant for Icon Z (QMC)
    let sumLocked = 0n;
    const reserveBreakdown = {};
    for (let id = 1; id <= 5; id++) {
      const r = qmc6.getLockedReserve(id);
      sumLocked += r;
      reserveBreakdown[ASSET_REGISTRY[id].ticker] = r.toString();
    }
    if (qmc6.totalBackedQMCSupply !== sumLocked) {
      findings.push({
        severity: "CRITICAL",
        code: "INVARIANT_1_TO_1_RESERVE_MISMATCH",
        detail: `totalBackedQMCSupply (${qmc6.totalBackedQMCSupply}) != sumLockedReserves (${sumLocked})`,
      });
    }

    // 2. Check Max QMC Zeta Cap
    if (qmc6.totalBackedQMCSupply > QMC6_CONSTANTS.MAX_QMC_ZETA_CAP) {
      findings.push({
        severity: "CRITICAL",
        code: "INVARIANT_ZETA_CAP_EXCEEDED",
        detail: `Supply ${qmc6.totalBackedQMCSupply} exceeds cap ${QMC6_CONSTANTS.MAX_QMC_ZETA_CAP}`,
      });
    }

    // 3. Check Non-Negative Balances & MATO Accounting
    for (const [key, bal] of qmc6.balances.entries()) {
      if (bal < 0n) {
        findings.push({ severity: "CRITICAL", code: "NEGATIVE_QMC6_BALANCE", detail: `${key} = ${bal}` });
      }
    }
    for (const [addr, acc] of nodeLab.accounts.entries()) {
      if (acc.balance < 0n) {
        findings.push({ severity: "CRITICAL", code: "NEGATIVE_UTY_BALANCE", detail: `${addr} = ${acc.balance}` });
      }
    }

    // 4. Verify Block Chain Linkage & Sparse Merkle State Root Consistency
    for (let i = 1; i < nodeLab.blocks.length; i++) {
      const prev = nodeLab.blocks[i - 1];
      const cur = nodeLab.blocks[i];
      if (cur.parentHash !== prev.hash) {
        findings.push({
          severity: "CRITICAL",
          code: "BROKEN_BLOCK_PARENT_LINK",
          detail: `Block ${cur.number} parentHash ${cur.parentHash} != block ${prev.number} hash ${prev.hash}`,
        });
      }
    }

    const smt = nodeLab.buildSparseMerkleTree();
    const smtRoot = smt.computeRoot();
    // Spot-check random/first account proof
    const firstAddr = Array.from(nodeLab.accounts.keys())[0];
    if (firstAddr) {
      const proof = smt.generateProof(`account:${firstAddr}`);
      if (!SparseMerkleStateDB.verifyProof(smtRoot, proof)) {
        findings.push({
          severity: "CRITICAL",
          code: "SMT_PROOF_VERIFICATION_FAILED",
          detail: `Failed SMT proof check for ${firstAddr}`,
        });
      }
    }

    const status = findings.length === 0 ? "PASS_HEALTHY" : "ALERT_BREACH_DETECTED";
    const reportPayload = {
      agentId: this.agentId,
      mode: this.mode,
      status,
      blockHeight: Number(nodeLab.blocks[nodeLab.blocks.length - 1].number),
      stateRoot: nodeLab.blocks[nodeLab.blocks.length - 1].stateRoot,
      merkleStateRoot: smtRoot,
      qmcSolvency: {
        totalBackedQMCSupply: qmc6.totalBackedQMCSupply.toString(),
        sumLockedReserves: sumLocked.toString(),
        reserveBreakdown,
      },
      findings,
    };

    const reportHash = "0x" + crypto.createHash("sha256").update(JSON.stringify(reportPayload)).digest("hex");
    const signedReport = { ...reportPayload, reportHash };
    this.auditReports.push(signedReport);
    return signedReport;
  }
}

module.exports = { OctoAuditSentinel };
