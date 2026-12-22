# STG-1ai — LAPORAN STATUS DAN PENYELARASAN PEMAHAMAN CORE TEAM

* **Status Dokumen:** Internal – Pembahasan dan Koordinasi Core Team (Bukan Spesifikasi Teknis Final)
* **Versi:** Draft V01
* **Tanggal:** 22 Desember 2026

---

## 1. Tujuan Dokumen
Dokumen ini disusun untuk menyamakan pemahaman seluruh anggota Core Team mengenai perkembangan aset digital, jaringan blockchain, serta posisi beberapa komponen dalam ekosistem **STG-1ai**. Informasi di dalam dokumen ini merupakan laporan status sementara berdasarkan pembahasan saat ini; hal-hal yang belum ditentukan tidak boleh dianggap sebagai keputusan final.

## 2. Arah Pengembangan Ekosistem STG-1ai
STG-1ai dirancang untuk memiliki jaringan blockchain mandiri di mana **UTY diposisikan sebagai Native Coin** (koin utama pada jaringan mandiri STG), bukan sekadar token yang menumpang pada jaringan pihak lain. Aset dari jaringan eksternal nantinya memerlukan mekanisme integrasi, pertukaran, atau *wrapping* yang dirumuskan dan diverifikasi secara terpisah oleh tim teknis.

## 3. Pemetaan Aset dan Jaringan (Acuan Koordinasi)

| Aset | Jaringan / Ekosistem Terkait | Status & Keterangan |
| :--- | :--- | :--- |
| **UTY** | Jaringan mandiri STG (`Q-CORE` / `UQY`) | Direncanakan sebagai **Native Coin** |
| **QSTATE** | Arbitrum | Token pada jaringan Arbitrum *(dibedakan dari mesin konsensus QSTATE protokol)* |
| **QTM** | BNB Chain | Token pada jaringan BNB Chain |
| **8081** | Ethereum | Token pada jaringan Ethereum (`0x2F39...A9b9`) |
| **WBTC** | Ethereum | Aset token yang terkait dengan ekosistem Bitcoin |
| **WETH** | Ethereum | Aset token pada jaringan Ethereum |
| **QBC (Qubicoin)** | Bitcoin | **Belum diterbitkan**; penerbitan & penyesuaian masih akan ditentukan |
| **AKSA** | Belum ditetapkan | **Belum final**; masih terkendala jaringan pada **Fase 4** |

> **Catatan:** Pemetaan ini merupakan acuan pembahasan internal saat ini, bukan hasil audit kontrak atau verifikasi teknis jaringan.

## 4. Status Khusus Aset Tertunda
* **QBC (Qubicoin):** Belum diterbitkan dan tidak boleh diperlakukan sebagai aset aktif. Masih menunggu keputusan konsep, kesiapan implementasi di ekosistem Bitcoin, parameter suplai, serta relasinya dengan STG dan `UTY`.
* **AKSA:** Masih berada pada **Fase 4** dan mengalami kendala jaringan token. Tidak boleh dianggap siap pakai sebelum identifikasi kendala, pemeriksaan kontrak/kompatibilitas jaringan, dan keputusan tindak lanjut Fase 4 selesai.

## 5. Prinsip Integrasi Lintas Jaringan (3 Pemisahan Wajib)
1. **Aset Asal:** Token atau koin pada jaringan asalnya.
2. **Mekanisme Integrasi:** *Bridge*, *swap*, atau *wrapping* (wajib mencakup penguncian aset, pembakaran saat penarikan, dan rekonsiliasi suplai).
3. **Aset Tujuan:** Representasi atau penyelesaian pada ekosistem STG sesuai aturan protokol.

## 6. Prinsip Kerja Core Team
* Tidak menganggap sesuatu sudah diterbitkan, aktif, atau selesai sebelum ada keputusan dan verifikasi teknis yang jelas.
* Membedakan secara konsisten antara **token `QSTATE` di Arbitrum** dengan **mekanisme tata kelola/konsensus `QSTATE`** pada arsitektur jaringan mandiri agar tidak terjadi kerancuan istilah di dalam tim.
