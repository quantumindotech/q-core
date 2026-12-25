const crypto = require("crypto");
// QMC6 JS - Model A + PPM 360 + O(1) MATO + Timelock - 100% Parity QMC6Core.sol
const ASSET_REGISTRY = {
  0: { ticker: "QMC", name: "Quantum Master Cooperation (Icon Z)" },
  1: { ticker: "KOPI", name: "Kopi & Tea Utility" },
  2: { ticker: "EDU", name: "Education & Sekolah" },
  3: { ticker: "JAMU", name: "Jamu & Holistic Care" },
  4: { ticker: "ART", name: "Art, Music & Entertainment" },
  5: { ticker: "FOOD", name: "Food & Culinary" },
};
const QMC6_CONSTANTS = Object.freeze({
  DECIMALS: 8,
  MAX_QMC_ZETA_CAP: 16449340700_00000000n,
  FEE_DENOMINATOR: 1_000_000n,
  UTILITY_CLEARING_FEE_PPM: 360n,
  MIN_MICRO_TX_UNITS: 50_000n,
  TESLA_DIVISOR: 18n,
  ACC_PRECISION: 1_000_000_000_000_000_000n,
  TIMELOCK_DELAY_MS: 2 * 24 * 60 * 60 * 1000,
});
class NativeQMC6Engine {
  constructor(qstateGovernanceAddr) {
    this.qstateGovernance = qstateGovernanceAddr.toLowerCase();
    this.balances = new Map();
    this.lockedUtilityReserve = new Map();
    this.totalBackedQMCSupply = 0n;
    this.pillar6CultureReserve = new Map();
    this.pillar9TreasuryReserve = new Map();
    this.totalMatoPoints = 0n;
    this.contributorPoints = new Map();
    this.accVolunteerRewardPerPoint = new Map();
    this.undistributedVolunteerDust = new Map();
    this.userRewardDebt = new Map();
    this.queuedActions = new Map();
    this.nowMs = 0;
  }
  _key(addr, id) { return `${addr.toLowerCase()}:${Number(id)}`; }
  getBalance(addr, id) { return this.balances.get(this._key(addr, id)) || 0n; }
  _setBalance(addr, id, amt) { this.balances.set(this._key(addr, id), amt); }
  getLockedReserve(id) { return this.lockedUtilityReserve.get(Number(id)) || 0n; }
  _requireQState(caller) { if (caller.toLowerCase() !== this.qstateGovernance) throw new Error("QSTATE_ONLY"); }
  mintNativeUtility(caller, to, utilityId, amount) {
    this._requireQState(caller);
    const id = Number(utilityId);
    if (id < 1 || id > 5) throw new Error("ID_0_CANNOT_BE_MINTED_UNBACKED");
    const amt = BigInt(amount);
    if (amt <= 0n) throw new Error("INVALID_AMOUNT");
    this._setBalance(to, id, this.getBalance(to, id) + amt);
  }
  settleUtilityPayment(payer, merchant, utilityId, grossAmount) {
    const id = Number(utilityId);
    if (id < 1 || id > 5) throw new Error("INVALID_UTILITY_ID");
    const gross = BigInt(grossAmount);
    if (gross < QMC6_CONSTANTS.MIN_MICRO_TX_UNITS) throw new Error("BELOW_MIN_MICRO_TX");
    if (this.getBalance(payer, id) < gross) throw new Error("INSUFFICIENT_UTILITY_BALANCE");
    const totalFee = (gross * QMC6_CONSTANTS.UTILITY_CLEARING_FEE_PPM) / QMC6_CONSTANTS.FEE_DENOMINATOR;
    const merchantNet = gross - totalFee;
    this._setBalance(payer, id, this.getBalance(payer, id) - gross);
    this._setBalance(merchant, id, this.getBalance(merchant, id) + merchantNet);
    if (totalFee > 0n) {
      const unit = totalFee / QMC6_CONSTANTS.TESLA_DIVISOR;
      const p3 = unit * 3n, p6 = unit * 6n, p9 = unit * 9n;
      const hDust = totalFee - (p3 + p6 + p9);
      this.pillar6CultureReserve.set(id, (this.pillar6CultureReserve.get(id) || 0n) + p6);
      this.pillar9TreasuryReserve.set(id, (this.pillar9TreasuryReserve.get(id) || 0n) + p9 + hDust);
      const curDust = this.undistributedVolunteerDust.get(id) || 0n;
      if (this.totalMatoPoints > 0n && p3 > 0n) {
        const dist = p3 + curDust;
        const delta = (dist * QMC6_CONSTANTS.ACC_PRECISION) / this.totalMatoPoints;
        const accounted = (delta * this.totalMatoPoints) / QMC6_CONSTANTS.ACC_PRECISION;
        this.accVolunteerRewardPerPoint.set(id, (this.accVolunteerRewardPerPoint.get(id) || 0n) + delta);
        this.undistributedVolunteerDust.set(id, dist - accounted);
      } else {
        this.undistributedVolunteerDust.set(id, curDust + p3);
      }
    }
    return { utilityId: id, merchantNet, totalFee };
  }
  convergeToZeroPoint(account, utilityId, amount) {
    const id = Number(utilityId);
    if (id < 1 || id > 5) throw new Error("INVALID_UTILITY_ID");
    const amt = BigInt(amount);
    if (amt <= 0n) throw new Error("INVALID_AMOUNT");
    if (this.totalBackedQMCSupply + amt > QMC6_CONSTANTS.MAX_QMC_ZETA_CAP) throw new Error("ZETA_CAP_EXCEEDED");
    if (this.getBalance(account, id) < amt) throw new Error("INSUFFICIENT_UTILITY_BALANCE");
    this._setBalance(account, id, this.getBalance(account, id) - amt);
    this.lockedUtilityReserve.set(id, this.getLockedReserve(id) + amt);
    this.totalBackedQMCSupply += amt;
    this._setBalance(account, 0, this.getBalance(account, 0) + amt);
  }
  redeemFromZeroPoint(account, targetUtilityId, amount) {
    const id = Number(targetUtilityId);
    if (id < 1 || id > 5) throw new Error("INVALID_UTILITY_ID");
    const amt = BigInt(amount);
    if (amt <= 0n) throw new Error("INVALID_AMOUNT");
    if (this.getBalance(account, 0) < amt) throw new Error("INSUFFICIENT_QMC_BALANCE");
    if (this.getLockedReserve(id) < amt) throw new Error("INSUFFICIENT_LOCKED_RESERVE");
    this._setBalance(account, 0, this.getBalance(account, 0) - amt);
    this.totalBackedQMCSupply -= amt;
    this.lockedUtilityReserve.set(id, this.getLockedReserve(id) - amt);
    this._setBalance(account, id, this.getBalance(account, id) + amt);
  }
  // Timelock - parity dengan Solidity
  queueGovernanceAction(caller, actionId) {
    this._requireQState(caller);
    this.queuedActions.set(actionId, this.nowMs + QMC6_CONSTANTS.TIMELOCK_DELAY_MS);
  }
  executeSetMatoContributor(caller, worker, newPoints) {
    this._requireQState(caller);
    const actionId = `SET_MATO:${worker.toLowerCase()}:${BigInt(newPoints).toString()}`;
    const readyAt = this.queuedActions.get(actionId);
    if (!readyAt || this.nowMs < readyAt) throw new Error("TIMELOCK_NOT_SATISFIED");
    this.queuedActions.delete(actionId);
    const pts = BigInt(newPoints);
    const norm = worker.toLowerCase();
    const oldPts = this.contributorPoints.get(norm) || 0n;
    for (let id = 1; id <= 5; id++) {
      const acc = this.accVolunteerRewardPerPoint.get(id) || 0n;
      if (oldPts > 0n) {
        const pending = ((oldPts * acc) / QMC6_CONSTANTS.ACC_PRECISION) - (this.userRewardDebt.get(this._key(norm, id)) || 0n);
        if (pending > 0n) this._setBalance(norm, id, this.getBalance(norm, id) + pending);
      }
      this.userRewardDebt.set(this._key(norm, id), (pts * acc) / QMC6_CONSTANTS.ACC_PRECISION);
    }
    this.totalMatoPoints = this.totalMatoPoints - oldPts + pts;
    this.contributorPoints.set(norm, pts);
  }
  claimMatoReward(worker, utilityId) {
    const id = Number(utilityId);
    const norm = worker.toLowerCase();
    const pts = this.contributorPoints.get(norm) || 0n;
    if (pts <= 0n) throw new Error("NO_MATO_POINTS");
    const acc = this.accVolunteerRewardPerPoint.get(id) || 0n;
    const accumulated = (pts * acc) / QMC6_CONSTANTS.ACC_PRECISION;
    const debt = this.userRewardDebt.get(this._key(norm, id)) || 0n;
    const pending = accumulated - debt;
    if (pending <= 0n) throw new Error("NOTHING_TO_CLAIM");
    this.userRewardDebt.set(this._key(norm, id), accumulated);
    this._setBalance(norm, id, this.getBalance(norm, id) + pending);
    return pending;
  }

  executeSignedAction(sender, act, tsSec) {
    const caller = sender.toLowerCase();
    if (!act || !act.type) throw new Error("INVALID_QMC6_ACTION");
    if (act.type === "MINT_UTILITY") return this.mintNativeUtility(caller, act.to, act.utilityId, act.amount);
    if (act.type === "SETTLE_UTILITY") return this.settleUtilityPayment(caller, act.merchant, act.utilityId, act.amount);
    if (act.type === "CONVERT_TO_QMC") return this.convergeToZeroPoint(caller, act.utilityId, act.amount);
    if (act.type === "REDEEM_FROM_QMC") return this.redeemFromZeroPoint(caller, act.targetUtilityId, act.amount);
    if (act.type === "QUEUE_GOV") { this.nowMs = Number(tsSec) * 1000; return this.queueGovernanceAction(caller, act.actionId); }
    if (act.type === "EXEC_SET_MATO") { this.nowMs = Number(tsSec) * 1000; return this.executeSetMatoContributor(caller, act.worker, act.newPoints); }
    if (act.type === "CLAIM_MATO") return this.claimMatoReward(caller, act.utilityId);
    throw new Error("UNKNOWN_QMC6_ACTION");
  }
  exportState() {
    const se = m => Array.from(m.entries()).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).map(([k,v])=>[k, v.toString()]);
    return {
      qstateGovernance: this.qstateGovernance,
      balances: se(this.balances),
      lockedUtilityReserve: se(this.lockedUtilityReserve),
      totalBackedQMCSupply: this.totalBackedQMCSupply.toString(),
      pillar6CultureReserve: se(this.pillar6CultureReserve),
      pillar9TreasuryReserve: se(this.pillar9TreasuryReserve),
      totalMatoPoints: this.totalMatoPoints.toString(),
      contributorPoints: se(this.contributorPoints),
      accVolunteerRewardPerPoint: se(this.accVolunteerRewardPerPoint),
      undistributedVolunteerDust: se(this.undistributedVolunteerDust),
      userRewardDebt: se(this.userRewardDebt),
      queuedActions: se(this.queuedActions),
    };
  }
  importState(d) {
    if (!d) return;
    const im = (a, numKey) => new Map((a||[]).map(([k,v])=>[numKey?Number(k):k, BigInt(v)]));
    if (d.qstateGovernance) this.qstateGovernance = d.qstateGovernance.toLowerCase();
    this.balances = im(d.balances, false);
    this.lockedUtilityReserve = im(d.lockedUtilityReserve, true);
    this.totalBackedQMCSupply = BigInt(d.totalBackedQMCSupply || "0");
    this.pillar6CultureReserve = im(d.pillar6CultureReserve, true);
    this.pillar9TreasuryReserve = im(d.pillar9TreasuryReserve, true);
    this.totalMatoPoints = BigInt(d.totalMatoPoints || "0");
    this.contributorPoints = im(d.contributorPoints, false);
    this.accVolunteerRewardPerPoint = im(d.accVolunteerRewardPerPoint, true);
    this.undistributedVolunteerDust = im(d.undistributedVolunteerDust, true);
    this.userRewardDebt = im(d.userRewardDebt, false);
    this.queuedActions = im(d.queuedActions, false);
    if (d.nowMs !== undefined) this.nowMs = Number(d.nowMs);
  }
  computeQmc6Root() {
    return "0x" + crypto.createHash("sha256").update(JSON.stringify(this.exportState())).digest("hex");
  }
}
module.exports = { NativeQMC6Engine, ASSET_REGISTRY, QMC6_CONSTANTS };
