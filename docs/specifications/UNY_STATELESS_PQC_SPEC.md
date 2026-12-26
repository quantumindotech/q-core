# SPESIFIKASI TEKNIS PQC STATELESS DOMPET UNY (ML-DSA-65 & SLH-DSA)

* **Kode Dokumen:** `QCORE-SPEC-UNY-PQC-002`
* **Status:** *Architectural Specification (Target Implementasi Siklus III / Pra-Mainnet 2027)*
* **Standar Kriptografi:** NIST FIPS 204 (`ML-DSA-65`) & NIST FIPS 205 (`SLH-DSA-SHA2-128s`)

---

## 1. Latar Belakang Sosial & Rekayasa (Akses Desa & Perlindungan UMKM)
Masyarakat desa, petani, dan pelaku usaha mikro sering menghadapi keterbatasan konektivitas seluler, pergantian perangkat ponsel sederhana, serta kerentanan terhadap pinjaman berbunga tinggi dan sistem ijon. Infrastruktur transaksi **UQY + UTY + QMC⁶** dirancang agar pembayaran dan pembiayaan mikro koperasi berjalan langsung tanpa rentenir, namun keamanan kriptografisnya **tidak boleh membebani pengguna awam dengan manajemen state kunci yang rumit**.

Pada fase laboratorium (`v0.4.0`), modul `pqc_research_module.js` menggunakan **WOTS+** (*Winternitz One-Time Signature*). Meskipun terbukti secara matematis, WOTS+ bersifat *stateful* (wajib merotasi kunci setiap transaksi). Jika pengguna di pelosok mengalami putus sinyal saat transaksi atau memulihkan dompet dari catatan *mnemonic* lama, penggunaan ulang kunci WOTS+ dapat membahayakan keamanan akun.

Oleh karena itu, standar Mainnet dompet **UNY** menetapkan migrasi penuh ke **PQC Stateless**:

| Profil Akun UNY | Algoritma Standar | Ukuran Kunci Publik | Ukuran Tanda Tangan | Sifat Kunci | Peruntukan Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UNY-Citizen / UMKM** | **NIST FIPS 204 (`ML-DSA-65`)** | `1.952 bytes` | `3.309 bytes` | **100% Stateless** | Dompet harian warga desa, petani, warung, & anggota koperasi `QMC⁶` |
| **UNY-Treasury / Koperasi** | **NIST FIPS 205 (`SLH-DSA-SHA2-128s`)** | `32 bytes` | `7.856 bytes` | **100% Stateless (Hash-Only)** | Brankas cadangan `QMC⁶`, *timelock* tata kelola, & node validator |
| **Legacy Compatibility** | `ECDSA secp256k1` (Opsional / Opt-Out) | `33 / 65 bytes` | `65 bytes` | Stateless (Klasik) | Interoperabilitas sementara dengan dompet EVM standar |

---

## 2. Mekanisme Pemulihan Akun Sederhana & Perlindungan Warga Awam
1. **Satu Frasa Pemulihan Seumur Hidup (`Deterministic Seed`):**
   * Kunci privat `ML-DSA-65` diturunkan secara deterministik melalui `HKDF-SHA256(seed, "Q-CORE-UNY-MLDSA65-v1")`.
   * Pengguna cukup menyimpan satu catatan pemulihan (atau kartu pemulihan koperasi) tanpa khawatir indeks transaksi tidak sinkron saat ganti ponsel atau kehilangan sinyal.
2. **Transaksi Mikro Bersponsor (*Cooperative Gas Relay*):**
   * Anggota koperasi yang hanya memegang saldo utilitas riil (`KOPI`, `EDU`, `JAMU`, `ART`, `FOOD`) tetap dapat bertransaksi tanpa harus memahami pembelian koin gas `UTY`, karena pos koperasi dapat mensponsori biaya gas `UTY` secara terautentikasi.
3. **Alur Verifikasi Transaksi pada Node UQY (`txVersion = 0x02`):**
   * `Payload Canonical = SHA256(chainId || from || to || nonce || value || fee || qmc6Action)`
   * Node memverifikasi `ML_DSA_65.Verify(publicKey, Payload Canonical, signature) == true`.
   * Setelah valid, `nonce` dinaikkan `1`, transaksi dieksekusi ke dalam blok, dan `publicKey` tetap berlaku untuk transaksi berikutnya tanpa perlu rotasi wajib.
