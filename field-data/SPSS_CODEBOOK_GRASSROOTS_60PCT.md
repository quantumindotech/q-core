# BUKU KODE VARIABEL LAPANGAN (SPSS CODEBOOK) — PROGRAM PEMBERDAYAAN 60% QMC⁶ & UTY

* **Kode Instrumen:** `QCORE-FIELD-SPSS-2027-001`
* **Templat CSV Resmi:** `field-data/template_pendataan_lapangan_qmc6.csv`
* **Aturan Integritas Data:** Dilarang keras mengisi angka simulasi atau fiktif. Setiap baris wajib memiliki bukti transaksi *on-chain* (`tx_hash_uqy`) dan dompet warga/koperasi (`wallet_addr_uny`) yang dapat diaudit oleh **OCTO-Sentinel**.

---

## Kamus Variabel & Skala Pengukuran (Siap Impor SPSS)

| No | Nama Variabel (`CSV Header`) | Tipe SPSS | Skala (*Measure*) | Keterangan & Kode Nilai (*Value Labels*) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `record_id` | String (`A24`) | Nominal | Kode unik observasi lapangan (Format: `PROV-KAB-YYYYMMDD-0001`) |
| 2 | `tanggal_survei` | Date (`YYYY-MM-DD`) | Scale | Tanggal pencatatan transaksi/penyaluran di lapangan |
| 3 | `koridor_wilayah` | Numeric (`F1`) | Nominal | `1` = Sumatera, `2` = Jawa & Bali, `3` = Kalimantan, `4` = Sulawesi, `5` = Nusa Tenggara, `6` = Maluku & Papua |
| 4 | `provinsi` | String (`A40`) | Nominal | Nama provinsi lokasi desa sasaran |
| 5 | `kabupaten_kota` | String (`A40`) | Nominal | Nama kabupaten/kota lokasi desa sasaran |
| 6 | `nama_desa` | String (`A50`) | Nominal | Nama desa petani atau desa nelayan pesisir |
| 7 | `tipologi_desa` | Numeric (`F1`) | Nominal | `1` = Desa Petani / Perkebunan, `2` = Desa Nelayan Pesisir, `3` = Desa Campuran / UMKM Koperasi |
| 8 | `kategori_penerima` | Numeric (`F1`) | Nominal | `1` = Petani / Nelayan Individu, `2` = Warung / Kios Desa, `3` = Koperasi / Kelompok Tani-Nelayan, `4` = Lembaga Pendidikan / Kesehatan Desa |
| 9 | `wallet_addr_uny` | String (`A42`) | Nominal | Alamat publik dompet PQC Stateless UNY (`0x...`) |
| 10 | `tx_hash_uqy` | String (`A66`) | Nominal | Hash transaksi terkonfirmasi pada blok UQY (`0x...`) |
| 11 | `kode_aset_qmc6` | Numeric (`F1`) | Nominal | `0` = `QMC` (Icon Z), `1` = `KOPI`, `2` = `EDU`, `3` = `JAMU`, `4` = `ART`, `5` = `FOOD`, `9` = `UTY` |
| 12 | `nominal_aset_unit` | Numeric (`F12.2`) | Scale | Jumlah unit aset yang disalurkan atau ditransaksikan (satuan desimal standar) |
| 13 | `poin_relawan_mato` | Numeric (`F10.2`) | Scale | Akumulasi poin kontribusi relawan (`MATO`) yang tercatat pada siklus tersebut |
| 14 | `sumber_modal_sebelumnya` | Numeric (`F1`) | Nominal | `1` = Tengkulak / Ijon, `2` = Pinjaman Berbunga Tinggi, `3` = Bank Konvensional, `4` = Modal Sendiri Terbatas |
| 15 | `bunga_beban_lama_pct` | Numeric (`F6.2`) | Scale | Estimasi beban bunga/potongan ijon sebelum menggunakan QMC⁶ (`%` per siklus panen/melaut) |
| 16 | `penurunan_biaya_transaksi_pct` | Numeric (`F6.2`) | Scale | Selisih penghematan biaya setelah beralih ke tarif kliring mikro QMC⁶ `0,036%` (`%`) |
| 17 | `status_verifikasi_lapangan` | Numeric (`F1`) | Ordinal | `1` = Terverifikasi Koordinator Desa & `tx_hash_uqy` Valid, `0` = Menunggu Verifikasi |

---

## Rencana Uji Statistik Terstruktur (Setelah Data Primer Terkumpul)
1. **Statistik Deskriptif & Distribusi Spasial:** Frekuensi penyaluran per koridor wilayah (`koridor_wilayah`), tipologi desa (`tipologi_desa`), dan komposisi aset `QMC⁶` (`kode_aset_qmc6`).
2. **Uji Beda Berpasangan (*Paired-Samples T-Test* / *Wilcoxon Signed-Rank Test*):** Membandingkan beban biaya pembiayaan/transaksi sebelum (`bunga_beban_lama_pct`) dan sesudah pemanfaatan kliring mikro `QMC⁶` (`0,036%`) pada kelompok petani dan nelayan pesisir.
3. **Korelasi & Regresi Dampak Koperasi (`MATO` vs. Perputaran Utilitas):** Mengukur hubungan antara pendampingan relawan (`poin_relawan_mato`) terhadap volume transaksi produktif desa (`nominal_aset_unit`).
## Pemetaan Baseline Makro & Kapasitas Alokasi 60% (`QMC⁶`) untuk Briefing Tim Lapangan

| Indikator Makro & Kapasitas Protokol | Angka Acuan | Keterangan Operasional Tim Lapangan |
| :--- | :--- | :--- |
| **Total Penduduk & Desa Indonesia** | **~281,6 Juta Jiwa** / **~75.265 Desa** | Basis sasaran pemerataan akses ekonomi desa petani dan desa nelayan pesisir dari Sabang sampai Merauke. |
| **Koperasi Aktif Nasional** | **~130.119 Unit Koperasi** | Rasio nasional ~2.164 penduduk per koperasi; tim lapangan memprioritaskan desa yang belum terhubung likuiditas digital harian. |
| **Total Alokasi Backbone 60% (`QMC⁶`)** | **`9.869.604.420 QMC`** (dari batas `16,449 Miliar QMC`) | Dicetak secara bertahap hanya dengan jaminan cadangan utilitas riil **1:1** (`KOPI`, `EDU`, `JAMU`, `ART`, `FOOD`). |
| **Proyeksi Kapasitas Rata-Rata per Desa** | **`~131.131,40 QMC / desa`** | Menopang perputaran modal kerja koperasi desa dan warung sembako bertarif **`0,036%`** tanpa bunga maupun jeratan ijon. |
| **Proyeksi Kapasitas Rata-Rata per Koperasi** | **`~75.850,60 QMC / koperasi`** | Likuiditas kliring mikro harian berbasis dompet *stateless* `UNY` (`ML-DSA-65`). |

### Tiga Fokus Intervensi Utama Tim Lapangan
1. **Simpul Lumbung Pangan & Hasil Bumi (`KOPI` & `FOOD`):** Mengaktifkan transaksi tunai digital pada koperasi tani dan tempat pelelangan ikan nelayan untuk memutus praktik bayar tunda/ijon tengkulak.
2. **Simpul Kebutuhan Dasar & Pendidikan (`EDU` & `JAMU`):** Menghubungkan warung desa, sekolah, dan pos kesehatan herbal ke dompet warga `UNY` agar dana bantuan berputar di dalam ekonomi desa.
3. **Pencatatan Offline-First (`portal/field_survey_collector.html`):** Tim lapangan mencatat setiap penyaluran secara *offline* di ponsel dan mengekspornya ke `field-data/data_lapangan_riil.csv` untuk dianalisis menggunakan `node lab/spss_field_analyzer.js`.
