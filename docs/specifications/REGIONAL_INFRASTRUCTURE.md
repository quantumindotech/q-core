# REGIONAL_INFRASTRUCTURE.md — Global Node Topology & Role Segregation

## 1. Strategic Distribution Principle
Q-CORE distributes infrastructure capacity across three geopolitical regions (**UAE, USA, APAC**) so operational workload does not bottleneck in a single zone. **APAC** serves as the governance, development, testing, and coordination hub, while **UAE** and **USA** absorb regional traffic, cross-region routing, and archival redundancy.

## 2. Regional Role Matrix

| Region | Primary Function | Node Roles Permitted | Restricted / Non-Default Roles |
| :--- | :--- | :--- | :--- |
| **APAC** | Operational coordination, R&D, laboratory testing, and `QSTATE` governance | Governance nodes, Lab/Testnet RPCs, Coordination relays | Not burdened with sole global public traffic |
| **UAE** | Regional infrastructure, service distribution, and MENA/EU gateway | Public RPC nodes, Full nodes, Regional edge relays | Validator status requires explicit `QSTATE` quorum approval |
| **USA** | Cross-region backbone, archival state, and disaster-recovery redundancy | Archive nodes, Full nodes, Failover RPC endpoints | Validator status requires explicit `QSTATE` quorum approval |

## 3. Role Separation Rule
A deployed server is **not** automatically a block-producing validator. Roles for **Public RPC**, **Full Node**, **Archive Node**, **Validator**, and **Governance** are strictly decoupled at the process, firewall, and key-custody levels.
