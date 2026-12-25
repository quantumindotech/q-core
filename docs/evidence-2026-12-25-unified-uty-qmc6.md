# Unified State Transition Evidence — UTY + QMC⁶ (25 December 2026)

* **Date:** 25 December 2026
* **Base Checkpoint:** `ac324fd` / `1ea08c3`
* **Verification Suite:** `node lab/unified_qmc6_chain.test.js` (**6/6 PASS**), `consolidation.test.js` (**4/4 PASS**), `regression_cycle2.test.js` (**12/12 PASS**)

## Architectural & Security Guarantees Verified
1. **Single Signed Execution Pipeline:** All `QMC⁶` mutations (`CONVERT_TO_QMC`, `REDEEM_FROM_QMC`, `SETTLE_UTILITY`, `MINT_UTILITY`, `QUEUE_GOV`, `EXEC_SET_MATO`, `CLAIM_MATO`) execute strictly inside authenticated `UQYNodeLab.processTransaction()` blocks with nonce enforcement, `UTY` gas settlement, `stateRoot` commitment, and official transaction receipts.
2. **Zero Unsigned RPC Backdoors:** Direct HTTP RPC calls to `uqy_bindPqcKey` and unsigned `qmc6_*` mutation methods are blocked (`RPC_FIREWALL_BLOCKED`).
3. **Complete Deterministic Persistence & Multi-Node Sync:** Full state serialization (`balances`, `lockedUtilityReserve`, `totalBackedQMCSupply`, `pillar6CultureReserve`, `pillar9TreasuryReserve`, `totalMatoPoints`, `contributorPoints`, `accVolunteerRewardPerPoint`, `undistributedVolunteerDust`, `userRewardDebt`, and `queuedActions`) survives node restarts and synchronizes across peer nodes via `catchUp` with identical `stateRoot` parity.
