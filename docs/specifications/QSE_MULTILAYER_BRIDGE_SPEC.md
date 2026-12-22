# QSE Multi-Layer Bridge & Settlement Specification (`BSC / ETH / ARB <-> UTY-UNY-UQY`)

* **Date:** 22 December 2026
* **Status:** **ARCHITECTURAL SPECIFICATION (CYCLE II/III)**
* **Scope:** Cross-layer value routing between external EVM tokens (`QSDT`, `AKSA`, `QTM`, `8081`, `USDT`, `WBTC`) and the autonomous **Q-CORE (`UTY` / `QMC6`)** Layer-1 network (`Chain ID 180810`).

---

## 1. Three-Layer Security & Settlement Flow (Lock-Verify-Credit)
1. **External Custody Layer (`QSE_MultiVault` on BSC/ETH/Arbitrum):**
   - Registry-based multi-asset vault (`mapping(address => AssetRule)`) supporting multiple whitelisted tokens per chain.
   - Locks deposited external tokens (`AKSA`, `QSDT`, `USDT`, etc.) and emits a canonical `CrossChainDeposit(depositId, sourceChainId, token, amount, uqyRecipient, nonce)` event.
2. **Network Verification Layer (`UNY` & `QSTATE` Quorum):**
   - Multi-region validators (`APAC`, `UAE`, `USA`) verify source-chain block finality before signing the cross-chain attestation using PQC rotary keys (`UNY`).
   - Enforces daily volume caps and automatic circuit-breaker pauses on anomaly detection.
3. **Sovereign Execution Layer (`UQY` Native Ledger):**
   - Credits equivalent native **`UTY`** (for gas/treasury) or **`QMC` (`ID 0`)** (for 1:1 utility settlement across `KOPI`, `EDU`, `JAMU`, `ART`, `FOOD`) strictly backed by verified locked reserves.
   - Reverse withdrawals burn/lock `UTY`/`QMC` on `UQY` and release reserve liquidity on the target external chain.
