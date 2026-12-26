const fs = require("fs");
const path = require("path");

const REQUIRED_HEADERS = [
  "record_id", "tanggal_survei", "koridor_wilayah", "provinsi", "kabupaten_kota",
  "nama_desa", "tipologi_desa", "kategori_penerima", "wallet_addr_uny", "tx_hash_uqy",
  "kode_aset_qmc6", "nominal_aset_unit", "poin_relawan_mato", "sumber_modal_sebelumnya",
  "bunga_beban_lama_pct", "penurunan_biaya_transaksi_pct", "status_verifikasi_lapangan"
];

const KORIDOR_LABELS = { 1: "Sumatera", 2: "Jawa & Bali", 3: "Kalimantan", 4: "Sulawesi", 5: "Nusa Tenggara", 6: "Maluku & Papua" };
const TIPOLOGI_LABELS = { 1: "Desa Petani / Perkebunan", 2: "Desa Nelayan Pesisir", 3: "Desa Campuran / UMKM Koperasi" };
const ASET_LABELS = { 0: "QMC (Icon Z)", 1: "KOPI", 2: "EDU", 3: "JAMU", 4: "ART", 5: "FOOD", 9: "UTY" };

function parseCsvLine(line) {
  const out = [];
  let cur = "", inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === ',' && !inQuotes) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function calcStats(arr) {
  const n = arr.length;
  if (n === 0) return null;
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (n - 1) : 0;
  const sd = Math.sqrt(variance);
  const sorted = [...arr].sort((a, b) => a - b);
  const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  return { n, mean, sd, median, min: sorted[0], max: sorted[n - 1] };
}

function pearsonR(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  return den === 0 ? 0 : num / den;
}

function analyzeFieldCsv(csvPath) {
  if (!fs.existsSync(csvPath)) {
    return { status: "AWAITING_REAL_FIELD_DATA", message: `Berkas belum ditemukan: ${csvPath}` };
  }
  const lines = fs.readFileSync(csvPath, "utf8").split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length === 0) throw new Error("CSV_EMPTY");

  const headers = parseCsvLine(lines[0]);
  if (JSON.stringify(headers) !== JSON.stringify(REQUIRED_HEADERS)) {
    throw new Error("CSV_HEADER_MISMATCH: Sesuaikan kolom dengan template_pendataan_lapangan_qmc6.csv");
  }

  if (lines.length === 1) {
    return {
      status: "AWAITING_REAL_FIELD_DATA",
      validRows: 0,
      message: "Header valid (17 variabel SPSS), namun 0 baris observasi lapangan tercatat (Zero-Dummy Policy aktif)."
    };
  }

  const rows = [];
  const rejected = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length !== REQUIRED_HEADERS.length) {
      rejected.push({ line: i + 1, reason: "COLUMN_COUNT_MISMATCH" });
      continue;
    }
    const obj = {};
    REQUIRED_HEADERS.forEach((h, idx) => obj[h] = cols[idx]);

    // Evidence-First Gate: Wajib punya wallet 0x (42 char), tx_hash 0x (66 char), dan status_verifikasi_lapangan == 1
    if (!/^0x[0-9a-fA-F]{40}$/.test(obj.wallet_addr_uny) || !/^0x[0-9a-fA-F]{64}$/.test(obj.tx_hash_uqy)) {
      rejected.push({ line: i + 1, record_id: obj.record_id, reason: "INVALID_ONCHAIN_EVIDENCE_HASH" });
      continue;
    }
    if (Number(obj.status_verifikasi_lapangan) !== 1) {
      rejected.push({ line: i + 1, record_id: obj.record_id, reason: "UNVERIFIED_FIELD_STATUS" });
      continue;
    }
    rows.push({
      ...obj,
      koridor_wilayah: Number(obj.koridor_wilayah),
      tipologi_desa: Number(obj.tipologi_desa),
      kode_aset_qmc6: Number(obj.kode_aset_qmc6),
      nominal_aset_unit: Number(obj.nominal_aset_unit),
      poin_relawan_mato: Number(obj.poin_relawan_mato),
      bunga_beban_lama_pct: Number(obj.bunga_beban_lama_pct),
      penurunan_biaya_transaksi_pct: Number(obj.penurunan_biaya_transaksi_pct),
    });
  }

  if (rows.length === 0) {
    return { status: "NO_VERIFIED_ROWS", validRows: 0, rejected };
  }

  const freqKoridor = {}, freqTipologi = {}, freqAset = {};
  for (const r of rows) {
    const kLabel = KORIDOR_LABELS[r.koridor_wilayah] || `Kode-${r.koridor_wilayah}`;
    const tLabel = TIPOLOGI_LABELS[r.tipologi_desa] || `Kode-${r.tipologi_desa}`;
    const aLabel = ASET_LABELS[r.kode_aset_qmc6] || `Kode-${r.kode_aset_qmc6}`;
    freqKoridor[kLabel] = (freqKoridor[kLabel] || 0) + 1;
    freqTipologi[tLabel] = (freqTipologi[tLabel] || 0) + 1;
    freqAset[aLabel] = (freqAset[aLabel] || 0) + 1;
  }

  const nominalStats = calcStats(rows.map(r => r.nominal_aset_unit));
  const matoStats = calcStats(rows.map(r => r.poin_relawan_mato));
  const bungaLamaStats = calcStats(rows.map(r => r.bunga_beban_lama_pct));
  const hematBiayaStats = calcStats(rows.map(r => r.penurunan_biaya_transaksi_pct));

  // Paired difference: Beban Lama (%) vs Tarif QMC6 (0.036%)
  const diffs = rows.map(r => r.bunga_beban_lama_pct - 0.036);
  const pairedStats = calcStats(diffs);
  const tStat = pairedStats && pairedStats.n > 1 && pairedStats.sd > 0
    ? pairedStats.mean / (pairedStats.sd / Math.sqrt(pairedStats.n))
    : null;

  const rMatoNominal = pearsonR(rows.map(r => r.poin_relawan_mato), rows.map(r => r.nominal_aset_unit));

  return {
    status: "ANALYZED_VERIFIED_EVIDENCE",
    validRows: rows.length,
    rejectedCount: rejected.length,
    rejected,
    frequencies: { koridor_wilayah: freqKoridor, tipologi_desa: freqTipologi, kode_aset_qmc6: freqAset },
    descriptives: {
      nominal_aset_unit: nominalStats,
      poin_relawan_mato: matoStats,
      bunga_beban_lama_pct: bungaLamaStats,
      penurunan_biaya_transaksi_pct: hematBiayaStats,
    },
    pairedSamplesTest: {
      comparison: "Beban Bunga/Ijon Lama (%) vs. Tarif Kliring QMC6 (0.036%)",
      meanDifferencePct: pairedStats ? pairedStats.mean : null,
      tStatistic: tStat,
      df: rows.length - 1,
    },
    correlation: {
      pair: "poin_relawan_mato <-> nominal_aset_unit",
      pearsonR: rMatoNominal,
    }
  };
}

if (require.main === module) {
  const target = process.argv[2] || path.join(__dirname, "../field-data/data_lapangan_riil.csv");
  const fallback = path.join(__dirname, "../field-data/template_pendataan_lapangan_qmc6.csv");
  const fileToRead = fs.existsSync(target) ? target : fallback;
  console.log("=== Q-CORE SPSS-STYLE FIELD ANALYZER ===");
  console.log("Target berkas:", fileToRead);
  console.log(JSON.stringify(analyzeFieldCsv(fileToRead), null, 2));
}

module.exports = { analyzeFieldCsv, REQUIRED_HEADERS };
