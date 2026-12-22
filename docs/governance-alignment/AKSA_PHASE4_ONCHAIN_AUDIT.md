# On-Chain Audit Evidence — QuantumSwapEngine (QSE) & AKSA (BSC Chain ID 56)

* **Audit Date:** 22 December 2026
* **Network:** BNB Smart Chain Mainnet (Chain ID: 56)
* **Verification Method:** Direct `eth_getCode`, `eth_call` (`balanceOf`), and bytecode PUSH4 selector inspection via BSC Mainnet RPC.

## 1. Verified Contract Bytecode & Architecture Findings
* **QuantumSwapEngine (`QSE`):** `0x4B53bBA2B3a9A2f724FC280197Cd441b4DEf625a` — **ACTIVE** (`4,069 bytes`, 15 unique PUSH4 selectors including `Ownable2Step` + 6 core functions; single-pair architecture bound to `QSDT/USDT`).
* **Quantum Registry (`Q-Reg`):** `0x5916f9615078888f882DCaa5788C591243a13b08` — **ACTIVE** (`11,132 bytes`).
* **AKSA Token Contract:** `0xCb654A71450DEc41CF9501373DD86164A7D49BD4` — **ACTIVE** (`4,870 bytes`, `18 decimals`).

## 2. Verified Reserve Balances Inside QSE (`0x4B53...25a`)
* **QSDT Balance in QSE:** `4,000.000000000000000000 QSDT` (`4000000000000000000000` raw units) — confirms historical `QSDT -> USDT` pilot execution.
* **USDT Balance in QSE:** `0 USDT` (`0` raw units) — no active `USDT` liquidity reserve currently funded in `QSE`.
* **AKSA Balance in QSE:** `0 AKSA` (`0` raw units) — confirms zero `AKSA` swap volume has entered `QSE`.

## 3. Root Cause & Architectural Conclusion
1. Legacy `QSE` (`0x4B53...25a`) is a single-chain, single-pair (`QSDT/USDT`) BSC contract and currently holds `0 USDT` and `0 AKSA`.
2. Supporting multi-coin across multiple chains (`AKSA`, `QSDT`, `QTM`, `8081`, `WBTC`) and integrating with the sovereign `UTY-UNY-UQY` network requires a dedicated **Multi-Asset Custody Vault (`QSE v2`)** paired with the **Q-CORE Cross-Chain Settlement Bridge**.
