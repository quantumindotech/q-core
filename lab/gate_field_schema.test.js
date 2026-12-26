const assert = require("assert");
const fs = require("fs");

function run() {
  console.log("=== GATE FIELD-DATA: VALIDASI SKEMA CSV, CODEBOOK & OFFLINE COLLECTOR ===");

  const csvRaw = fs.readFileSync("field-data/template_pendataan_lapangan_qmc6.csv", "utf8").trim();
  const lines = csvRaw.split("\n").filter(Boolean);
  assert.strictEqual(lines.length, 1, "Templat CSV harus murni header tanpa data fiktif");

  const headers = lines[0].split(",");
  const expectedHeaders = [
    "record_id", "tanggal_survei", "koridor_wilayah", "provinsi", "kabupaten_kota",
    "nama_desa", "tipologi_desa", "kategori_penerima", "wallet_addr_uny", "tx_hash_uqy",
    "kode_aset_qmc6", "nominal_aset_unit", "poin_relawan_mato", "sumber_modal_sebelumnya",
    "bunga_beban_lama_pct", "penurunan_biaya_transaksi_pct", "status_verifikasi_lapangan"
  ];
  assert.deepStrictEqual(headers, expectedHeaders);

  const codebook = fs.readFileSync("field-data/SPSS_CODEBOOK_GRASSROOTS_60PCT.md", "utf8");
  for (const col of expectedHeaders) {
    assert.ok(codebook.includes("`" + col + "`"), `Kolom ${col} wajib terdokumentasi di SPSS Codebook`);
  }
  assert.ok(codebook.includes("9.869.604.420 QMC") && codebook.includes("75.265 Desa"));

  const collectorHtml = fs.readFileSync("portal/field_survey_collector.html", "utf8");
  assert.ok(collectorHtml.includes("QCORE_FIELD_SURVEY_ROWS_V1") && collectorHtml.includes("data_lapangan_riil.csv"));
  assert.ok(collectorHtml.includes("0x[0-9a-fA-F]{40}") && collectorHtml.includes("0x[0-9a-fA-F]{64}"));

  console.log("✅ [PASS 1/4] Header CSV 17-variabel tervalidasi & bebas data fiktif");
  console.log("✅ [PASS 2/4] Seluruh 17 variabel cocok 100% dengan SPSS Codebook Sabang-Merauke");
  console.log("✅ [PASS 3/4] Pemetaan kapasitas makro 60% & fokus intervensi desa tersemat di Codebook");
  console.log("✅ [PASS 4/4] Formulir lapangan offline-first (field_survey_collector.html) tervalidasi");
}

run();
