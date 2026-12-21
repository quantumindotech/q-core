# Cycle II Bridge Evidence — Native WOTS+ PQC & Rotary Key Account Protection

* **Date:** 21 December 2026
* **Mandate Reference:** Q-CORE 180 Days Execution Declaration (Cycle II Entry — Technology & Laboratory)
* **Status:** **OFFLINE LABORATORY VERIFIED (9/9 UNIT TESTS PASSED)**

## Verified Capabilities
1. **Protocol-Level WOTS+ Verification:** `lab/uqy_node_lab.js` verifies 67-chunk hash-based Winternitz signatures directly during transaction validation without requiring external ERC-4337 smart contract wrappers.
2. **Atomic Key Rotation (`Forward Secrecy`):** Every valid PQC transaction atomically replaces the sender's active 32-byte `pqcPublicKeyHash` with `nextPQCPublicKeyHash` upon block inclusion.
3. **Spent-Key Replay Rejection:** Verified via automated test (`PASS 9/9`) that previously used WOTS+ keys (`Key #0`) are permanently rejected after rotation to `Key #1`.
