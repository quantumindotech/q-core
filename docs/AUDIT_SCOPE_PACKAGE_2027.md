# PAKET RUANG LINGKUP AUDIT INDEPENDEN & PUBLIC TESTNET (GATE 6)

* **Kode Dokumen:** `QCORE-AUDIT-PKG-2027-001`
* **Repositori & Baseline Commit:** `https://github.com` (`33cad18+`)
* **Target Eksekusi:** Siklus III / Pra-Mainnet Layer 1 (`UQY` Chain ID `180810` + `UTY` + `QMC⁶`)

---

## 1. Tujuan & Batasan Audit Independen
Dokumen ini menetapkan ruang lingkup (*scope*) pengujian pihak ketiga yang independen sebelum peluncuran **Mainnet Layer 1 `UQY`**, guna membuktikan standar *anti-fragile* dan *zero-defect* tanpa klaim keamanan sepihak:

1. **Audit Kriptografi Pasca-Kuantum (`UNY` & `UQY`):**
   - Tinjauan matematis dan implementasi terhadap `lab/uny_stateless_pqc.js` (*Stateless Merkle-SLH*) dan peta jalan integrasi **NIST FIPS 204 (`ML-DSA-65`)** serta **FIPS 205 (`SLH-DSA`)**.
   - Pengujian ketahanan terhadap pemalsuan tanda tangan, *state reuse*, dan *replay* lintas-chain.
2. **Audit Mesin Konsensus BFT & Keamanan Jaringan (`UQY`):**
   - Tinjauan `lab/uqy_bft_consensus.js` dan `lab/uqy_p2p_mempool_firewall.js` untuk memverifikasi finalitas kuorum `≥ 2/3`, pemangkasan (*slashing*) penandatanganan ganda (*equivocation*), serta ketahanan terhadap serangan DDoS *mempool* dan partisi jaringan.
3. **Audit Invarian Ekonomi & Solvabilitas 1:1 (`QMC⁶`):**
   - Verifikasi formal `contracts/QMC6Core.sol` dan `lab/qmc6_native_module.js`:
     - Jaminan cadangan terkunci **1:1** untuk setiap unit `QMC` (Icon Z) yang dicetak.
     - Kebenaran perhitungan biaya kliring mikro **`360 PPM` (`0,036%`)** dan distribusi **Tesla `3:6:9`**.
     - Kepatuhan alokasi tata kelola dan transparansi **60% misi sosial-ekonomi** sesuai `docs/CHARTER_FOUNDER_MANDATE_2026.md`.
4. **Agen Pengawas Otonom `OCTO` (`lab/octo_audit_sentinel.js`):**
   - Beroperasi dalam mode *read-only* (*sandbox* maupun *testnet monitor*) untuk memverifikasi seluruh invarian *state* secara berkelanjutan dan menerbitkan laporan integritas ter-hash (`SHA-256`).

---

## 2. Program Public Testnet & Bug Bounty (60 Hari)
* **Durasi Minimal:** 60 hari operasi *incentivized public testnet* dengan validator terdistribusi lintas wilayah (**APAC / UAE / EU**).
* **Kriteria Kelulusan Gate 6 (*Release Gate*):**
  - **0 temuan kerentanan Critical / High** yang belum diperbaiki.
  - **100% paritas** antara laporan audit agen `OCTO-Sentinel` dan *state root* seluruh validator selama masa uji publik.
