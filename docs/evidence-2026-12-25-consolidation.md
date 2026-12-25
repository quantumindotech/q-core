# Consolidation Security Evidence — UTY / UNY / UQY (25 December 2026)

* **Date:** 25 December 2026
* **Base Commit:** `7777c98` / `7af6287`
* **Test Suite:** `node lab/consolidation.test.js` (**4/4 PASS**)

## 1. Closed Consolidation Items
1. **Primary Account PQC Binding (`uqy_bindPqcKey`):**
   - Binds initial 32-byte WOTS+ public key hash to primary account (`PQC_BOUND`), blocks overwrite (`PQC_ALREADY_BOUND`), and rejects non-WOTS raw ECDSA transactions from PQC-bound accounts (`PQC_BOUND_ACCOUNT_REQUIRES_WOTS`).
2. **Bounded Block Range Pagination (`uqy_getBlocks`):**
   - Enforces integer validation (`0 <= from <= to`) and hard cap of `50` blocks per RPC request (`BLOCK_RANGE_EXCEEDED`).
3. **Atomic Rollback on `catchUp` State Mismatch:**
   - Captures pre-sync account and block height snapshots; restores exact state (`CATCHUP_ROLLBACK`) without persisting to disk whenever peer block `stateRoot` or `hash` diverges.
