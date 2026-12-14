# Q-CORE — Master Core Architectural Controller

Master architectural repository for the **UTY (Universal Treasury Yield)** native coin ecosystem, multi-layer protocol design (`UTY` -> `UNY` -> `UQY`), and `QSTATE` quorum governance.

## Repository Structure
* `README.md` — Architectural scope, boundaries, and repository governance.
* `ARCHITECTURE.md` — Core protocol specification (`UTY`, `UNY`, `UQY`, `QSTATE`, and Five Utilities).
* `docs/specifications/` — Canonical technical specifications reconstructed from STG Registers.
* `docs/decision-logs/` — Architectural Decision Records (ADR) and domain boundaries.
* `docs/history/` — Historical index and register archives (`v0.2` – `v0.3`).
* `docs/phase-designs/` — Sequential rollout blueprints (`UTY` -> `UNY` -> `UQY` & 30-60-90 day roadmap).

## Domain Separation Policy
`Q-CORE` strictly governs the **native coin infrastructure (Layer 0 / Layer 1)**. Tokenization assets (`AKSA`, `QSDT`, `QSDG`, `Digital 8081`) remain isolated in separate repositories and must never be merged into native protocol specifications.
