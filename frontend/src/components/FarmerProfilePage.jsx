import CommodityBadge from "./CommodityBadge.jsx";
import FarmIllustration from "./FarmIllustration.jsx";
import { CheckCircleIcon, LeafIcon, UsersIcon, WrenchIcon } from "./Icons.jsx";
import { LAND_STATUS_LABEL, formatIdrCompact, formatShortDate } from "../utils/formatters.js";

export default function FarmerProfilePage({ farmer, onBack, onStartTrack }) {
  const areaHa = farmer.landBlocks.reduce((total, block) => total + (Number(block.areaHa) || 0), 0);
  const saleCount = farmer.history.filter((item) => item.type === "jual").length;
  const rentalCount = farmer.history.filter((item) => item.type === "sewa").length;
  const mainCommodity = farmer.landBlocks[0]?.commodity;

  const stats = [
    { label: "Luas lahan", value: `${areaHa.toFixed(1).replace(".", ",")} ha`, Icon: LeafIcon },
    { label: "Status", value: farmer.membershipStatus === "aktif" ? "Anggota" : "Non-anggota", Icon: UsersIcon },
    { label: "Sewa alat", value: `${rentalCount} kali`, Icon: WrenchIcon },
    { label: "Persetujuan data", value: farmer.dataConsent ? "Ya" : "Belum", Icon: CheckCircleIcon },
  ];

  return (
    <div className="space-y-0 -mx-4 -mt-4">
      <div className="relative">
        <FarmIllustration variant="profile" />
        <button type="button" onClick={onBack} aria-label="Kembali ke daftar petani" className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/90 shadow-md flex items-center justify-center text-[#374521] cursor-pointer">
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      </div>

      <div className="relative -mt-7 rounded-t-[28px] bg-[#F9F9F1] px-4 pt-5 pb-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold text-[#141414] leading-tight truncate">{farmer.name}</h1>
            <p className="text-[11px] text-[#6B6E5C] mt-1">
              {farmer.id} · {farmer.phone} · {farmer.region}
            </p>
          </div>
          <div className="rounded-xl bg-[#F4F2D3] px-3 py-2 text-center shrink-0">
            <p className="text-base font-bold text-[#374521] tabular-nums leading-none">{saleCount}</p>
            <p className="text-[9px] text-[#374521]/75 mt-1">setor</p>
          </div>
        </div>

        <section className="space-y-1">
          <h2 className="text-xs font-bold text-[#141414]">Deskripsi</h2>
          <p className="text-[11px] text-[#6B6E5C] leading-relaxed">
            {farmer.membershipStatus === "aktif" ? "Anggota aktif" : "Calon anggota"}
            {mainCommodity ? `, mengelola ${mainCommodity.toLowerCase()}.` : "."} Riwayat setor dan sewa tercatat di profil ini.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-bold text-[#141414]">Detail petani</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-3">
            {stats.map(({ label, value, Icon }) => (
              <div key={label} className="flex items-center gap-2">
                <span className="w-10 h-10 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[9px] text-[#6B6E5C]">{label}</p>
                  <p className={`text-xs font-bold truncate ${label === "Persetujuan data" && farmer.dataConsent ? "text-[#16794A]" : "text-[#141414]"}`}>{value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onStartTrack("A", farmer.id)} className="flex-1 rounded-full bg-[#5C7030] hover:bg-[#4A5B25] text-white py-3.5 text-xs font-semibold cursor-pointer">
            Buat draf jual panen
          </button>
          <button type="button" onClick={() => onStartTrack("B", farmer.id)} className="rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] px-5 py-3.5 text-xs font-bold cursor-pointer">
            Sewa
          </button>
        </div>

        <section className="space-y-2">
          <h2 className="text-xs font-bold text-[#141414]">Blok Lahan ({farmer.landBlocks.length})</h2>
          {farmer.landBlocks.map((block) => {
            const status = LAND_STATUS_LABEL[block.status] || LAND_STATUS_LABEL.tanam;
            return (
              <article key={block.id} className="bg-white rounded-2xl border border-[#ECECD9] p-3 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-xs font-bold text-[#141414]">{block.label}</h3>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${status.cls}`}>{status.label}</span>
                  </div>
                  <p className="text-[10px] text-[#6B6E5C] mt-1">
                    {block.commodity} · {String(block.areaHa).replace(".", ",")} ha · {block.soilType}
                  </p>
                  <p className="text-[9px] text-[#8E917F] mt-0.5">{block.location}</p>
                </div>
                <CommodityBadge name={block.commodity} size="sm" />
              </article>
            );
          })}
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-bold text-[#141414]">Riwayat Setor & Sewa</h2>
          {farmer.history.length === 0 ? (
            <p className="text-xs text-[#6B6E5C] bg-white rounded-2xl border border-[#ECECD9] p-3">Belum ada riwayat transaksi.</p>
          ) : (
            farmer.history.map((item) => (
              <article key={item.id} className="bg-white rounded-2xl border border-[#ECECD9] px-3.5 py-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${item.type === "jual" ? "bg-[#E2F4EA] text-[#16794A]" : "bg-[#F5E6D3] text-[#95590F]"}`}>{item.type === "jual" ? "Jual" : "Sewa"}</span>
                  <p className="text-xs font-semibold text-[#141414] mt-1">{item.summary}</p>
                  <p className="text-[10px] text-[#6B6E5C]">
                    {formatShortDate(item.date)} · {item.status}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#374521] tabular-nums shrink-0">{formatIdrCompact(item.valueIdr)}</span>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
