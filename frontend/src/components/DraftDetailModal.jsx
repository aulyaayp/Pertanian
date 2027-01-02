import { useState } from "react";
import { createPortal } from "react-dom";
import CommodityBadge from "./CommodityBadge.jsx";
import Modal from "./Modal.jsx";
import TanzoraLogo from "./TanzoraLogo.jsx";
import { AlertTriangleIcon, CheckCircleIcon, CopyIcon, LockIcon, RefreshIcon, SendIcon } from "./Icons.jsx";
import { DRAFT_STATUS_META, formatDateTimeWib, formatIdr, formatShortDate } from "../utils/formatters.js";

/**
 * Modal / Sheet Persetujuan Draf Human-in-the-Loop (UC8 & UC9)
 * mengikuti `06 · Draf dan Persetujuan.png` (Tinjau Draf, Ubah Draf, Tolak Draf, Rencana Terkunci).
 * Seluruh props, state, dan handler bisnis dipertahankan.
 */
export default function DraftDetailModal({ draft, equipmentCatalog, onClose, onApprove, onReject, onRevise, onRequeue, onMarkSent, onCopyText, onNavigate, initialMode = "review", isBusy = false, routePage = false, routeTitle = null }) {
  const [mode, setMode] = useState(initialMode); // 'review' | 'edit' | 'reject'
  const [note, setNote] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editForm, setEditForm] = useState(() => ({ ...draft.inputs }));
  const [locallySentDraftId, setLocallySentDraftId] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [confirmApproval, setConfirmApproval] = useState(false);

  const statusMeta = DRAFT_STATUS_META[draft.status] || DRAFT_STATUS_META.pending_approval;
  const isPending = draft.status === "pending_approval";
  const isApproved = draft.status === "approved";
  const isRejected = draft.status === "rejected";
  const isSent = Boolean(draft.lockedPlan?.messageSent) || locallySentDraftId === draft.id;

  const headerTitle = mode === "edit" ? "Ubah Draf" : mode === "reject" ? "Tolak Draf" : isApproved ? "Rencana Terkunci" : "Tinjau Draf";

  const headerSubtitle =
    mode === "edit" ? "Sistem menghitung ulang" : mode === "reject" ? draft.id : `${draft.track === "A" ? "Penawaran" : "Sewa alat"} · versi ${draft.version} · ${(statusMeta.shortLabel || statusMeta.label).toLowerCase()}`;

  const itemName = draft.track === "A" ? draft.inputs?.commodity || draft.title : draft.title;
  const farmerSummaryText =
    draft.track === "A"
      ? `${draft.farmerName || "Bapak/Ibu Petani"}, harga batas aman ${formatIdr(draft.safePricePerKg ?? draft.calculation.breakEvenPricePerKg)}/kg menjaga agar modal bersih sekitar ${formatIdr((Number(draft.inputs?.productionCostIdr || 0) + Number(draft.inputs?.transportCostIdr || 0) + Number(draft.inputs?.sortingCostIdr || 0) + Number(draft.inputs?.packagingCostIdr || 0)) / Math.max(1, Number(draft.inputs?.netWeightKg || 0)))}/kg dapat tertutup. Sisa umur simpan ${draft.inputs?.shelfLifeDays ?? "-"} hari masih terjaga untuk penanganan dan penjualan hasil panen.`
      : draft.summaryForFarmer;
  const buyerMessageText =
    draft.track === "A"
      ? `Yth. ${draft.matchedEntity.name},\nKami menawarkan ${String(draft.calculation.sellableWeightKg).replace(".", ",")} kg ${draft.inputs?.commodity || "hasil panen"} dengan harga target B2B ${formatIdr(draft.targetBuyerPricePerKg ?? draft.calculation.targetPricePerKg)}/kg. Sisa umur simpan ${draft.inputs?.shelfLifeDays ?? "-"} hari; stok tersedia dan siap dijadwalkan untuk pickup setelah konfirmasi Anda.\nTerima kasih.`
      : draft.messageDraft;

  const handleMarkSent = async () => {
    if (isSent || isSending) return false;
    setIsSending(true);
    setSendError("");
    try {
      await onMarkSent(draft.id, draft.matchedEntity?.name || "penerima");
      setLocallySentDraftId(draft.id);
      return true;
    } catch (error) {
      setSendError(error?.message || "Status pengiriman gagal dicatat. Silakan coba lagi.");
      return false;
    } finally {
      setIsSending(false);
    }
  };

  const handleSendAndContinue = async () => {
    const sent = await handleMarkSent();
    if (sent && routePage) onNavigate?.("/draf/terkunci");
  };

  const handleConfirmRevise = async (e) => {
    e.preventDefault();
    const numericUpdates =
      draft.track === "A"
        ? {
            netWeightKg: Number(editForm.netWeightKg) || 0,
            referencePricePerKg: Number(editForm.referencePricePerKg) || 0,
            shelfLifeDays: Number(editForm.shelfLifeDays) || 1,
            shrinkagePct: Number(editForm.shrinkagePct) || 0,
            manualPriceUsed: Number(editForm.referencePricePerKg) !== Number(draft.inputs.referencePricePerKg) ? true : editForm.manualPriceUsed,
            manualPriceSource: "Revisi Pengurus",
          }
        : {
            equipmentId: editForm.equipmentId,
            startDate: editForm.startDate,
            durationDays: Number(editForm.durationDays) || 1,
            areaHa: Number(editForm.areaHa) || 1,
            needOperator: Boolean(editForm.needOperator),
            includeFuel: Boolean(editForm.includeFuel),
            includeDelivery: Boolean(editForm.includeDelivery),
          };

    await onRevise(draft.id, numericUpdates, editNote.trim());
    setMode("review");
    setEditNote("");
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    await submitReject(false);
  };

  const submitReject = async (recalculate) => {
    if (!rejectReason.trim()) return;
    await onReject(draft.id, rejectReason.trim(), { recalculate });
    setMode("review");
    setRejectReason("");
  };

  const isRental = draft.track === "B";
  const approvalTitle = isRental ? "Setujui dan kunci jadwal sewa?" : "Setujui dan kunci rencana?";
  const approvalDescription = isRental
    ? `Jadwal ${draft.inputs?.durationDays || 1} hari untuk ${draft.title} akan dikunci setelah disetujui.`
    : `${draft.inputs?.commodity || "Penawaran"} akan dikunci. Perubahan setelahnya dibuat sebagai versi baru.`;

  const modalContent = (
    <div className={routePage ? "w-full" : "fixed inset-0 z-50 flex items-end justify-center bg-[#141414]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"}>
      <div
        className={
          routePage
            ? "flex min-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden bg-[#F9F9F1]"
            : "flex max-h-[93vh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-[#E2E2D4] bg-[#F9F9F1] shadow-2xl sm:rounded-[28px]"
        }
      >
        {/* Header bundar kembali ala `06 · Draf dan Persetujuan.png` */}
        <div className="bg-[#F9F9F1] px-4 pt-4 pb-3 flex items-center gap-3 shrink-0 border-b border-[#ECECD9]">
          <button
            type="button"
            onClick={() => (routePage || mode === "review" ? onClose() : setMode("review"))}
            aria-label="Kembali"
            className="w-9 h-9 rounded-full bg-white border border-[#E6E6D4] shadow-[0_2px_8px_rgba(55,69,33,0.06)] flex items-center justify-center text-[#374521] hover:bg-[#E8E7C4] cursor-pointer shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="text-subtitle font-bold text-[#141414] leading-tight truncate">{routeTitle || headerTitle}</h3>
            <p className="text-[11px] text-[#6B6E5C] truncate">{headerSubtitle}</p>
          </div>
          <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${statusMeta.badgeClass}`}>{statusMeta.shortLabel || statusMeta.label}</span>
        </div>

        {/* Konten scrollable */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
          {/* MODE TINJAU UTAMA */}
          {mode === "review" && (
            <>
              {/* Kartu putih detail utama + ikon komoditas kanan atas */}
              <div className="bg-white rounded-2xl border border-[#ECECD9] p-4 shadow-[0_2px_10px_rgba(55,69,33,0.04)] space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-[#141414] leading-snug">{draft.title}</h4>
                    <p className="text-[11px] text-[#6B6E5C] mt-0.5">
                      {draft.farmerName} ({draft.farmerId}) · {draft.landBlockLabel}
                    </p>
                  </div>
                  <CommodityBadge name={itemName} track={draft.track} size="md" />
                </div>

                {draft.track === "A" ? (
                  <div className="text-xs text-[#141414]/85 space-y-1.5 pt-2 border-t border-[#F0F0DF]">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Pembeli</span>
                      <span className="font-semibold text-right">{draft.matchedEntity.name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Harga penawaran</span>
                      <span className="font-bold text-[#374521] tabular-nums">{formatIdr(draft.calculation.targetPricePerKg)}/kg</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Berat bersih jual</span>
                      <span className="font-semibold tabular-nums">{String(draft.calculation.sellableWeightKg).replace(".", ",")} kg</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Batas bawah (BEP)</span>
                      <span className="font-semibold tabular-nums">{formatIdr(draft.calculation.breakEvenPricePerKg)}/kg</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Pendapatan bersih</span>
                      <span className="font-bold tabular-nums">{formatIdr(draft.calculation.netIncomeIdr)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Keuntungan petani</span>
                      <span className="font-bold text-[#16794A] tabular-nums">{formatIdr(draft.calculation.farmerProfitIdr)}</span>
                    </div>
                    <div className="flex justify-between gap-2 pt-1.5 border-t border-[#F0F0DF] text-[11px]">
                      <span className="text-[#6B6E5C]">Sumber harga</span>
                      <span className="text-right font-medium text-[#374521]">
                        {draft.priceSource} · {formatShortDate(draft.priceUpdatedAt)}
                      </span>
                    </div>
                    {draft.safePricePerKg != null && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6B6E5C]">Harga aman Gemini</span>
                        <span className="font-semibold tabular-nums">{formatIdr(draft.safePricePerKg)}/kg</span>
                      </div>
                    )}
                    {draft.targetBuyerPricePerKg != null && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6B6E5C]">Target pembeli Gemini</span>
                        <span className="font-semibold tabular-nums">{formatIdr(draft.targetBuyerPricePerKg)}/kg</span>
                      </div>
                    )}
                    {draft.usdToIdr != null && (
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6B6E5C]">Kurs USD/IDR</span>
                        <span className="font-semibold tabular-nums">{formatIdr(draft.usdToIdr)}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-[#141414]/85 space-y-1.5 pt-2 border-t border-[#F0F0DF]">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Penyedia</span>
                      <span className="font-semibold text-right">{draft.matchedEntity.name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Jadwal & durasi</span>
                      <span className="font-semibold">
                        {formatShortDate(draft.inputs.startDate)} · {draft.inputs.durationDays} hari
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Sewa dasar</span>
                      <span className="font-semibold tabular-nums">{formatIdr(draft.calculation.rentalBaseIdr)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Operator/BBM/Antar</span>
                      <span className="font-semibold tabular-nums">{formatIdr(draft.calculation.operatorFeeIdr + draft.calculation.fuelCostIdr + draft.calculation.deliveryFeeIdr)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Total biaya</span>
                      <span className="font-bold text-[#95590F] tabular-nums">{formatIdr(draft.calculation.totalCostIdr)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6B6E5C]">Uang muka ({draft.calculation.downPaymentPct}%)</span>
                      <span className="font-bold text-[#B45309] tabular-nums">{formatIdr(draft.calculation.downPaymentIdr)}</span>
                    </div>
                    <div className="flex justify-between gap-2 pt-1.5 border-t border-[#F0F0DF] text-[11px]">
                      <span className="text-[#6B6E5C]">Sumber tarif</span>
                      <span className="text-right font-medium text-[#374521]">{draft.priceSource}</span>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#6B6E5C] leading-relaxed pt-2 border-t border-[#F0F0DF]">
                  <strong className="text-[#374521]">Alasan AI ({draft.confidence}%):</strong> {draft.reasoning}
                </p>
              </div>

              {/* Kotak peringatan risiko krem #F4F2D3 */}
              {draft.warnings?.length > 0 && (
                <div className="rounded-2xl bg-[#F4F2D3] px-3.5 py-3 space-y-1">
                  {draft.warnings.map((w, idx) => (
                    <p key={idx} className="flex items-start gap-2 text-xs text-[#8A4A0A] leading-relaxed font-medium">
                      <AlertTriangleIcon className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                      <span>
                        <strong>Alasan & risiko:</strong> {w}
                      </span>
                    </p>
                  ))}
                </div>
              )}

              {/* Rencana terkunci ala Invoice / Nota Petani `13 · Invoice.png` */}
              {isApproved && (
                <div className="bg-white rounded-2xl border border-[#ECECD9] p-4 shadow-[0_2px_12px_rgba(55,69,33,0.06)] space-y-3">
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#ECECD9]">
                    <TanzoraLogo size="sm" />
                    <div className="text-right">
                      <p className="text-xs font-bold text-[#374521] font-mono">{draft.lockedPlan?.planCode || draft.id}</p>
                      <p className="text-[10px] text-[#6B6E5C] tabular-nums">{formatShortDate(draft.lockedPlan?.lockedAt || draft.updatedAt)}</p>
                    </div>
                  </div>

                  <div className="text-xs space-y-1">
                    <p className="text-[10px] text-[#6B6E5C]">Kepada</p>
                    <p className="font-bold text-[#141414]">{draft.track === "A" ? draft.matchedEntity.name : `${draft.farmerName} · ${draft.landBlockLabel}`}</p>
                    <p className="text-[10px] text-[#6B6E5C] pt-1">
                      {draft.track === "A" ? "Rincian penjualan" : "Rincian sewa alat"} · {draft.track === "A" ? draft.farmerName : draft.matchedEntity.name}
                    </p>
                    <div className="flex justify-between pt-1">
                      <span className="text-[#6B6E5C]">{draft.track === "A" ? `${draft.inputs?.commodity || "Komoditas"} (${String(draft.calculation.sellableWeightKg).replace(".", ",")} kg)` : `${draft.title}`}</span>
                      <span className="font-semibold tabular-nums text-[#141414]">{formatIdr(draft.track === "A" ? draft.calculation.grossRevenueIdr : draft.calculation.totalCostIdr)}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-[#ECECD9] pt-2 text-[11px]">
                    {draft.track === "A" ? (
                      <>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Harga penawaran</span>
                          <span className="font-medium tabular-nums">{formatIdr(draft.calculation.targetPricePerKg)}/kg</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Biaya & potongan koperasi</span>
                          <span className="font-medium tabular-nums">− {formatIdr(draft.calculation.totalCostsIdr)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Keuntungan petani</span>
                          <span className="font-semibold text-[#16794A] tabular-nums">{formatIdr(draft.calculation.farmerProfitIdr)}</span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Sewa dasar</span>
                          <span className="font-medium tabular-nums">{formatIdr(draft.calculation.rentalBaseIdr)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Operator · BBM · antar-jemput</span>
                          <span className="font-medium tabular-nums">{formatIdr(draft.calculation.operatorFeeIdr + draft.calculation.fuelCostIdr + draft.calculation.deliveryFeeIdr)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Uang muka ({draft.calculation.downPaymentPct}%)</span>
                          <span className="font-medium tabular-nums">− {formatIdr(draft.calculation.downPaymentIdr)}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#6B6E5C]">Sisa pembayaran</span>
                          <span className="font-semibold tabular-nums">{formatIdr(draft.calculation.remainingPaymentIdr)}</span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="rounded-xl bg-[#E8E7C4] px-3 py-2 flex items-center justify-between text-xs font-bold text-[#374521]">
                    <span>{draft.track === "A" ? "Estimasi bersih petani" : "Total tagihan sewa"}</span>
                    <span className="tabular-nums">{formatIdr(draft.track === "A" ? draft.calculation.netIncomeIdr : draft.calculation.totalCostIdr)}</span>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#E2F4EA] text-[#16794A] px-2.5 py-1 rounded-full">
                      <LockIcon className="w-3 h-3" />
                      {isSent ? "Pesan Terkirim" : "Rencana Terkunci"}
                    </span>
                    <span className="text-[10px] text-[#6B6E5C]">Versi {draft.version}</span>
                  </div>

                  {/* Ringkasan untuk Petani */}
                  <div className="rounded-xl bg-[#F9F9F1] border border-[#ECECD9] p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-[#374521]">Ringkasan untuk Petani</p>
                      <button type="button" onClick={() => onCopyText(farmerSummaryText, "Ringkasan petani")} className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#16794A] hover:underline cursor-pointer">
                        <CopyIcon className="w-3 h-3" />
                        Salin
                      </button>
                    </div>
                    <p className="text-[11px] text-[#141414]/85 leading-relaxed">{farmerSummaryText}</p>
                  </div>

                  {/* Draf Pesan ke Pembeli / Penyedia */}
                  <div className="rounded-xl bg-[#F4F2D3] p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-[#374521]">Draf Pesan ke {draft.track === "A" ? "Pembeli Besar" : "Penyedia Alat"}</p>
                      <button type="button" onClick={() => onCopyText(buyerMessageText, "Draf pesan")} className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#374521] hover:underline cursor-pointer">
                        <CopyIcon className="w-3 h-3" />
                        Salin
                      </button>
                    </div>
                    <p className="text-[11px] text-[#141414]/85 whitespace-pre-line leading-relaxed">{buyerMessageText}</p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy || isSending || isSent}
                    onClick={routePage && draft.track === "A" ? handleSendAndContinue : handleMarkSent}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <SendIcon className="w-3.5 h-3.5" />
                    <span>{isSent ? "Ringkasan & Pesan Telah Terkirim" : isSending ? "Mencatat pengiriman..." : routePage && draft.track === "A" ? "Saya sudah periksa, kirim" : "Tandai Ringkasan & Pesan Telah Dikirim"}</span>
                  </button>
                  {sendError && (
                    <p role="alert" className="text-[10px] text-[#B42323] text-center">
                      {sendError}
                    </p>
                  )}
                </div>
              )}

              {/* Catatan keputusan tersimpan */}
              {(isApproved || isRejected) && draft.decisionNote && (
                <div className="bg-white rounded-2xl border border-[#ECECD9] p-3 text-xs space-y-1">
                  <p className="text-[11px] font-bold text-[#374521]">Catatan Keputusan ({draft.decidedBy || "Pengurus"})</p>
                  <p className="text-[#141414]/85">{draft.decisionNote}</p>
                  {draft.decidedAt && <p className="text-[10px] text-[#6B6E5C] tabular-nums">{formatDateTimeWib(draft.decidedAt)}</p>}
                </div>
              )}

              {/* Input catatan opsional */}
              {isPending && (
                <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)] focus-within:border-[#374521]">
                  <label className="block text-[10px] font-medium text-[#6B6E5C] mb-1">Catatan / alasan (opsional saat setujui)</label>
                  <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tulis catatan" className="w-full bg-transparent text-xs text-[#141414] placeholder:text-[#9A9D8F] focus:outline-none resize-none" />
                </div>
              )}
            </>
          )}

          {/* MODE UBAH DRAF */}
          {mode === "edit" && (
            <form id="revise-draft-form" onSubmit={handleConfirmRevise} className="space-y-3">
              {draft.track === "A" ? (
                <>
                  <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                    <label className="block text-[11px] text-[#6B6E5C]">Harga penawaran (Rp/kg)</label>
                    <input
                      type="number"
                      min="500"
                      required
                      value={editForm.referencePricePerKg}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          referencePricePerKg: e.target.value,
                        })
                      }
                      className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                    <label className="block text-[11px] text-[#6B6E5C]">Berat bersih (kg)</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={editForm.netWeightKg}
                      onChange={(e) => setEditForm({ ...editForm, netWeightKg: e.target.value })}
                      className="w-full pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                      <label className="block text-[11px] text-[#6B6E5C]">Susut (%)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={editForm.shrinkagePct}
                        onChange={(e) => setEditForm({ ...editForm, shrinkagePct: e.target.value })}
                        className="w-full pt-0.5 text-sm font-bold tabular-nums focus:outline-none"
                      />
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                      <label className="block text-[11px] text-[#6B6E5C]">Umur simpan (hari)</label>
                      <input
                        type="number"
                        min="1"
                        value={editForm.shelfLifeDays}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            shelfLifeDays: e.target.value,
                          })
                        }
                        className="w-full pt-0.5 text-sm font-bold tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                    <label className="block text-[11px] text-[#6B6E5C]">Ganti alat / penyedia</label>
                    <select value={editForm.equipmentId} onChange={(e) => setEditForm({ ...editForm, equipmentId: e.target.value })} className="w-full pt-0.5 text-xs font-semibold bg-white text-[#141414] focus:outline-none">
                      {equipmentCatalog.map((eq) => (
                        <option key={eq.id} value={eq.id}>
                          {eq.name} — {eq.providerName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="col-span-2 bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                      <label className="block text-[11px] text-[#6B6E5C]">Tanggal mulai</label>
                      <input type="date" required value={editForm.startDate} onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })} className="w-full pt-0.5 text-xs font-semibold tabular-nums focus:outline-none" />
                    </div>
                    <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                      <label className="block text-[11px] text-[#6B6E5C]">Durasi</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={editForm.durationDays}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            durationDays: e.target.value,
                          })
                        }
                        className="w-full pt-0.5 text-sm font-bold tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
                <label className="block text-[11px] text-[#6B6E5C]">Alasan perubahan (dicatat ke audit log)</label>
                <input type="text" value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="Mis. Permintaan pembeli / sesuaikan jadwal" className="w-full pt-0.5 text-xs font-medium text-[#141414] focus:outline-none" />
              </div>

              <div className="rounded-2xl bg-[#F4F2D3] px-3.5 py-2.5 text-xs text-[#374521]">
                Disimpan sebagai <strong>versi {draft.version + 1}</strong>. Versi lama tetap tercatat di audit log.
              </div>
            </form>
          )}

          {/* MODE TOLAK DRAF */}
          {mode === "reject" && (
            <form id="reject-draft-form" onSubmit={handleConfirmReject} className="space-y-3">
              <div className="bg-white rounded-2xl border border-[#D83333]/60 px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-[#D83333]/20">
                <label className="block text-[11px] font-semibold text-[#D83333] mb-1">Alasan penolakan (wajib)</label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Mis. Harga terlalu rendah, tunggu panen gabungan, atau jadwal bentrok..."
                  className="w-full bg-transparent text-xs text-[#141414] placeholder:text-[#9A9D8F] focus:outline-none resize-none"
                />
              </div>

              <div className="rounded-2xl bg-[#F4F2D3] px-3.5 py-2.5 text-xs text-[#374521] leading-relaxed">
                Setelah ditolak, pengurus tetap dapat memilih <strong>Hitung / Tinjau ulang</strong> sesuai jalur A atau B.
              </div>
            </form>
          )}
        </div>

        {/* Sticky footer tombol gaya `06 · Draf dan Persetujuan.png` */}
        <div className="bg-[#F9F9F1] border-t border-[#ECECD9] px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shrink-0 space-y-2">
          {mode === "review" && isPending && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setConfirmApproval(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-sm font-semibold shadow-sm cursor-pointer disabled:bg-[#D5D7CF]"
              >
                <CheckCircleIcon className="w-4 h-4" />
                <span>Setujui & kunci</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setEditForm({ ...draft.inputs });
                    setMode("edit");
                  }}
                  className="rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setMode("reject")}
                  className="rounded-full bg-white border border-[#E2E2D4] hover:bg-[#FDE8E8] text-[#95590F] hover:text-[#D83333] py-2.5 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  Tolak
                </button>
              </div>
              <p className="text-[10px] text-[#6B6E5C] leading-snug text-center pt-0.5">Pesan hanya dikirim oleh pengurus setelah diperiksa. Semua keputusan masuk audit log.</p>
            </>
          )}

          {mode === "review" && isRejected && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRequeue(draft.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-xs font-bold cursor-pointer"
              >
                <RefreshIcon className="w-4 h-4" />
                <span>Hitung / tinjau ulang</span>
              </button>
              <button type="button" onClick={onClose} className="w-full rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] py-2.5 text-xs font-bold cursor-pointer">
                Tutup
              </button>
            </div>
          )}

          {mode === "review" && isApproved && (
            <button type="button" onClick={onClose} className="w-full rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-xs font-bold cursor-pointer">
              Selesai
            </button>
          )}

          {mode === "edit" && (
            <div className="space-y-2">
              <button
                type="submit"
                form="revise-draft-form"
                disabled={isBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <RefreshIcon className="w-4 h-4" />
                <span>Hitung ulang dan simpan</span>
              </button>
              <button type="button" onClick={() => (routePage ? onClose() : setMode("review"))} className="w-full rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] py-2.5 text-xs font-bold cursor-pointer">
                Batal
              </button>
            </div>
          )}

          {mode === "reject" && (
            <div className="space-y-2">
              <button
                type="button"
                disabled={isBusy || !rejectReason.trim()}
                onClick={() => submitReject(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-xs font-bold cursor-pointer disabled:bg-[#D5D7CF] disabled:text-[#666960]"
              >
                <RefreshIcon className="w-4 h-4" />
                <span>Tolak dan hitung ulang</span>
              </button>
              <button type="button" disabled={isBusy || !rejectReason.trim()} onClick={() => submitReject(false)} className="w-full rounded-full bg-[#E8E7C4] py-2.5 text-xs font-bold text-[#374521] disabled:opacity-60">
                Tolak tanpa hitung ulang
              </button>
              <button type="button" onClick={() => (routePage ? onClose() : setMode("review"))} className="w-full rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] py-2.5 text-xs font-bold cursor-pointer">
                Batal
              </button>
            </div>
          )}
        </div>
      </div>
      <Modal
        open={confirmApproval}
        title={approvalTitle}
        description={approvalDescription}
        confirmLabel={isRental ? "Ya, setujui sewa" : "Ya, kunci"}
        cancelLabel={isRental ? "Kembali ke draf sewa" : "Batal"}
        onClose={() => setConfirmApproval(false)}
        onConfirm={() => {
          setConfirmApproval(false);
          onApprove(draft.id, note.trim());
        }}
      >
        {isRental ? (
          <div className="rounded-2xl bg-[#F4F2D3] p-3 text-xs leading-relaxed text-[#374521]">
            <p className="font-bold">{draft.title}</p>
            <p className="mt-1">
              Jadwal: {formatShortDate(draft.inputs?.startDate)} · {draft.inputs?.durationDays || 1} hari
            </p>
            <p className="mt-1">Total biaya: {formatIdr(draft.calculation.totalCostIdr)}</p>
            <p className="mt-1">Persetujuan dan konfirmasi penyedia akan dicatat pada riwayat.</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#F4F2D3] p-3 text-xs leading-relaxed text-[#374521]">
            <p className="font-bold">{draft.inputs?.commodity || draft.title}</p>
            <p className="mt-1">Target pembeli: {formatIdr(draft.targetBuyerPricePerKg ?? draft.calculation.targetPricePerKg)}/kg</p>
            <p className="mt-1">Draf #{draft.id} · setelah dikunci, keputusan tercatat sebagai persetujuan manusia.</p>
          </div>
        )}
      </Modal>
    </div>
  );

  return routePage ? modalContent : createPortal(modalContent, document.body);
}
