# WHITE PAPER V01 — RAHASIA LAB
## UTY — Pelopor PQC Menuju QEBECE

* **Tagline:** *"AMAN ITU ADA DI TITIK MAHAL"*
* **Status:** Dokumen Konseptual V01 (Product Readiness & OEM Blueprint — Belum Produksi Massal)
* **Klasifikasi:** Rahasia Lab
* **Pengembangan Lanjutan:** V02 — Repo 1AI

---

## 1. Latar Belakang: Masalahnya
Bitcoin memiliki fondasi keamanan kriptografi yang kuat berdasarkan matematika dan algoritma kriptografi klasik. Namun, terdapat dua tantangan besar yang perlu diperhatikan:
* **A. Risiko Manusia (*Human Factor*):** Manusia dapat melakukan kesalahan dalam menyimpan *seed phrase* atau *private key*. Kehilangan, pencurian, dan kebocoran informasi menjadi ancaman nyata bagi keamanan aset digital.
* **B. HNDL (*Harvest Now, Decrypt Later*):** Pihak lawan mengumpulkan data terenkripsi saat ini untuk mencoba membukanya di masa depan ketika komputasi kuantum sudah cukup kuat (*Q-Day*).

**Kesimpulan:** Tidak ada alasan untuk menunda persiapan menuju *Post-Quantum Cryptography* (PQC). PQC harus mulai dipersiapkan sekarang, bukan menunggu Q-Day.

---

## 2. Solusi: UTY Sebagai Pelopor (Konsep Mutasi Qebece)
UTY mengambil posisi sebagai pelopor dalam persiapan ekosistem PQC, tanpa harus menunggu Bitcoin melakukan migrasi terlebih dahulu.

| Keterangan | Jumlah |
| :--- | :--- |
| **Total Awal** | `21.000.000 × 2` |
| **Total Hasil Penggandaan** | `42.000.000` |
| **Hasil Setelah Proses Burn** | `8.081 Qebece` |
| **Rasio Mutasi** | `1 Qebece = 10.000 UTY` |
| **Total UTY Terkait Mutasi** | `80.810.000 UTY` |

> **Target Strategis & Catatan Rekayasa:** Apabila ekosistem `8.081 Qebece` berhasil dibangun dan diverifikasi, konsep *Straight Swap* BTC menuju Qebece dapat dikaji sebagai tahapan migrasi berikutnya dengan jaminan mutu, rasio konversi yang jelas terhadap parameter genesis UTY (`6.283.185.310 UTY`), dan audit keamanan yang wajib ditetapkan pada V02.

---

## 3. Produk Perangkat Keras: USB Key — Senjata Aman
* **Fungsi Inti:** Perangkat keamanan digital khusus yang mengintegrasikan **AI Offline** dan sistem pengelolaan kunci terisolasi (*air-gapped key management*) untuk menghadapi ancaman pencurian kunci, HNDL, dan risiko kriptografi masa depan.
* **Identitas Desain:** Desain fisik unik sebagai identitas produk keamanan (catatan legal/kepabeanan: untuk pengiriman ekspor/impor OEM lintas negara, pastikan bentuk dan penamaan kemasan mematuhi regulasi barang umum/elektronik agar tidak tertahan aturan replika).
* **Harga Target:** `Rp1.200.000` per unit (*"Aman itu ada di titik mahal"* — keamanan adalah investasi perlindungan, bukan sekadar aksesori).

---

## 4. Teknologi Inti: Circle Rotaries Key (Konsep Anti-Bandit HNDL)
1. Perangkat tidak menyimpan seluruh kunci pada satu titik penyimpanan permanen.
2. Kunci dikelola melalui media eksternal terpisah (USB, MicroSD, atau *Cold Ledger*).
3. Siklus rotasi berkala: `Key A → Key B → Key C → Key A Baru`.
4. Kunci lama dinonaktifkan secara permanen setelah rotasi dan validasi berhasil.
5. **Catatan Teknis Audit:** Rotasi kunci saja tidak otomatis mengatasi HNDL untuk data historis yang sudah tersadap; wajib dipadukan dengan algoritma PQC tervalidasi (`pqc_research_module.js`), enkripsi data historis, dan pengujian keamanan menyeluruh pada V02.

---

## 5. AI Offline: Pemandu Rotaries
* Beroperasi **100% offline** melalui sistem *booting* mandiri di dalam perangkat.
* Tidak mengirimkan data kunci ke server eksternal mana pun.
* Memandu pengguna menjalankan prosedur rotasi kunci, memberi notifikasi, mendeteksi anomali, serta mendukung prosedur penguncian darurat (*recovery*).
* **Peran:** Pemandu keamanan digital, bukan pengganti algoritma kriptografi inti.

---

## 6. Kelas Produk & Proyeksi Tahap Awal (Gross Revenue)

| Kelas Produk | Alokasi / Target Pasar | Unit | Harga Satuan | Proyeksi Nilai Kotor (*Gross*) |
| :--- | :--- | :--- | :--- | :--- |
| **Kelas I — AI for Program Insider** | 31 Validator + 1 Don (Internal Validasi, tidak dijual bebas) | `32` | `Rp1.200.000` | `Rp38.400.000` |
| **Kelas II — For Gift** | Pemegang UTY (Hadiah dari Keysource & Revenue) | *Alokasi Khusus* | — | — |
| **Kelas III — For Buy Now (Tahap 2)** | Masyarakat Umum, Enterprise, OEM | `100` | `Rp1.200.000` | `Rp120.000.000` |
| **Kelas III — For Buy Now (Tahap 3)** | Ekspansi Enterprise & OEM | `1.000` | `Rp1.200.000` | `Rp1.200.000.000` |

*(Catatan Keuangan: Angka di atas adalah proyeksi penjualan kotor, belum memperhitungkan HPP perangkat keras, riset AI, distribusi, pajak, dan operasional).*

---

## 7. Prinsip Perjalanan & Visi Strategis
* **Prinsip Dasar:** Keluarga sejahtera terlebih dahulu, baru berangkat ekspansi/merantau.
* **Rute Visi Global:** Haji → Cordoba → Umrah → Belgia → Makkah → Madinah → Spanyol → Tokyo → Dallas.

---
**RAHASIA LAB — V01 Conceptual Blueprint | Next Stage: V02 (Repo 1AI)**
