# Q-CORE — Master Core Architectural Controller

**Q-CORE** is the master architectural repository governing the **UTY (Universal Treasury Yield)** native coin ecosystem, multi-layer protocol infrastructure (`UTY` -> `UNY` -> `UQY`), and `QSTATE` quorum governance.

## 1. Execution Mandate: 180 Days Declaration (720-Day Master Horizon)
Declared on **11 November 2026**, Q-CORE executes across **four sequential 180-day cycles (180 × 4 = 720 days)**:

1. **Cycle I — Foundation & Governance:** Architectural constitution, governance rules (`QSTATE`), canonical documentation, and legal/domain boundaries.
2. **Cycle II — Technology & Laboratory:** Native coin core (`UTY`), vault/security layer (`UNY`), network consensus (`UQY`), Post-Quantum Cryptography (PQC), wallet, ledger, and laboratory verification.
3. **Cycle III — Pilot & Personnel:** Controlled pilot deployment, primary utility testing, `QMC⁵` multi-asset settlement, `MATO` distribution engine, and personnel readiness.
4. **Cycle IV — Integration & Handover:** Authorized cross-layer integration, adversarial red-teaming, security audits, Evidence Vault sealing, and operational handover.

## 2. Governance & Evidence Discipline
* **Specification vs. Implementation:** Architectural documentation defines target specifications and design boundaries; it does **not** constitute proof of production completion. Every subsystem requires independent specification, laboratory testing, and verifiable on-chain/cryptographic evidence before advancing cycles.
* **Strict Domain Isolation:** Native coin infrastructure (`Q-CORE`) remains strictly separated from external ERC-20/tokenization assets (`Digital 8081`, `AKSA`, `QSDT`, `QSDG`). Integration occurs only through traceable governance decisions.

## 3. Repository Structure
* `README.md` — Master charter, 180-Day cycle declaration, and domain isolation rules.
* `ARCHITECTURE.md` — Subsystem placement matrix and protocol layer specifications.
* `contracts/` — Draft smart contract specifications (`QMC5Core.sol`, etc.) awaiting Cycle II/III laboratory verification.
* `docs/phase-designs/` — `180_DAYS_DECLARATION.md` and sequential cycle milestone registers.
* `docs/specifications/` — Subsystem technical specifications (`MATO_AND_UNY_SPEC.md`, etc.).
* `docs/decision-logs/` — Traceable Architectural Decision Records (ADRs).
* `docs/history/` — Archival registers (`STG v0.2`, `v0.3 Business Domain`).
