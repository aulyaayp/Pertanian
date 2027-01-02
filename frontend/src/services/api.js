import { auditLogs, buyers, coopRules, cooperativeProfile, demoUsers, drafts, equipmentCatalog, equipmentProviders, exchangeRates, farmers, marketPrices, newsFallback, weatherForecast } from "../data/mockData.js";
import { calculateTrackA, calculateTrackB } from "../utils/calculations.js";
import { getNewsDateValue } from "../utils/news.js";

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

  try {
    const liveExchange = await fetchExchangeRate();
    snapshot.exchangeRates = mapExchangeRates(liveExchange);
    return { data: snapshot, source: "api", fallbackReason: null };
  } catch (error) {
    console.warn("[API Kurs] Menggunakan kurs demo:", error?.message || error);
    const message = String(error?.message || "Kurs live tidak tersedia");
    const status = Number(error?.status || message.match(/http\s+(\d{3})/i)?.[1] || 0);
    const fallbackKind = status === 401 ? "expired" : status >= 500 ? "server" : !navigator.onLine || error instanceof TypeError || error?.name === "AbortError" ? "offline" : null;
    return { data: snapshot, source: "mock", fallbackReason: message, fallbackKind };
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
export async function saveManualMarketPrice({ priceId, pricePerKg, sourceNote, actor, details = {} }) {
  return withFallback(
    "/market/manual-price",
    () => {
      let target = state.marketPrices.find((p) => p.id === priceId);
      if (!target && details.commodity) {
        target = {
          id: priceId || `PRC-MANUAL-${Date.now()}`,
          commodity: details.commodity,
          shortName: details.commodity,
          grade: details.grade || "Grade A",
          region: details.region || "Wilayah A",
          tier: details.tier || "Produsen",
          pricePerKg: 0,
          prevPricePerKg: 0,
          changePct: 0,
          source: sourceNote || "Pasar lokal",
          updatedAt: new Date().toISOString(),
          isStale: false,
          unit: "kg",
        };
        state.marketPrices.unshift(target);
      }
      if (!target) throw new Error("Data harga tidak ditemukan");
      const numericPrice = Math.max(0, Number(pricePerKg) || 0);
      const prev = target.pricePerKg;
      Object.assign(target, {
        commodity: details.commodity || target.commodity,
        shortName: details.commodity || target.shortName,
        grade: details.grade || target.grade,
        region: details.region || target.region,
        tier: details.tier || target.tier,
      });
      target.prevPricePerKg = prev;
      target.pricePerKg = numericPrice;
      target.changePct = prev > 0 ? Number((((numericPrice - prev) / prev) * 100).toFixed(2)) : 0;
      target.source = `Manual Pengurus (${sourceNote || "Survei Lokal"})`;
      target.updatedAt = details.date ? `${details.date}T12:00:00+07:00` : new Date().toISOString();
      target.isStale = false;

      appendAuditLog({
        actor: actor?.name || "Pengurus Koperasi",
        role: actor?.role || "pengurus",
        action: "input_harga_manual",
        decision: "updated",
        draftId: null,
        version: 1,
        farmerId: null,
        farmerName: "-",
        reason: `Harga ${target.shortName} diperbarui manual ke Rp${numericPrice.toLocaleString("id-ID")}/kg.`,
      });

      return getSnapshot();
    },
    { method: "POST", body: { priceId, pricePerKg, sourceNote, details } },
  );
}

export function saveBuyerRequirements(buyerId, requirements) {
  const buyer = state.buyers.find((item) => String(item.id) === String(buyerId));
  if (!buyer) throw new Error("Pembeli tidak ditemukan");
  Object.assign(buyer, {
    commodity: requirements.commodity,
    acceptedGrades: requirements.grade ? [requirements.grade === "Premium" ? "Premium" : `Grade ${requirements.grade.replace(/^Grade /, "")}`] : buyer.acceptedGrades,
    minVolumeKg: Number(requirements.volumeKg) || buyer.minVolumeKg,
    maxPricePerKg: Number(requirements.maxPricePerKg) || buyer.maxPricePerKg,
    paymentTermDays: Number(requirements.paymentTermDays) || buyer.paymentTermDays,
    validUntil: requirements.validUntil || buyer.validUntil,
  });
  return getSnapshot();
}

export function saveCooperativeRules(rules) {
  state.coopRules = { ...state.coopRules, ...rules };
  return getSnapshot();
}

/** UC4: Daftar petani baru + blok lahan awal */
export async function createFarmer(payload, actor) {
  return withFallback(
    "/farmers",
    () => {
      const seq = String(state.farmers.length + 1).padStart(3, "0");
      const id = `PTN-${seq}`;
      const nowDate = new Date().toISOString().slice(0, 10);
      const newFarmer = {
        id,
        memberNo: `AGT-${110 + state.farmers.length}`,
        name: payload.name.trim(),
        phone: payload.phone.trim(),
        region: payload.region.trim(),
        membershipStatus: payload.membershipStatus || "aktif",
        joinedAt: nowDate,
        dataConsent: Boolean(payload.dataConsent),
        consentDate: payload.dataConsent ? nowDate : null,
        landBlocks: [
          {
            id: `LHN-${seq}A`,
            label: payload.blockLabel.trim() || "Blok Utama",
            areaHa: Number(payload.areaHa) || 1,
            location: payload.blockLocation?.trim() || payload.region.trim(),
            commodity: payload.commodity || "Padi Gabah Kering Giling",
            soilType: payload.soilType || "Latosol",
            status: "tanam",
          },
        ],
        history: [],
      };
      state.farmers = [newFarmer, ...state.farmers];
      state.cooperativeProfile.activeMembers += 1;

      appendAuditLog({
        actor: actor?.name || "Pengurus Koperasi",
        role: actor?.role || "pengurus",
        action: "tambah_petani",
        decision: "created",
        draftId: null,
        version: 1,
        farmerId: newFarmer.id,
        farmerName: newFarmer.name,
        reason: `Mendaftarkan petani baru (${newFarmer.region}) dengan blok lahan ${newFarmer.landBlocks[0].label}.`,
      });

      return newFarmer;
    },
    { method: "POST", body: payload },
  );
}

/** Ubah identitas dan status keanggotaan petani pada penyimpanan demo lokal. */
export async function updateFarmer(farmerId, updates, actor) {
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
  return withFallback(
    "/farmers",
    () => {
      const farmer = state.farmers.find((item) => item.id === farmerId);
      if (!farmer) throw new Error("Data petani tidak ditemukan.");
      const existing = farmer.landBlocks.find((item) => item.id === block.id);
      const savedBlock = {
        ...existing,
        ...block,
        id: existing?.id || `LHN-${farmer.id}-${farmer.landBlocks.length + 1}`,
        areaHa: Number(block.areaHa),
        label: String(block.label || "").trim(),
        location: String(block.location || "").trim(),
      };
      if (existing) {
        farmer.landBlocks = farmer.landBlocks.map((item) => (item.id === existing.id ? savedBlock : item));
      } else {
        farmer.landBlocks = [...farmer.landBlocks, savedBlock];
      }
      appendAuditLog({
        actor: actor?.name || "Pengurus Koperasi",
        role: actor?.role || "pengurus",
        action: existing ? "ubah_blok_lahan" : "tambah_blok_lahan",
        decision: "updated",
        farmerId: farmer.id,
        farmerName: farmer.name,
        reason: `${existing ? "Memperbarui" : "Menambahkan"} blok ${savedBlock.label} (${savedBlock.areaHa} ha) untuk ${farmer.name}.`,
      });
      return { ...getSnapshot(), savedBlock };
    },
    { method: "PATCH", body: block },
  );
}

/** UC5: Susun draf rekomendasi Jalur A (Jual Panen) */
export async function createDraftTrackA({ farmerId, landBlockLabel, inputs, actor }) {
  let aiRecommendation = null;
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
