import { auditLogs, buyers, coopRules, cooperativeProfile, demoUsers, drafts, equipmentCatalog, equipmentProviders, exchangeRates, farmers, marketPrices, newsFallback, weatherForecast } from "../data/mockData.js";
import { calculateTrackA, calculateTrackB } from "../utils/calculations.js";
import { getNewsDateValue } from "../utils/news.js";
import { mapDatabaseAuditLog, mapDatabaseBuyer, mapDatabaseDraft, mapDatabaseEquipment, mapDatabaseFarmer, mapDatabaseMarketPrice, mapDatabaseProvider, mapDatabaseRental } from "../utils/databaseMappers.js";

const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Normalisasi base URL backend REST JSON dari `import.meta.env.VITE_API_BASE_URL`.
 */
export function getApiBaseUrl() {
  const raw = import.meta.env.VITE_API_BASE_URL;
  if (!raw || typeof raw !== "string") return "";
  return raw.trim().replace(/\/+$/, "");
}

function clone(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function createInitialState() {
  return {
    cooperativeProfile: clone(cooperativeProfile),
    demoUsers: clone(demoUsers),
    coopRules: clone(coopRules),
    farmers: clone(farmers),
    marketPrices: clone(marketPrices),
    weatherForecast: clone(weatherForecast),
    exchangeRates: clone(exchangeRates),
    buyers: clone(buyers),
    equipmentProviders: clone(equipmentProviders),
    equipmentCatalog: clone(equipmentCatalog),
    harvestLots: [],
    rentalSchedules: [],
    drafts: clone(drafts),
    auditLogs: clone(auditLogs),
  };
}

let state = createInitialState();

export function resetDemoData() {
  state = createInitialState();
}

async function requestJson(endpoint, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl && !import.meta.env.DEV) throw new Error("VITE_API_BASE_URL belum dikonfigurasi");

  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers = {}, body, ...rest } = options;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined && typeof body !== "string" ? JSON.stringify(body) : body,
    });

    if (!response.ok) {
      const error = new Error(`HTTP ${response.status} pada ${path}`);
      error.status = response.status;
      throw error;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error(`Respons bukan JSON pada ${path}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function requestPricingApi(endpoint, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl && !import.meta.env.DEV) throw new Error("VITE_API_BASE_URL belum dikonfigurasi");
  const { body, headers = {}, ...rest } = options;
  const response = await fetch(`${baseUrl}${endpoint}`, {
    ...rest,
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.message || `HTTP ${response.status} pada ${endpoint}`);
    error.status = response.status;
    throw error;
  }
  if (payload?.status !== "success") {
    throw new Error(payload?.message || `Respons tidak valid pada ${endpoint}`);
  }
  return payload.data;
}

async function postDatabase(endpoint, body) {
  return requestPricingApi(endpoint, { method: "POST", body });
}

async function tryCreateDatabaseAudit({ actor, decision, reason, draftId = null, farmerId = null }) {
  try {
    const saved = await postDatabase("/api/audit-log", {
      user_id: actor?.id || null,
      keputusan: decision,
      draf_id: draftId,
      nilai_baru: { actor: actor?.name || "Pengurus Koperasi", farmer_id: farmerId },
      alasan: reason,
    });
    state.auditLogs = [mapDatabaseAuditLog(saved), ...state.auditLogs];
  } catch (error) {
    // Audit failures should be surfaced in logs, but must not hide that the main row was saved.
    console.error("[Database Audit] Gagal mencatat audit:", error?.message || error);
  }
}

export async function createHarvestLot(payload, actor) {
  const saved = await postDatabase("/api/lot-panen", {
    petani_id: payload.farmerId,
    blok_lahan_id: payload.blockId || null,
    komoditas: payload.commodity,
    mutu_grade: String(payload.grade || "A").replace(/^Grade\s*/i, ""),
    catatan_sortir: payload.sortingNotes || null,
    berat_bersih_kg: Number(payload.netWeightKg),
    tanggal_panen: payload.harvestDate,
    sisa_umur_simpan_hari: Number(payload.shelfLifeDays),
    biaya_produksi_total: Number(payload.productionCostIdr || 0),
    biaya_pasca_panen_per_kg: Number(payload.postHarvestCostPerKg || 0),
    perkiraan_susut_persen: Number(payload.shrinkagePct || 0),
    fee_koperasi_persen: Number(payload.coopFeePct || 0),
  });
  state.harvestLots = [saved, ...state.harvestLots.filter((item) => String(item.id) !== String(saved.id))];
  await tryCreateDatabaseAudit({ actor, decision: "tambah lot panen", farmerId: payload.farmerId, reason: `Lot ${payload.commodity} dicatat ke database.` });
  return saved;
}

export async function fetchHistory() {
  const data = await requestPricingApi("/api/history");
  if (!Array.isArray(data)) throw new Error("Data riwayat pricing tidak valid");
  return data;
}

export async function createPricingRecommendation(payload) {
  const data = await requestPricingApi("/api/pricing/recommend", { method: "POST", body: payload });
  if (!data || !data.id) throw new Error("Data rekomendasi pricing tidak valid");
  return data;
}

export async function submitPricingDecision({ id, decision, revisedPricePerKg }) {
  const data = await requestPricingApi("/api/pricing/approve", {
    method: "POST",
    body: { id, decision, revisedPricePerKg },
  });
  if (!data || data.id == null) throw new Error("Data keputusan pricing tidak valid");
  return data;
}

export async function fetchPendingUsers(status = "PENDING") {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await requestPricingApi(`/api/admin/users${query}`);
  if (!Array.isArray(data)) throw new Error("Data pendaftar tidak valid");
  return data;
}

export async function submitUserApproval({ id, status, role }) {
  const data = await requestPricingApi("/api/admin/users/approve", {
    method: "POST",
    body: { id, status, role },
  });
  if (!data || data.id == null) throw new Error("Respons persetujuan akun tidak valid");
  return data;
}

export async function registerUser({ namaLengkap, email, noHp, password }) {
  const data = await requestPricingApi("/api/auth/register", {
    method: "POST",
    body: { namaLengkap, email, noHp, password },
  });
  if (!data || data.id == null) throw new Error("Respons pendaftaran akun tidak valid");
  return data;
}

async function withFallback(endpoint, fallbackFn, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl && !import.meta.env.DEV) {
    return {
      data: clone(fallbackFn()),
      source: "mock",
      fallbackReason: "Mode demo lokal (VITE_API_BASE_URL belum diatur)",
    };
  }

  const localOnlyEndpoint = endpoint.startsWith("/drafts/") || endpoint.startsWith("/market/") || endpoint === "/farmers";
  if (localOnlyEndpoint) {
    return {
      data: clone(fallbackFn()),
      source: "mock",
      fallbackReason: "Fitur operasional memakai penyimpanan demo lokal",
    };
  }

  try {
    const payload = await requestJson(endpoint, options);
    return { data: payload, source: "api", fallbackReason: null };
  } catch (error) {
    const reason = error?.name === "AbortError" ? `Timeout menghubungi ${baseUrl}${endpoint}` : error?.message || "Backend tidak tersedia";
    console.warn(`[API Fallback -> mockData] ${endpoint}: ${reason}`);
    return {
      data: clone(fallbackFn()),
      source: "mock",
      fallbackReason: reason,
    };
  }
}

function appendAuditLog({ actor, role, action, decision, draftId, version, farmerId, farmerName, reason }) {
  const entry = {
    id: `LOG-${String(state.auditLogs.length + 1).padStart(3, "0")}`,
    timestamp: new Date().toISOString(),
    actor: actor || "Pengurus Koperasi",
    role: role || "pengurus",
    action,
    decision,
    draftId: draftId || null,
    version: version || 1,
    farmerId: farmerId || null,
    farmerName: farmerName || "-",
    reason,
  };
  state.auditLogs = [entry, ...state.auditLogs];
  return entry;
}

export function getSnapshot() {
  return clone({
    cooperativeProfile: state.cooperativeProfile,
    demoUsers: state.demoUsers,
    coopRules: state.coopRules,
    farmers: state.farmers,
    marketPrices: state.marketPrices,
    weatherForecast: state.weatherForecast,
    exchangeRates: state.exchangeRates,
    buyers: state.buyers,
    equipmentProviders: state.equipmentProviders,
    equipmentCatalog: state.equipmentCatalog,
    harvestLots: state.harvestLots,
    rentalSchedules: state.rentalSchedules,
    drafts: state.drafts,
    auditLogs: state.auditLogs,
  });
}

/** Autentikasi akun Pengurus/Admin melalui database backend. */
export async function loginUser({ email, password }) {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();
  const account = await requestPricingApi("/api/auth/login", {
    method: "POST",
    body: { email: normalizedEmail, password },
  });

  if (!account || account.id == null) throw new Error("Respons login tidak valid.");

  const isAdmin = String(account.role || "")
    .trim()
    .toUpperCase()
    .includes("ADMIN");
  const user = {
    id: account.id,
    name: account.namaLengkap || account.nama_lengkap || account.username || normalizedEmail,
    email: account.email || normalizedEmail,
    role: isAdmin ? "admin" : "pengurus",
    roleLabel: isAdmin ? "Admin Master Data" : "Pengurus Koperasi",
  };

  return { data: { user }, source: "api", fallbackReason: null };
}

/** Muat seluruh data awal dashboard & sinkronkan kurs live bila tersedia. */
export async function fetchAppBootstrap() {
  const snapshot = getSnapshot();
  const tableRequests = [
    ["farmers", "/api/petani"],
    ["lots", "/api/lot-panen"],
    ["prices", "/api/harga-pasar"],
    ["buyers", "/api/pembeli"],
    ["requirements", "/api/kebutuhan-pembeli"],
    ["providers", "/api/penyedia-alat"],
    ["equipment", "/api/alat-pertanian"],
    ["rentals", "/api/jadwal-sewa-alat"],
    ["drafts", "/api/draf-keputusan"],
    ["auditLogs", "/api/audit-log"],
  ];
  const tableResults = await Promise.allSettled(
    tableRequests.map(async ([key, endpoint]) => {
      const payload = await requestJson(endpoint);
      if (payload?.status !== "success" || !Array.isArray(payload.data)) {
        throw new Error(payload?.message || `Respons ${endpoint} tidak valid`);
      }
      return [key, payload.data];
    }),
  );
  const databaseRows = {};
  tableResults.forEach((result, index) => {
    if (result.status === "fulfilled") {
      const [key, rows] = result.value;
      databaseRows[key] = rows;
    } else {
      console.warn(`[API Database] ${tableRequests[index][1]}:`, result.reason?.message || result.reason);
    }
  });

  const hasDatabaseData = Object.keys(databaseRows).length > 0;
  const databaseFarmers = databaseRows.farmers?.map((row) => mapDatabaseFarmer(row, { lots: databaseRows.lots, rentals: databaseRows.rentals }));
  if (databaseFarmers) snapshot.farmers = databaseFarmers;
  if (databaseRows.lots) snapshot.harvestLots = databaseRows.lots;
  if (databaseRows.prices) snapshot.marketPrices = databaseRows.prices.map(mapDatabaseMarketPrice);
  if (databaseRows.buyers) {
    const requirementRows = databaseRows.requirements || [];
    snapshot.buyers = databaseRows.buyers.map((row) => {
      const requirements = row.kebutuhan?.length ? row.kebutuhan : requirementRows.filter((item) => String(item.pembeli_id) === String(row.id));
      return mapDatabaseBuyer({ ...row, kebutuhan: requirements });
    });
  }
  if (databaseRows.providers) snapshot.equipmentProviders = databaseRows.providers.map(mapDatabaseProvider);
  if (databaseRows.rentals) snapshot.rentalSchedules = databaseRows.rentals.map(mapDatabaseRental);
  if (databaseRows.equipment) snapshot.equipmentCatalog = databaseRows.equipment.map((row) => mapDatabaseEquipment(row, snapshot.equipmentProviders, databaseRows.rentals || []));
  if (databaseRows.drafts) {
    snapshot.drafts = databaseRows.drafts.map((row) => {
      const draft = mapDatabaseDraft(row);
      const farmer = snapshot.farmers.find((item) => String(item.id) === String(draft.farmerId));
      const buyer = snapshot.buyers.find((item) => String(item.id) === String(draft.rawInputs?.pembeli_id || draft.rawInputs?.buyerId));
      const equipment = snapshot.equipmentCatalog.find((item) => String(item.id) === String(draft.rawInputs?.alat_id || draft.rawInputs?.equipmentId));
      return {
        ...draft,
        farmerName: draft.farmerName || farmer?.name || "Data petani",
        farmerId: draft.farmerId || farmer?.id || "-",
        landBlockLabel: draft.rawInputs?.kode_blok || farmer?.landBlocks?.[0]?.label || "-",
        status: draft.decision === "APPROVED" ? "approved" : draft.decision === "REJECTED" ? "rejected" : "pending_approval",
        inputs: {
          ...draft.rawInputs,
          commodity: draft.commodity,
          netWeightKg: draft.quantityKg,
          referencePricePerKg: draft.targetBuyerPricePerKg,
          shelfLifeDays: draft.shelfLifeDays,
          durationDays: Number(draft.rawInputs?.durasi || draft.rawInputs?.durationDays || 1),
          startDate: draft.rawInputs?.tanggal_sewa || draft.rawInputs?.startDate,
          equipmentId: equipment?.id || draft.rawInputs?.alat_id || draft.rawInputs?.equipmentId,
          equipmentType: equipment?.type || draft.commodity,
          areaHa: Number(draft.rawInputs?.luas_ha || draft.rawInputs?.areaHa || 1),
        },
        calculation: {
          ...draft.rawCalculation,
          targetPricePerKg: draft.targetBuyerPricePerKg,
          breakEvenPricePerKg: draft.safePricePerKg,
          sellableWeightKg: draft.quantityKg,
          totalCostIdr: Number(draft.rawCalculation?.totalCostIdr || draft.rawCalculation?.total_biaya || 0),
          rentalBaseIdr: Number(draft.rawCalculation?.rentalBaseIdr || 0),
          operatorFeeIdr: Number(draft.rawCalculation?.operatorFeeIdr || 0),
          fuelCostIdr: Number(draft.rawCalculation?.fuelCostIdr || 0),
          deliveryFeeIdr: Number(draft.rawCalculation?.deliveryFeeIdr || 0),
          downPaymentPct: Number(draft.rawCalculation?.downPaymentPct || 0),
          downPaymentIdr: Number(draft.rawCalculation?.downPaymentIdr || 0),
          netIncomeIdr: Number(draft.rawCalculation?.netIncomeIdr || 0),
          grossRevenueIdr: Number(draft.rawCalculation?.grossRevenueIdr || 0),
          totalCostsIdr: Number(draft.rawCalculation?.totalCostsIdr || 0),
          farmerProfitIdr: Number(draft.rawCalculation?.farmerProfitIdr || 0),
        },
        matchedEntity: { name: buyer?.name || equipment?.providerName || draft.buyerName || "Belum ditentukan" },
        summaryForFarmer: draft.reasoning,
        messageDraft: draft.reasoning,
        warnings: draft.warnings,
        lockedPlan: draft.decision === "APPROVED" ? { planCode: draft.nomorDraf } : null,
      };
    });
  }
  if (databaseRows.auditLogs) snapshot.auditLogs = databaseRows.auditLogs.map(mapDatabaseAuditLog);

  Object.assign(state, snapshot);

  try {
    const liveExchange = await fetchExchangeRate();
    snapshot.exchangeRates = mapExchangeRates(liveExchange);
    return { data: snapshot, source: hasDatabaseData ? "database" : "api", fallbackReason: null, databaseRows };
  } catch (error) {
    console.warn("[API Kurs] Menggunakan kurs demo:", error?.message || error);
    const message = String(error?.message || "Kurs live tidak tersedia");
    const status = Number(error?.status || message.match(/http\s+(\d{3})/i)?.[1] || 0);
    const fallbackKind = status === 401 ? "expired" : status >= 500 ? "server" : !navigator.onLine || error instanceof TypeError || error?.name === "AbortError" ? "offline" : null;
    return { data: snapshot, source: hasDatabaseData ? "database" : "mock", fallbackReason: message, fallbackKind, databaseRows };
  }
}

/** UC10: Sinkronkan kurs live dari backend. */
export async function refreshMarketData(actor = "Penjadwal Otomatis") {
  try {
    const liveExchange = await fetchExchangeRate();
    state.exchangeRates = mapExchangeRates(liveExchange);
    appendAuditLog({
      actor,
      role: "penjadwal",
      action: "perbarui_pasar",
      decision: "info",
      draftId: null,
      version: 1,
      farmerId: null,
      farmerName: "-",
      reason: "Sinkronisasi kurs mata uang dari backend selesai.",
    });
    return { data: getSnapshot(), source: "api", fallbackReason: null };
  } catch (error) {
    const message = String(error?.message || "Kurs live tidak tersedia");
    const status = Number(error?.status || message.match(/http\s+(\d{3})/i)?.[1] || 0);
    const fallbackKind = status === 401 ? "expired" : status >= 500 ? "server" : !navigator.onLine || error instanceof TypeError || error?.name === "AbortError" ? "offline" : "market";
    return {
      data: getSnapshot(),
      source: "mock",
      fallbackReason: message,
      fallbackKind,
    };
  }
}

/** UC7: Input harga pasar lokal manual (ketika data sumber basi/kosong) */
export async function saveManualMarketPrice({ pricePerKg, sourceNote, actor, details = {} }) {
  const numericPrice = Number(pricePerKg);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) throw new Error("Harga harus lebih besar dari 0.");
  const result = await postDatabase("/api/harga-pasar", {
    komoditas: details.commodity,
    mutu_grade: String(details.grade || "").replace(/^Grade\s*/i, "") || null,
    satuan: "Rp/kg",
    tingkat_harga: details.tier || "Produsen",
    wilayah: details.region || "Wilayah belum diisi",
    harga: numericPrice,
    tanggal_data: details.date || new Date().toISOString().slice(0, 10),
    sumber_data: sourceNote || "Input manual pengurus",
  });
  const savedPrice = mapDatabaseMarketPrice(result);
  const previous = state.marketPrices.find((price) => price.commodity === savedPrice.commodity && price.grade === savedPrice.grade && price.region === savedPrice.region);
  if (previous) {
    savedPrice.prevPricePerKg = previous.pricePerKg;
    savedPrice.changePct = previous.pricePerKg > 0 ? Number((((savedPrice.pricePerKg - previous.pricePerKg) / previous.pricePerKg) * 100).toFixed(2)) : 0;
  }
  state.marketPrices = [savedPrice, ...state.marketPrices.filter((price) => String(price.id) !== String(savedPrice.id))];
  await tryCreateDatabaseAudit({ actor, decision: "input_harga_manual", reason: `Harga ${savedPrice.commodity} dicatat ke database.` });
  return { data: getSnapshot(), source: "database", saved: result };
}

export async function saveBuyerRequirements(buyerId, requirements, actor) {
  const buyer = state.buyers.find((item) => String(item.id) === String(buyerId));
  if (!buyer) throw new Error("Pembeli tidak ditemukan");
  const result = await postDatabase("/api/kebutuhan-pembeli", {
    pembeli_id: buyerId,
    komoditas: requirements.commodity,
    mutu_grade: requirements.grade || null,
    volume_kg: Number(requirements.volumeKg),
    harga_beli_max: Number(requirements.maxPricePerKg),
    lokasi_terima: requirements.deliveryLocation || buyer.region,
    jadwal_terima: requirements.pickupSchedule || buyer.pickupSchedule || null,
    tempo_cara_bayar: requirements.paymentMethod || `${Number(requirements.paymentTermDays) || 0} hari`,
    masa_berlaku: requirements.validUntil,
    periode: requirements.period || null,
  });
  const savedRequirement = result;
  const currentRequirements = buyer.requirements || [];
  const updatedBuyer = mapDatabaseBuyer({
    ...buyer,
    nama_usaha: buyer.name,
    alamat: buyer.region,
    kontak_person: buyer.phone,
    kebutuhan: [savedRequirement, ...currentRequirements],
  });
  state.buyers = state.buyers.map((item) => (String(item.id) === String(buyerId) ? updatedBuyer : item));
  await tryCreateDatabaseAudit({ actor, decision: "tambah kebutuhan pembeli", reason: `Kebutuhan ${buyer.name} dicatat ke database.` });
  return { data: getSnapshot(), source: "database", saved: result };
}

export function saveCooperativeRules(rules) {
  if (getApiBaseUrl()) throw new Error("Backend belum menyediakan endpoint simpan aturan koperasi. Perubahan tidak disimpan ke database.");
  state.coopRules = { ...state.coopRules, ...rules };
  return getSnapshot();
}

/** UC4: Daftar petani baru + blok lahan awal */
export async function createFarmer(payload, actor) {
  const [desa, kecamatan, kabupaten] = String(payload.region || "")
    .split(",")
    .map((part) => part.trim());
  const result = await postDatabase("/api/petani", {
    nama_lengkap: String(payload.name || "").trim(),
    no_hp: String(payload.phone || "").trim(),
    desa: desa || null,
    kecamatan: kecamatan || null,
    kabupaten: kabupaten || null,
    status_anggota: payload.membershipStatus === "aktif" ? "member" : "non-member",
    persetujuan_data: Boolean(payload.dataConsent),
    kode_blok: String(payload.blockLabel || "").trim(),
    lokasi_blok: String(payload.blockLocation || payload.region || "").trim(),
    luas_ha: Number(payload.areaHa) || 0,
    komoditas: payload.commodity,
    tanggal_tanam: payload.plantingDate || null,
    perkiraan_panen: payload.expectedHarvest || null,
  });
  const farmer = mapDatabaseFarmer(result);
  state.farmers = [farmer, ...state.farmers.filter((item) => String(item.id) !== String(farmer.id))];
  await tryCreateDatabaseAudit({ actor, decision: "tambah petani", reason: `Petani ${farmer.name} dicatat ke database.` });
  return farmer;
}

/** Ubah identitas dan status keanggotaan petani pada penyimpanan demo lokal. */
export async function updateFarmer(farmerId, updates, actor) {
  if (getApiBaseUrl()) throw new Error("Backend belum menyediakan endpoint PUT/PATCH /api/petani/:id. Perubahan tidak disimpan.");
  return withFallback(
    "/farmers",
    () => {
      const farmer = state.farmers.find((item) => item.id === farmerId);
      if (!farmer) throw new Error("Data petani tidak ditemukan.");
      Object.assign(farmer, {
        name: String(updates.name || "").trim(),
        phone: String(updates.phone || "").trim(),
        region: String(updates.region || "").trim(),
        membershipStatus: updates.membershipStatus,
        dataConsent: Boolean(updates.dataConsent),
      });
      appendAuditLog({
        actor: actor?.name || "Pengurus Koperasi",
        role: actor?.role || "pengurus",
        action: "ubah_data_petani",
        decision: "updated",
        farmerId: farmer.id,
        farmerName: farmer.name,
        reason: `Memperbarui data petani ${farmer.name}.`,
      });
      return getSnapshot();
    },
    { method: "PATCH", body: updates },
  );
}

/** Simpan perubahan atau blok baru pada data petani demo lokal. */
export async function saveFarmerLandBlock(farmerId, block, actor) {
  const farmer = state.farmers.find((item) => String(item.id) === String(farmerId));
  if (!farmer) throw new Error("Data petani tidak ditemukan.");
  if (block.id) throw new Error("Backend belum menyediakan endpoint untuk mengubah blok lahan. Data lama tidak diubah.");
  const result = await postDatabase("/api/blok-lahan", {
    petani_id: farmerId,
    kode_blok: String(block.label || "").trim(),
    lokasi: String(block.location || "").trim(),
    luas_ha: Number(block.areaHa),
    komoditas: block.commodity,
    tanggal_tanam: block.plantedAt || null,
    perkiraan_panen: block.expectedHarvestAt || null,
  });
  const savedBlock = mapDatabaseFarmer({ ...farmer, blok_lahan: [result] }).landBlocks[0];
  state.farmers = state.farmers.map((item) => (String(item.id) === String(farmerId) ? { ...item, landBlocks: [...item.landBlocks, savedBlock] } : item));
  await tryCreateDatabaseAudit({ actor, decision: "tambah blok lahan", reason: `Blok ${savedBlock.label} ditambahkan ke database.` });
  return { data: getSnapshot(), source: "database", savedBlock };
}

/** UC5: Susun draf rekomendasi Jalur A (Jual Panen) */
export async function createDraftTrackA({ farmerId, landBlockLabel, inputs, actor, recommendation: suppliedRecommendation = null }) {
  let aiRecommendation = suppliedRecommendation;
  if (!aiRecommendation) {
    try {
      aiRecommendation = await recommendPricing({
        commodity: inputs.commodity,
        quantityKg: inputs.netWeightKg,
        operationalCost: Number(inputs.productionCostIdr || 0) + Number(inputs.transportCostIdr || 0) + Number(inputs.sortingCostIdr || 0) + Number(inputs.packagingCostIdr || 0),
        shelfLifeDays: inputs.shelfLifeDays,
      });
    } catch (error) {
      console.warn("[API Gemini] Menggunakan rekomendasi lokal:", error?.message || error);
    }
  }

  if (getApiBaseUrl()) {
    const farmer = state.farmers.find((item) => String(item.id) === String(farmerId));
    if (!farmer) throw new Error("Pilih data petani yang tersimpan di database sebelum membuat draf.");
    const marketPrice = state.marketPrices.find((item) => item.commodity === inputs.commodity && item.grade === inputs.grade) || state.marketPrices.find((item) => item.commodity === inputs.commodity);
    const buyer = state.buyers.find((item) => String(item.id) === String(inputs.buyerId)) || null;
    const computed = calculateTrackA({ inputs, farmer, buyer, marketPrice, coopFeePctDefault: state.coopRules.coopFeePct });
    const targetPrice = Number(aiRecommendation?.targetBuyerPricePerKg || computed.calculation.targetPricePerKg);
    const safePrice = Number(aiRecommendation?.safePricePerKg || computed.calculation.breakEvenPricePerKg);
    computed.calculation.targetPricePerKg = targetPrice;
    computed.calculation.breakEvenPricePerKg = safePrice;
    const title = `Penawaran ${Number(inputs.netWeightKg).toLocaleString("id-ID")} kg ${inputs.commodity}${buyer ? ` ke ${buyer.name}` : ""}`;
    const reasoning = aiRecommendation?.reasoning || `Rekomendasi harga dan margin untuk ${inputs.commodity}.`;
    const saved = await postDatabase("/api/draf-keputusan", {
      jenis: "JUAL_PANEN",
      status: "MENUNGGU",
      angka_masukan: {
        ...inputs,
        petani_id: farmer.id,
        nama_petani: farmer.name,
        pembeli_id: buyer?.id || null,
        nama_pembeli: buyer?.name || null,
        kode_blok: landBlockLabel,
        komoditas: inputs.commodity,
        berat_bersih_kg: Number(inputs.netWeightKg),
        mutu_grade: inputs.grade,
      },
      hasil_hitung: { ...computed.calculation, safePricePerKg: safePrice, targetBuyerPricePerKg: targetPrice, usdToIdr: aiRecommendation?.usdToIdr || null },
      alasan_ai: reasoning,
      peringatan_ai: computed.warnings,
      dibuat_oleh: actor?.name || "AgroSell AI Agent",
    });
    const now = saved.created_at || new Date().toISOString();
    const draft = {
      id: String(saved.id),
      track: "A",
      trackLabel: "Jalur A · Jual Panen",
      version: Number(saved.versi) || 1,
      status: "pending_approval",
      title,
      farmerId: farmer.id,
      farmerName: farmer.name,
      farmerPhone: farmer.phone,
      landBlockLabel: landBlockLabel || farmer.landBlocks[0]?.label || "-",
      agentName: "AgroSell AI Agent",
      confidence: computed.confidence,
      priority: Number(inputs.shelfLifeDays) <= 7 ? "high" : "medium",
      priceSource: marketPrice?.source || "Rekomendasi harga",
      priceUpdatedAt: marketPrice?.updatedAt || now,
      isPriceStale: Boolean(marketPrice?.isStale),
      warnings: computed.warnings,
      reasoning,
      safePricePerKg: safePrice,
      targetBuyerPricePerKg: targetPrice,
      usdToIdr: aiRecommendation?.usdToIdr || null,
      inputs: clone(inputs),
      calculation: computed.calculation,
      matchedEntity: computed.matchedEntity,
      summaryForFarmer: computed.summaryForFarmer,
      messageDraft: computed.messageDraft,
      lockedPlan: null,
      decisionNote: null,
      decidedBy: null,
      decidedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.drafts = [draft, ...state.drafts.filter((item) => String(item.id) !== draft.id)];
    await tryCreateDatabaseAudit({ actor, decision: "buat draf jual", draftId: saved.id, farmerId: farmer.id, reason: `Draf ${title} dibuat.` });
    return { data: draft, source: "database", saved };
  }

  return withFallback(
    "/drafts/sell",
    () => {
      const farmer = state.farmers.find((f) => f.id === farmerId) || state.farmers[0];
      const marketPrice = state.marketPrices.find((p) => p.commodity === inputs.commodity && p.grade === inputs.grade) || state.marketPrices.find((p) => p.commodity === inputs.commodity);
      const buyer = state.buyers.find((b) => b.id === inputs.buyerId) || null;

      const computed = calculateTrackA({
        inputs,
        farmer,
        buyer,
        marketPrice,
        coopFeePctDefault: state.coopRules.coopFeePct,
      });

      if (aiRecommendation) {
        computed.calculation.breakEvenPricePerKg = aiRecommendation.safePricePerKg;
        computed.calculation.targetPricePerKg = aiRecommendation.targetBuyerPricePerKg;
        computed.calculation.farmerProfitIdr = Math.max(
          0,
          Math.round(
            (aiRecommendation.targetBuyerPricePerKg - (Number(inputs.productionCostIdr || 0) + Number(inputs.transportCostIdr || 0) + Number(inputs.sortingCostIdr || 0) + Number(inputs.packagingCostIdr || 0)) / inputs.netWeightKg) *
              inputs.netWeightKg,
          ),
        );
      }

      const id = `DRF-A-${String(state.drafts.length + 1).padStart(3, "0")}`;
      const nowIso = new Date().toISOString();
      const newDraft = {
        id,
        track: "A",
        trackLabel: "Jalur A · Jual Panen",
        version: 1,
        status: "pending_approval",
        title: `Penawaran ${Number(inputs.netWeightKg).toLocaleString("id-ID")} kg ${inputs.commodity}${buyer ? ` ke ${buyer.name}` : ""}`,
        farmerId: farmer.id,
        farmerName: farmer.name,
        farmerPhone: farmer.phone,
        landBlockLabel: landBlockLabel || farmer.landBlocks[0]?.label || "-",
        agentName: "AgroSell AI Agent",
        confidence: computed.confidence,
        priority: Number(inputs.shelfLifeDays) <= 7 ? "high" : "medium",
        priceSource: aiRecommendation ? "Google Gemini 3.5 Flash Lite" : inputs.manualPriceUsed ? `Input Manual (${inputs.manualPriceSource || "Survei Lokal"})` : marketPrice?.source || "Harga Pasar Acuan",
        priceUpdatedAt: inputs.manualPriceUsed ? nowIso : marketPrice?.updatedAt || nowIso,
        isPriceStale: !inputs.manualPriceUsed && Boolean(marketPrice?.isStale),
        warnings: computed.warnings,
        reasoning:
          aiRecommendation?.reasoning ||
          `Perhitungan titik impas Rp${computed.calculation.breakEvenPricePerKg.toLocaleString("id-ID")}/kg dibanding harga target Rp${computed.calculation.targetPricePerKg.toLocaleString("id-ID")}/kg menghasilkan estimasi keuntungan bersih Rp${computed.calculation.farmerProfitIdr.toLocaleString("id-ID")}.`,
        safePricePerKg: aiRecommendation?.safePricePerKg ?? null,
        targetBuyerPricePerKg: aiRecommendation?.targetBuyerPricePerKg ?? null,
        usdToIdr: aiRecommendation?.usdToIdr ?? null,
        inputs: clone(inputs),
        calculation: computed.calculation,
        matchedEntity: computed.matchedEntity,
        summaryForFarmer: computed.summaryForFarmer,
        messageDraft: computed.messageDraft,
        lockedPlan: null,
        decisionNote: null,
        decidedBy: null,
        decidedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      state.drafts = [newDraft, ...state.drafts];

      appendAuditLog({
        actor: actor?.name || "AgroSell AI Agent",
        role: actor?.role || "agen_ai",
        action: "buat_draf_jual",
        decision: "pending_approval",
        draftId: newDraft.id,
        version: 1,
        farmerId: farmer.id,
        farmerName: farmer.name,
        reason: `Menyusun draf Jalur A untuk ${inputs.commodity} (${inputs.netWeightKg} kg).`,
      });

      return newDraft;
    },
    { method: "POST", body: { farmerId, landBlockLabel, inputs } },
  );
}

/** UC6: Susun draf rekomendasi Jalur B (Sewa Alat) */
export async function createDraftTrackB({ farmerId, landBlockLabel, inputs, actor }) {
  if (getApiBaseUrl()) {
    const farmer = state.farmers.find((item) => String(item.id) === String(farmerId));
    if (!farmer) throw new Error("Pilih data petani yang tersimpan di database sebelum membuat draf sewa.");
    const equipment = state.equipmentCatalog.find((item) => String(item.id) === String(inputs.equipmentId));
    if (!equipment) throw new Error("Pilih alat yang tersimpan di database sebelum membuat jadwal sewa.");
    const provider = state.equipmentProviders.find((item) => String(item.id) === String(equipment.providerId));
    const computed = calculateTrackB({ inputs, farmer, equipment, provider, weatherDays: state.weatherForecast.days });
    const rental = await postDatabase("/api/jadwal-sewa-alat", {
      alat_id: equipment.id,
      petani_id: farmer.id,
      blok_lahan_id: farmer.landBlocks[0]?.id || null,
      tanggal_sewa: inputs.startDate,
      durasi: Number(inputs.durationDays) || 1,
      luas_ha: Number(inputs.areaHa) || 1,
      total_biaya: computed.calculation.totalCostIdr,
      status: "DRAF",
    });
    state.rentalSchedules = [mapDatabaseRental(rental), ...state.rentalSchedules];
    const title = `Sewa ${equipment.name} (${inputs.durationDays} Hari)`;
    const reasoning = `Total biaya sewa Rp${computed.calculation.totalCostIdr.toLocaleString("id-ID")} mencakup komponen alat dan layanan yang dipilih.`;
    let savedDraft;
    try {
      savedDraft = await postDatabase("/api/draf-keputusan", {
        jenis: "SEWA_ALAT",
        status: "MENUNGGU",
        angka_masukan: {
          ...inputs,
          petani_id: farmer.id,
          nama_petani: farmer.name,
          alat_id: equipment.id,
          jenis_alat: equipment.type,
          jadwal_sewa_id: rental.id,
          kode_blok: landBlockLabel,
          tanggal_sewa: inputs.startDate,
          durasi: Number(inputs.durationDays) || 1,
          luas_ha: Number(inputs.areaHa) || 1,
        },
        hasil_hitung: computed.calculation,
        alasan_ai: reasoning,
        peringatan_ai: computed.warnings,
        dibuat_oleh: actor?.name || "AgroRent AI Agent",
      });
    } catch (error) {
      error.message = `Jadwal sewa sudah tersimpan, tetapi draf keputusan gagal disimpan: ${error.message}`;
      throw error;
    }
    const now = savedDraft.created_at || new Date().toISOString();
    const draft = {
      id: String(savedDraft.id),
      track: "B",
      trackLabel: "Jalur B · Sewa Alat",
      version: Number(savedDraft.versi) || 1,
      status: "pending_approval",
      title,
      farmerId: farmer.id,
      farmerName: farmer.name,
      farmerPhone: farmer.phone,
      landBlockLabel: landBlockLabel || farmer.landBlocks[0]?.label || "-",
      agentName: "AgroRent AI Agent",
      confidence: computed.confidence,
      priority: computed.calculation.availabilityStatus === "bentrok" ? "high" : "medium",
      priceSource: `Tarif ${provider?.name || equipment.providerName}`,
      priceUpdatedAt: now,
      isPriceStale: false,
      warnings: computed.warnings,
      reasoning,
      inputs: clone({ ...inputs, equipmentType: equipment.type }),
      calculation: computed.calculation,
      matchedEntity: computed.matchedEntity,
      summaryForFarmer: computed.summaryForFarmer,
      messageDraft: computed.messageDraft,
      lockedPlan: null,
      decisionNote: null,
      decidedBy: null,
      decidedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.drafts = [draft, ...state.drafts.filter((item) => String(item.id) !== draft.id)];
    state.equipmentCatalog = state.equipmentCatalog.map((item) => (String(item.id) === String(equipment.id) ? { ...item, bookedDates: [...(item.bookedDates || []), inputs.startDate] } : item));
    await tryCreateDatabaseAudit({ actor, decision: "buat draf sewa", draftId: savedDraft.id, farmerId: farmer.id, reason: `Jadwal ${title} dan draf keputusan dibuat.` });
    return { data: draft, source: "database", saved: { rental, draft: savedDraft } };
  }

  return withFallback(
    "/drafts/rent",
    () => {
      const farmer = state.farmers.find((f) => f.id === farmerId) || state.farmers[0];
      const equipment = state.equipmentCatalog.find((e) => e.id === inputs.equipmentId) || state.equipmentCatalog[0];
      const provider = state.equipmentProviders.find((p) => p.id === equipment.providerId);

      const computed = calculateTrackB({
        inputs,
        farmer,
        equipment,
        provider,
        weatherDays: state.weatherForecast.days,
      });

      const id = `DRF-B-${String(state.drafts.length + 1).padStart(3, "0")}`;
      const nowIso = new Date().toISOString();
      const newDraft = {
        id,
        track: "B",
        trackLabel: "Jalur B · Sewa Alat",
        version: 1,
        status: "pending_approval",
        title: `Sewa ${equipment.name} (${inputs.durationDays} Hari)`,
        farmerId: farmer.id,
        farmerName: farmer.name,
        farmerPhone: farmer.phone,
        landBlockLabel: landBlockLabel || farmer.landBlocks[0]?.label || "-",
        agentName: "AgroRent AI Agent",
        confidence: computed.confidence,
        priority: computed.calculation.availabilityStatus === "bentrok" ? "high" : "medium",
        priceSource: `Tarif ${provider?.name || equipment.providerName} + BMKG`,
        priceUpdatedAt: nowIso,
        isPriceStale: false,
        warnings: computed.warnings,
        reasoning: `Total biaya sewa Rp${computed.calculation.totalCostIdr.toLocaleString("id-ID")} sudah mencakup komponen tarif dasar, ${inputs.needOperator ? "operator, " : ""}${inputs.includeFuel ? "BBM, " : ""}${inputs.includeDelivery ? "antar-jemput, " : ""}serta estimasi DP ${computed.calculation.downPaymentPct}%.`,
        inputs: clone({ ...inputs, equipmentType: equipment.type }),
        calculation: computed.calculation,
        matchedEntity: computed.matchedEntity,
        summaryForFarmer: computed.summaryForFarmer,
        messageDraft: computed.messageDraft,
        lockedPlan: null,
        decisionNote: null,
        decidedBy: null,
        decidedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      state.drafts = [newDraft, ...state.drafts];

      appendAuditLog({
        actor: actor?.name || "AgroRent AI Agent",
        role: actor?.role || "agen_ai",
        action: "buat_draf_sewa",
        decision: "pending_approval",
        draftId: newDraft.id,
        version: 1,
        farmerId: farmer.id,
        farmerName: farmer.name,
        reason: `Menyusun draf Jalur B sewa ${equipment.name} mulai ${inputs.startDate}.`,
      });

      return newDraft;
    },
    { method: "POST", body: { farmerId, landBlockLabel, inputs } },
  );
}

/** UC8: Ubah draf (hitung ulang & simpan versi baru) */
export async function reviseDraft({ draftId, updatedInputs, note, actor }) {
  if (getApiBaseUrl()) throw new Error("Backend belum menyediakan endpoint revisi draf_keputusan. Perubahan tidak disimpan.");
  return withFallback(
    `/drafts/${encodeURIComponent(draftId)}/revise`,
    () => {
      const target = state.drafts.find((d) => d.id === draftId);
      if (!target) throw new Error("Draf tidak ditemukan");
      const farmer = state.farmers.find((f) => f.id === target.farmerId);
      const nextInputs = { ...target.inputs, ...updatedInputs };

      let computed;
      if (target.track === "A") {
        const marketPrice = state.marketPrices.find((p) => p.commodity === nextInputs.commodity && p.grade === nextInputs.grade) || state.marketPrices.find((p) => p.commodity === nextInputs.commodity);
        const buyer = state.buyers.find((b) => b.id === nextInputs.buyerId) || null;
        computed = calculateTrackA({
          inputs: nextInputs,
          farmer,
          buyer,
          marketPrice,
          coopFeePctDefault: state.coopRules.coopFeePct,
        });
      } else {
        const equipment = state.equipmentCatalog.find((e) => e.id === nextInputs.equipmentId) || state.equipmentCatalog[0];
        const provider = state.equipmentProviders.find((p) => p.id === equipment.providerId);
        computed = calculateTrackB({
          inputs: nextInputs,
          farmer,
          equipment,
          provider,
          weatherDays: state.weatherForecast.days,
        });
      }

      target.inputs = nextInputs;
      target.calculation = computed.calculation;
      target.warnings = computed.warnings;
      target.confidence = computed.confidence;
      target.matchedEntity = computed.matchedEntity;
      target.summaryForFarmer = computed.summaryForFarmer;
      target.messageDraft = computed.messageDraft;
      target.version += 1;
      target.status = "pending_approval";
      target.lockedPlan = null;
      target.decisionNote = note || "Draf direvisi dan dihitung ulang oleh pengurus.";
      target.updatedAt = new Date().toISOString();

      appendAuditLog({
        actor: actor?.name || "Pengurus Koperasi",
        role: actor?.role || "pengurus",
        action: "ubah_hitung_ulang",
        decision: "revised",
        draftId: target.id,
        version: target.version,
        farmerId: target.farmerId,
        farmerName: target.farmerName,
        reason: note || `Revisi angka/detail draf versi v${target.version}.`,
      });

      return target;
    },
    { method: "PATCH", body: { updatedInputs, note } },
  );
}

/** UC8: Setujui (kunci rencana) atau Tolak draf + catat audit log */
export async function decideDraft({ draftId, status, note, actor }) {
  if (getApiBaseUrl()) throw new Error("Backend belum menyediakan endpoint keputusan untuk draf_keputusan. Keputusan tidak disimpan.");
  return withFallback(
    `/drafts/${encodeURIComponent(draftId)}/decision`,
    () => {
      const target = state.drafts.find((d) => d.id === draftId);
      if (!target) throw new Error("Draf tidak ditemukan");
      const nowIso = new Date().toISOString();
      const actorName = actor?.name || "Hendra Wijaya";

      target.status = status;
      target.decidedBy = actorName;
      target.decidedAt = nowIso;
      target.updatedAt = nowIso;
      target.decisionNote = note || (status === "approved" ? "Disetujui dan rencana telah dikunci." : status === "rejected" ? "Ditolak oleh pengurus." : null);

      if (status === "approved") {
        const planCode = `RNC-${target.track}-2612-${String(state.drafts.filter((d) => d.status === "approved").length).padStart(2, "0")}`;
        target.lockedPlan = {
          lockedAt: nowIso,
          lockedBy: actorName,
          planCode,
          messageSent: false,
        };

        // Tautkan ke riwayat profil petani
        const farmer = state.farmers.find((f) => f.id === target.farmerId);
        if (farmer) {
          farmer.history.unshift({
            id: `HIS-${Date.now()}`,
            type: target.track === "A" ? "jual" : "sewa",
            date: nowIso.slice(0, 10),
            summary: target.title,
            valueIdr: target.track === "A" ? target.calculation.netIncomeIdr : target.calculation.totalCostIdr,
            status: "terkunci",
          });
        }

        appendAuditLog({
          actor: actorName,
          role: actor?.role || "pengurus",
          action: "setujui_dan_kunci",
          decision: "approved",
          draftId: target.id,
          version: target.version,
          farmerId: target.farmerId,
          farmerName: target.farmerName,
          reason: `${target.decisionNote} Rencana ${planCode} dikunci.`,
        });
      } else if (status === "rejected") {
        target.lockedPlan = null;
        appendAuditLog({
          actor: actorName,
          role: actor?.role || "pengurus",
          action: "tolak_draf",
          decision: "rejected",
          draftId: target.id,
          version: target.version,
          farmerId: target.farmerId,
          farmerName: target.farmerName,
          reason: target.decisionNote,
        });
      } else {
        target.lockedPlan = null;
        appendAuditLog({
          actor: actorName,
          role: actor?.role || "pengurus",
          action: "hitung_ulang",
          decision: "pending_approval",
          draftId: target.id,
          version: target.version,
          farmerId: target.farmerId,
          farmerName: target.farmerName,
          reason: note || "Dikembalikan ke antrean untuk tinjau ulang.",
        });
      }

      return { draft: target, snapshot: getSnapshot() };
    },
    { method: "PATCH", body: { status, note } },
  );
}

/** UC9: Tandai ringkasan / draf pesan telah dikirim ke pembeli/penyedia/petani */
export async function markMessageSent({ draftId, recipient, actor }) {
  if (getApiBaseUrl()) throw new Error("Backend belum menyediakan endpoint untuk menyimpan status pesan terkirim. Perubahan tidak disimpan.");
  return withFallback(
    `/drafts/${encodeURIComponent(draftId)}/send-message`,
    () => {
      const target = state.drafts.find((d) => d.id === draftId);
      if (!target) throw new Error("Draf tidak ditemukan");
      if (target.lockedPlan) {
        target.lockedPlan.messageSent = true;
      }
      target.updatedAt = new Date().toISOString();

      appendAuditLog({
        actor: actor?.name || "Hendra Wijaya",
        role: actor?.role || "pengurus",
        action: "kirim_pesan",
        decision: "sent",
        draftId: target.id,
        version: target.version,
        farmerId: target.farmerId,
        farmerName: target.farmerName,
        reason: `Ringkasan & draf pesan dikirim ke ${recipient}.`,
      });

      return { draft: target, snapshot: getSnapshot() };
    },
    { method: "POST", body: { recipient } },
  );
}

/** Ambil berita pertanian terkini dari endpoint backend. */
function sortNewsNewestFirst(items) {
  return [...items].sort((a, b) => {
    const dateA = Date.parse(getNewsDateValue(a));
    const dateB = Date.parse(getNewsDateValue(b));
    const validA = Number.isFinite(dateA);
    const validB = Number.isFinite(dateB);
    if (validA && validB) return dateB - dateA;
    if (validA) return -1;
    if (validB) return 1;
    return 0;
  });
}

export async function fetchBeritaPertanian(limit = 5) {
  try {
    const payload = await requestJson(`/api/berita?limit=${encodeURIComponent(limit)}`);
    if (payload?.status !== "success" || !Array.isArray(payload.data)) {
      throw new Error("Respons berita dari server tidak valid");
    }
    if (payload.data.length > 0) {
      return sortNewsNewestFirst(payload.data).map((item) => ({ ...item, isMockFallback: false }));
    }
  } catch (error) {
    console.info("Berita contoh digunakan karena API berita tidak tersedia.", error);
  }

  return sortNewsNewestFirst(clone(newsFallback))
    .slice(0, Math.max(0, Number(limit) || 0))
    .map((item) => ({ ...item, isMockFallback: true }));
}

export async function fetchExchangeRate() {
  const payload = await requestJson("/api/exchange-rate");
  if (payload?.status !== "success" || !payload.data) {
    throw new Error("Respons kurs dari server tidak valid");
  }
  return payload.data;
}

export async function recommendPricing({ commodity, quantityKg, operationalCost, shelfLifeDays }) {
  const payload = await requestJson("/api/pricing/recommend", {
    method: "POST",
    body: { commodity, quantityKg, operationalCost, shelfLifeDays },
  });
  if (payload?.status !== "success" || !payload.data) {
    throw new Error(payload?.message || "Gagal menghasilkan rekomendasi harga");
  }
  return payload.data;
}

export async function approvePricing({ id, decision, revisedPricePerKg }) {
  const payload = await requestJson("/api/pricing/approve", {
    method: "POST",
    body: { id, decision, revisedPricePerKg },
  });
  if (payload?.status !== "success" || !payload.data) {
    throw new Error(payload?.message || "Gagal menyimpan keputusan harga");
  }
  return payload.data;
}

function mapExchangeRates(data) {
  const names = {
    USD: "Dolar AS",
    EUR: "Euro",
    SGD: "Dolar Singapura",
    MYR: "Ringgit Malaysia",
    JPY: "Yen Jepang",
    CNY: "Yuan Tiongkok",
    GBP: "Pound Sterling",
    AUD: "Dolar Australia",
  };

  const preferred = ["USD", "EUR", "SGD", "MYR", "JPY", "CNY", "GBP", "AUD"];
  const rates = preferred
    .filter((code) => Number.isFinite(Number(data.ratesToIdr?.[code])))
    .map((code) => ({
      code,
      name: names[code],
      rateToIdr: Number(data.ratesToIdr[code]),
      changePct: 0,
      direction: "flat",
    }));

  return {
    base: "IDR",
    source: data.source === "live" ? "Live API Kurs" : data.source === "cache" ? "Cache API Kurs" : "Fallback API Kurs",
    updatedAt: data.updatedAt ? `${data.updatedAt}T00:00:00+07:00` : new Date().toISOString(),
    rates,
  };
}

export default {
  getApiBaseUrl,
  resetDemoData,
  getSnapshot,
  loginUser,
  fetchAppBootstrap,
  refreshMarketData,
  saveManualMarketPrice,
  createFarmer,
  updateFarmer,
  saveFarmerLandBlock,
  createDraftTrackA,
  createDraftTrackB,
  reviseDraft,
  decideDraft,
  markMessageSent,
  fetchBeritaPertanian,
  fetchHistory,
  createPricingRecommendation,
  submitPricingDecision,
  fetchPendingUsers,
  submitUserApproval,
  registerUser,
  fetchExchangeRate,
  recommendPricing,
  approvePricing,
};
