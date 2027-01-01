import { useEffect, useState } from "react";
import BackButton from "../components/BackButton.jsx";
import CommodityBadge from "../components/CommodityBadge.jsx";
import FarmerAvatar from "../components/FarmerAvatar.jsx";
import StateFeedback from "../components/StateFeedback.jsx";
import gradientFarmScene from "../assets/Ilustrasi-gradient.png";
import { CheckCircleIcon, ChevronRightIcon, HistoryIcon, LockIcon, LogoutIcon, UsersIcon, WrenchIcon } from "../components/Icons.jsx";
import { formatDateTimeWib, formatIdr, formatShortDate } from "../utils/formatters.js";
import { fetchBeritaPertanian } from "../services/api.js";

const cardClass = "rounded-2xl bg-white border border-[#ECECD9] p-3.5 shadow-[0_2px_8px_rgba(55,69,33,0.04)]";
const primaryButtonClass = "w-full rounded-full bg-[#374521] text-white py-3 text-xs font-semibold hover:bg-[#2B3719] transition cursor-pointer";

function PageHeading({ title, subtitle, onBack }) {
  return (
    <header className={onBack ? "flex items-center gap-3" : "space-y-1"}>
      {onBack && <BackButton onClick={onBack} label="Kembali ke halaman sebelumnya" />}
      <div className="min-w-0 space-y-1">
        <h1 className="text-[22px] leading-tight font-bold tracking-tight text-[#374521]">{title}</h1>
        {subtitle && <p className="text-[11px] leading-relaxed text-[#6B6E5C]">{subtitle}</p>}
      </div>
    </header>
  );
}

function MenuItem({ title, subtitle, onClick, icon: Icon }) {
  return (
    <button type="button" onClick={onClick} className={`${cardClass} w-full flex items-center gap-3 text-left hover:border-[#AAA35D] transition cursor-pointer`}>
      <span className="w-10 h-10 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-[#374521]">{title}</span>
        <span className="block text-[10px] text-[#6B6E5C] mt-0.5">{subtitle}</span>
      </span>
      <ChevronRightIcon className="w-4 h-4 text-[#8E917F] shrink-0" />
    </button>
  );
}

export function MoreMenuPage({ user, onNavigate }) {
  return (
    <div className="min-h-[calc(100dvh-1rem)] flex flex-col">
      <PageHeading title="Menu Lainnya" subtitle="Akses data, laporan, dan pengaturan koperasi" />
      <div className="mt-4 space-y-2.5">
        <MenuItem title="Persetujuan" subtitle="Daftar draf dan rencana terkunci" icon={CheckCircleIcon} onClick={() => onNavigate("approval")} />
        {String(user.role || "").toUpperCase() === "ADMIN" && <MenuItem title="Persetujuan Akun" subtitle="Tinjau pendaftar dan tentukan peran" icon={UsersIcon} onClick={() => onNavigate("admin-users")} />}
        <MenuItem title="Pembeli" subtitle="Daftar dan kebutuhan pembeli" icon={UsersIcon} onClick={() => onNavigate("directories", { section: "buyers" })} />
        <MenuItem title="Penyedia dan Alat" subtitle="Tarif dan katalog sewa" icon={WrenchIcon} onClick={() => onNavigate("directories", { section: "equipment" })} />
        <MenuItem title="Laporan dan Audit" subtitle="Aktivitas dan ringkasan koperasi" icon={HistoryIcon} onClick={() => onNavigate("reports")} />
        <MenuItem title="Invoice" subtitle="Tagihan penjualan dan sewa" icon={LockIcon} onClick={() => onNavigate("invoices")} />
        <MenuItem title="Akun Saya" subtitle={`${user.name} · ${user.roleLabel}`} icon={UsersIcon} onClick={() => onNavigate("account")} />
      </div>
      <div className="relative left-1/2 mt-auto -mb-11 min-h-45 w-screen max-w-md flex-1 shrink-0 -translate-x-1/2 overflow-hidden">
        <img src={gradientFarmScene} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-center select-none pointer-events-none" />
      </div>
    </div>
  );
}

export function PricesPage({ marketPrices, onSaveManualPrice, onRefreshMarket, isSyncing, source, onBack }) {
  const [period, setPeriod] = useState("Harian");
  const [editingId, setEditingId] = useState(null);
  const [priceValue, setPriceValue] = useState("");
  const [sourceNote, setSourceNote] = useState("Survei Pasar Lokal");

  const editPrice = (item) => {
    setEditingId(item.id);
    setPriceValue(String(item.pricePerKg));
    setSourceNote("Survei Pasar Lokal");
  };

  const submitPrice = async (event) => {
    event.preventDefault();
    await onSaveManualPrice({ priceId: editingId, pricePerKg: Number(priceValue), sourceNote });
    setEditingId(null);
  };

  const maxPrice = Math.max(...marketPrices.map((item) => item.pricePerKg || 1), 1);

  return (
    <div className="space-y-4">
      <PageHeading title="Harga Pasar" subtitle={`Sumber acuan harga komoditas · ${source === "api" ? "Data terkini" : "Data contoh"}`} onBack={onBack} />
      <div className="flex gap-2">
        {["Harian", "30 hari", "90 hari"].map((item) => (
          <button key={item} type="button" onClick={() => setPeriod(item)} className={`rounded-full px-4 py-2 text-[11px] font-semibold ${period === item ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#ECECD9]"}`}>
            {item}
          </button>
        ))}
      </div>
      <section className="rounded-3xl bg-[#374521] p-4 text-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold">Perbandingan harga (Rp/kg)</h2>
            <p className="text-[10px] text-white/70">Harga komoditas {period.toLowerCase()}</p>
          </div>
          <button type="button" disabled={isSyncing} onClick={onRefreshMarket} className="rounded-full bg-white/15 px-3 py-1.5 text-[10px] font-semibold disabled:opacity-60">
            {isSyncing ? "Memuat…" : "Perbarui"}
          </button>
        </div>
        <div className="h-28 grid grid-cols-6 items-end gap-2">
          {marketPrices.slice(0, 6).map((item, index) => (
            <div key={item.id} className="h-full flex flex-col items-center justify-end gap-1">
              <div className={`w-full rounded-t-md ${index === 5 ? "bg-[#EFE842]" : "bg-[#AAA35D]"}`} style={{ height: `${Math.max(18, (item.pricePerKg / maxPrice) * 88)}%` }} />
              <span className="w-full truncate text-center text-[8px] text-white/75">{item.shortName.split(" ")[0]}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="space-y-2.5">
        {marketPrices.map((item) => (
          <article key={item.id} className={`${cardClass} flex items-center gap-2.5`}>
            <CommodityBadge name={item.commodity} size="sm" />
            <div className="min-w-0 flex-1">
              <h3 className="text-xs font-bold text-[#374521] truncate">{item.shortName}</h3>
              <p className="text-[10px] text-[#6B6E5C] truncate">
                {item.source} · {formatShortDate(item.updatedAt)}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs font-bold text-[#141414]">{formatIdr(item.pricePerKg)}</p>
              <span className={`text-[9px] font-semibold ${item.isStale ? "text-[#B45309]" : "text-[#16794A]"}`}>{item.isStale ? "Perlu diperbarui" : "Terkini"}</span>
            </div>
            <button type="button" onClick={() => editPrice(item)} className="ml-1 rounded-full bg-[#E8E7C4] px-2.5 py-1.5 text-[9px] font-bold text-[#374521]">
              Ubah
            </button>
          </article>
        ))}
      </section>
      {editingId && (
        <form onSubmit={submitPrice} className={`${cardClass} space-y-3`}>
          <h2 className="text-sm font-bold text-[#374521]">Input Harga Manual</h2>
          <label className="block text-[10px] text-[#6B6E5C]">
            Harga per kg (Rp)
            <input type="number" min="500" required value={priceValue} onChange={(event) => setPriceValue(event.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E2D4] bg-[#F9F9F1] p-3 text-sm font-bold text-[#141414]" />
          </label>
          <label className="block text-[10px] text-[#6B6E5C]">
            Sumber lokal
            <input type="text" required value={sourceNote} onChange={(event) => setSourceNote(event.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E2D4] bg-[#F9F9F1] p-3 text-sm text-[#141414]" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setEditingId(null)} className="rounded-full bg-[#E8E7C4] py-3 text-xs font-semibold text-[#374521]">
              Batal
            </button>
            <button type="submit" className={primaryButtonClass}>
              Simpan harga
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function InvoicesPage({ drafts, onNavigate, onBack }) {
  const eligible = drafts.filter((draft) => draft.status === "approved");
  return (
    <div className="space-y-4">
      <PageHeading title="Invoice" subtitle="Tagihan penjualan dan sewa yang sudah dikunci" onBack={onBack} />
      {eligible.length === 0 ? (
        <StateFeedback compact variant="search" title="Belum ada invoice" description="Invoice tersedia setelah rencana disetujui dan dikunci." primaryLabel="Lihat daftar draf" onPrimary={() => onNavigate("approval")} />
      ) : (
        eligible.map((draft) => (
          <article key={draft.id} className={`${cardClass} min-h-56 flex flex-col`}>
            <div className="flex items-start justify-between gap-2 border-b border-[#ECECD9] pb-3">
              <div>
                <p className="text-xs font-bold text-[#374521]">{draft.track === "A" ? "Invoice Penjualan" : "Invoice Sewa"}</p>
                <p className="text-[10px] text-[#6B6E5C] mt-1">
                  {draft.id} · {formatShortDate(draft.lockedPlan?.lockedAt || draft.updatedAt)}
                </p>
              </div>
              <span className="rounded-full bg-[#E2F4EA] px-2.5 py-1 text-[9px] font-bold text-[#16794A]">Terkunci</span>
            </div>
            <div className="py-3 space-y-2 text-[11px]">
              <p>
                <span className="text-[#6B6E5C]">Kepada</span>
                <br />
                <strong className="text-[#141414]">{draft.track === "A" ? draft.matchedEntity.name : `${draft.farmerName} · ${draft.landBlockLabel}`}</strong>
              </p>
              <div className="flex justify-between gap-2">
                <span className="text-[#6B6E5C]">{draft.title}</span>
                <strong>{formatIdr(draft.track === "A" ? draft.calculation.netIncomeIdr : draft.calculation.totalCostIdr)}</strong>
              </div>
              {draft.track === "B" && (
                <div className="flex justify-between">
                  <span className="text-[#6B6E5C]">Uang muka</span>
                  <span>{formatIdr(draft.calculation.downPaymentIdr)}</span>
                </div>
              )}
            </div>
            <div className="mt-auto flex items-center justify-between rounded-xl bg-[#E8E7C4] p-3 text-xs font-bold text-[#374521]">
              <span>Total tagihan</span>
              <span>{formatIdr(draft.track === "A" ? draft.calculation.netIncomeIdr : draft.calculation.totalCostIdr)}</span>
            </div>
            <button type="button" onClick={() => onNavigate("approval")} className="mt-3 rounded-full bg-[#374521] py-2.5 text-[10px] font-semibold text-white">
              Lihat rencana terkunci
            </button>
          </article>
        ))
      )}
    </div>
  );
}

export function DirectoriesPage({ buyers, equipmentProviders, equipmentCatalog, initialSection = "buyers", onBack }) {
  const [section, setSection] = useState(initialSection);
  const sections = [
    { id: "buyers", label: "Pembeli" },
    { id: "providers", label: "Penyedia" },
    { id: "equipment", label: "Alat" },
  ];
  return (
    <div className="space-y-4">
      <PageHeading
        title={section === "buyers" ? "Daftar Pembeli" : section === "providers" ? "Penyedia dan Alat" : "Katalog Alat"}
        subtitle={section === "buyers" ? "Nama, komoditas, dan kebutuhan pembeli" : "Data penyedia, tarif, dan ketersediaan alat"}
        onBack={onBack}
      />
      <div className="flex gap-2 overflow-x-auto pb-1">
        {sections.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            className={`rounded-full px-3.5 py-2 text-[10px] font-semibold whitespace-nowrap ${section === item.id ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#ECECD9]"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {section === "buyers" &&
        buyers.map((buyer) => (
          <article key={buyer.id} className={`${cardClass} space-y-2`}>
            <div className="flex justify-between gap-2">
              <h2 className="text-xs font-bold text-[#374521]">{buyer.name}</h2>
              <span className="text-[9px] text-[#6B6E5C]">{buyer.id}</span>
            </div>
            <p className="text-[10px] text-[#6B6E5C]">
              {buyer.nib} · {buyer.phone} · {buyer.region}
            </p>
            <div className="rounded-xl bg-[#F9F9F1] p-2.5">
              <p className="text-[10px] font-semibold text-[#141414]">{buyer.commodity}</p>
              <p className="text-[10px] text-[#6B6E5C]">
                Batas harga {formatIdr(buyer.maxPricePerKg)}/kg · {buyer.paymentTermDays} hari
              </p>
            </div>
          </article>
        ))}
      {section === "providers" &&
        equipmentProviders.map((provider) => (
          <article key={provider.id} className={`${cardClass} space-y-1.5`}>
            <h2 className="text-xs font-bold text-[#374521]">{provider.name}</h2>
            <p className="text-[10px] text-[#6B6E5C]">
              {provider.id} · {provider.phone}
            </p>
            <p className="text-[10px] text-[#6B6E5C]">
              Wilayah {provider.region} · ★ {provider.rating}
            </p>
          </article>
        ))}
      {section === "equipment" &&
        equipmentCatalog.map((equipment) => (
          <article key={equipment.id} className={`${cardClass} flex items-start gap-3`}>
            <CommodityBadge name={equipment.name} track="B" size="sm" />
            <div className="min-w-0 flex-1">
              <h2 className="text-xs font-bold text-[#374521]">
                {equipment.type} · {equipment.providerName}
              </h2>
              <p className="text-[10px] text-[#141414] mt-1">{equipment.name}</p>
              <p className="text-[10px] text-[#6B6E5C] mt-1">
                {formatIdr(equipment.baseRateIdr)}/{equipment.billingUnit} · DP {equipment.downPaymentPct}%
              </p>
              <p className="text-[10px] text-[#6B6E5C] mt-1">{equipment.notes}</p>
            </div>
          </article>
        ))}
    </div>
  );
}

export function ReportsPage({ drafts, farmersCount, auditLogs, onNavigate, onBack }) {
  const approved = drafts.filter((draft) => draft.status === "approved").length;
  const pending = drafts.filter((draft) => draft.status === "pending_approval").length;
  const [printDate, setPrintDate] = useState("");
  const handlePrint = () => {
    setPrintDate(new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(new Date()));
    requestAnimationFrame(() => window.print());
  };
  return (
    <div className="report-print-scope space-y-4">
      <div className="hidden print-only-header">
        <p className="text-xs font-semibold uppercase tracking-wide">TANZORA - Koperasi Tani</p>
        <h1 className="mt-1 text-2xl font-bold">Laporan</h1>
        <p className="mt-1 text-xs">Ringkasan aktivitas koperasi · Dicetak {printDate}</p>
        <hr className="my-4 border-[#D8D8D0]" />
      </div>
      <div className="flex items-start justify-between gap-3 print-hide">
        <div className="min-w-0 flex-1">
          <PageHeading title="Laporan" subtitle="Ringkasan aktivitas koperasi" onBack={onBack} />
        </div>
        <button type="button" onClick={handlePrint} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#374521] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#2B3719]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9V3h12v6" />
            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
            <path d="M6 14h12v7H6z" />
            <path d="M18 12h.01" />
          </svg>
          Cetak / PDF
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="report-card rounded-2xl bg-[#E8E7C4] p-4">
          <p className="text-2xl font-bold text-[#374521]">{farmersCount}</p>
          <p className="text-[10px] text-[#6B6E5C]">Petani terdaftar</p>
        </div>
        <div className="report-card rounded-2xl bg-[#FCECE0] p-4">
          <p className="text-2xl font-bold text-[#374521]">{drafts.length}</p>
          <p className="text-[10px] text-[#6B6E5C]">Total draf</p>
        </div>
        <div className="report-card rounded-2xl bg-[#E2F4EA] p-4">
          <p className="text-2xl font-bold text-[#16794A]">{approved}</p>
          <p className="text-[10px] text-[#6B6E5C]">Terkunci</p>
        </div>
        <div className="report-card rounded-2xl bg-[#FFF0DC] p-4">
          <p className="text-2xl font-bold text-[#B45309]">{pending}</p>
          <p className="text-[10px] text-[#6B6E5C]">Menunggu</p>
        </div>
      </div>
      <section className={`${cardClass} report-card space-y-3`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#374521]">Aktivitas terbaru</h2>
          <span className="text-[10px] text-[#6B6E5C]">{auditLogs.length} catatan</span>
        </div>
        {auditLogs.slice(0, 3).map((entry) => (
          <div key={entry.id} className="report-card border-t border-[#F0F0DF] pt-2">
            <p className="text-[11px] font-semibold text-[#141414]">{entry.reason}</p>
            <p className="text-[9px] text-[#6B6E5C] mt-1">
              {entry.actor} · {formatDateTimeWib(entry.timestamp)}
            </p>
          </div>
        ))}
        <button type="button" onClick={() => onNavigate("audit")} className="text-[10px] font-bold text-[#374521]">
          Lihat Audit Log →
        </button>
      </section>
    </div>
  );
}

export function AccountPage({ user, cooperativeProfile, onLogout, onBack }) {
  const fields = [
    { label: "Nama", value: user.name },
    { label: "Username", value: user.email },
    { label: "Peran", value: user.roleLabel },
    { label: "Koperasi", value: cooperativeProfile.name },
    { label: "Wilayah", value: cooperativeProfile.region },
  ];
  return (
    <div className="space-y-4">
      <PageHeading title="Akun Saya" subtitle="Informasi akun pengurus koperasi" onBack={onBack} />
      <div className={`${cardClass} space-y-3`}>
        <div className="flex justify-center py-2">
          <FarmerAvatar size="lg" />
        </div>
        {fields.map((field) => (
          <div key={field.label} className="rounded-xl bg-[#F9F9F1] px-3 py-2">
            <p className="text-[9px] text-[#6B6E5C]">{field.label}</p>
            <p className="text-xs font-semibold text-[#374521] mt-0.5">{field.value}</p>
          </div>
        ))}
      </div>
      <button type="button" onClick={onLogout} className={`${primaryButtonClass} inline-flex items-center justify-center gap-2`}>
        <LogoutIcon className="w-4 h-4" />
        Keluar
      </button>
    </div>
  );
}

export function NewsPage({ onBack }) {
  const [berita, setBerita] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;
    fetchBeritaPertanian(20)
      .then((items) => {
        if (isMounted) setBerita(items);
      })
      .catch((fetchError) => {
        if (isMounted) setError(fetchError?.message || "Berita gagal dimuat.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const formatBeritaDate = (value) => {
    if (!value) return "Tanggal tidak tersedia";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Tanggal tidak tersedia";
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
  };

  return (
    <div className="space-y-4">
      <PageHeading title="Berita Pertanian" subtitle="Informasi pertanian terkini" onBack={onBack} />
      {loading && (
        <div role="status" className={`${cardClass} text-xs text-[#6B6E5C]`}>
          Memuat berita pertanian...
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="rounded-2xl border border-[#F1C7C7] bg-[#FDE8E8] p-3.5 text-xs text-[#9F2525]">
          {error}
        </div>
      )}
      {!loading && !error && berita.length === 0 && <div className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada berita pertanian untuk ditampilkan.</div>}
      {!loading && !error && (
        <div className="space-y-2.5">
          {berita.map((item, index) => (
            <a key={`${item.link || item.title}-${index}`} href={item.link} target="_blank" rel="noreferrer" className={`${cardClass} flex items-center gap-3 hover:border-[#AAA35D] transition`}>
              {item.thumbnail ? (
                <img src={item.thumbnail} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover bg-[#F4F2D3]" />
              ) : (
                <span className="h-14 w-14 shrink-0 rounded-xl bg-[#E8E7C4] flex items-center justify-center text-[#374521] font-bold">NEWS</span>
              )}
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-[#141414] leading-snug line-clamp-2">{item.title}</h2>
                <p className="text-[10px] text-[#6B6E5C] mt-1">
                  {item.author || "Sumber tidak diketahui"} · {formatBeritaDate(item.pubDate)}
                </p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
