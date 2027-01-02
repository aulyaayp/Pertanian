import { useMemo, useState } from "react";
import CommodityBadge from "../components/CommodityBadge.jsx";
import BackButton from "../components/BackButton.jsx";
import StateFeedback from "../components/StateFeedback.jsx";
import { AlertTriangleIcon, CheckCircleIcon, SparklesIcon } from "../components/Icons.jsx";
import { calculateTrackA, calculateTrackB } from "../utils/calculations.js";
import { formatIdr, formatShortDate } from "../utils/formatters.js";

/**
 * Halaman Jalur A (Jual Panen) & Jalur B (Sewa Alat)
 * mengikuti `04 · Jalur A · Jual Panen.png`, `05 · Jalur B · Sewa Alat.png`,
 * dan `07 · Harga dan Pembeli.png`.
 * Seluruh props, state, dan handler bisnis dipertahankan.
 */
export default function TracksPage({
  initialTrack = "A",
  initialFarmerId = null,
  saleStep = "input",
  farmers,
  marketPrices,
  weatherForecast,
  buyers,
  equipmentCatalog,
  equipmentProviders,
  coopRules,
  onRecommend,
  onSaveManualPrice,
  onCreateDraftA,
  onNavigate,
  onCreateDraftB,
  isSubmitting = false,
}) {
  const track = initialTrack;
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [farmerId, setFarmerId] = useState(initialFarmerId || farmers[0]?.id || "");
  const [equipmentTypeFilter, setEquipmentTypeFilter] = useState("Semua");
  const [recommendation, setRecommendation] = useState(null);
  const [recommendationError, setRecommendationError] = useState("");

  const selectedFarmer = useMemo(() => farmers.find((f) => f.id === farmerId) || farmers[0], [farmers, farmerId]);

  // State Jalur A (Jual Panen)
  const [formA, setFormA] = useState({
    commodity: marketPrices[0]?.commodity || "",
    grade: marketPrices[0]?.grade || "",
    netWeightKg: "",
    harvestDate: today,
    shelfLifeDays: "",
    productionCostIdr: "",
    transportCostIdr: "",
    sortingCostIdr: "",
    packagingCostIdr: "",
    shrinkagePct: String(coopRules.defaultShrinkagePct ?? ""),
    coopFeePct: String(coopRules.coopFeePct ?? ""),
    manualPriceUsed: false,
    manualPricePerKg: "",
    manualPriceSource: "",
    buyerId: buyers[0]?.id || "",
  });

  // State Jalur B (Sewa Alat)
  const [formB, setFormB] = useState({
    equipmentId: equipmentCatalog[0]?.id || "",
    startDate: today,
    durationDays: "",
    areaHa: String(selectedFarmer?.landBlocks[0]?.areaHa || ""),
    location: selectedFarmer?.landBlocks[0]?.location || selectedFarmer?.region || "",
    needOperator: false,
    includeFuel: false,
    includeDelivery: false,
  });

  const activeMarketPrice = useMemo(() => marketPrices.find((p) => p.commodity === formA.commodity && p.grade === formA.grade) || marketPrices.find((p) => p.commodity === formA.commodity), [marketPrices, formA.commodity, formA.grade]);

  const matchingBuyers = useMemo(() => buyers.filter((b) => b.commodity === formA.commodity), [buyers, formA.commodity]);

  const selectedBuyer = useMemo(() => matchingBuyers.find((b) => b.id === formA.buyerId) || buyers.find((b) => b.id === formA.buyerId) || matchingBuyers[0] || null, [matchingBuyers, buyers, formA.buyerId]);

  const trackAInputs = useMemo(
    () => ({
      ...formA,
      netWeightKg: Number(formA.netWeightKg) || 0,
      shelfLifeDays: Number(formA.shelfLifeDays) || 0,
      productionCostIdr: Number(formA.productionCostIdr) || 0,
      transportCostIdr: Number(formA.transportCostIdr) || 0,
      sortingCostIdr: Number(formA.sortingCostIdr) || 0,
      packagingCostIdr: Number(formA.packagingCostIdr) || 0,
      shrinkagePct: Number(formA.shrinkagePct) || 0,
      coopFeePct: Number(formA.coopFeePct) || 0,
      referencePricePerKg: formA.manualPriceUsed ? Number(formA.manualPricePerKg) || activeMarketPrice?.pricePerKg || 0 : activeMarketPrice?.pricePerKg || 0,
      buyerId: selectedBuyer?.id || null,
    }),
    [formA, activeMarketPrice, selectedBuyer],
  );

  const previewA = useMemo(
    () =>
      calculateTrackA({
        inputs: trackAInputs,
        farmer: selectedFarmer,
        buyer: selectedBuyer,
        marketPrice: activeMarketPrice,
        coopFeePctDefault: coopRules.coopFeePct,
      }),
    [trackAInputs, selectedFarmer, selectedBuyer, activeMarketPrice, coopRules.coopFeePct],
  );

  const equipmentTypes = useMemo(() => ["Semua", ...new Set(equipmentCatalog.map((e) => e.type))], [equipmentCatalog]);

  const visibleEquipment = useMemo(() => (equipmentTypeFilter === "Semua" ? equipmentCatalog : equipmentCatalog.filter((e) => e.type === equipmentTypeFilter)), [equipmentCatalog, equipmentTypeFilter]);

  const selectedEquipment = useMemo(() => equipmentCatalog.find((e) => e.id === formB.equipmentId) || equipmentCatalog[0], [equipmentCatalog, formB.equipmentId]);

  const selectedProvider = useMemo(() => equipmentProviders.find((p) => p.id === selectedEquipment?.providerId) || null, [equipmentProviders, selectedEquipment]);

  const previewB = useMemo(
    () =>
      calculateTrackB({
        inputs: {
          ...formB,
          durationDays: Number(formB.durationDays),
          areaHa: Number(formB.areaHa),
        },
        farmer: selectedFarmer,
        equipment: selectedEquipment,
        provider: selectedProvider,
        weatherDays: weatherForecast.days,
      }),
    [formB, selectedFarmer, selectedEquipment, selectedProvider, weatherForecast.days],
  );

  const recommendationSellableWeightKg = Math.max(0, Number(formA.netWeightKg) * (1 - (Number(formA.shrinkagePct) || 0) / 100));
  const recommendationGrossRevenue = Math.round(recommendationSellableWeightKg * (Number(recommendation?.targetBuyerPricePerKg) || 0));
  const recommendationCoopFee = Math.round((recommendationGrossRevenue * (Number(formA.coopFeePct) || 0)) / 100);
  const recommendationNetIncome = recommendationGrossRevenue - Number(formA.transportCostIdr || 0) - Number(formA.sortingCostIdr || 0) - Number(formA.packagingCostIdr || 0) - recommendationCoopFee;
  const recommendationFarmerProfit = recommendationNetIncome - Number(formA.productionCostIdr || 0);

  const handleChangeFarmer = (nextId) => {
    setFarmerId(nextId);
    const f = farmers.find((item) => item.id === nextId);
    if (f) {
      setFormB((prev) => ({
        ...prev,
        areaHa: String(f.landBlocks[0]?.areaHa || ""),
        location: f.landBlocks[0]?.location || f.region,
      }));
    }
  };

  const handleChangeCommodity = (nextCommodity) => {
    const matchedBuyer = buyers.find((b) => b.commodity === nextCommodity);
    const matchedPrice = marketPrices.find((p) => p.commodity === nextCommodity);
    setFormA((prev) => ({
      ...prev,
      commodity: nextCommodity,
      grade: matchedPrice?.grade || prev.grade,
      shelfLifeDays: matchedPrice?.shelfLifeHintDays ? String(matchedPrice.shelfLifeHintDays) : "",
      manualPriceUsed: Boolean(matchedPrice?.isStale),
      manualPricePerKg: matchedPrice?.isStale ? String(matchedPrice.pricePerKg) : "",
      buyerId: matchedBuyer?.id || "",
    }));
  };

  const handleSubmitA = async (e) => {
    e.preventDefault();
    setRecommendationError("");
    try {
      if (formA.manualPriceUsed) {
        const price = Number(formA.manualPricePerKg);
        if (!Number.isFinite(price) || price <= 0) throw new Error("Harga manual harus diisi sebelum disimpan.");
        await onSaveManualPrice({
          pricePerKg: price,
          sourceNote: formA.manualPriceSource,
          details: { commodity: formA.commodity, grade: formA.grade, region: selectedFarmer.region, tier: "produsen", date: today },
        });
      }
      const result = await onRecommend({
        commodity: formA.commodity,
        quantityKg: Number(formA.netWeightKg),
        operationalCost: previewA.calculation.totalCostsIdr,
        shelfLifeDays: Number(formA.shelfLifeDays),
        harvestLot: {
          farmerId: selectedFarmer.id,
          blockId: selectedFarmer.landBlocks[0]?.id,
          commodity: formA.commodity,
          grade: formA.grade,
          netWeightKg: Number(formA.netWeightKg),
          harvestDate: formA.harvestDate,
          shelfLifeDays: Number(formA.shelfLifeDays),
          productionCostIdr: Number(formA.productionCostIdr) || 0,
          postHarvestCostPerKg: (Number(formA.transportCostIdr) + Number(formA.sortingCostIdr) + Number(formA.packagingCostIdr)) / Math.max(1, Number(formA.netWeightKg)),
          shrinkagePct: Number(formA.shrinkagePct) || 0,
          coopFeePct: Number(formA.coopFeePct) || 0,
        },
      });
      setRecommendation(result);
      onNavigate("/jual/estimasi");
    } catch (error) {
      setRecommendationError(error?.message || "Estimasi harga gagal dimuat. Periksa koneksi dan coba lagi.");
    }
  };

  const handleCreateSaleDraft = async () => {
    if (!recommendation || !selectedFarmer) return;
    setRecommendationError("");
    try {
      await onCreateDraftA({
        farmerId: selectedFarmer.id,
        landBlockLabel: selectedFarmer.landBlocks[0]?.label || "-",
        inputs: trackAInputs,
        recommendation,
      });
    } catch (error) {
      setRecommendationError(error?.message || "Draf jual panen gagal disimpan ke database.");
    }
  };

  const handleSubmitB = async (e) => {
    e.preventDefault();
    if (!selectedFarmer) return;
    setRecommendationError("");
    try {
      await onCreateDraftB({
        farmerId: selectedFarmer.id,
        landBlockLabel: selectedFarmer.landBlocks[0]?.label || "",
        inputs: {
          ...formB,
          durationDays: Number(formB.durationDays),
          areaHa: Number(formB.areaHa),
        },
      });
    } catch (error) {
      setRecommendationError(error?.message || "Jadwal/draf sewa gagal disimpan ke database.");
    }
  };

  if (!selectedFarmer) {
    return (
      <StateFeedback
        compact
        variant="search"
        title="Belum ada data petani"
        description="Data petani perlu dimuat dari database sebelum membuat lot panen atau jadwal sewa."
        primaryLabel="Tambah petani"
        onPrimary={() => onNavigate("/petani/baru")}
      />
    );
  }
  if (track === "B" && !equipmentCatalog.length) {
    return (
      <StateFeedback
        compact
        variant="search"
        title="Belum ada alat di database"
        description="Tambahkan data penyedia dan alat terlebih dahulu. Data contoh tidak digunakan."
        primaryLabel="Buka katalog alat"
        onPrimary={() => onNavigate("/alat")}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header halaman */}
      <div className="pt-0.5 space-y-2.5">
        <div className="flex items-center gap-3">
          <BackButton onClick={() => onNavigate(selectedFarmer ? `/petani/${encodeURIComponent(selectedFarmer.id)}` : "/petani", { replaceCurrent: true })} label="Kembali ke data petani" />
          <div className="min-w-0">
            <h2 className="text-title font-bold tracking-tight text-[#141414] leading-tight">{track === "A" && saleStep === "estimate" ? "Estimasi Harga" : track === "A" ? "Jual Panen" : "Sewa Alat"}</h2>
            <p className="text-xs text-[#6B6E5C]">
              {track === "A" && saleStep === "estimate"
                ? `${formA.commodity} · ${Number(formA.netWeightKg).toLocaleString("id-ID")} kg · rekomendasi server`
                : track === "A"
                  ? `Langkah 1 dari 3 · ${selectedFarmer?.name || "-"}`
                  : selectedFarmer?.name || "-"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("/jual", { farmerId: selectedFarmer?.id })}
            aria-pressed={track === "A"}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${track === "A" ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#E2E2D4] hover:bg-[#F4F2D3]/60"}`}
          >
            Jual Panen
          </button>
          <button
            type="button"
            onClick={() => onNavigate("/sewa", { farmerId: selectedFarmer?.id })}
            aria-pressed={track === "B"}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${track === "B" ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#E2E2D4] hover:bg-[#F4F2D3]/60"}`}
          >
            Sewa Alat
          </button>
        </div>
      </div>

      {track === "A" && (
        <div className="space-y-2">
          <div className="flex items-center gap-2" aria-label="Tahap penjualan panen">
            <button
              type="button"
              onClick={() => onNavigate("/jual")}
              aria-current={saleStep === "input" ? "step" : undefined}
              className={`flex-1 rounded-full px-3 py-2 text-[10px] font-semibold ${saleStep === "input" ? "bg-[#374521] text-white" : "bg-[#E8E7C4] text-[#374521]"}`}
            >
              1 · Input lot
            </button>
            <button
              type="button"
              disabled={!recommendation || isSubmitting}
              onClick={() => onNavigate("/jual/estimasi")}
              aria-current={saleStep === "estimate" ? "step" : undefined}
              className={`flex-1 rounded-full px-3 py-2 text-[10px] font-semibold disabled:opacity-50 ${saleStep === "estimate" ? "bg-[#374521] text-white" : "bg-[#E8E7C4] text-[#374521]"}`}
            >
              2 · Estimasi
            </button>
            <button type="button" disabled={!recommendation} onClick={handleCreateSaleDraft} className="flex-1 rounded-full bg-[#E8E7C4] px-3 py-2 text-[10px] font-semibold text-[#374521] disabled:opacity-50">
              3 · Draf
            </button>
          </div>
          {saleStep === "input" && recommendationError && (
            <p role="alert" className="rounded-xl border border-[#F1C7C7] bg-[#FDE8E8] p-3 text-xs text-[#9F2525]">
              {recommendationError}
            </p>
          )}
        </div>
      )}

      {/* Pilihan petani */}
      <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
        <label htmlFor="track-farmer-select" className="block text-[11px] font-medium text-[#6B6E5C]">
          Petani & blok lahan
        </label>
        <select id="track-farmer-select" value={selectedFarmer?.id || ""} onChange={(e) => handleChangeFarmer(e.target.value)} className="w-full bg-white pt-0.5 text-xs font-bold text-[#141414] focus:outline-none">
          {farmers.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} ({f.id}) — {f.landBlocks[0]?.label || f.region}
            </option>
          ))}
        </select>
      </div>

      {/* ==================== JALUR A: JUAL PANEN ==================== */}
      {track === "A" ? (
        <>
          <form onSubmit={handleSubmitA} className={`space-y-4 ${saleStep === "estimate" ? "hidden" : ""}`}>
            {/* Komoditas + Badge kanan */}
            <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
              <div className="flex-1 min-w-0">
                <label className="block text-[11px] text-[#6B6E5C]">Komoditas</label>
                <input list="track-a-commodities" required value={formA.commodity} onChange={(e) => handleChangeCommodity(e.target.value)} className="w-full bg-white pt-0.5 text-sm font-bold text-[#141414] focus:outline-none" />
                <datalist id="track-a-commodities">
                  {[...new Set(marketPrices.map((p) => p.commodity))].map((commodity) => (
                    <option key={commodity} value={commodity} />
                  ))}
                </datalist>
              </div>
              <CommodityBadge name={formA.commodity} track="A" size="md" />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                <label className="block text-[11px] text-[#6B6E5C]">Mutu</label>
                <input required value={formA.grade} onChange={(e) => setFormA({ ...formA, grade: e.target.value })} placeholder="Isi mutu" className="w-full bg-white pt-0.5 text-xs font-bold text-[#141414] focus:outline-none" />
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                <label className="block text-[11px] text-[#6B6E5C]">Berat bersih (kg)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={formA.netWeightKg}
                  onChange={(e) => setFormA({ ...formA, netWeightKg: e.target.value })}
                  className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
                />
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                <label className="block text-[11px] text-[#6B6E5C]">Tanggal panen</label>
                <input type="date" required value={formA.harvestDate} onChange={(e) => setFormA({ ...formA, harvestDate: e.target.value })} className="w-full pt-0.5 text-xs font-semibold text-[#141414] tabular-nums focus:outline-none" />
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                <label className="block text-[11px] text-[#6B6E5C]">Sisa umur simpan (hari)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={formA.shelfLifeDays}
                  onChange={(e) => setFormA({ ...formA, shelfLifeDays: e.target.value })}
                  className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
                />
              </div>
            </div>

            {/* Biaya baris horizontal gaya `04 · Jalur A · Jual Panen.png` */}
            <section className="space-y-2">
              <h3 className="text-sm font-bold text-[#141414] px-0.5">Biaya</h3>
              <div className="space-y-2">
                {[
                  { key: "productionCostIdr", label: "Produksi (Rp)" },
                  { key: "transportCostIdr", label: "Angkut (Rp)" },
                  { key: "sortingCostIdr", label: "Sortasi (Rp)" },
                  { key: "packagingCostIdr", label: "Kemasan (Rp)" },
                  { key: "shrinkagePct", label: "Susut (%)", step: "0.5" },
                  { key: "coopFeePct", label: "Fee koperasi (%)", step: "0.5" },
                ].map((field) => (
                  <div key={field.key} className="bg-white rounded-2xl border border-[#ECECD9] px-4 py-2.5 flex items-center justify-between gap-3">
                    <label htmlFor={`track-a-${field.key}`} className="text-xs text-[#6B6E5C]">
                      {field.label}
                    </label>
                    <input
                      id={`track-a-${field.key}`}
                      type="number"
                      min="0"
                      step={field.step || "1"}
                      value={formA[field.key]}
                      onChange={(e) => setFormA({ ...formA, [field.key]: e.target.value })}
                      className="w-28 text-right text-xs font-bold text-[#141414] tabular-nums focus:outline-none focus:text-[#374521]"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Harga acuan & manual override (gaya `07 · Harga dan Pembeli.png`) */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <h3 className="text-sm font-bold text-[#141414]">Harga acuan pasar</h3>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#374521] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formA.manualPriceUsed}
                    onChange={(e) =>
                      setFormA({
                        ...formA,
                        manualPriceUsed: e.target.checked,
                        manualPricePerKg: formA.manualPricePerKg || (activeMarketPrice ? String(activeMarketPrice.pricePerKg) : ""),
                      })
                    }
                    className="accent-[#374521]"
                  />
                  <span>Input manual</span>
                </label>
              </div>

              {formA.manualPriceUsed ? (
                <div className="space-y-2">
                  {activeMarketPrice?.isStale && (
                    <div className="rounded-2xl bg-[#FFF0DC] border border-[#B45309]/30 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#8A4A0A]">
                      <AlertTriangleIcon className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                      <span>Data acuan {activeMarketPrice.source} sudah basi. Verifikasi harga lokal sebelum menyusun draf.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-white rounded-2xl border border-[#B45309]/50 px-3.5 py-2.5">
                      <label className="block text-[11px] text-[#B45309]">Harga manual (Rp/kg)</label>
                      <input
                        type="number"
                        min="500"
                        required
                        value={formA.manualPricePerKg}
                        onChange={(e) => setFormA({ ...formA, manualPricePerKg: e.target.value })}
                        className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
                      />
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                      <label className="block text-[11px] text-[#6B6E5C]">Sumber lokal</label>
                      <input type="text" required value={formA.manualPriceSource} onChange={(e) => setFormA({ ...formA, manualPriceSource: e.target.value })} className="w-full pt-0.5 text-xs font-medium text-[#141414] focus:outline-none" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-[#ECECD9] px-3.5 py-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#141414] truncate">{activeMarketPrice ? `${activeMarketPrice.source} · ${formatIdr(activeMarketPrice.pricePerKg)}/kg` : "Belum ada harga acuan di database"}</p>
                    <p className="text-[10px] text-[#6B6E5C]">{activeMarketPrice ? `Diperbarui ${formatShortDate(activeMarketPrice.updatedAt)}` : "Input harga pasar agar acuan tersedia"}</p>
                  </div>
                  <span className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${activeMarketPrice?.isStale ? "bg-[#EFE842] text-[#374521]" : "bg-[#3EE589] text-[#143D25]"}`}>
                    {activeMarketPrice?.isStale ? "Basi" : "Baru"}
                  </span>
                </div>
              )}
            </section>

            {/* HERO CARD HIJAU TUA `#374521` ala `04 · Jalur A · Jual Panen.png` panel 2 */}
            <section className="rounded-3xl bg-[#374521] text-white p-5 space-y-4 shadow-md shadow-[#374521]/20">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-[#E8E7C4]">Pendapatan bersih petani</p>
                  <p className="text-[28px] font-bold tracking-tight tabular-nums leading-tight mt-0.5">{formatIdr(previewA.calculation.netIncomeIdr)}</p>
                </div>
                <span className="text-[10px] font-bold bg-white/15 text-[#EFE842] px-2.5 py-1 rounded-full tabular-nums shrink-0">AI {previewA.confidence}%</span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15">
                <div>
                  <p className="text-[10px] text-[#E8E7C4]/80">Batas bawah</p>
                  <p className="text-xs font-bold text-[#EFE842] tabular-nums mt-0.5">{formatIdr(previewA.calculation.breakEvenPricePerKg)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#E8E7C4]/80">Harga target</p>
                  <p className="text-xs font-bold text-[#EFE842] tabular-nums mt-0.5">{formatIdr(previewA.calculation.targetPricePerKg)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#E8E7C4]/80">Keuntungan</p>
                  <p className="text-xs font-bold text-[#EFE842] tabular-nums mt-0.5">{formatIdr(previewA.calculation.farmerProfitIdr)}</p>
                </div>
              </div>
            </section>

            {/* Peringatan sumber / risiko */}
            {previewA.warnings.length > 0 && (
              <div className="rounded-2xl bg-[#F4F2D3] border border-[#B45309]/25 px-3.5 py-3 space-y-1.5">
                {previewA.warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-2 text-xs text-[#8A4A0A] leading-relaxed">
                    <AlertTriangleIcon className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            {/* Pembeli cocok ala `04 · Jalur A · Jual Panen.png` panel 2 */}
            <section className="space-y-2">
              <h3 className="text-sm font-bold text-[#141414] px-0.5">Pembeli cocok</h3>
              <div className="space-y-2">
                {buyers.map((b) => {
                  const isSelected = selectedBuyer?.id === b.id;
                  const matchesCommodity = b.commodity === formA.commodity;
                  const matchesPrice = (trackAInputs.referencePricePerKg || 0) <= b.maxPricePerKg;
                  const isGoodMatch = matchesCommodity && matchesPrice;

                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setFormA({ ...formA, buyerId: b.id })}
                      className={`w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left transition cursor-pointer ${
                        isSelected ? "bg-white border-[#374521] ring-1 ring-[#374521]" : "bg-white border-[#ECECD9] hover:border-[#AAA35D]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-10 h-10 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
                          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="m5 11 4-7" />
                            <path d="m19 11-4-7" />
                            <path d="M2 11h20" />
                            <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8c.9 0 1.8-.7 2-1.6l1.7-7.4" />
                          </svg>
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#141414] truncate">{b.name}</p>
                          <p className="text-[10px] text-[#6B6E5C] truncate">
                            Batas {formatIdr(b.maxPricePerKg)}/kg · tempo {b.paymentTermDays} hari
                          </p>
                        </div>
                      </div>

                      <span className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${isGoodMatch ? "bg-[#3EE589] text-[#143D25]" : "bg-[#EFE842] text-[#374521]"}`}>
                        {isGoodMatch ? "Cocok" : !matchesCommodity ? "Beda" : "Kurang"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3.5 text-sm font-semibold shadow-sm cursor-pointer disabled:bg-[#D5D7CF]"
            >
              <SparklesIcon className="w-4 h-4" />
              <span>{isSubmitting ? "Menghitung estimasi..." : "Hitung estimasi"}</span>
            </button>
          </form>
          {saleStep === "estimate" && (
            <section className="space-y-4">
              {!recommendation ? (
                <StateFeedback
                  compact
                  variant="search"
                  title="Estimasi belum tersedia"
                  description="Kembali ke input lot dan hitung estimasi dari data harga server."
                  primaryLabel="Kembali ke input lot"
                  onPrimary={() => onNavigate("/jual")}
                />
              ) : (
                <>
                  <div className="rounded-3xl bg-[#374521] p-5 text-white shadow-md shadow-[#374521]/20">
                    <p className="text-xs text-[#E8E7C4]">Pendapatan bersih petani · rekomendasi belum disetujui</p>
                    <p className="mt-1 text-[28px] font-bold tracking-tight tabular-nums">{formatIdr(recommendationNetIncome)}</p>
                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                      <div>
                        <p className="text-[10px] text-[#E8E7C4]/80">Batas bawah</p>
                        <p className="mt-0.5 text-xs font-bold text-[#EFE842] tabular-nums">{formatIdr(recommendation.safePricePerKg)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#E8E7C4]/80">Harga target</p>
                        <p className="mt-0.5 text-xs font-bold text-[#EFE842] tabular-nums">{formatIdr(recommendation.targetBuyerPricePerKg)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#E8E7C4]/80">Keuntungan</p>
                        <p className="mt-0.5 text-xs font-bold text-[#EFE842] tabular-nums">{formatIdr(recommendationFarmerProfit)}</p>
                      </div>
                    </div>
                    <div className="mt-3 rounded-2xl bg-[#F4F2D3] p-3 text-xs leading-relaxed text-[#374521]">
                      <p className="font-bold">Alasan rekomendasi</p>
                      <p className="mt-1">{recommendation.reasoning || "Belum ada rincian alasan dari server."}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-[#141414]">Pembeli cocok</h3>
                    {(matchingBuyers.length ? matchingBuyers : buyers).map((buyer) => (
                      <article key={buyer.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECECD9] bg-white p-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#141414]">{buyer.name}</p>
                          <p className="mt-1 text-[10px] text-[#6B6E5C]">
                            {buyer.commodity} · tempo {buyer.paymentTermDays} hari
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#E2F4EA] px-2.5 py-1 text-[10px] font-bold text-[#16794A]">Batas {formatIdr(buyer.maxPricePerKg)}/kg</span>
                      </article>
                    ))}
                  </div>
                  <p className="text-center text-[10px] leading-relaxed text-[#6B6E5C]">Rekomendasi belum menjadi keputusan. Pengurus akan meninjau dan menyetujui draf secara manual.</p>
                  {recommendationError && (
                    <p role="alert" className="rounded-xl border border-[#F1C7C7] bg-[#FDE8E8] p-3 text-xs text-[#9F2525]">
                      {recommendationError}
                    </p>
                  )}
                  <button type="button" onClick={handleCreateSaleDraft} disabled={isSubmitting} className="w-full rounded-full bg-[#374521] py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2B3719] disabled:opacity-60">
                    Susun draf penawaran
                  </button>
                </>
              )}
            </section>
          )}
        </>
      ) : (
        /* ==================== JALUR B: SEWA ALAT (`05 · Jalur B · Sewa Alat.png`) ==================== */
        <form onSubmit={handleSubmitB} className="space-y-4">
          {recommendationError && (
            <p role="alert" className="rounded-xl border border-[#F1C7C7] bg-[#FDE8E8] p-3 text-xs text-[#9F2525]">
              {recommendationError}
            </p>
          )}
          {/* Pill filter jenis alat */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {equipmentTypes.map((typeLabel) => {
              const active = equipmentTypeFilter === typeLabel;
              return (
                <button
                  key={typeLabel}
                  type="button"
                  onClick={() => {
                    setEquipmentTypeFilter(typeLabel);
                    if (typeLabel !== "Semua") {
                      const firstMatch = equipmentCatalog.find((e) => e.type === typeLabel);
                      if (firstMatch) {
                        setFormB((prev) => ({ ...prev, equipmentId: firstMatch.id }));
                      }
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition ${active ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#E2E2D4] hover:bg-[#F4F2D3]/60"}`}
                >
                  {typeLabel}
                </button>
              );
            })}
          </div>

          {/* Jadwal, durasi, luas & blok lahan (2x2 white cards) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
              <label className="block text-[11px] text-[#6B6E5C]">Tanggal</label>
              <input type="date" required value={formB.startDate} onChange={(e) => setFormB({ ...formB, startDate: e.target.value })} className="w-full pt-0.5 text-xs font-bold text-[#141414] tabular-nums focus:outline-none" />
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
              <label className="block text-[11px] text-[#6B6E5C]">Durasi (hari)</label>
              <input
                type="number"
                min="1"
                max="14"
                required
                value={formB.durationDays}
                onChange={(e) => setFormB({ ...formB, durationDays: e.target.value })}
                className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
              />
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
              <label className="block text-[11px] text-[#6B6E5C]">Luas (ha)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={formB.areaHa}
                onChange={(e) => setFormB({ ...formB, areaHa: e.target.value })}
                className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
              />
            </div>
            <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
              <label className="block text-[11px] text-[#6B6E5C]">Blok lahan / lokasi</label>
              <input type="text" required value={formB.location} onChange={(e) => setFormB({ ...formB, location: e.target.value })} className="w-full pt-0.5 text-xs font-semibold text-[#141414] focus:outline-none" />
            </div>
          </div>

          {/* Ketersediaan alat ala `05 · Jalur B · Sewa Alat.png` */}
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-[#141414] px-0.5">Ketersediaan alat</h3>
            <div className="space-y-2">
              {visibleEquipment.length === 0 ? (
                <StateFeedback compact variant="search" title="Alat tidak ditemukan" description="Coba pilih jenis alat lain atau periksa kembali katalog penyedia." />
              ) : (
                visibleEquipment.map((eq) => {
                  const active = formB.equipmentId === eq.id;
                  const isBookedOnStart = eq.bookedDates?.includes(formB.startDate);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => setFormB({ ...formB, equipmentId: eq.id })}
                      className={`w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-2.5 text-left transition cursor-pointer shadow-[0_2px_8px_rgba(55,69,33,0.03)] ${
                        active ? "bg-white border-[#374521] ring-1 ring-[#374521]" : "bg-white border-[#ECECD9] hover:border-[#AAA35D]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CommodityBadge name={eq.name} track="B" size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#141414] truncate">
                            {eq.type} · {eq.providerName}
                          </p>
                          <p className="text-[10px] text-[#6B6E5C] truncate">{isBookedOnStart ? `Penuh ${formatShortDate(formB.startDate)} · cek tanggal lain` : `${formatIdr(eq.baseRateIdr)}/${eq.billingUnit} · ${eq.name}`}</p>
                        </div>
                      </div>

                      <span className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${isBookedOnStart ? "bg-[#EFE842] text-[#374521]" : "bg-[#3EE589] text-[#143D25]"}`}>{isBookedOnStart ? "Penuh" : "Tersedia"}</span>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Kalender ringkas jadwal penyedia aktif */}
          {selectedEquipment && (
            <section className="bg-white rounded-2xl border border-[#ECECD9] p-3.5 space-y-2 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#141414]">Jadwal Alat Terpilih</p>
                <span className="text-[10px] text-[#6B6E5C] text-right">
                  {selectedProvider?.name || "Penyedia belum tersedia"} · {selectedProvider?.phone || "-"}
                </span>
              </div>
              <div className="rounded-xl bg-[#F9F9F1] border border-[#F0F0DF] px-3 py-2">
                <p className="text-[10px] font-semibold text-[#6B6E5C] mb-1.5">
                  Ketersediaan {formB.durationDays} hari mulai {formatShortDate(formB.startDate)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: Math.min(Number(formB.durationDays) || 0, 14) }, (_, index) => {
                    const date = new Date(`${formB.startDate}T00:00:00`);
                    date.setDate(date.getDate() + index);
                    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
                    const isBooked = selectedEquipment.bookedDates?.includes(day);
                    return (
                      <span key={day} className={`rounded-full px-2.5 py-1 text-[10px] font-semibold tabular-nums ${isBooked ? "bg-[#FDE8E8] text-[#D83333]" : "bg-[#E2F4EA] text-[#16794A]"}`}>
                        {formatShortDate(day)} · {isBooked ? "Penuh" : "Kosong"}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedEquipment.bookedDates?.length > 0 ? (
                  selectedEquipment.bookedDates.map((d) => (
                    <span key={d} className="inline-flex items-center gap-1 rounded-full bg-[#F4F2D3] text-[#95590F] px-2.5 py-1 text-[10px] font-semibold">
                      <span>{formatShortDate(d)}</span>
                      <span className="opacity-70">· Terpakai</span>
                    </span>
                  ))
                ) : (
                  <span className="rounded-full bg-[#E2F4EA] text-[#16794A] px-2.5 py-1 text-[10px] font-semibold">Semua jadwal kosong</span>
                )}
              </div>
            </section>
          )}

          {/* Opsi layanan tambahan */}
          <div className="flex flex-wrap gap-3 px-1 text-xs font-medium text-[#374521]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={formB.needOperator} onChange={(e) => setFormB({ ...formB, needOperator: e.target.checked })} className="accent-[#374521]" />
              <span>Operator</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={formB.includeFuel} onChange={(e) => setFormB({ ...formB, includeFuel: e.target.checked })} className="accent-[#374521]" />
              <span>BBM</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={formB.includeDelivery} onChange={(e) => setFormB({ ...formB, includeDelivery: e.target.checked })} className="accent-[#374521]" />
              <span>Antar-jemput</span>
            </label>
          </div>

          {/* Kartu rincian biaya putih ala `05 · Jalur B · Sewa Alat.png` */}
          <section className="bg-white rounded-2xl border border-[#ECECD9] p-4 shadow-[0_2px_10px_rgba(55,69,33,0.04)] space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#6B6E5C]">Tarif dasar</span>
              <span className="font-semibold tabular-nums text-[#141414]">{formatIdr(previewB.calculation.rentalBaseIdr)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6E5C]">Operator</span>
              <span className="font-semibold tabular-nums text-[#141414]">{formatIdr(previewB.calculation.operatorFeeIdr)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6E5C]">BBM</span>
              <span className="font-semibold tabular-nums text-[#141414]">{formatIdr(previewB.calculation.fuelCostIdr)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B6E5C]">Antar-jemput</span>
              <span className="font-semibold tabular-nums text-[#141414]">{formatIdr(previewB.calculation.deliveryFeeIdr)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#F0F0DF] bg-[#E8E7C4]/50 -mx-4 px-4 py-2.5 rounded-b-2xl -mb-4">
              <span className="font-bold text-[#374521]">Total (DP {formatIdr(previewB.calculation.downPaymentIdr)})</span>
              <span className="font-bold text-[#374521] tabular-nums">{formatIdr(previewB.calculation.totalCostIdr)}</span>
            </div>
          </section>

          {/* Status ketersediaan & peringatan cuaca */}
          {previewB.warnings.length > 0 ? (
            <div className="rounded-2xl bg-[#F4F2D3] border border-[#B45309]/25 px-3.5 py-3 space-y-1">
              {previewB.warnings.map((w, i) => (
                <p key={i} className="flex items-start gap-2 text-xs text-[#8A4A0A] leading-relaxed">
                  <AlertTriangleIcon className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#E2F4EA] border border-[#16794A]/25 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#16794A] font-medium">
              <CheckCircleIcon className="w-4 h-4 shrink-0" />
              <span>{previewB.matchedEntity.matchNote}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3.5 text-sm font-semibold shadow-sm cursor-pointer disabled:bg-[#D5D7CF]"
          >
            <SparklesIcon className="w-4 h-4" />
            <span>{isSubmitting ? "Menyusun draf..." : "Susun draf sewa"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
