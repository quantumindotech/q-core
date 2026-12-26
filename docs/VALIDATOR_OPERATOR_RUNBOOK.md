# PANDUAN OPERASIONAL OPERATOR VALIDATOR (APAC / UAE / EU)

* **Kode Dokumen:** `QCORE-OPS-RUNBOOK-2027-001`
* **Jaringan Target:** Layer 1 `UQY` (`Chain ID: 180810` / `0x2c24a`) + `UTY` + `QMC⁶`
* **Artefak Penyebaran:** `infra/testnet-3region/docker-compose.3region.yml` & `infra/testnet-3region/deploy_systemd_validator.sh`

## 1. Spesifikasi Minimum Server Validator & Topologi Wilayah
* **Komputasi & Memori:** 4 vCPU (x86_64/ARM64), RAM 8 GB, NVMe SSD 100 GB, Node.js `>= 20.x` (`22.x` LTS).
* **Topologi Kuorum 4-Node (`N = 4`, Toleransi Kegagalan `f = 1`, Kuorum `3/4`):**
  1. `APAC-JKT-1` (Jakarta — Hub Utama Komunitas & Koperasi Desa)
  2. `APAC-SGP-2` (Singapore — Hub Relai Asia Tenggara)
  3. `UAE-DXB-1` (Dubai — Hub Timur Tengah & Filantropi Global)
  4. `EU-FRA-1` (Frankfurt — Hub Eropa & Audit Independen)

## 2. Penyebaran Cluster Docker (`docker-compose.3region.yml`)
1. Jalankan `npm test` pada direktori utama `q-core` untuk memastikan 12/12 suite verifikasi lulus.
2. Masuk ke `infra/testnet-3region` lalu jalankan `docker compose -f docker-compose.3region.yml up -d --build`.
3. Titik akses layanan: `APAC-JKT-1` (`:18545`), `APAC-SGP-2` (`:18546`), `UAE-DXB-1` (`:18547`), `EU-FRA-1` (`:18548`), dan Portal `OCTO-Sentinel` (`:18080/octo_sentinel_dashboard.html`).

## 3. Penyebaran VPS Bare-Metal (`systemd`) & Kebijakan Anti-Slashing
* Jalankan `sudo bash infra/testnet-3region/deploy_systemd_validator.sh <NAMA_NODE> 8545 "<PEER_URLS>"`.
* Layanan diisolasi penuh (`User=uqy`, `NoNewPrivileges=true`, `ProtectSystem=strict`, `ReadWritePaths=/var/lib/q-core`).
* **Larangan Keras Duplikasi Kunci Validator:** Jangan pernah menjalankan dua instans aktif dengan kunci validator yang sama secara bersamaan karena akan memicu pemangkasan stake otomatis (`BFT_EQUIVOCATION_SLASHED`).
