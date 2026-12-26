const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { analyzeFieldCsv, REQUIRED_HEADERS } = require("./spss_field_analyzer");
const { generateImpactMarkdown } = require("./generate_impact_report");

function run() {
  console.log("=== GATE SPSS-ANALYZER & REPORT GENERATOR: UJI STATISTIK DATA LAPANGAN ===");

  // 1. Verifikasi Zero-Dummy Policy pada templat resmi & penolakan pembuatan laporan jika belum ada data riil
  const tplPath = path.join(__dirname, "../field-data/template_pendataan_lapangan_qmc6.csv");
  const resTpl = analyzeFieldCsv(tplPath);
  assert.strictEqual(resTpl.status, "AWAITING_REAL_FIELD_DATA");
  assert.strictEqual(resTpl.validRows, 0);
  const noGen = generateImpactMarkdown(tplPath, "/tmp/should_not_exist.md");
  assert.strictEqual(noGen.generated, false);
  console.log("✅ [PASS 1/4] Kebijakan Zero-Dummy aktif: menolak pembuatan laporan tanpa data lapangan riil");

  // 2. Uji perhitungan statistik & penolakan baris tanpa bukti on-chain di /tmp
  const tmpCsv = "/tmp/test_spss_ephemeral.csv";
  const tmpMd = "/tmp/test_impact_ephemeral.md";
  const w1 = "0x1111111111111111111111111111111111111111";
  const tx1 = "0x" + "a".repeat(64);
  const tx2 = "0x" + "b".repeat(64);
  const tx3 = "0x" + "c".repeat(64);

  const lines = [
    REQUIRED_HEADERS.join(","),
    `TEST-01,2026-12-26,1,Aceh,Aceh Tengah,Desa Kopi,1,1,${w1},${tx1},1,100.00,10.00,1,15.00,14.96,1`,
    `TEST-02,2026-12-26,2,Jawa Barat,Indramayu,Desa Nelayan,2,1,${w1},${tx2},5,200.00,20.00,1,20.00,19.96,1`,
    `TEST-03,2026-12-26,6,Papua,Jayapura,Desa Pesisir,2,3,${w1},${tx3},2,300.00,30.00,2,25.00,24.96,1`,
    `BAD-HASH,2026-12-26,1,Aceh,Aceh Tengah,Desa Palsu,1,1,${w1},0x1234,1,500.00,50.00,1,30.00,29.96,1`,
    `UNVERIFIED,2026-12-26,1,Aceh,Aceh Tengah,Desa Belum,1,1,${w1},${tx1},1,500.00,50.00,1,30.00,29.96,0`,
  ];

  fs.writeFileSync(tmpCsv, lines.join("\n") + "\n");
  try {
    const out = analyzeFieldCsv(tmpCsv);
    assert.strictEqual(out.status, "ANALYZED_VERIFIED_EVIDENCE");
    assert.strictEqual(out.validRows, 3);
    assert.strictEqual(out.rejectedCount, 2);
    assert.strictEqual(out.descriptives.nominal_aset_unit.mean, 200);
    assert.strictEqual(out.descriptives.nominal_aset_unit.median, 200);
    assert.ok(out.pairedSamplesTest.tStatistic > 6);
    assert.ok(Math.abs(out.correlation.pearsonR - 1.0) < 1e-9);
    console.log("✅ [PASS 2/4] Filter bukti on-chain menolak baris cacat & menghitung Mean/SD/t-Test/Pearson r akurat");

    // 3. Uji pembuatan laporan eksekutif Markdown deterministik
    const gen = generateImpactMarkdown(tmpCsv, tmpMd);
    assert.strictEqual(gen.generated, true);
    assert.strictEqual(gen.validRows, 3);
    const mdText = fs.readFileSync(tmpMd, "utf8");
    assert.ok(mdText.includes("LAPORAN RINGKASAN EKSEKUTIF DAMPAK LAPANGAN 60%"));
    assert.ok(mdText.includes("Paired-Samples t-Test") && mdText.includes(gen.csvSha256));
    console.log("✅ [PASS 3/4] Generator laporan eksekutif Markdown tervalidasi dengan sidik jari SHA-256");
  } finally {
    fs.rmSync(tmpCsv, { force: true });
    fs.rmSync(tmpMd, { force: true });
  }

  // 4. Pastikan tidak ada berkas fiktif tertinggal di field-data/
  const fieldFiles = fs.readdirSync(path.join(__dirname, "../field-data")).sort();
  assert.deepStrictEqual(fieldFiles, ["SPSS_CODEBOOK_GRASSROOTS_60PCT.md", "template_pendataan_lapangan_qmc6.csv"]);
  console.log("✅ [PASS 4/4] Direktori field-data/ bersih dari berkas tiruan");
}

run();
