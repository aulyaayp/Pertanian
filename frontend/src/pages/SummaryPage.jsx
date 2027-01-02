import { formatShortDate } from "../utils/formatters.js";

const metrics = [
  { key: "pendingDrafts", label: "Draf menunggu", color: "bg-[#FFF1E2]" },
  { key: "activeFarmers", label: "Petani aktif", color: "bg-[#E8E7C4]" },
  { key: "equipmentSchedules", label: "Jadwal alat", color: "bg-[#F4F2D3]" },
  { key: "stalePrices", label: "Harga perlu diperbarui", color: "bg-[#FDECEC]" },
];

export default function SummaryPage({ data, onNavigate }) {
  const farmers = data?.farmers || [];
  const drafts = data?.drafts || [];
  const rentals = data?.rentalSchedules || [];
  const prices = [...(data?.marketPrices || [])].sort((a, b) => Date.parse(a.updatedAt || "") - Date.parse(b.updatedAt || ""));
  const values = {
    pendingDrafts: drafts.filter((draft) => draft.status === "pending_approval").length,
    activeFarmers: farmers.filter((farmer) => farmer.membershipStatus === "aktif").length,
    equipmentSchedules: rentals.length,
    stalePrices: prices.filter((price) => price.isStale).length,
  };
  const recentPrices = prices.slice(-7);
  const maxPrice = Math.max(...recentPrices.map((price) => Number(price.pricePerKg) || 0), 1);

  return (
    <div className="space-y-4 pb-4">
      <header className="pt-1">
        <h1 className="text-[19px] font-bold leading-6 text-[#374521]">Dashboard Ringkasan</h1>
        <p className="mt-1 text-[11px] text-[#6B7565]">Ringkasan dari data database</p>
      </header>

      <section aria-label="Ringkasan koperasi" className="grid grid-cols-2 gap-2.5">
        {metrics.map((metric) => (
          <article key={metric.key} className={`${metric.color} flex h-20 flex-col justify-between rounded-xl p-3.5`}>
            <p className="text-[26px] font-bold leading-none text-[#374521]">{values[metric.key]}</p>
            <p className="text-[11px] text-[#141414]">{metric.label}</p>
          </article>
        ))}
      </section>

      <section className="rounded-xl bg-white p-4 shadow-card" aria-labelledby="price-chart-title">
        <h2 id="price-chart-title" className="text-xs font-semibold text-[#141414]">
          Harga pasar terbaru (Rp/kg)
        </h2>
        {recentPrices.length ? (
          <div className="mt-3 flex h-29.5 items-end justify-between gap-2" role="img" aria-label="Grafik harga berdasarkan data pasar tersimpan">
            {recentPrices.map((price) => (
              <div key={price.id} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <div className="w-full max-w-6.5 rounded-t-md bg-[#AAA35D]" style={{ height: `${Math.max(8, (Number(price.pricePerKg) / maxPrice) * 90)}%` }} />
                <span className="max-w-full truncate text-[9px] text-[#6B7565]">{price.commodity}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-xs text-[#6B6E5C]">Belum ada data harga pasar di database.</p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-[15px] font-semibold text-[#141414]">Aktivitas database</h2>
        {[
          { label: `${values.pendingDrafts} draf menunggu persetujuan`, route: "/draf" },
          { label: `${values.stalePrices} harga pasar perlu diperbarui`, route: "/harga" },
          { label: `${farmers.length} data petani terdaftar`, route: "/petani" },
        ].map((item) => (
          <button key={item.route} type="button" onClick={() => onNavigate(item.route)} className="flex min-h-12 w-full items-center gap-3 rounded-lg bg-white px-3 text-left text-[11px] font-semibold text-[#374521] shadow-card">
            <span>{item.label}</span>
            <span className="ml-auto text-sm" aria-hidden="true">
              ›
            </span>
          </button>
        ))}
      </section>
      <p className="text-right text-[10px] text-[#6B7565]">Pembaruan data harga: {recentPrices.length ? formatShortDate(recentPrices.at(-1)?.updatedAt) : "belum tersedia"}</p>
    </div>
  );
}
