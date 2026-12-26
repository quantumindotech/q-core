# SPESIFIKASI PROTOKOL JEMBATAN LINTAS-RANTAI (QSE-BRIDGE / LAYER 0 MERKLE RELAY)

* **Kode Dokumen:** `QCORE-SPEC-L0-BRIDGE-001`
* **Implementasi Referensi:** `lab/qse_l0_merkle_bridge.js`
* **Prinsip Keamanan:** *Trustless Cryptographic State Verification (0 Single-Admin Custody)*

---

## 1. Arsitektur 3 Lapisan Anti-Eksploitasi Jembatan
1. **Verifikasi Header Konsensus BFT (`≥ 2/3` Kuorum Validator):**
   - Relayer Layer 0 (`QMC-L0`) wajib menyerahkan header blok `UQY` (`Chain ID 180810`) yang ditandatangani oleh kuorum validator BFT aktif (`APAC / UAE / EU`), memuat `stateRoot` dan `merkleStateRoot` (`SMT-256`).
2. **Pembuktian Inklusi Sparse Merkle Tree (`SMT-256`):**
   - Klaim pelepasan aset pada jaringan tujuan diverifikasi secara matematis menggunakan jalur pembuktian 256-bit (`SparseMerkleStateDB.verifyProof`) terhadap `merkleStateRoot` blok yang telah terfinalisasi. Pemalsuan bukti 1 unit terkecil (`0.00000001`) otomatis ditolak (`BRIDGE_INVALID_MERKLE_PROOF`).
3. **Anti-Replay Lintas-Rantai & *Circuit Breaker*:**
   - Setiap paket lintas-rantai diidentifikasi dengan sidik jari unik `SHA-256(srcChain -> dstChain : height : key : recipient : lockNonce)` untuk mencegah klaim ganda (`BRIDGE_REPLAY_DETECTED`), disertai batas plafon likuiditas per jendela waktu (*rate-cap*) dan tombol penghenti darurat (*circuit breaker*) di bawah pengawasan **OCTO-Sentinel**.

---

## 2. Catatan Metodologi Evaluasi Dampak Sosial-Ekonomi 60% (Menunggu Data Lapangan)
Sesuai arahan tata kelola proyek, modul analitik dampak sosial-ekonomi 60% (`MATO` & penyaluran dana pemberdayaan petani serta desa nelayan pesisir dari Sabang sampai Merauke) **tidak disimulasikan dengan angka fiktif**. Modul pelaporan kuantitatif (berbasis pengujian statistik terstruktur / gaya SPSS) akan dibangun setelah data primer lapangan dari penyebaran aset dan transaksi riil tim di desa-desa sasaran terkumpul.
