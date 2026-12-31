import { useEffect, useState } from "react";
import CommodityBadge from "../components/CommodityBadge.jsx";
import FarmIllustration from "../components/FarmIllustration.jsx";
import TanzoraLogo from "../components/TanzoraLogo.jsx";
import { CheckCircleIcon, CloseIcon, EditIcon, LogoutIcon, RefreshIcon, SearchIcon, TrendDownIcon, TrendUpIcon, UsersIcon, WrenchIcon } from "../components/Icons.jsx";
import { formatIdr, formatPercent, formatShortDate, formatTimeWib } from "../utils/formatters.js";
import { fetchBeritaPertanian } from "../services/api.js";

/**
 * Halaman Beranda / Dashboard mengikuti `02 · Beranda dan Menu.png`
 * dan `11 · Panduan Desain.png`.
 * Seluruh props, state modal, dan handler data dipertahankan.
 */
export default function DashboardPage({ user, cooperativeProfile, farmersCount, drafts, marketPrices, exchangeRates, onNavigate, onRefreshMarket, onSaveManualPrice, isSyncing = false, source = "mock", onLogout }) {
  const [editingPrice, setEditingPrice] = useState(null);
  const [manualValue, setManualValue] = useState("");
  const [manualSource, setManualSource] = useState("Survei Pasar Induk Lokal");
  const [berita, setBerita] = useState([]);
  const [beritaLoading, setBeritaLoading] = useState(true);
  const [beritaError, setBeritaError] = useState("");

  const pendingDrafts = drafts.filter((d) => d.status === "pending_approval");
  const approvedDrafts = drafts.filter((d) => d.status === "approved");
  const stalePrices = marketPrices.filter((p) => p.isStale);

  const maxMarketPrice = Math.max(...marketPrices.map((p) => p.pricePerKg || 1), 1);

  const openManualModal = (priceItem) => {
    setEditingPrice(priceItem);
    setManualValue(String(priceItem.pricePerKg));
    setManualSource("Survei Pasar Induk Lokal");
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    if (!editingPrice) return;
    await onSaveManualPrice({
      priceId: editingPrice.id,
      pricePerKg: Number(manualValue),
      sourceNote: manualSource,
    });
    setEditingPrice(null);
  };

  useEffect(() => {
    let isMounted = true;

    fetchBeritaPertanian()
      .then((items) => {
        if (isMounted) setBerita(items);
      })
      .catch((error) => {
        if (isMounted) setBeritaError(error?.message || "Berita gagal dimuat.");
      })
      .finally(() => {
        if (isMounted) setBeritaLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  function formatBeritaDate(value) {
    if (!value) return "Tanggal tidak tersedia";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Tanggal tidak tersedia";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  return (
    <div className="space-y-4">
      {/* Header brand TANZORA + lonceng notifikasi draf pending */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <TanzoraLogo size="sm" />
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${source === "api" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{source === "api" ? "Live API" : "Demo"}</span>
          <button
            type="button"
            onClick={() => onNavigate("approval")}
            aria-label={`${pendingDrafts.length} draf menunggu persetujuan`}
            className="relative w-10 h-10 rounded-full bg-white border border-[#E6E6D4] shadow-[0_2px_10px_rgba(55,69,33,0.06)] flex items-center justify-center text-[#374521] hover:bg-[#F4F2D3]/60 transition cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            {pendingDrafts.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D83333] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white tabular-nums">{pendingDrafts.length}</span>
            )}
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar dari aplikasi"
              title="Keluar"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E6E6D4] bg-white px-3 text-[11px] font-semibold text-[#6B6E5C] shadow-[0_2px_10px_rgba(55,69,33,0.06)] transition hover:bg-[#F4F2D3] hover:text-[#374521] cursor-pointer"
            >
              <LogoutIcon className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          )}
        </div>
      </div>

      {/* Sapaan & peran */}
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold tracking-tight text-[#141414] leading-tight truncate">Halo, {user.role === "admin" ? "Admin" : "Pengurus"}</h2>
          <p className="text-xs text-[#374521]/70 truncate mt-0.5">
            {user.name} · {cooperativeProfile.name}
          </p>
        </div>
      </div>

      {/* Search bar pintas ke Petani & Lahan */}
      <button
        type="button"
        onClick={() => onNavigate("farmers")}
        className="w-full rounded-full bg-white border border-[#E4E4D4] px-4 py-3 flex items-center gap-2.5 text-left text-sm text-[#6B6E5C] shadow-[0_2px_10px_rgba(55,69,33,0.04)] hover:border-[#AAA35D] transition cursor-pointer"
      >
        <SearchIcon className="w-4 h-4 text-[#374521] shrink-0" />
        <span>Cari petani...</span>
      </button>

      <FarmIllustration variant="dashboard" className="h-24 rounded-2xl object-cover" />

      {/* Kartu aksen sage #AAA35D: Perlu persetujuan */}
      <section className="rounded-3xl bg-[#AAA35D] text-white p-4 shadow-sm flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-2.5">
          <div>
            <h3 className="text-[17px] font-bold leading-tight text-[#1F2712]">Perlu persetujuan</h3>
            <p className="text-xs text-[#2B3619]/90 mt-0.5">{pendingDrafts.length > 0 ? `${pendingDrafts.length} draf menunggu keputusan Anda` : "Semua draf sudah diputuskan"}</p>
          </div>
          <button type="button" onClick={() => onNavigate("approval")} className="inline-flex items-center justify-center rounded-full bg-[#374521] hover:bg-[#2B3719] text-white px-5 py-2 text-xs font-semibold transition cursor-pointer">
            Tinjau draf
          </button>
        </div>

        <div className="w-12 h-12 rounded-full bg-[#F4F2D3] text-[#374521] flex items-center justify-center shrink-0">
          <CheckCircleIcon className="w-6 h-6" />
        </div>
      </section>

      {/* 4 Ikon bundar akses cepat (#E8E7C4) */}
      <section className="grid grid-cols-4 gap-2 pt-1">
        <button type="button" onClick={() => onNavigate("tracks", { track: "A" })} className="flex flex-col items-center gap-1.5 cursor-pointer group">
          <span className="w-13 h-13 rounded-full bg-[#E8E7C4] group-hover:bg-[#DDDCAB] text-[#374521] flex items-center justify-center transition">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
              <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
            </svg>
          </span>
          <span className="text-[11px] font-medium text-[#141414]">Jual Panen</span>
        </button>

        <button type="button" onClick={() => onNavigate("tracks", { track: "B" })} className="flex flex-col items-center gap-1.5 cursor-pointer group">
          <span className="w-13 h-13 rounded-full bg-[#E8E7C4] group-hover:bg-[#DDDCAB] text-[#374521] flex items-center justify-center transition">
            <WrenchIcon className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-medium text-[#141414]">Sewa Alat</span>
        </button>

        <button type="button" onClick={() => onNavigate("farmers")} className="flex flex-col items-center gap-1.5 cursor-pointer group">
          <span className="w-13 h-13 rounded-full bg-[#E8E7C4] group-hover:bg-[#DDDCAB] text-[#374521] flex items-center justify-center transition">
            <UsersIcon className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-medium text-[#141414]">Petani</span>
        </button>

        <button type="button" onClick={() => onNavigate("audit")} className="flex flex-col items-center gap-1.5 cursor-pointer group">
          <span className="w-13 h-13 rounded-full bg-[#E8E7C4] group-hover:bg-[#DDDCAB] text-[#374521] flex items-center justify-center transition">
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 3v18h18" />
              <path d="M8 17v-5" />
              <path d="M13 17V9" />
              <path d="M18 17v-8" />
            </svg>
          </span>
          <span className="text-[11px] font-medium text-[#141414]">Audit Log</span>
        </button>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#141414]">Berita pertanian terkini</h2>
          <button type="button" onClick={() => onNavigate("news")} className="text-[10px] font-semibold text-[#374521]">
            Lihat semua
          </button>
        </div>
        {beritaLoading && (
          <div role="status" className="rounded-2xl border border-[#ECECD9] bg-white p-3 text-xs text-[#6B6E5C]">
            Memuat berita pertanian...
          </div>
        )}
        {!beritaLoading && beritaError && (
          <div role="alert" className="rounded-2xl border border-[#F1C7C7] bg-[#FDE8E8] p-3 text-xs text-[#9F2525]">
            {beritaError}
          </div>
        )}
        {!beritaLoading && !beritaError && berita.length === 0 && <div className="rounded-2xl border border-[#ECECD9] bg-white p-3 text-xs text-[#6B6E5C]">Belum ada berita pertanian untuk ditampilkan.</div>}
        {!beritaLoading &&
          !beritaError &&
          berita.map((item, index) => (
            <a
              key={`${item.link || item.title}-${index}`}
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="w-full rounded-2xl bg-white border border-[#ECECD9] p-3 flex items-center gap-2.5 text-left shadow-[0_2px_8px_rgba(55,69,33,0.03)] hover:border-[#AAA35D] transition"
            >
              {item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover bg-[#F4F2D3]" />}
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold text-[#141414] line-clamp-2">{item.title}</span>
                <span className="block text-[9px] text-[#6B6E5C] mt-1">
                  {item.author || "Sumber tidak diketahui"} · {formatBeritaDate(item.pubDate)}
                </span>
              </span>
            </a>
          ))}
      </section>

      {/* Dashboard Ringkasan 2x2 pastel cards */}
      <section className="space-y-2.5 pt-1">
        <div>
          <h2 className="text-[18px] font-semibold text-[#141414] leading-tight">Dashboard Ringkasan</h2>
          <p className="text-xs text-[#6B6E5C]">Status terkini koperasi & data acuan</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[#FCECE0] p-3.5">
            <p className="text-2xl font-bold text-[#141414] tabular-nums leading-none">{pendingDrafts.length}</p>
            <p className="text-xs text-[#374521]/80 mt-1.5">Draf menunggu</p>
          </div>
          <div className="rounded-2xl bg-[#E4E7C4] p-3.5">
            <p className="text-2xl font-bold text-[#141414] tabular-nums leading-none">{farmersCount}</p>
            <p className="text-xs text-[#374521]/80 mt-1.5">Petani aktif</p>
          </div>
          <div className="rounded-2xl bg-[#F4F2C8] p-3.5">
            <p className="text-2xl font-bold text-[#141414] tabular-nums leading-none">{approvedDrafts.length}</p>
            <p className="text-xs text-[#374521]/80 mt-1.5">Rencana terkunci</p>
          </div>
          <div className="rounded-2xl bg-[#FCE7E7] p-3.5">
            <p className="text-2xl font-bold text-[#141414] tabular-nums leading-none">{stalePrices.length}</p>
            <p className="text-xs text-[#374521]/80 mt-1.5">Harga basi</p>
          </div>
        </div>
      </section>

      {/* Grafik batang komparasi harga pasar (sage #AAA35D + highlight #374521) */}
      <section className="rounded-2xl bg-white border border-[#ECECD9] p-4 shadow-[0_2px_10px_rgba(55,69,33,0.04)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#141414]">Perbandingan harga pasar (Rp/kg)</p>
          <button
            type="button"
            disabled={isSyncing}
            onClick={onRefreshMarket}
            className="inline-flex items-center gap-1 rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] px-2.5 py-1 text-[10px] font-semibold disabled:opacity-50 cursor-pointer"
          >
            <RefreshIcon className={`w-3 h-3 ${isSyncing ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
        </div>

        <div className="grid grid-cols-6 gap-2 items-end h-24 pt-2">
          {marketPrices.slice(0, 6).map((item, idx) => {
            const pct = Math.max(22, Math.round(((item.pricePerKg || 0) / maxMarketPrice) * 100));
            const isHighest = item.pricePerKg === maxMarketPrice;
            return (
              <div key={item.id} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  title={`${item.shortName}: ${formatIdr(item.pricePerKg)}/kg`}
                  className={`w-full rounded-t-lg transition-all ${isHighest || idx === marketPrices.slice(0, 6).length - 1 ? "bg-[#374521]" : "bg-[#AAA35D]"}`}
                  style={{ height: `${pct}%` }}
                />
                <span className="text-[9px] font-medium text-[#6B6E5C] truncate w-full text-center">{item.shortName.split(" ")[0]}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pemberitahuan (gaya Alert `10 · Notifikasi dan Dialog.png`) */}
      <section className="space-y-2">
        <h3 className="text-sm font-bold text-[#141414] px-0.5">Pemberitahuan</h3>
        {pendingDrafts.length > 0 && (
          <div className="rounded-xl bg-[#E8F0FE] border border-[#1D5FC4]/55 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#1D5FC4]">
            <span className="w-5 h-5 rounded-full bg-[#1D5FC4] text-white text-[11px] font-bold flex items-center justify-center shrink-0">i</span>
            <span className="truncate">{pendingDrafts.length} draf rekomendasi AI menunggu persetujuan</span>
          </div>
        )}
        {stalePrices.length > 0 && (
          <div className="rounded-xl bg-[#FFF0DC] border border-[#B45309]/55 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#B45309]">
            <span className="w-5 h-5 rounded-full bg-[#B45309] text-white text-[11px] font-bold flex items-center justify-center shrink-0">!</span>
            <span>Harga {stalePrices.map((p) => p.shortName).join(", ")} sudah basi — periksa sebelum dipakai</span>
          </div>
        )}
        <div className="rounded-xl bg-[#E2F4EA] border border-[#16794A]/55 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#16794A]">
          <span className="w-5 h-5 rounded-full bg-[#16794A] text-white text-[11px] font-bold flex items-center justify-center shrink-0">✓</span>
          <span>{approvedDrafts.length} rencana jual/sewa sudah dikunci</span>
        </div>
      </section>

      {/* Harga Pasar Acuan (list card bersih dengan ikon komoditas) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div>
            <h2 className="text-sm font-bold text-[#141414]">Harga Pasar Acuan</h2>
            <p className="text-[11px] text-[#6B6E5C]">Sumber: PIHPS, Bapanas & BPS</p>
          </div>
        </div>

        <div className="space-y-2">
          {marketPrices.map((item) => {
            const isUp = item.changePct >= 0;
            return (
              <div key={item.id} className="bg-white rounded-2xl border border-[#ECECD9] p-3 flex items-center justify-between gap-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CommodityBadge name={item.commodity} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-[#141414] truncate">{item.shortName}</span>
                      <span className="text-[10px] bg-[#E8E7C4] text-[#374521] px-1.5 py-0.5 rounded-full font-semibold">{item.grade}</span>
                      {item.isStale && <span className="text-[10px] bg-[#FFF0DC] text-[#B45309] px-1.5 py-0.5 rounded-full font-semibold">Basi</span>}
                    </div>
                    <p className="text-[10px] text-[#6B6E5C] truncate mt-0.5">
                      {item.source} · {formatShortDate(item.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <p className="text-xs font-bold text-[#141414] tabular-nums">{formatIdr(item.pricePerKg)}</p>
                    <p className={`inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums ${isUp ? "text-[#16794A]" : "text-[#D83333]"}`}>
                      {isUp ? <TrendUpIcon className="w-3 h-3" /> : <TrendDownIcon className="w-3 h-3" />}
                      {formatPercent(item.changePct, { signed: true })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openManualModal(item)}
                    aria-label={`Edit manual harga ${item.shortName}`}
                    className={`p-2 rounded-full border cursor-pointer transition ${item.isStale ? "border-[#B45309]/40 bg-[#FFF0DC] text-[#B45309] hover:bg-[#FCE4C2]" : "border-[#E2E2D4] bg-[#F9F9F1] text-[#374521] hover:bg-[#E8E7C4]"}`}
                  >
                    <EditIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Kurs BI */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-sm font-bold text-[#141414]">Kurs BI Acuan</h2>
          <span className="text-[11px] font-medium text-[#6B6E5C] tabular-nums">{formatTimeWib(exchangeRates.updatedAt)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {exchangeRates.rates.map((rate) => {
            const isUp = rate.direction === "up";
            return (
              <div key={rate.code} className="bg-white rounded-2xl border border-[#ECECD9] px-3.5 py-2.5 shadow-[0_2px_8px_rgba(55,69,33,0.03)] flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold text-[#374521]">{rate.code}/IDR</p>
                  <p className="text-xs font-bold text-[#141414] tabular-nums mt-0.5">{formatIdr(rate.rateToIdr, { allowDecimal: rate.code === "JPY" })}</p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${isUp ? "bg-[#E2F4EA] text-[#16794A]" : "bg-[#FDE8E8] text-[#D83333]"}`}>{formatPercent(rate.changePct, { signed: true })}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal UC7: Input Harga Manual */}
      {editingPrice && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-[#F9F9F1] rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl border border-[#E2E2D4]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#141414]">Input Harga Lokal Manual</h3>
                <p className="text-xs text-[#6B6E5C] mt-0.5">
                  {editingPrice.commodity} ({editingPrice.grade})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPrice(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-full bg-white border border-[#E2E2D4] flex items-center justify-center text-[#374521] hover:bg-[#E8E7C4] cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="space-y-3">
              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                <label htmlFor="manual-price-input" className="block text-[11px] font-medium text-[#6B6E5C]">
                  Harga per kg (Rp)
                </label>
                <input
                  id="manual-price-input"
                  type="number"
                  min={500}
                  required
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  className="w-full bg-transparent pt-0.5 text-sm font-bold text-[#141414] tabular-nums focus:outline-none"
                />
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                <label htmlFor="manual-source-input" className="block text-[11px] font-medium text-[#6B6E5C]">
                  Sumber & Keterangan Tanggal
                </label>
                <input id="manual-source-input" type="text" required value={manualSource} onChange={(e) => setManualSource(e.target.value)} className="w-full bg-transparent pt-0.5 text-xs font-medium text-[#141414] focus:outline-none" />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button type="button" onClick={() => setEditingPrice(null)} className="rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] py-2.5 text-xs font-semibold text-[#374521] cursor-pointer">
                  Batal
                </button>
                <button type="submit" className="rounded-full bg-[#374521] hover:bg-[#2B3719] py-2.5 text-xs font-semibold text-white cursor-pointer">
                  Simpan Harga
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
