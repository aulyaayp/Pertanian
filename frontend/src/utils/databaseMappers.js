function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function asNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function makeRegion(row) {
  return [row.desa, row.kecamatan, row.kabupaten].filter(Boolean).join(", ") || row.kode_wilayah || row.wilayah || row.alamat || "Wilayah belum diisi";
}

export function mapDatabaseFarmer(row, { lots = [], rentals = [] } = {}) {
  const id = String(row.id);
  const blocks = asArray(row.blok_lahan).map((block) => ({
    id: String(block.id),
    label: block.kode_blok || `Blok ${block.id}`,
    areaHa: asNumber(block.luas_ha),
    location: block.lokasi || makeRegion(row),
    commodity: block.komoditas || "Komoditas belum diisi",
    soilType: block.jenis_tanah || "-",
    status: block.status || "tanam",
    plantedAt: block.tanggal_tanam || null,
    expectedHarvestAt: block.perkiraan_panen || null,
  }));
  const farmerLots = lots
    .filter((lot) => String(lot.petani_id) === id)
    .map((lot) => ({
      id: String(lot.id),
      type: "jual",
      date: lot.tanggal_panen || lot.created_at,
      summary: `Panen ${lot.komoditas || "komoditas"} · ${asNumber(lot.berat_bersih_kg).toLocaleString("id-ID")} kg`,
      valueIdr: asNumber(lot.biaya_produksi_total),
      status: lot.status || "tercatat",
    }));
  const farmerRentals = rentals
    .filter((rental) => String(rental.petani_id) === id)
    .map((rental) => ({
      id: String(rental.id),
      type: "sewa",
      date: rental.tanggal_sewa,
      summary: `Jadwal sewa alat · ${rental.durasi || "-"} hari`,
      valueIdr: asNumber(rental.total_biaya),
      status: String(rental.status || "DRAF").toLowerCase(),
    }));
  const memberStatus = String(row.status_anggota || "baru").toLowerCase();

  return {
    id,
    memberNo: row.nomor_anggota || row.kode_petani || id,
    name: row.nama_lengkap || "Nama belum diisi",
    phone: row.no_hp || "",
    region: makeRegion(row),
    membershipStatus: ["member", "aktif", "anggota"].includes(memberStatus) ? "aktif" : "calon",
    joinedAt: row.created_at || row.tanggal_daftar || null,
    dataConsent: Boolean(row.persetujuan_data),
    consentDate: row.tanggal_persetujuan || null,
    landBlocks: blocks,
    history: [...farmerLots, ...farmerRentals].sort((a, b) => Date.parse(b.date || "") - Date.parse(a.date || "")),
    databaseStatus: memberStatus,
    nik: row.nik || null,
  };
}

export function mapDatabaseMarketPrice(row) {
  const price = asNumber(row.harga);
  const dateValue = row.tanggal_data || row.created_at || null;
  const ageHours = dateValue ? (Date.now() - Date.parse(dateValue)) / 3_600_000 : Infinity;
  return {
    id: String(row.id),
    commodity: row.komoditas || "Komoditas",
    shortName: row.nama_singkat || row.komoditas || "Harga pasar",
    grade: row.mutu_grade ? (/^grade\s/i.test(row.mutu_grade) ? row.mutu_grade : `Grade ${row.mutu_grade}`) : "Semua mutu",
    region: row.wilayah || "Wilayah belum diisi",
    tier: row.tingkat_harga || "Pasar",
    pricePerKg: price,
    prevPricePerKg: price,
    changePct: 0,
    source: row.sumber_data || "Database harga pasar",
    updatedAt: dateValue,
    isStale: !Number.isFinite(ageHours) || ageHours > 48,
    shelfLifeHintDays: null,
    unit: row.satuan || "Rp/kg",
    hppHap: row.hpp_hap == null ? null : asNumber(row.hpp_hap),
    weatherForecast: asObject(row.prakiraan_cuaca_3hari),
  };
}

export function mapDatabaseBuyer(row) {
  const requirements = asArray(row.kebutuhan);
  const requirement = requirements[0] || {};
  const grade = requirement.mutu_grade;
  const paymentTerm = requirement.tempo_cara_bayar || "Belum ditentukan";
  const paymentDays = String(paymentTerm).match(/\d+/)?.[0];
  return {
    id: String(row.id),
    name: row.nama_usaha || "Pembeli",
    nib: row.nib || "-",
    region: row.alamat || "Alamat belum diisi",
    phone: row.kontak_person || "",
    commodity: requirement.komoditas || "Kebutuhan belum diisi",
    acceptedGrades: grade ? [String(grade).toLowerCase().startsWith("grade") ? grade : `Grade ${grade}`] : [],
    minVolumeKg: asNumber(requirement.volume_min_kg, asNumber(requirement.volume_kg)),
    maxVolumeKg: asNumber(requirement.volume_kg),
    maxPricePerKg: asNumber(requirement.harga_beli_max),
    paymentTermDays: asNumber(paymentDays),
    paymentTerm,
    pickupSchedule: requirement.jadwal_terima || requirement.periode || "Belum ditentukan",
    validUntil: requirement.masa_berlaku || null,
    rating: asNumber(row.penilaian_ketepatan_bayar),
    requirements: requirements,
  };
}

export function mapDatabaseProvider(row) {
  return {
    id: String(row.id),
    name: row.nama_penyedia || "Penyedia alat",
    phone: row.kontak || "",
    region: row.wilayah_layanan || "Wilayah belum diisi",
    rating: asNumber(row.penilaian),
  };
}

export function mapDatabaseEquipment(row, providers = [], rentals = []) {
  const providerId = String(row.penyedia_id ?? "");
  const provider = providers.find((item) => item.id === providerId);
  const bookedDates = rentals
    .filter((rental) => String(rental.alat_id) === String(row.id) && !["BATAL", "DIBATALKAN", "REJECTED"].includes(String(rental.status || "").toUpperCase()))
    .map((rental) => rental.tanggal_sewa && String(rental.tanggal_sewa).slice(0, 10))
    .filter(Boolean);
  const downPayment = asNumber(row.uang_muka);
  return {
    id: String(row.id),
    type: row.jenis_alat || "Alat pertanian",
    name: row.nama_alat || row.jenis_alat || "Alat pertanian",
    providerId,
    providerName: provider?.name || row.nama_penyedia || "Penyedia alat",
    billingUnit: row.satuan_tarif || "unit",
    baseRateIdr: asNumber(row.tarif),
    operatorFeePerDayIdr: asNumber(row.biaya_operator),
    fuelEstimatePerUnitIdr: asNumber(row.biaya_bbm),
    deliveryFeeIdr: asNumber(row.biaya_antar_jemput),
    downPaymentPct: downPayment <= 1 ? downPayment * 100 : downPayment,
    bookedDates,
    notes: row.ketentuan_batal || row.kapasitas || "",
    fine: asNumber(row.denda),
    capacity: row.kapasitas || null,
  };
}

export function mapDatabaseRental(row) {
  return {
    id: String(row.id),
    equipmentId: String(row.alat_id),
    farmerId: String(row.petani_id),
    blockId: row.blok_lahan_id == null ? null : String(row.blok_lahan_id),
    startDate: row.tanggal_sewa,
    durationDays: asNumber(row.durasi),
    areaHa: asNumber(row.luas_ha),
    totalCostIdr: asNumber(row.total_biaya),
    status: String(row.status || "DRAF").toLowerCase(),
    bookedDates: row.tanggal_sewa ? [String(row.tanggal_sewa).slice(0, 10)] : [],
  };
}

export function mapDatabaseDraft(row) {
  const inputs = asObject(row.angka_masukan);
  const result = asObject(row.hasil_hitung);
  const type = String(row.jenis || "").toLowerCase();
  const track = /sewa|rent|alat|jalur.?b|^b$/.test(type) ? "B" : "A";
  const rawStatus = String(row.status || "DRAF").toUpperCase();
  const decision = ["APPROVED", "LOCKED", "DISETUJUI", "TERKUNCI"].includes(rawStatus) ? "APPROVED" : ["REJECTED", "DITOLAK"].includes(rawStatus) ? "REJECTED" : "PENDING";
  const commodity = inputs.komoditas || inputs.commodity || inputs.jenis_alat || inputs.equipmentType || (track === "B" ? "Sewa alat" : "Panen");
  return {
    id: String(row.id ?? row.nomor_draf),
    nomorDraf: row.nomor_draf || String(row.id ?? ""),
    decision,
    track,
    version: asNumber(row.versi, 1),
    commodity,
    quantityKg: asNumber(inputs.berat_bersih_kg ?? inputs.netWeightKg ?? inputs.quantityKg),
    operationalCost: asNumber(inputs.biaya_produksi_total ?? inputs.operationalCost),
    shelfLifeDays: asNumber(inputs.sisa_umur_simpan_hari ?? inputs.shelfLifeDays, 1),
    safePricePerKg: asNumber(result.safePricePerKg ?? result.harga_aman),
    targetBuyerPricePerKg: asNumber(result.targetBuyerPricePerKg ?? result.harga_target),
    revisedPricePerKg: asNumber(result.revisedPricePerKg ?? result.harga_revisi),
    reasoning: row.alasan_ai || "Draf tersimpan pada tabel draf_keputusan.",
    createdAt: row.created_at,
    date: row.created_at,
    farmerId: inputs.petani_id ? String(inputs.petani_id) : null,
    farmerName: inputs.nama_petani || null,
    buyerName: inputs.nama_pembeli || null,
    title: row.nomor_draf || `Draf ${commodity}`,
    rawInputs: inputs,
    rawCalculation: result,
    warnings: Array.isArray(row.peringatan_ai) ? row.peringatan_ai : row.peringatan_ai ? [String(row.peringatan_ai)] : [],
    dibuatOleh: row.dibuat_oleh || null,
    databaseStatus: rawStatus,
  };
}

export function mapDatabaseAuditLog(row) {
  const decision = String(row.keputusan || "aktivitas").toLowerCase();
  const action = /setujui|approve|kunci/.test(decision)
    ? "setujui_dan_kunci"
    : /tolak|reject/.test(decision)
      ? "tolak_draf"
      : /revisi|ubah/.test(decision)
        ? "ubah_hitung_ulang"
        : /draf|buat/.test(decision)
          ? "buat_draf"
          : /harga|pasar/.test(decision)
            ? "input_harga_manual"
            : decision;
  return {
    id: String(row.id),
    timestamp: row.created_at || row.waktu || null,
    actor: row.nama_pengguna || row.user_name || (row.user_id ? `Pengguna ${row.user_id}` : "Sistem"),
    role: row.role || "",
    action,
    decision: row.keputusan || "",
    draftId: row.nomor_draf || row.draf_id || null,
    version: asNumber(row.versi, 1),
    farmerId: row.petani_id || null,
    farmerName: row.nama_petani || "-",
    reason: row.alasan || row.keputusan || "Aktivitas tercatat di audit_log.",
    oldValue: asObject(row.nilai_lama),
    newValue: asObject(row.nilai_baru),
  };
}
