# On-Chain Audit Evidence — QuantumSwapEngine (QSE) & AKSA (BSC Chain ID 56)

* **Audit Date:** 22 December 2026
* **Network:** BNB Smart Chain Mainnet (Chain ID: 56)
* **Verification Method:** Direct `eth_getCode` & `eth_call` (`balanceOf` / `decimals`) via BSC Mainnet RPC

## 1. Verified Contract Bytecode Presence
* **QuantumSwapEngine (`QSE`):** `0x4B53bBA2B3a9A2f724FC280197Cd441b4DEf625a` — **ACTIVE** (`4,069 bytes`)
* **Quantum Registry (`Q-Reg`):** `0x5916f9615078888f882DCaa5788C591243a13b08` — **ACTIVE** (`11,132 bytes`)
* **AKSA Token Contract:** `0xCb654A71450DEc41CF9501373DD86164A7D49BD4` — **ACTIVE** (`4,870 bytes`, `18 decimals`)

## 2. Verified Reserve Balances Inside QSE (`0x4B53...25a`)
* **QSDT Balance in QSE:** `4,000.000000000000000000 QSDT` (`4000000000000000000000` raw units) — confirms historical `QSDT -> USDT` pilot execution.
* **USDT Balance in QSE:** `0 USDT` (`0` raw units) — no active `USDT` liquidity reserve currently funded in `QSE`.
* **AKSA Balance in QSE:** `0 AKSA` (`0` raw units) — confirms zero `AKSA` swap volume has entered `QSE`.

## 3. Root Cause of AKSA Phase 4 Incomplete Status
The underlying `Q-Reg` and `QSE` infrastructure contracts are live and operational on BSC Mainnet. However, **Phase 4 for AKSA remains INCOMPLETE** because:
1. `QSE` currently holds **`0 USDT`** reserve to back any `AKSA -> USDT` redemption.
2. `QSE` has received **`0 AKSA`** and lacks a verified `AKSA` rate/route configuration and test swap transaction hash.
3. `QSDT` pilot evidence must remain strictly separated from `AKSA` status reporting.
