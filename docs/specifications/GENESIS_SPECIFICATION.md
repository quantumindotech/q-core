# GENESIS_SPECIFICATION.md — Sovereign EVM Layer 1 Identity (UQY / UTY)

## 1. Sovereign Network Architecture
Q-CORE (`UQY`) is a **sovereign EVM-compatible Layer 1 blockchain** with its own independent genesis state, consensus engine, and native currency—not an Ethereum L2 rollup or secondary token deployment.

## 2. Three-Stage Chain ID Governance Lock (EIP-155)
To prevent cross-chain replay attacks and wallet collisions:
1. **Stage 1 — Candidate Selection:** Legacy candidates (`8081`, `810`, `888`, `8888`, and `1800`) are deprecated due to existing registry conflicts (e.g., Shardeum, Haven1, Wanchain, XANAChain, Web3Games).
   * **Proposed Mainnet Chain ID Candidate:** `180810` (Hex: `0x2c24a`)
   * **Proposed Testnet Chain ID Candidate:** `180811` (Hex: `0x2c24b`)
   * **Local Hardhat Devnet:** `31337` (strictly isolated for offline development)
2. **Stage 2 — Collision & Compatibility Audit:** Verify zero conflicts across `ethereum-lists/chains`, Chainlist, wallet SDKs, and block explorers.
3. **Stage 3 — Governance Lock:** Final ratification by `QSTATE` quorum prior to genesis block compilation.

## 3. Core Genesis Parameters
* **Network Name:** Q-CORE Mainnet (`UQY`)
* **Native Gas Currency:** `UTY` (Universal Treasury Yield) — **8 Decimals** (`10^8` base units)
* **Consensus & Cryptographic Standard:** Quorum-governed consensus (`QSTATE`) integrated with NIST-aligned Post-Quantum Cryptography (PQC) validator/treasury key rotation.
