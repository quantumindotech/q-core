# PERSYARATAN GERBANG PRA-MAINNET (PRE-MAINNET GATE CHECKLIST) — UQY / UTY / QMC⁶

* **Kode Dokumen:** `QCORE-GATE-MAINNET-001`
* **Prinsip Pengendalian:** *Anti-Fragile & Zero-Defect Engineering (Tidak ada peluncuran Mainnet sebelum seluruh 6 gerbang lulus audit dan pengujian stres).*

---

## Matriks 6 Gerbang Wajib Menuju Mainnet Layer 1 (`UQY`)

| Gerbang | Komponen Kritis | Kondisi Lab Saat Ini (`ee10782`) | Kriteria Wajib Lulus (*Pass Gate*) Sebelum Mainnet | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Gate 1** | **Konsensus BFT Multi-Validator** | *Single-leader* HTTP + `catchUp` sinkronisasi | Konsensus BFT (kuorum `≥ 2/3` tanda tangan validator) dengan *slashing* penandatanganan ganda (*equivocation*) dan uji partisi jaringan 3–7 node lintas wilayah (**APAC / UAE / EU**). | **LAB PASS (`uqy_bft_consensus.js` 4/4) -> Production P2P Open** |
| **Gate 2** | **Kriptografi PQC Stateless** | WOTS+ *stateful* (rotasi satu kali pakai) | Implementasi penuh **NIST FIPS 204 (`ML-DSA-65`)** & **FIPS 205 (`SLH-DSA`)** pada dompet `UNY` dan mesin eksekusi `UQY`, menghapus ketergantungan *state* kunci sekali pakai. | **LAB PASS (`uny_stateless_pqc.js` 4/4) -> NIST Native FIPS Binding Open** |
| **Gate 3** | **Merkle State DB Skala Produksi** | Penyimpanan berkas tunggal JSON (`uqy_state.json`) | Migrasi ke *embedded key-value DB* (RocksDB / LevelDB) dengan **Sparse Merkle Tree / Merkle Patricia Trie** yang mendukung pembuktian *light-client* dan >1.000 TPS tanpa menulis ulang seluruh *state*. | **LAB PASS (5,000 Fuzz Iter) -> 100k Chaos Open** |
| **Gate 4** | **P2P Terenkripsi & Mempool Firewall** | RPC lokal `127.0.0.1` + batas paginasi `50` blok | Transport P2P terautentikasi, *rate-limiting* per-IP, validasi biaya gas dinamis anti-spam *mempool*, dan isolasi *DoS*. | **LAB PASS (`uqy_p2p_mempool_firewall.js` 4/4 + RPC Limiter) -> Public Mesh Open** |
| **Gate 5** | **Fuzz Testing & Chaos Simulation** | Pengujian unit & integrasi deterministik (`27/27 PASS`) | ≥ 100.000 iterasi *fuzz testing* otomatis pada parser transaksi, transisi `QMC⁶`, dan simulasi pemutusan koneksi acak (*chaos testing*) dengan **0 crash / 0 state divergence**. | **LAB PASS (5,000 Fuzz Iter) -> 100k Chaos Open** |
| **Gate 6** | **Audit Keamanan Independen & Bug Bounty** | Audit internal terverifikasi | Laporan audit kriptografi dan protokol dari minimal 1 auditor keamanan independen eksternal serta *incentivized public testnet* minimal 60 hari tanpa temuan kritis terbuka. | **LAB READY (`octo_audit_sentinel.js` 3/3 + `AUDIT_SCOPE_PACKAGE_2027.md`) -> External Firm Execution** |
