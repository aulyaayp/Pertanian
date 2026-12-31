import { auditLogs, buyers, coopRules, cooperativeProfile, demoUsers, drafts, equipmentCatalog, equipmentProviders, exchangeRates, farmers, marketPrices, weatherForecast } from "../data/mockData.js";
import { calculateTrackA, calculateTrackB } from "../utils/calculations.js";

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
  if (!baseUrl) throw new Error("VITE_API_BASE_URL belum dikonfigurasi");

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
      throw new Error(`HTTP ${response.status} pada ${path}`);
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

async function withFallback(endpoint, fallbackFn, options = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return {
      data: clone(fallbackFn()),
      source: "mock",
      fallbackReason: "Mode demo lokal (VITE_API_BASE_URL belum diatur)",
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

/** Login Pengurus / Admin */
export async function loginUser({ email, password, role }) {
  return withFallback(
    "/auth/login",
    () => {
      const matched = state.demoUsers.find((u) => u.email === email) || state.demoUsers.find((u) => u.role === role) || state.demoUsers[0];
      return {
        user: matched,
        token: `demo-token-${matched.role}-${Date.now()}`,
      };
    },
    { method: "POST", body: { email, password, role } },
  );
}

/** Muat seluruh data awal dashboard & modul */
export async function fetchAppBootstrap() {
  return withFallback("/bootstrap", () => getSnapshot());
}

/** UC10: Simulasi tarik data pasar, cuaca BMKG, kurs BI & hitung ulang draf pending */
export async function refreshMarketData(actor = "Penjadwal Otomatis") {
  return withFallback(
    "/market/refresh",
    () => {
      const nowIso = new Date().toISOString();
      state.exchangeRates.updatedAt = nowIso;
      state.weatherForecast.updatedAt = nowIso;
      state.marketPrices = state.marketPrices.map((item) => {
        if (item.isStale) return item; // pertahankan contoh data basi agar demo peringatan tetap terlihat
        return { ...item, updatedAt: nowIso };
      });
      appendAuditLog({
        actor,
        role: "penjadwal",
        action: "perbarui_pasar",
        decision: "info",
        draftId: null,
        version: 1,
        farmerId: null,
        farmerName: "-",
        reason: "Sinkronisasi harga acuan, cuaca BMKG 3 hari, dan kurs BI selesai.",
      });
      return getSnapshot();
    },
    { method: "POST" },
  );
}

/** UC7: Input harga pasar lokal manual (ketika data sumber basi/kosong) */
export async function saveManualMarketPrice({ priceId, pricePerKg, sourceNote, actor }) {
  return withFallback(
    "/market/manual-price",
    () => {
      const target = state.marketPrices.find((p) => p.id === priceId);
      if (!target) throw new Error("Data harga tidak ditemukan");
      const numericPrice = Math.max(0, Number(pricePerKg) || 0);
      const prev = target.pricePerKg;
      target.prevPricePerKg = prev;
      target.pricePerKg = numericPrice;
      target.changePct = prev > 0 ? Number((((numericPrice - prev) / prev) * 100).toFixed(2)) : 0;
      target.source = `Manual Pengurus (${sourceNote || "Survei Lokal"})`;
      target.updatedAt = new Date().toISOString();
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
    { method: "POST", body: { priceId, pricePerKg, sourceNote } },
  );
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

/** UC5: Susun draf rekomendasi Jalur A (Jual Panen) */
export async function createDraftTrackA({ farmerId, landBlockLabel, inputs, actor }) {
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
        priceSource: inputs.manualPriceUsed ? `Input Manual (${inputs.manualPriceSource || "Survei Lokal"})` : marketPrice?.source || "Harga Pasar Acuan",
        priceUpdatedAt: inputs.manualPriceUsed ? nowIso : marketPrice?.updatedAt || nowIso,
        isPriceStale: !inputs.manualPriceUsed && Boolean(marketPrice?.isStale),
        warnings: computed.warnings,
        reasoning: `Perhitungan titik impas Rp${computed.calculation.breakEvenPricePerKg.toLocaleString("id-ID")}/kg dibanding harga target Rp${computed.calculation.targetPricePerKg.toLocaleString("id-ID")}/kg menghasilkan estimasi keuntungan bersih Rp${computed.calculation.farmerProfitIdr.toLocaleString("id-ID")}.`,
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
export async function fetchBeritaPertanian(limit = 5) {
  const configuredUrl = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;
  const baseUrl = (configuredUrl || "http://localhost:8000").trim().replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/api/berita?limit=${encodeURIComponent(limit)}`, {
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Gagal memuat berita (HTTP ${response.status})`);
  }

  const payload = await response.json();
  if (payload?.status !== "success") {
    throw new Error("Respons berita dari server tidak valid");
  }
  if (!Array.isArray(payload.data)) {
    throw new Error("Data berita dari server tidak valid");
  }

  return payload.data;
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
  createDraftTrackA,
  createDraftTrackB,
  reviseDraft,
  decideDraft,
  markMessageSent,
  fetchBeritaPertanian,
};
