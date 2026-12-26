const assert = require("assert");
const fs = require("fs");

function run() {
  console.log("=== GATE FIELD-DATA: VALIDASI SKEMA CSV & SPSS CODEBOOK (60% IMPACT) ===");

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

  console.log("✅ [PASS 1/2] Header CSV 17-variabel tervalidasi & bebas data fiktif");
  console.log("✅ [PASS 2/2] Seluruh 17 variabel cocok 100% dengan SPSS Codebook Sabang-Merauke");
}

run();
