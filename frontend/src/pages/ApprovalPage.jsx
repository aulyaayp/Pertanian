import { useEffect, useMemo, useState } from "react";
import BackButton from "../components/BackButton.jsx";
import CommodityBadge from "../components/CommodityBadge.jsx";
import DraftDetailModal from "../components/DraftDetailModal.jsx";
import StateFeedback from "../components/StateFeedback.jsx";
import { AlertTriangleIcon, LockIcon } from "../components/Icons.jsx";
import { DRAFT_STATUS_META, formatIdr, formatShortDate } from "../utils/formatters.js";
import { fetchHistory, submitPricingDecision } from "../services/api.js";

function mapHistoryItem(item) {
  if (item.calculation && item.inputs) return item;
  const decision = String(item.decision || "PENDING").toUpperCase();
  const status = ["APPROVED", "LOCKED"].includes(decision) ? "approved" : decision === "REJECTED" ? "rejected" : "pending_approval";
  const track = item.track === "B" || item.route === "B" ? "B" : "A";
  const quantity = Number(item.quantityKg) || 0;
  const operationalCost = Number(item.operationalCost) || 0;
  const safePrice = Number(item.safePricePerKg) || 0;
  const targetPrice = Number(item.revisedPricePerKg ?? item.targetBuyerPricePerKg) || 0;
  const grossRevenue = targetPrice * quantity;
  const title = `${item.commodity || "Rekomendasi panen"} · ${quantity.toLocaleString("id-ID")} kg`;

  return {
    ...item,
    id: String(item.id),
    status,
    track,
    version: Number(item.version) || 1,
    title,
    farmerName: item.farmerName || "Data dari riwayat pricing",
    farmerId: item.farmerId || "-",
    landBlockLabel: item.landBlockLabel || "-",
    updatedAt: item.updatedAt || item.date,
    priceUpdatedAt: item.date,
    priceSource: "Rekomendasi pricing backend",
    confidence: 100,
    warnings: [],
    decisionNote: item.decisionNote || item.note || null,
    matchedEntity: { name: item.buyerName || "Pembeli B2B" },
    inputs: {
      commodity: item.commodity || "Komoditas",
      netWeightKg: quantity,
      referencePricePerKg: targetPrice,
      shelfLifeDays: Number(item.shelfLifeDays) || 1,
      shrinkagePct: 0,
      operationalCost,
      manualPriceUsed: false,
    },
    calculation: {
      targetPricePerKg: targetPrice,
      sellableWeightKg: quantity,
      breakEvenPricePerKg: safePrice,
      netIncomeIdr: grossRevenue - operationalCost,
      grossRevenueIdr: grossRevenue,
      totalCostsIdr: operationalCost,
      farmerProfitIdr: grossRevenue - operationalCost,
    },
    lockedPlan: status === "approved" ? { planCode: String(item.id), lockedAt: item.date, messageSent: Boolean(item.messageSent) } : null,
    summaryForFarmer: item.reasoning || "Rekomendasi harga berdasarkan data panen.",
    messageDraft: item.reasoning || "Rekomendasi harga panen tersedia untuk ditinjau.",
  };
}

const STATUS_FILTERS = [
  { id: "pending_approval", label: "Menunggu" },
  { id: "approved", label: "Terkunci" },
  { id: "rejected", label: "Ditolak" },
  { id: "all", label: "Semua" },
];

/**
 * Halaman Daftar Draf & Persetujuan (Human-in-the-Loop)
 * mengikuti `06 · Draf dan Persetujuan.png` dan `11 · Panduan Desain.png`.
 * Seluruh props, state filter, dan handler dipertahankan.
 */
export default function ApprovalPage({
  draftRecords = null,
  equipmentCatalog,
  onCopyText,
  onApproveDraft,
  onRejectDraft,
  onReviseDraft,
  onRequeueDraft,
  onMarkSent: onMarkSentDraft,
  onNavigate,
  isBusy = false,
  onBack,
  initialDraftId = null,
  initialMode = "review",
  initialStatusFilter = "pending_approval",
  initialTrackFilter = "all",
  autoOpenTrack = null,
  autoOpenStatus = null,
  routeTitle = null,
}) {
  const [historyRows, setHistoryRows] = useState([]);
  const [loading, setLoading] = useState(!draftRecords);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [trackFilter, setTrackFilter] = useState(initialTrackFilter);
  const [activeDraftId, setActiveDraftId] = useState(initialDraftId ? String(initialDraftId) : null);
  const draftRows = draftRecords || historyRows;
  const drafts = useMemo(() => draftRows.map(mapHistoryItem), [draftRows]);
  const isLoading = draftRecords ? false : loading;

  useEffect(() => {
    if (draftRecords) return undefined;
    let isMounted = true;
    fetchHistory()
      .then((items) => {
        if (isMounted) setHistoryRows(items);
      })
      .catch((error) => {
        if (isMounted) setLoadError(error?.message || "Gagal memuat riwayat pricing.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, [draftRecords]);

  const saveDecision = async (id, decision, revisedPricePerKg) => {
    setSavingId(String(id));
    setActionError("");
    try {
      const current = historyRows.find((row) => String(row.id) === String(id));
      const priceToKeep = revisedPricePerKg ?? current?.revisedPricePerKg ?? null;
      const updated = await submitPricingDecision({ id, decision, revisedPricePerKg: priceToKeep });
      setHistoryRows((rows) => rows.map((row) => (String(row.id) === String(id) ? { ...row, ...updated } : row)));
      setActiveDraftId(null);
      return true;
    } catch (error) {
      setActionError(error?.message || "Keputusan gagal disimpan.");
      return false;
    } finally {
      setSavingId(null);
    }
  };

  const runDraftAction = async (id, action, afterSave) => {
    setSavingId(String(id));
    setActionError("");
    try {
      await action();
      afterSave?.();
      return true;
    } catch (error) {
      setActionError(error?.message || "Keputusan gagal disimpan.");
      return false;
    } finally {
      setSavingId(null);
    }
  };

  const handleApprove = async (id, note) => {
    if (!onApproveDraft) return saveDecision(id, "APPROVED");
    await runDraftAction(id, () => onApproveDraft(id, note));
  };

  const handleReject = async (id, reason, { recalculate = false } = {}) => {
    const draft = drafts.find((item) => item.id === String(id));
    if (!onRejectDraft) return saveDecision(id, "REJECTED");
    await runDraftAction(
      id,
      () => onRejectDraft(id, reason),
      () => {
        onNavigate?.(recalculate ? (draft?.track === "B" ? "/sewa" : "/jual") : "/draf", recalculate ? {} : { initialStatusFilter: "all" });
      },
    );
  };

  const handleRequeue = (id) => (onRequeueDraft ? runDraftAction(id, () => onRequeueDraft(id)) : saveDecision(id, "PENDING"));

  const handleRevise = async (id, updatedInputs, note) => {
    if (!onReviseDraft) return saveDecision(id, "PENDING", Number(updatedInputs.referencePricePerKg) || undefined);
    await runDraftAction(
      id,
      () => onReviseDraft(id, updatedInputs, note),
      () => onNavigate?.(`/draf/${encodeURIComponent(id)}`),
    );
  };

  const handleMarkSent = async (id) => {
    if (onMarkSentDraft) {
      return runDraftAction(id, () => onMarkSentDraft(id, drafts.find((item) => item.id === String(id))?.matchedEntity?.name || "penerima"));
    }
    const exists = historyRows.some((row) => String(row.id) === String(id));
    if (!exists) throw new Error("Rencana tidak ditemukan di riwayat pricing.");
    setHistoryRows((rows) => rows.map((row) => (String(row.id) === String(id) ? { ...row, messageSent: true } : row)));
  };

  const counts = useMemo(() => {
    const out = { all: drafts.length, pending_approval: 0, approved: 0, rejected: 0 };
    for (const d of drafts) {
      if (d.status in out) out[d.status] += 1;
    }
    return out;
  }, [drafts]);

  const filtered = useMemo(
    () =>
      drafts.filter((d) => {
        if (statusFilter !== "all" && d.status !== statusFilter) return false;
        if (trackFilter !== "all" && d.track !== trackFilter) return false;
        return true;
      }),
    [drafts, statusFilter, trackFilter],
  );

  const autoDraft = routeTitle && autoOpenTrack ? drafts.find((draft) => draft.track === autoOpenTrack && (!autoOpenStatus || draft.status === autoOpenStatus)) : null;
  const activeDraft = useMemo(() => drafts.find((d) => d.id === activeDraftId) || (activeDraftId ? null : autoDraft) || null, [drafts, activeDraftId, autoDraft]);

  if (routeTitle) {
    if (isLoading)
      return (
        <div role="status" className="p-4 text-xs text-[#6B6E5C]">
          Memuat draf...
        </div>
      );
    if (!activeDraft) {
      return <StateFeedback compact variant="search" title="Draf tidak ditemukan" description="Draf belum tersedia pada data contoh atau riwayat." primaryLabel="Kembali" onPrimary={onBack} />;
    }
    return (
      <DraftDetailModal
        draft={activeDraft}
        equipmentCatalog={equipmentCatalog}
        onClose={onBack}
        onApprove={handleApprove}
        onReject={handleReject}
        onRevise={handleRevise}
        onRequeue={handleRequeue}
        onMarkSent={handleMarkSent}
        onCopyText={onCopyText}
        onNavigate={onNavigate}
        isBusy={isBusy || savingId !== null}
        initialMode={initialMode}
        routePage
        routeTitle={routeTitle}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Header halaman gaya `06 · Draf dan Persetujuan.png` */}
      <div className={onBack ? "pt-0.5 flex items-center gap-3" : "pt-0.5 space-y-1"}>
        {onBack && <BackButton onClick={onBack} label="Kembali ke halaman sebelumnya" />}
        <div className="min-w-0 space-y-1">
          <h2 className="text-title font-bold tracking-tight text-[#141414] leading-tight">Daftar Draf</h2>
          <p className="text-xs text-[#6B6E5C]">Tinjau rekomendasi agen AI sebelum rencana dikunci</p>
        </div>
      </div>

      {isLoading && (
        <div role="status" className="rounded-2xl border border-[#ECECD9] bg-white p-3 text-xs text-[#6B6E5C]">
          Memuat daftar pricing dari database...
        </div>
      )}
      {!isLoading && loadError && (
        <div role="alert" className="rounded-2xl border border-[#F1C7C7] bg-[#FDE8E8] p-3 text-xs text-[#9F2525]">
          {loadError}
        </div>
      )}
      {!isLoading && !loadError && initialDraftId && !activeDraft && (
        <div role="status" className="rounded-2xl border border-[#E2E2D4] bg-[#F4F2D3] p-3 text-xs text-[#6B6E5C]">
          Draf #{initialDraftId} tidak ditemukan pada riwayat server. Muat daftar untuk memilih draf yang tersedia.
          <button type="button" onClick={() => setActiveDraftId(null)} className="ml-1 font-bold text-[#374521] underline">
            Lihat daftar draf
          </button>
        </div>
      )}
      {actionError && (
        <div role="alert" className="rounded-2xl border border-[#F1C7C7] bg-[#FDE8E8] p-3 text-xs text-[#9F2525]">
          {actionError}
        </div>
      )}

      {/* Ringkasan status 3 kartu pastel */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-[#FFF0DC] py-2.5 px-2">
          <p className="text-lg font-bold text-[#B45309] tabular-nums leading-none">{counts.pending_approval}</p>
          <p className="text-[10px] font-semibold text-[#B45309] mt-1">Menunggu</p>
        </div>
        <div className="rounded-2xl bg-[#E2F4EA] py-2.5 px-2">
          <p className="text-lg font-bold text-[#16794A] tabular-nums leading-none">{counts.approved}</p>
          <p className="text-[10px] font-semibold text-[#16794A] mt-1">Terkunci</p>
        </div>
        <div className="rounded-2xl bg-[#FDE8E8] py-2.5 px-2">
          <p className="text-lg font-bold text-[#D83333] tabular-nums leading-none">{counts.rejected}</p>
          <p className="text-[10px] font-semibold text-[#D83333] mt-1">Ditolak</p>
        </div>
      </div>

      {/* Filter status (pill gelap #374521 saat aktif) */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {STATUS_FILTERS.map((opt) => {
            const active = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                  active ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#E2E2D4] hover:bg-[#F4F2D3]/60"
                }`}
              >
                <span>{opt.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${active ? "bg-white/20 text-white" : "bg-[#F4F2D3] text-[#374521]"}`}>{counts[opt.id]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { id: "all", label: "Semua" },
            { id: "A", label: "Jual" },
            { id: "B", label: "Sewa" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTrackFilter(opt.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition ${trackFilter === opt.id ? "bg-[#E8E7C4] text-[#374521]" : "text-[#6B6E5C] hover:bg-[#F4F2D3]/60"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar kartu draf gaya Figma */}
      {isLoading || loadError ? null : filtered.length === 0 ? (
        <StateFeedback
          compact
          variant="search"
          title="Tidak ada draf pada filter ini"
          description="Susun draf baru atau ganti filter status dan jalur untuk melihat draf lainnya."
          primaryLabel={statusFilter !== "all" || trackFilter !== "all" ? "Tampilkan Semua" : undefined}
          onPrimary={
            statusFilter !== "all" || trackFilter !== "all"
              ? () => {
                  setStatusFilter("all");
                  setTrackFilter("all");
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((draft) => {
            const meta = DRAFT_STATUS_META[draft.status] || DRAFT_STATUS_META.pending_approval;
            const headlineLabel = draft.track === "A" ? "Estimasi untung" : "Total sewa";
            const headlineValue = draft.track === "A" ? draft.calculation.farmerProfitIdr : draft.calculation.totalCostIdr;
            const itemName = draft.track === "A" ? draft.inputs?.commodity || draft.title : draft.title;

            return (
              <button
                key={draft.id}
                type="button"
                onClick={() => setActiveDraftId(draft.id)}
                className="w-full text-left bg-white rounded-2xl border border-[#ECECD9] p-3.5 shadow-[0_2px_10px_rgba(55,69,33,0.04)] hover:border-[#AAA35D] transition cursor-pointer space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 space-y-1 flex-1">
                    <h3 className="text-sm font-bold text-[#141414] leading-snug">{draft.title}</h3>
                    <p className="text-[11px] text-[#6B6E5C]">
                      {draft.id} · {draft.track === "A" ? "jual" : "sewa"} · versi {draft.version} · {draft.farmerName}
                    </p>
                    <p className="text-[10px] text-[#6B6E5C]/80 tabular-nums">Diperbarui {formatShortDate(draft.updatedAt)}</p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${meta.badgeClass}`}>
                      {draft.status === "approved" && <LockIcon className="w-2.5 h-2.5" />}
                      {meta.shortLabel || meta.label}
                    </span>
                    <CommodityBadge name={itemName} track={draft.track} size="sm" />
                  </div>
                </div>

                {draft.warnings?.length > 0 && (
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#B45309] bg-[#F4F2D3] px-2.5 py-1 rounded-full">
                    <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                    <span>{draft.warnings.length} peringatan perlu dicek</span>
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[#F0F0DF] text-xs">
                  <span className="text-[#6B6E5C]">{headlineLabel}</span>
                  <span className="font-bold text-[#374521] tabular-nums">{formatIdr(headlineValue)}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Modal Detail & Keputusan */}
      {activeDraft && (
        <DraftDetailModal
          draft={activeDraft}
          equipmentCatalog={equipmentCatalog}
          onClose={() => setActiveDraftId(null)}
          onApprove={handleApprove}
          onReject={handleReject}
          onRevise={handleRevise}
          onRequeue={handleRequeue}
          onMarkSent={handleMarkSent}
          onCopyText={onCopyText}
          isBusy={isBusy || savingId !== null}
          initialMode={initialMode}
        />
      )}
    </div>
  );
}
