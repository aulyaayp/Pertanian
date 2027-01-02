import { useEffect, useState } from "react";
import FarmIllustration from "../components/FarmIllustration.jsx";
import NewsThumbnail from "../components/NewsThumbnail.jsx";
import { ChartIcon, CheckCircleIcon, LeafIcon, RefreshIcon, SearchIcon, UsersIcon, WrenchIcon } from "../components/Icons.jsx";
import TanzoraLogo from "../components/TanzoraLogo.jsx";
import { newsFallback } from "../data/mockData.js";
import { fetchBeritaPertanian } from "../services/api.js";
import { formatNewsByline } from "../utils/news.js";

const quickActions = [
  { label: "Jual Panen", icon: LeafIcon, action: (navigate) => navigate("tracks", { track: "A" }) },
  { label: "Sewa Alat", icon: WrenchIcon, action: (navigate) => navigate("tracks", { track: "B" }) },
  { label: "Petani", icon: UsersIcon, action: (navigate) => navigate("farmers") },
  { label: "Harga", icon: ChartIcon, action: (navigate) => navigate("prices") },
];

function formatExchangeRate(value) {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

function formatExchangeDate(value) {
  if (!value) return "Pembaruan terbaru";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Pembaruan terbaru";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export default function DashboardPage({ user, drafts, marketPrices, exchangeRates, onNavigate, onRefreshMarket, isSyncing }) {
  const [berita, setBerita] = useState([]);
  const [beritaLoading, setBeritaLoading] = useState(true);
  const [beritaError, setBeritaError] = useState("");

  const pendingDrafts = drafts.filter((draft) => draft.status === "pending_approval");
  const stalePrices = marketPrices.filter((price) => price.isStale);
  const notificationCount = pendingDrafts.length + stalePrices.length;

  useEffect(() => {
    let isMounted = true;
    let isFetching = false;

    const loadNews = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        const items = await fetchBeritaPertanian(20);
        if (isMounted) {
          setBerita(items.length ? items.slice(0, 1) : [newsFallback[0]]);
          setBeritaError(items[0]?.isMockFallback ? "Berita contoh ditampilkan karena berita terkini belum tersedia." : "");
        }
      } catch (error) {
        if (isMounted) {
          setBerita([newsFallback[0]]);
          setBeritaError(error?.message || "Berita gagal dimuat.");
        }
      } finally {
        isFetching = false;
        if (isMounted) setBeritaLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadNews();
    };

    loadNews();
    const refreshTimer = window.setInterval(loadNews, 15 * 60 * 1000);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      isMounted = false;
      window.clearInterval(refreshTimer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  return (
    <div className="space-y-0">
      <section className="-mx-4 -mt-4 bg-linear-to-b from-[#DFE2B4] to-[#F9F9F1] px-5 pt-[max(2.75rem,env(safe-area-inset-top))]">
        <div className="relative flex h-12 items-center justify-center">
          <TanzoraLogo size="sm" className="items-center" />
          <button
            type="button"
            onClick={() => onNavigate("/ringkasan")}
            aria-label={`${notificationCount} pemberitahuan, buka ringkasan`}
            className="absolute right-0 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#374521] shadow-card transition hover:bg-[#F4F2D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {notificationCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#D83333] px-1 text-[10px] font-bold text-white ring-2 ring-white">{notificationCount}</span>
            )}
          </button>
        </div>

        <div className="mt-2">
          <h1 className="truncate text-lg font-semibold leading-7 text-[#1C2B1D]">Halo, {user?.name || "Pengguna"}</h1>
          <p className="text-[11px] font-medium leading-4 text-[#596348]">{user?.roleLabel || (user?.role === "admin" ? "Admin Master Data" : "Pengurus Koperasi")}</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("farmers")}
          className="mt-2 flex h-12 w-full items-center gap-3 rounded-[14px] border border-[#E4E4D4] bg-white px-4 text-left text-xs text-[#6B7565] shadow-card transition hover:border-[#AAA35D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
        >
          <SearchIcon className="h-5 w-5 shrink-0 text-[#374521]" />
          <span>Cari petani…</span>
        </button>

        <FarmIllustration variant="dashboard" className="-mx-1 mt-2 h-28 w-[calc(100%+8px)] rounded-xl object-cover object-bottom" />
      </section>

      <main className="space-y-0">
        <section className="mt-3 flex min-h-28 items-center justify-between gap-3 rounded-[20px] bg-[#AAA35D] px-4 py-3 shadow-card">
          <div className="flex min-w-0 flex-col items-start">
            <h2 className="text-[15px] font-semibold leading-5 text-[#1C2B1D]">Perlu persetujuan</h2>
            <p className="mt-1 text-[11px] leading-4 text-[#1C2B1D]">{pendingDrafts.length} draf menunggu keputusan Anda</p>
            <button
              type="button"
              onClick={() => onNavigate("approval")}
              className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-[#374521] px-5 text-[11px] font-semibold text-white transition hover:bg-[#2B3719] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Tinjau draf
            </button>
          </div>
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F4F2D3] text-[#374521]">
            <CheckCircleIcon className="h-7 w-7" />
          </span>
        </section>

        <section aria-label="Menu cepat" className="mt-4.5 grid grid-cols-4 gap-1">
          {quickActions.map(({ label, icon: Icon, action }) => (
            <button
              key={label}
              type="button"
              onClick={() => action(onNavigate)}
              className="flex min-h-19 flex-col items-center gap-1.5 rounded-xl px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8E7C4] text-[#374521] transition hover:bg-[#DDDCAB]">
                <Icon className="h-7 w-7" />
              </span>
              <span className="text-[10px] font-medium leading-3 text-[#1C2B1D]">{label}</span>
            </button>
          ))}
        </section>

        <section aria-labelledby="exchange-rates-title" className="mt-3 rounded-2xl border border-[#ECECD9] bg-white p-3.5 shadow-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 id="exchange-rates-title" className="text-[13px] font-semibold leading-5 text-[#1C2B1D]">
                Kurs mata uang
              </h2>
              <p className="text-[10px] leading-4 text-[#6B7565]">
                {exchangeRates?.source || "Kurs acuan"} · {formatExchangeDate(exchangeRates?.updatedAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshMarket}
              disabled={isSyncing}
              aria-label="Perbarui kurs mata uang"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F2D3] text-[#374521] transition hover:bg-[#E8E7C4] disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
            >
              <RefreshIcon className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(exchangeRates?.rates || []).slice(0, 4).map((rate) => (
              <div key={rate.code} className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-[#F9F9F1] px-3 py-2">
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold leading-4 text-[#374521]">{rate.code}/IDR</span>
                  <span className="block truncate text-[9px] leading-3 text-[#6B7565]">{rate.name}</span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[#1C2B1D]">{formatExchangeRate(rate.rateToIdr)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold leading-5 text-[#141414]">Berita pertanian terkini</h2>
            <button
              type="button"
              onClick={() => onNavigate("news")}
              className="min-h-11 shrink-0 px-1 text-[11px] font-semibold text-[#374521] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
            >
              Lihat semua
            </button>
          </div>

          {beritaLoading ? (
            <div role="status" className="h-23 animate-pulse rounded-xl bg-white shadow-card" aria-label="Memuat berita" />
          ) : (
            berita.map((item, index) => {
              const article = (
                <>
                  <NewsThumbnail item={item} />
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block text-[10px] font-semibold leading-4 text-[#B45309]">{item.category || "BERITA · TERKINI"}</span>
                    <span className="mt-0.5 block line-clamp-2 text-xs font-semibold leading-3.75 text-[#141414]">{item.title}</span>
                    <span className="mt-1 block truncate text-[10px] leading-3 text-[#6B7565]">{formatNewsByline(item)}</span>
                  </span>
                </>
              );

              return item.link ? (
                <a
                  key={`${item.link}-${index}`}
                  href={item.link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-23 w-full items-center gap-3 rounded-xl border border-[#ECECD9] bg-white p-3 shadow-card transition hover:border-[#AAA35D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
                >
                  {article}
                </a>
              ) : (
                <button
                  key={`${item.title}-${index}`}
                  type="button"
                  onClick={() => onNavigate("news")}
                  className="flex min-h-23 w-full items-center gap-3 rounded-xl border border-[#ECECD9] bg-white p-3 shadow-card transition hover:border-[#AAA35D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#374521]"
                >
                  {article}
                </button>
              );
            })
          )}

          {(beritaError || berita[0]?.isMockFallback) && (
            <p role="status" className="text-[10px] leading-4 text-[#6B7565]">
              Berita contoh ditampilkan karena berita terkini belum tersedia.
            </p>
          )}
          {!beritaLoading && berita.length === 0 && <p className="rounded-xl bg-white p-3 text-xs text-[#6B7565]">Belum ada berita untuk ditampilkan.</p>}
        </section>
      </main>
    </div>
  );
}
