// Q-CORE QMC5 Reserve-Backed Accounting & MATO - Cycle II Hardened - LAB ONLY
const ASSET_REGISTRY = {
  0: { ticker: "QMC5", name: "QMC5 Master Cooperation (Reserve-Backed Zero-Point)" },
  1: { ticker: "KOPI", name: "Kopi & Tea Utility" },
  2: { ticker: "SKLH", name: "Sekolah & Education Guarantee" },
  3: { ticker: "JAMU", name: "Jamu & Holistic Care" },
  4: { ticker: "MUSC", name: "Music & Entertainment" },
  5: { ticker: "KULN", name: "Culinary (Breakfast & Dinner)" },
};
class NativeQMC5Engine {
  constructor(qstateGovernanceAddr) {
    this.qstateGovernance = qstateGovernanceAddr.toLowerCase();
    this.matoContributionBps = 100n;
    this.balances = new Map(); this.matoPools = new Map();
    this.totalMintedSupply = new Map(); this.lockedConversionVault = new Map();
    this.contributors = new Map(); this.totalMatoPoints = 0n;
  }
  _key(addr, assetId) { return `${addr.toLowerCase()}:${Number(assetId)}`; }
  getBalance(addr, assetId) { return this.balances.get(this._key(addr, assetId)) || 0n; }
  _setBalance(addr, assetId, amount) { this.balances.set(this._key(addr, assetId), amount); }
  getMatoPool(assetId) { return this.matoPools.get(Number(assetId)) || 0n; }
  getLockedReserve(utilityId) { return this.lockedConversionVault.get(Number(utilityId)) || 0n; }
  getTotalBackedQMC5() { let t = 0n; for (let id = 1; id <= 5; id++) t += this.getLockedReserve(id); return t; }
  mintNativeUtility(caller, to, assetId, amount) {
    if (caller.toLowerCase() !== this.qstateGovernance) throw new Error("QSTATE_ONLY: Unauthorized native utility mint");
    const id = Number(assetId);
    if (id < 1 || id > 5) throw new Error("INVALID_MINT_ID: ID 0 (QMC5) can only be issued via 1:1 utility reserve backing");
    const amt = BigInt(amount); if (amt <= 0n) throw new Error("INVALID_AMOUNT");
    this._setBalance(to, id, this.getBalance(to, id) + amt);
    this.totalMintedSupply.set(id, (this.totalMintedSupply.get(id) || 0n) + amt);
  }
  settleNativeUtility(payer, merchant, assetId, grossAmount) {
    const id = Number(assetId); if (id < 1 || id > 5) throw new Error("INVALID_UTILITY_ID");
    const gross = BigInt(grossAmount); if (gross <= 0n) throw new Error("INVALID_AMOUNT");
    const payerBal = this.getBalance(payer, id);
    if (payerBal < gross) throw new Error("INSUFFICIENT_UTILITY_BALANCE");
    const matoShare = (gross * this.matoContributionBps) / 10000n;
    const merchantNet = gross - matoShare;
    this._setBalance(payer, id, payerBal - gross);
    this._setBalance(merchant, id, this.getBalance(merchant, id) + merchantNet);
    this.matoPools.set(id, this.getMatoPool(id) + matoShare);
    return { utilityId: id, merchantNet, matoShare };
  }
  convergeToZeroPoint(account, utilityId, amount) {
    const id = Number(utilityId); if (id < 1 || id > 5) throw new Error("INVALID_UTILITY_ID");
    const amt = BigInt(amount); if (amt <= 0n) throw new Error("INVALID_AMOUNT");
    const bal = this.getBalance(account, id); if (bal < amt) throw new Error("INSUFFICIENT_UTILITY_BALANCE");
    this._setBalance(account, id, bal - amt);
    this.lockedConversionVault.set(id, this.getLockedReserve(id) + amt);
    this._setBalance(account, 0, this.getBalance(account, 0) + amt);
    this.totalMintedSupply.set(0, (this.totalMintedSupply.get(0) || 0n) + amt);
    return { lockedUtilityId: id, amount: amt, totalBackedQMC5: this.getTotalBackedQMC5() };
  }
  redeemFromZeroPoint(account, targetUtilityId, amount) {
    const id = Number(targetUtilityId); if (id < 1 || id > 5) throw new Error("INVALID_UTILITY_ID");
    const amt = BigInt(amount); if (amt <= 0n) throw new Error("INVALID_AMOUNT");
    const qmcBal = this.getBalance(account, 0); if (qmcBal < amt) throw new Error("INSUFFICIENT_QMC5_BALANCE");
    const reserveAvail = this.getLockedReserve(id); if (reserveAvail < amt) throw new Error("INSUFFICIENT_UTILITY_RESERVE_IN_VAULT");
    this._setBalance(account, 0, qmcBal - amt);
    this.totalMintedSupply.set(0, this.totalMintedSupply.get(0) - amt);
    this.lockedConversionVault.set(id, reserveAvail - amt);
    this._setBalance(account, id, this.getBalance(account, id) + amt);
  }
  setMatoContributor(caller, worker, points, roleTag) {
    if (caller.toLowerCase() !== this.qstateGovernance) throw new Error("QSTATE_ONLY");
    const newPts = BigInt(points);
    if (newPts < 0n) throw new Error("INVALID_MATO_POINTS: Negative contribution points forbidden");
    const norm = worker.toLowerCase();
    const prevPts = this.contributors.has(norm) ? this.contributors.get(norm).points : 0n;
    this.totalMatoPoints = this.totalMatoPoints - prevPts + newPts;
    this.contributors.set(norm, { points: newPts, roleTag });
  }
  distributeMatoNative(assetId) {
    const id = Number(assetId); const pool = this.getMatoPool(id);
    if (pool <= 0n) throw new Error("MATO_POOL_EMPTY");
    if (this.totalMatoPoints <= 0n) throw new Error("NO_ACTIVE_MATO_POINTS");
    let distributed = 0n; const payouts = [];
    for (const [worker, info] of this.contributors.entries()) {
      if (info.points > 0n) {
        const share = (pool * info.points) / this.totalMatoPoints;
        if (share > 0n) { this._setBalance(worker, id, this.getBalance(worker, id) + share); distributed += share; payouts.push({ worker, roleTag: info.roleTag, share }); }
      }
    }
    const remainder = pool - distributed;
    this.matoPools.set(id, remainder);
    return { assetId: id, distributed, remainder, payouts };
  }
}
module.exports = { NativeQMC5Engine, ASSET_REGISTRY };
