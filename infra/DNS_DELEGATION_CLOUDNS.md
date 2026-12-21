# ClouDNS Delegation & Record Architecture — quantumindo.tech

## 1. Authoritative Nameservers
* **Domain:** `quantumindo.tech`
* **Primary Nameservers:**
  * `ns71.cloudns.net`
  * `ns72.cloudns.net`
  * `ns73.cloudns.net`
  * `ns74.cloudns.net`

## 2. Canonical RPC Routing Records

| Type | Host | Target / Value | Architectural Role |
| :--- | :--- | :--- | :--- |
| `A` / `CNAME` | `www` | `<GATEWAY_REVERSE_PROXY_IP>` | Primary Public HTTPS JSON-RPC (`https://quantumindo.tech`) |
| `A` / `ALIAS` | `@` | `<GATEWAY_REVERSE_PROXY_IP>` | Apex domain redirect (`301` to `www.quantumindo.tech`) |
| `A` | `apac-rpc` | `<APAC_NODE_IP>` | APAC Coordination & Primary Utility Execution Endpoint |
| `A` | `uae-rpc` | `<UAE_NODE_IP>` | UAE Regional Distribution & Treasury Relay Endpoint |
| `A` | `usa-rpc` | `<USA_NODE_IP>` | USA Archive Node & Cross-Region Failover Endpoint |
| `TXT` | `_qcore-chain` | `"chainId=180810;coin=UTY;decimals=8"` | Public DNS-level Network Identity Attestation |

## 3. Verification Checklist (Prior to Production)
- [ ] Verify registrar NS delegation points to `ns71`–`ns74.cloudns.net` (`dig NS quantumindo.tech`).
- [ ] Provision TLS 1.3 certificates for `www.quantumindo.tech` and regional subdomains.
- [ ] Confirm JSON-RPC `eth_chainId` returns `0x2c24a` (`180810`) over HTTPS.
