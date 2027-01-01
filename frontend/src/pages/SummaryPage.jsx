import { mockSummary } from "../mock/farmers.js";

const notificationStyles = {
  blue: "bg-[#E8F0FD] text-[#1D5FC4]",
  amber: "bg-[#FFF1E2] text-[#B45309]",
  green: "bg-[#E7F6EC] text-[#16794A]",
};

const metrics = [
  { key: "pendingDrafts", label: "Draf menunggu", color: "bg-[#FFF1E2]" },
  { key: "activeFarmers", label: "Petani aktif", color: "bg-[#E8E7C4]" },
  { key: "equipmentSchedules", label: "Jadwal alat", color: "bg-[#F4F2D3]" },
  { key: "stalePrices", label: "Harga basi", color: "bg-[#FDECEC]" },
];

export default function SummaryPage({ onNavigate }) {
  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-start justify-between gap-3 pt-1">
        <div>
          <h1 className="text-[19px] font-bold leading-6 text-[#374521]">Dashboard Ringkasan</h1>
          <p className="mt-1 text-[11px] text-[#6B7565]">Data contoh · {mockSummary.dateLabel}</p>
        </div>
        <button type="button" onClick={() => onNavigate("/")} aria-label="Kembali ke beranda" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#374521] shadow-card">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D83333] px-1 text-[9px] font-bold text-white">3</span>
        </button>
      </header>

      <section aria-label="Ringkasan koperasi" className="grid grid-cols-2 gap-2.5">
        {metrics.map((metric) => (
          <article key={metric.key} className={`${metric.color} flex h-20 flex-col justify-between rounded-xl p-3.5`}>
            <p className="text-[26px] font-bold leading-none text-[#374521]">{mockSummary[metric.key]}</p>
            <p className="text-[11px] text-[#141414]">{metric.label}</p>
          </article>
        ))}
      </section>

      <section className="rounded-xl bg-white p-4 shadow-card" aria-labelledby="price-chart-title">
        <h2 id="price-chart-title" className="text-xs font-semibold text-[#141414]">
          Harga cabai 7 hari (Rp/kg)
        </h2>
        <div className="mt-3 flex h-29.5 items-end justify-between gap-2" role="img" aria-label="Grafik harga cabai meningkat selama tujuh hari">
          {mockSummary.priceSeries.map((point, index) => (
            <div key={point.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div className={`w-full max-w-6.5 rounded-t-md ${index === mockSummary.priceSeries.length - 1 ? "bg-[#374521]" : "bg-[#AAA35D]"}`} style={{ height: `${point.value}%` }} />
              <span className="text-[10px] text-[#6B7565]">{point.day}</span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="notifications-title" className="space-y-2">
        <h2 id="notifications-title" className="text-[15px] font-semibold text-[#141414]">
          Pemberitahuan
        </h2>
        {mockSummary.notifications.map((notification) => (
          <button
            type="button"
            key={notification.label}
            onClick={() => onNavigate(notification.route)}
            className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-[11px] font-semibold ${notificationStyles[notification.tone]}`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-current" aria-hidden="true" />
            <span>{notification.label}</span>
            <span className="ml-auto text-sm" aria-hidden="true">
              ›
            </span>
          </button>
        ))}
      </section>

      <button type="button" onClick={() => onNavigate("/berita")} className="flex min-h-23 w-full items-center gap-3 rounded-xl bg-white p-3 text-left shadow-card">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#E8E7C4] text-3xl" aria-hidden="true">
          🚜
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold text-[#B45309]">ALAT · CONTOH</span>
          <span className="mt-1 block text-xs font-semibold leading-4 text-[#141414]">{mockSummary.featuredArticle}</span>
          <span className="mt-1.5 block text-[10px] text-[#6B7565]">Sumber contoh · kemarin</span>
        </span>
        <span className="text-[#8E917F]" aria-hidden="true">
          ›
        </span>
      </button>
    </div>
  );
}
