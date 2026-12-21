# RPC_GATEWAY_ARCHITECTURE.md — www.quantumindo.tech Routing & Security

## 1. Primary Entrypoint
* **Canonical Public RPC Gateway:** `https://quantumindo.tech`
* **DNS Authority:** `quantumindo.tech` (managed via ClouDNS; nameserver delegation and TLS certificates must pass verification prior to public activation).

## 2. Connection Topology
```
Wallet / dApp / CLI Client
          │
          ▼ (HTTPS / TLS 1.3)
 [ www.quantumindo.tech ]  <-- Reverse Proxy & Geo-Routing Layer
     ├──► 🇦🇪 UAE Regional RPC Pool
     ├──► 🇺🇸 USA Redundancy & Archive RPC Pool
     └──► 🌏 APAC Coordination & Execution RPC Pool
```

## 3. Reverse Proxy & Security Hardening Rules
1. **No Direct Port Exposure:** DNS records must never point directly to internal EVM RPC ports (`8545` / `8546`). All traffic terminates at an HTTPS reverse proxy (Nginx / Cloudflare / Caddy).
2. **Method Allowlisting:** Only safe JSON-RPC read/broadcast methods (`eth_call`, `eth_sendRawTransaction`, `eth_getBalance`, `eth_blockNumber`, etc.) are exposed publicly. Administrative namespaces (`admin_*`, `debug_*`, `personal_*`, `miner_*`) are blocked at the gateway layer.
3. **Rate Limiting & Telemetry:** Per-IP rate limits, DDoS filtering, health-check failover across UAE/USA/APAC backends, and real-time latency monitoring are mandatory.
