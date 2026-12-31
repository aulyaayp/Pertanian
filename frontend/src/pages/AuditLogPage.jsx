import { useMemo, useState } from "react";
import BackButton from "../components/BackButton.jsx";
import StateFeedback from "../components/StateFeedback.jsx";
import { AUDIT_ACTION_META, formatDateTimeWib } from "../utils/formatters.js";

const LOG_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "decisions", label: "Keputusan" },
  { id: "drafts", label: "Draf AI" },
  { id: "data", label: "Data & Pasar" },
];

/**
 * Halaman Audit Log (D8) mengikuti `08 · Laporan dan Admin.png`.
 * Menampilkan siapa, kapan, aksi, versi, alasan, dan tautan petani/draf.
 */
export default function AuditLogPage({ auditLogs, onBack }) {
  const [filter, setFilter] = useState("all");

  const filteredLogs = useMemo(() => {
    if (filter === "all") return auditLogs;
    if (filter === "decisions") {
      return auditLogs.filter((l) => ["setujui_dan_kunci", "tolak_draf", "ubah_hitung_ulang", "hitung_ulang", "kirim_pesan"].includes(l.action));
    }
    if (filter === "drafts") {
      return auditLogs.filter((l) => ["buat_draf", "buat_draf_jual", "buat_draf_sewa"].includes(l.action));
    }
    return auditLogs.filter((l) => ["tambah_petani", "input_harga_manual", "perbarui_pasar"].includes(l.action));
  }, [auditLogs, filter]);

  return (
    <div className="space-y-4">
      {/* Header gaya `08 · Laporan dan Admin.png` */}
      <div className={onBack ? "pt-0.5 flex items-center gap-3" : "pt-0.5 space-y-1"}>
        {onBack && <BackButton onClick={onBack} label="Kembali ke halaman sebelumnya" />}
        <div className="min-w-0 space-y-1">
          <h2 className="text-[24px] font-bold tracking-tight text-[#141414] leading-tight">Audit Log</h2>
          <p className="text-xs text-[#6B6E5C]">Siapa, kapan, aksi, versi, dan alasan setiap keputusan</p>
        </div>
      </div>

      {/* Filter pill */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {LOG_FILTERS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setFilter(opt.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
              filter === opt.id ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#E2E2D4] hover:bg-[#F4F2D3]/60"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Kartu audit bersih sesuai `08 · Laporan dan Admin.png` */}
      <div className="min-h-48">
        {filteredLogs.length === 0 ? (
          <StateFeedback
            compact
            variant="search"
            title="Belum ada catatan audit"
            description="Coba ganti kategori filter untuk melihat aktivitas lainnya."
            secondaryLabel={filter !== "all" ? "Tampilkan semua log" : undefined}
            onSecondary={filter !== "all" ? () => setFilter("all") : undefined}
          />
        ) : (
          <div className="space-y-2.5">
            {filteredLogs.map((log) => {
              const actionMeta = AUDIT_ACTION_META[log.action] || {
                label: log.action,
                cls: "bg-[#E8E7C4] text-[#374521]",
              };
              return (
                <article key={log.id} className="bg-white rounded-2xl border border-[#ECECD9] p-3.5 shadow-[0_2px_10px_rgba(55,69,33,0.04)] space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-[#141414]">
                        {actionMeta.label}
                        {log.draftId ? ` ${log.draftId} · v${log.version}` : ""}
                      </h3>
                    </div>
                    <span className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${actionMeta.cls}`}>{log.id}</span>
                  </div>

                  <p className="text-xs text-[#374521]/85 leading-relaxed">{log.reason}</p>

                  <p className="text-[11px] text-[#6B6E5C] pt-1 border-t border-[#F0F0DF] tabular-nums">
                    {log.actor}
                    {log.farmerName && log.farmerName !== "-" ? ` · ${log.farmerName}` : ""} · {formatDateTimeWib(log.timestamp)}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
