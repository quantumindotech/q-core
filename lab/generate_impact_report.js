const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { analyzeFieldCsv } = require("./spss_field_analyzer");

function fmtNum(v, dec = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return "N/A";
  return Number(v).toFixed(dec);
}

function renderFreqTable(title, freqObj) {
  const entries = Object.entries(freqObj || {});
  const total = entries.reduce((acc, [, c]) => acc + c, 0);
  if (entries.length === 0) return `### ${title}\n_Belum ada data._\n`;
  let out = `### ${title}\n| Kategori | Frekuensi ($n$) | Persentase (%) |\n| :--- | :---: | :---: |\n`;
  for (const [k, c] of entries) {
    const pct = total > 0 ? ((c / total) * 100).toFixed(2) : "0.00";
    out += `| ${k} | ${c} | ${pct}% |\n`;
  }
  out += `| **Total** | **${total}** | **100.00%** |\n`;
  return out;
}

function generateImpactMarkdown(csvPath, outMdPath) {
  const res = analyzeFieldCsv(csvPath);
  if (res.status !== "ANALYZED_VERIFIED_EVIDENCE") {
    return { generated: false, status: res.status, message: res.message || "Belum ada baris terverifikasi." };
  }

  const rawCsv = fs.readFileSync(csvPath);
  const csvSha256 = crypto.createHash("sha256").update(rawCsv).digest("hex");
  const d = res.descriptives;
  const pt = res.pairedSamplesTest;
  const corr = res.correlation;

  const md = `# LAPORAN RINGKASAN EKSEKUTIF DAMPAK LAPANGAN 60% (QMC⁶ & UTY)

* **Kode Laporan:** \`QCORE-IMPACT-REPORT-2027\`
* **Sumber Data Primer:** \`${path.basename(csvPath)}\`
* **Sidik Jari Integritas CSV (\`SHA-256\`):** \`${csvSha256}\`
* **Jumlah Observasi Terverifikasi On-Chain ($N$):** **${res.validRows} responden/transaksi valid** (${res.rejectedCount} baris ditolak karena belum memenuhi bukti on-chain)

---

## 1. Ringkasan Eksekutif
Berdasarkan pengolahan data primer lapangan yang terverifikasi dengan alamat dompet *stateless* \`UNY\` dan hash transaksi terkonfirmasi pada jaringan Layer-1 \`UQY\`:
* **Rata-rata penyaluran/transaksi aset riil:** **${fmtNum(d.nominal_aset_unit.mean)} unit** (Median: **${fmtNum(d.nominal_aset_unit.median)} unit**, Rentang: ${fmtNum(d.nominal_aset_unit.min)} – ${fmtNum(d.nominal_aset_unit.max)}).
* **Beban bunga/potongan ijon sebelumnya:** Rata-rata **${fmtNum(d.bunga_beban_lama_pct.mean)}%** (SD: ${fmtNum(d.bunga_beban_lama_pct.sd)}%).
* **Penurunan biaya transaksi setelah beralih ke kliring mikro \`QMC⁶\` (\`0,036%\`):** Rata-rata penghematan sebesar **${fmtNum(d.penurunan_biaya_transaksi_pct.mean)}%** per siklus.

---

## 2. Distribusi Frekuensi Spasial, Tipologi Desa & Aset

${renderFreqTable("A. Sebaran Koridor Wilayah", res.frequencies.koridor_wilayah)}
${renderFreqTable("B. Tipologi Desa Sasaran (Petani vs. Nelayan Pesisir)", res.frequencies.tipologi_desa)}
${renderFreqTable("C. Komposisi Aset QMC⁶ & UTY", res.frequencies.kode_aset_qmc6)}

---

## 3. Statistik Deskriptif Variabel Utama (Gaya SPSS)

| Variabel Penelitian | $N$ | Mean | Std. Deviation | Median | Minimum | Maximum |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Nominal Aset Disalurkan (Unit) | ${d.nominal_aset_unit.n} | ${fmtNum(d.nominal_aset_unit.mean)} | ${fmtNum(d.nominal_aset_unit.sd)} | ${fmtNum(d.nominal_aset_unit.median)} | ${fmtNum(d.nominal_aset_unit.min)} | ${fmtNum(d.nominal_aset_unit.max)} |
| Poin Kontribusi Relawan (\`MATO\`) | ${d.poin_relawan_mato.n} | ${fmtNum(d.poin_relawan_mato.mean)} | ${fmtNum(d.poin_relawan_mato.sd)} | ${fmtNum(d.poin_relawan_mato.median)} | ${fmtNum(d.poin_relawan_mato.min)} | ${fmtNum(d.poin_relawan_mato.max)} |
| Beban Bunga / Ijon Lama (%) | ${d.bunga_beban_lama_pct.n} | ${fmtNum(d.bunga_beban_lama_pct.mean)}% | ${fmtNum(d.bunga_beban_lama_pct.sd)}% | ${fmtNum(d.bunga_beban_lama_pct.median)}% | ${fmtNum(d.bunga_beban_lama_pct.min)}% | ${fmtNum(d.bunga_beban_lama_pct.max)}% |
| Penghematan Biaya Transaksi (%) | ${d.penurunan_biaya_transaksi_pct.n} | ${fmtNum(d.penurunan_biaya_transaksi_pct.mean)}% | ${fmtNum(d.penurunan_biaya_transaksi_pct.sd)}% | ${fmtNum(d.penurunan_biaya_transaksi_pct.median)}% | ${fmtNum(d.penurunan_biaya_transaksi_pct.min)}% | ${fmtNum(d.penurunan_biaya_transaksi_pct.max)}% |

---

## 4. Uji Hipotesis & Korelasi Dampak
1. **Paired-Samples t-Test (\`${pt.comparison}\`):**
   - Selisih rata-rata (*Mean Difference*): **${fmtNum(pt.meanDifferencePct)}%**
   - Nilai $t$-statistik: **${fmtNum(pt.tStatistic, 4)}** (Derajat kebebasan / $df$ = **${pt.df}**)
2. **Korelasi Pearson (\`${corr.pair}\`):**
   - Koefisien korelasi ($r$): **${fmtNum(corr.pearsonR, 4)}**

---
*Dokumen ini dihasilkan secara deterministik oleh \`lab/generate_impact_report.js\` berdasarkan data terverifikasi on-chain tanpa manipulasi angka.*
`;

  fs.mkdirSync(path.dirname(outMdPath), { recursive: true });
  fs.writeFileSync(outMdPath, md);
  return { generated: true, outputPath: outMdPath, validRows: res.validRows, csvSha256 };
}

if (require.main === module) {
  const csvTarget = process.argv[2] || path.join(__dirname, "../field-data/data_lapangan_riil.csv");
  const mdTarget = process.argv[3] || path.join(__dirname, "../docs/LAPORAN_DAMPAK_LAPANGAN_60PCT.md");
  const result = generateImpactMarkdown(csvTarget, mdTarget);
  console.log(JSON.stringify(result, null, 2));
}

module.exports = { generateImpactMarkdown };
