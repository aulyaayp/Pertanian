import { useEffect, useState } from "react";
import BackButton from "../components/BackButton.jsx";
import CommodityBadge from "../components/CommodityBadge.jsx";
import StateFeedback from "../components/StateFeedback.jsx";
import NewsThumbnail from "../components/NewsThumbnail.jsx";
import gradientFarmScene from "../assets/Ilustrasi-gradient.png";
import { CheckCircleIcon, ChevronRightIcon, HistoryIcon, LockIcon, LogoutIcon, UsersIcon, WrenchIcon } from "../components/Icons.jsx";
import TanzoraLogo from "../components/TanzoraLogo.jsx";
import { formatDateTimeWib, formatIdr, formatShortDate } from "../utils/formatters.js";
import { formatNewsByline } from "../utils/news.js";
import { fetchBeritaPertanian } from "../services/api.js";

const cardClass = "rounded-2xl border border-[#ECECD9] bg-white p-3.5 shadow-card";
const primaryButtonClass =
  "min-h-11 w-full rounded-full bg-[#374521] text-white py-3 text-xs font-semibold hover:bg-[#2B3719] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] cursor-pointer";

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
    <button
      type="button"
      onClick={onClick}
      className={`${cardClass} min-h-16 w-full flex items-center gap-3 text-left hover:border-[#AAA35D] hover:bg-[#FDFDF8] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] cursor-pointer`}
    >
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
    <div className="-mx-4 -mt-4 flex min-h-[calc(100dvh-1rem)] flex-col px-4">
      <header className="-mx-4 bg-linear-to-b from-[#DFE2B4] to-[#F9F9F1] px-5 pb-4 pt-3">
        <div className="relative flex h-15.5 items-center justify-center">
          <TanzoraLogo size="sm" />
          <button type="button" onClick={() => onNavigate("/akun")} className="absolute right-0 rounded-full bg-white px-3.5 py-2 text-[11px] font-semibold text-[#95590F] shadow-card">
            Akun Saya
          </button>
        </div>
        <h1 className="mt-1 text-[20px] font-bold leading-6 text-[#374521]">Menu Lainnya</h1>
      </header>
      <div className="flex-1 space-y-2.5 pt-1">
        <MenuItem title="Persetujuan" subtitle="Daftar draf dan rencana terkunci" icon={CheckCircleIcon} onClick={() => onNavigate("/draf")} />
        <MenuItem title="Pembeli" subtitle="Daftar dan kebutuhan pembeli" icon={UsersIcon} onClick={() => onNavigate("/pembeli")} />
        <MenuItem title="Penyedia dan Alat" subtitle="Tarif dan jadwal" icon={WrenchIcon} onClick={() => onNavigate("/alat")} />
        <MenuItem title="Laporan dan Audit" subtitle="Audit log, ekspor CSV / PDF" icon={HistoryIcon} onClick={() => onNavigate("/laporan")} />
        {String(user?.role || "").toUpperCase() === "ADMIN" && <MenuItem title="Akun dan Hak Akses" subtitle="Khusus Admin" icon={UsersIcon} onClick={() => onNavigate("/admin/akun")} />}
        {String(user?.role || "").toUpperCase() === "ADMIN" && <MenuItem title="Master Data & Fee" subtitle="Khusus Admin" icon={CheckCircleIcon} onClick={() => onNavigate("/admin/master")} />}
        <MenuItem title="Invoice" subtitle="Tagihan penjualan dan sewa" icon={LockIcon} onClick={() => onNavigate("/invoice")} />
      </div>
      <div className="relative left-1/2 mt-auto -mb-11 min-h-45 w-screen max-w-md flex-1 shrink-0 -translate-x-1/2 overflow-hidden">
        <img src={gradientFarmScene} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-center select-none pointer-events-none" />
      </div>
    </div>
  );
}

export function PricesPage({ marketPrices, exchangeRates, onSaveManualPrice, onNavigate, onRefreshMarket, isSyncing, source, onBack, manualInput = false, selectedPriceId = null }) {
  const [period, setPeriod] = useState("Harian");
  const selectedPrice = marketPrices.find((item) => item.id === selectedPriceId);
  const [priceForm, setPriceForm] = useState(() => ({
    commodity: selectedPrice?.commodity || "",
    grade: selectedPrice?.grade?.replace(/^Grade /, "") || "",
    tier: selectedPrice?.tier || "",
    region: selectedPrice?.region || "",
    pricePerKg: selectedPrice ? String(selectedPrice.pricePerKg) : "",
    date: selectedPrice?.updatedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    source: selectedPrice?.source || "",
  }));

  const submitPrice = async (event) => {
    event.preventDefault();
    await onSaveManualPrice({
      pricePerKg: Number(priceForm.pricePerKg),
      sourceNote: priceForm.source,
      details: { ...priceForm, grade: `Grade ${priceForm.grade}` },
    });
    onNavigate("/harga");
  };

  const maxPrice = Math.max(...marketPrices.map((item) => item.pricePerKg || 1), 1);

  if (manualInput) {
    const fields = [
      { key: "commodity", label: "Komoditas", type: "text" },
      { key: "grade", label: "Mutu", type: "select", options: ["A", "B", "C", "AA", "Premium"] },
      { key: "tier", label: "Tingkat harga", type: "select", options: ["Produsen", "Pasar Induk", "Grosir Gudang", "Ritel"] },
      { key: "region", label: "Wilayah", type: "text" },
      { key: "pricePerKg", label: "Harga per kg (Rp)", type: "number" },
      { key: "date", label: "Tanggal", type: "date" },
      { key: "source", label: "Sumber", type: "text" },
    ];
    return (
      <div className="space-y-4">
        <PageHeading title="Input Harga Manual" subtitle="Wajib menyertakan sumber dan tanggal" onBack={onBack} />
        <form onSubmit={submitPrice} className="space-y-2.5">
          {fields.map((field) => (
            <label key={field.key} className="block rounded-[14px] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
              {field.label}
              {field.type === "select" ? (
                <select
                  required
                  value={priceForm[field.key]}
                  onChange={(event) => setPriceForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none"
                >
                  <option value="">Pilih {field.label.toLowerCase()}</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  type={field.type}
                  min={field.type === "number" ? "1" : undefined}
                  value={priceForm[field.key]}
                  onChange={(event) => setPriceForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none"
                />
              )}
            </label>
          ))}
          <button type="submit" className={`${primaryButtonClass} mt-2`}>
            Simpan harga
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeading title="Harga Pasar" subtitle={`Sumber acuan harga komoditas · ${source === "database" ? "Data database" : source === "partial" ? "Database sebagian tidak tersedia" : "Data tidak tersedia"}`} onBack={onBack} />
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
        {marketPrices.length > 0 ? (
          <div className="h-28 grid grid-cols-6 items-end gap-2">
            {marketPrices.slice(0, 6).map((item, index) => (
              <div key={item.id} className="h-full flex flex-col items-center justify-end gap-1">
                <div className={`w-full rounded-t-md ${index === 5 ? "bg-[#EFE842]" : "bg-[#AAA35D]"}`} style={{ height: `${Math.max(18, (item.pricePerKg / maxPrice) * 88)}%` }} />
                <span className="w-full truncate text-center text-[8px] text-white/75">{item.shortName.split(" ")[0]}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-white/10 p-3 text-xs text-white/80">Belum ada harga pasar di database.</p>
        )}
      </section>
      <section className="rounded-2xl bg-[#E8E7C4] px-4 py-3 text-[11px] text-[#374521]">
        <p className="font-semibold">Kurs valuta asing · {exchangeRates?.updatedAt ? `diperbarui ${formatShortDate(exchangeRates.updatedAt)}` : "belum tersedia dari server"}</p>
        <p className="mt-1 text-[10px]">
          {exchangeRates?.source || "Kurs tidak tersedia"}
          {exchangeRates?.rates
            ?.slice(0, 3)
            .map((rate) => ` · ${rate.code} ${formatIdr(rate.rateToIdr)}`)
            .join("")}
        </p>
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
            <button type="button" onClick={() => onNavigate("/harga/input", { priceId: item.id })} className="ml-1 rounded-full bg-[#E8E7C4] px-2.5 py-1.5 text-[9px] font-bold text-[#374521]">
              Catat ulang
            </button>
          </article>
        ))}
        {!marketPrices.length && <p className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada baris harga pasar pada tabel database.</p>}
      </section>
      <button type="button" onClick={() => onNavigate("/harga/input")} className={primaryButtonClass}>
        Input harga lokal manual
      </button>
    </div>
  );
}

function InvoiceActions({ title }) {
  const [message, setMessage] = useState("");
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title, text: `${title} · TANZORA` });
      else if (navigator.clipboard) await navigator.clipboard.writeText(`${title} · TANZORA`);
      setMessage("Tautan invoice siap dibagikan.");
    } catch (error) {
      if (error?.name !== "AbortError") setMessage("Invoice siap dibagikan dari perangkat ini.");
    }
  };
  return (
    <>
      <button type="button" onClick={() => window.print()} className={`${primaryButtonClass} print-hide`}>
        Unduh PDF
      </button>
      <button type="button" onClick={share} className="print-hide min-h-11 w-full rounded-full bg-[#E8E7C4] py-3 text-xs font-semibold text-[#374521]">
        Bagikan
      </button>
      {message && (
        <p role="status" className="print-hide text-center text-[10px] text-[#6B6E5C]">
          {message}
        </p>
      )}
    </>
  );
}

export function InvoicesPage({ drafts = [], invoiceId, invoiceType, onNavigate, onBack }) {
  const approvedDrafts = drafts.filter((draft) => draft.status === "approved");
  const draft = approvedDrafts.find((item) => String(item.id) === String(invoiceId));

  if (invoiceType) {
    if (!draft) return <StateFeedback compact variant="search" title="Invoice tidak tersedia" description="Invoice hanya dapat ditampilkan dari draf database yang sudah disetujui." primaryLabel="Kembali" onPrimary={onBack} />;
    const rental = draft.track === "B";
    const amount = rental ? draft.calculation?.totalCostIdr : draft.calculation?.grossRevenueIdr;
    const title = invoiceType === "nota" ? "Nota Petani" : rental ? "Invoice Sewa" : "Invoice Penjualan";
    return (
      <div className="space-y-4">
        <PageHeading title={title} subtitle={draft.nomorDraf || draft.id} onBack={onBack} />
        <article className={`${cardClass} space-y-3 text-xs`}>
          <p>
            Petani: <strong>{draft.farmerName || ""}</strong>
          </p>
          <p>{rental ? `Sewa: ${draft.commodity}` : `Komoditas: ${draft.commodity} · ${draft.quantityKg} kg`}</p>
          <p>Tanggal: {formatShortDate(draft.createdAt)}</p>
          <p className="border-t border-[#E3E5D5] pt-3 font-bold">Nilai dari hitungan database: {formatIdr(amount)}</p>
          <p>Status: disetujui</p>
        </article>
        <InvoiceActions title={draft.title || draft.nomorDraf || draft.id} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeading title="Invoice" subtitle="Disusun dari draf tersimpan dan disetujui" onBack={onBack} />
      {approvedDrafts.map((item) => {
        const type = item.track === "B" ? "sewa" : "jual";
        return (
          <button key={item.id} type="button" onClick={() => onNavigate(`/invoice/${encodeURIComponent(item.id)}/${type}`)} className={`${cardClass} block min-h-24 w-full space-y-2 text-left transition hover:border-[#AAA35D]`}>
            <span className="block text-[13px] font-semibold text-[#141414]">
              {item.nomorDraf || item.id} · {item.farmerName || ""}
            </span>
            <span className="block text-[11px] text-[#6B6E5C]">
              {item.title || item.commodity} · {formatShortDate(item.createdAt)}
            </span>
            <span className="inline-flex rounded-full bg-[#E7F6EC] px-3 py-1 text-[10px] font-semibold text-[#16794A]">Disetujui</span>
          </button>
        );
      })}
      {!approvedDrafts.length && <p className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada draf disetujui di database. Tabel invoice tidak tersedia pada skema saat ini.</p>}
    </div>
  );
}

function EquipmentSchedulePage({ equipment, rentals, onBack, onNavigate }) {
  const scheduleRows = rentals.filter((rental) => String(rental.equipmentId) === String(equipment.id));

  return (
    <div className="space-y-3">
      <PageHeading title="Jadwal Alat" subtitle={`${equipment.type} · ${equipment.providerName}`} onBack={onBack} />
      {scheduleRows.map((row) => (
        <article key={row.id} className={`${cardClass} flex items-center justify-between gap-3`}>
          <div>
            <h2 className="text-xs font-bold text-[#1C2B1D]">Jadwal #{row.id}</h2>
            <p className="mt-1 text-[10px] text-[#6B6E5C]">
              Mulai {formatShortDate(row.startDate)} · {row.durationDays} hari · {row.areaHa} ha
            </p>
          </div>
          <span className="rounded-full bg-[#E8E7C4] px-2.5 py-1 text-[9px] font-semibold text-[#374521]">{row.status}</span>
        </article>
      ))}
      {!scheduleRows.length && <p className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada jadwal sewa untuk alat ini di database.</p>}
      <button type="button" onClick={() => onNavigate("/sewa")} className={primaryButtonClass}>
        + Tambah jadwal
      </button>
    </div>
  );
}

export function DirectoriesPage({
  buyers,
  equipmentProviders,
  equipmentCatalog,
  rentalSchedules = [],
  initialSection = "buyers",
  equipmentId = null,
  buyerId = null,
  onNavigate,
  onSaveBuyerRequirements,
  onCreateBuyer,
  onCreateProvider,
  onCreateEquipment,
  onBack,
}) {
  const [section, setSection] = useState(initialSection);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({});
  const [createError, setCreateError] = useState("");
  const selectedEquipment = equipmentCatalog.find((item) => item.id === equipmentId);
  const selectedBuyer = buyers.find((item) => String(item.id) === String(buyerId));
  const [buyerForm, setBuyerForm] = useState(() =>
    selectedBuyer
      ? {
          commodity: selectedBuyer.commodity || "",
          grade: selectedBuyer.acceptedGrades?.[0]?.replace(/^Grade /, "") || "",
          volumeKg: selectedBuyer.maxVolumeKg ? String(selectedBuyer.maxVolumeKg) : "",
          maxPricePerKg: selectedBuyer.maxPricePerKg ? String(selectedBuyer.maxPricePerKg) : "",
          paymentMethod: selectedBuyer.paymentTerm === "Belum ditentukan" ? "" : selectedBuyer.paymentTerm || "",
          deliveryLocation: selectedBuyer.region || "",
          pickupSchedule: selectedBuyer.pickupSchedule === "Belum ditentukan" ? "" : selectedBuyer.pickupSchedule || "",
          validUntil: selectedBuyer.validUntil || "",
        }
      : {},
  );
  const sections = [
    { id: "buyers", label: "Pembeli" },
    { id: "providers", label: "Penyedia" },
    { id: "equipment", label: "Alat" },
  ];
  const createFields =
    section === "buyers"
      ? [
          { key: "name", label: "Nama usaha" },
          { key: "nib", label: "NIB", required: false },
          { key: "address", label: "Alamat" },
          { key: "contact", label: "Kontak" },
        ]
      : section === "providers"
        ? [
            { key: "name", label: "Nama penyedia" },
            { key: "contact", label: "Kontak" },
            { key: "region", label: "Wilayah layanan" },
          ]
        : [
            { key: "providerId", label: "Penyedia", type: "select", options: equipmentProviders.map((provider) => ({ value: provider.id, label: provider.name })) },
            { key: "type", label: "Jenis alat" },
            { key: "capacity", label: "Kapasitas", required: false },
            { key: "rate", label: "Tarif", type: "number" },
            { key: "billingUnit", label: "Satuan tarif" },
            { key: "operatorFee", label: "Biaya operator", type: "number", required: false },
            { key: "fuelCost", label: "Biaya BBM", type: "number", required: false },
            { key: "deliveryFee", label: "Biaya antar-jemput", type: "number", required: false },
            { key: "downPayment", label: "Uang muka", type: "number", required: false },
            { key: "fine", label: "Denda", type: "number", required: false },
            { key: "cancellationTerms", label: "Ketentuan pembatalan", required: false },
          ];

  const submitCreate = async (event) => {
    event.preventDefault();
    setCreateError("");
    const handler = section === "buyers" ? onCreateBuyer : section === "providers" ? onCreateProvider : onCreateEquipment;
    try {
      await handler(createForm);
      setCreateOpen(false);
      setCreateForm({});
    } catch (error) {
      setCreateError(error?.message || "Gagal menyimpan data ke database.");
    }
  };

  if (equipmentId) {
    return selectedEquipment ? (
      <EquipmentSchedulePage equipment={selectedEquipment} rentals={rentalSchedules} onBack={onBack} onNavigate={onNavigate} />
    ) : (
      <StateFeedback compact variant="search" title="Alat tidak ditemukan" description="Kembali ke daftar penyedia dan alat." primaryLabel="Kembali" onPrimary={onBack} />
    );
  }

  if (buyerId) {
    if (!selectedBuyer) return <StateFeedback compact variant="search" title="Pembeli tidak ditemukan" description="Kembali ke daftar pembeli." primaryLabel="Kembali" onPrimary={onBack} />;
    const requirementFields = [
      { key: "commodity", label: "Komoditas", type: "text" },
      { key: "grade", label: "Mutu", type: "select", options: ["A", "B", "C", "AA", "Premium"] },
      { key: "volumeKg", label: "Volume (kg)", type: "number" },
      { key: "maxPricePerKg", label: "Batas harga (Rp/kg)", type: "number" },
      { key: "deliveryLocation", label: "Lokasi penerimaan", type: "text" },
      { key: "pickupSchedule", label: "Jadwal penerimaan", type: "text" },
      { key: "paymentMethod", label: "Cara/tempo pembayaran", type: "text" },
      { key: "validUntil", label: "Berlaku sampai", type: "date" },
    ];
    return (
      <div className="space-y-4">
        <PageHeading title="Kebutuhan Pembeli" subtitle={selectedBuyer.name} onBack={onBack} />
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSaveBuyerRequirements(selectedBuyer.id, buyerForm);
          }}
          className="space-y-2.5"
        >
          {requirementFields.map((field) => (
            <label key={field.key} className="block rounded-[14px] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
              {field.label}
              {field.type === "select" ? (
                <select
                  required
                  value={buyerForm[field.key]}
                  onChange={(event) => setBuyerForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none"
                >
                  <option value="">Pilih {field.label.toLowerCase()}</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  type={field.type}
                  min={field.type === "number" ? "1" : undefined}
                  value={buyerForm[field.key] || ""}
                  onChange={(event) => setBuyerForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none"
                />
              )}
            </label>
          ))}
          <button type="submit" className={primaryButtonClass}>
            Simpan kebutuhan
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeading
        title={section === "buyers" ? "Daftar Pembeli" : section === "providers" || section === "equipment" ? "Penyedia dan Alat" : "Katalog Alat"}
        subtitle={section === "buyers" ? "Nama, komoditas, dan kebutuhan pembeli" : "Data penyedia, tarif, dan ketersediaan alat"}
        onBack={onBack}
      />
      {section !== "equipment" && (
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
      )}
      <button
        type="button"
        onClick={() => {
          setCreateOpen((open) => !open);
          setCreateError("");
          setCreateForm({});
        }}
        className={primaryButtonClass}
      >
        {createOpen ? "Tutup form" : section === "buyers" ? "+ Tambah pembeli" : section === "providers" ? "+ Tambah penyedia" : "+ Tambah alat"}
      </button>
      {createOpen && (
        <form onSubmit={submitCreate} className={`${cardClass} space-y-2.5`}>
          {createFields.map((field) => (
            <label key={field.key} className="block text-[10px] text-[#6B6E5C]">
              {field.label}
              {field.type === "select" ? (
                <select
                  required
                  value={createForm[field.key] || ""}
                  onChange={(event) => setCreateForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-9 w-full rounded-lg bg-[#F8F8F1] px-2 text-xs text-[#1C2B1D]"
                >
                  <option value="">Pilih penyedia dari database</option>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required={field.required !== false}
                  type={field.type || "text"}
                  min={field.type === "number" ? "0" : undefined}
                  value={createForm[field.key] || ""}
                  onChange={(event) => setCreateForm((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-9 w-full rounded-lg bg-[#F8F8F1] px-2 text-xs text-[#1C2B1D]"
                />
              )}
            </label>
          ))}
          {createError && (
            <p role="alert" className="text-[11px] text-[#9F2525]">
              {createError}
            </p>
          )}
          {section === "equipment" && !equipmentProviders.length && <p className="text-[11px] text-[#9F2525]">Tambahkan penyedia terlebih dahulu agar alat dapat ditautkan ke database.</p>}
          <button type="submit" disabled={section === "equipment" && !equipmentProviders.length} className={primaryButtonClass}>
            Simpan ke database
          </button>
        </form>
      )}
      {section === "buyers" &&
        buyers.map((buyer) => (
          <button key={buyer.id} type="button" onClick={() => onNavigate(`/pembeli/${encodeURIComponent(buyer.id)}`)} className={`${cardClass} block w-full space-y-2 text-left transition hover:border-[#AAA35D]`}>
            <span className="flex justify-between gap-2">
              <span className="text-xs font-bold text-[#374521]">{buyer.name}</span>
              <span className="text-[9px] text-[#6B6E5C]">{buyer.id}</span>
            </span>
            <span className="block text-[10px] text-[#6B6E5C]">
              NIB {buyer.nib} · {buyer.phone}
            </span>
            <span className="block text-[10px] text-[#6B6E5C]">
              {buyer.commodity} · {buyer.region}
            </span>
          </button>
        ))}
      {section === "buyers" && !buyers.length && <p className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada pembeli di database.</p>}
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
      {section === "providers" && !equipmentProviders.length && <p className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada penyedia alat di database.</p>}
      {section === "equipment" && (
        <>
          <section className="space-y-2">
            <h2 className="text-xs font-bold text-[#374521]">Data penyedia</h2>
            {equipmentProviders.map((provider) => (
              <article key={provider.id} className={`${cardClass} space-y-1`}>
                <h3 className="text-xs font-bold text-[#1C2B1D]">{provider.name}</h3>
                <p className="text-[10px] text-[#6B6E5C]">
                  {provider.phone} · Wilayah {provider.region}
                </p>
              </article>
            ))}
          </section>
          <section className="space-y-2">
            <h2 className="text-xs font-bold text-[#374521]">Alat dan tarif</h2>
            {equipmentCatalog.map((equipment) => (
              <button key={equipment.id} type="button" onClick={() => onNavigate(`/alat/${encodeURIComponent(equipment.id)}/jadwal`)} className={`${cardClass} flex w-full items-start gap-3 text-left transition hover:border-[#AAA35D]`}>
                <CommodityBadge name={equipment.name} track="B" size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold text-[#374521]">
                    {equipment.type} · {equipment.providerName}
                  </span>
                  <span className="mt-1 block text-[10px] text-[#141414]">{equipment.name}</span>
                  <span className="mt-1 block text-[10px] text-[#6B6E5C]">
                    {formatIdr(equipment.baseRateIdr)}/{equipment.billingUnit} · DP {equipment.downPaymentPct}%
                  </span>
                  <span className="mt-1 block text-[10px] text-[#6B6E5C]">{equipment.notes}</span>
                </span>
              </button>
            ))}
          </section>
          {!equipmentCatalog.length && <p className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada alat pertanian di database.</p>}
        </>
      )}
    </div>
  );
}

export function ReportsPage({ drafts, farmersCount, auditLogs, onNavigate, onBack }) {
  const [period, setPeriod] = useState("Semua data database");
  const [reportType, setReportType] = useState("Penjualan dan sewa");
  const [printDate, setPrintDate] = useState("");
  const approved = drafts.filter((draft) => draft.status === "approved").length;
  const pending = drafts.filter((draft) => draft.status === "pending_approval").length;
  const handlePrint = () => {
    setPrintDate(new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(new Date()));
    requestAnimationFrame(() => window.print());
  };
  const handleCsv = () => {
    const records =
      reportType === "Audit log"
        ? auditLogs.map((entry) => [entry.id, entry.actor, entry.action, entry.timestamp, entry.reason])
        : reportType === "Petani"
          ? [["Petani terdaftar", farmersCount]]
          : drafts.map((draft) => [draft.id, draft.track === "A" ? "Penjualan" : "Sewa", draft.status, draft.title, draft.calculation?.netIncomeIdr ?? draft.calculation?.totalCostIdr ?? 0]);
    const headers = reportType === "Audit log" ? ["ID", "Pengguna", "Aksi", "Waktu", "Alasan"] : reportType === "Petani" ? ["Metrik", "Jumlah"] : ["ID draf", "Jenis", "Status", "Rincian", "Nilai (IDR)"];
    const csv = [headers, ...records].map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `laporan-tanzora-${reportType.toLowerCase().replaceAll(" ", "-")}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="report-print-scope space-y-4">
      <div className="hidden print-only-header">
        <p className="text-xs font-semibold uppercase tracking-wide">TANZORA - Koperasi Tani</p>
        <h1 className="mt-1 text-2xl font-bold">Laporan {reportType}</h1>
        <p className="mt-1 text-xs">
          Periode {period} · Dicetak {printDate}
        </p>
        <hr className="my-4 border-[#D8D8D0]" />
      </div>
      <PageHeading title="Laporan" subtitle="Ekspor data koperasi" onBack={onBack} />
      <label className="block rounded-[14px] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
        Periode
        <select value={period} onChange={(event) => setPeriod(event.target.value)} className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none">
          {["Semua data database"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <label className="block rounded-[14px] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
        Jenis laporan
        <select value={reportType} onChange={(event) => setReportType(event.target.value)} className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none">
          {["Penjualan dan sewa", "Petani", "Audit log"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={handlePrint} className={primaryButtonClass}>
        Unduh PDF
      </button>
      <button type="button" onClick={handleCsv} className="min-h-11 w-full rounded-full bg-[#E8E7C4] py-3 text-xs font-semibold text-[#374521]">
        Unduh CSV
      </button>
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
            <p className="mt-1 text-[9px] text-[#6B6E5C]">
              {entry.actor} · {formatDateTimeWib(entry.timestamp)}
            </p>
          </div>
        ))}
        <button type="button" onClick={() => onNavigate("/laporan/audit")} className="text-[10px] font-bold text-[#374521]">
          Lihat Audit Log ›
        </button>
      </section>
    </div>
  );
}

export function AccountPage({ user, onLogout, onChangePassword, onBack }) {
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const fields = [
    { label: "ID pengguna", value: user.id || "" },
    { label: "Nama", value: user.name },
    { label: "Username", value: user.username || user.email },
    { label: "Peran", value: user.roleLabel },
    { label: "Kata sandi", value: "••••••••" },
  ];

  const submitPasswordChange = (event) => {
    event.preventDefault();
    if (passwordForm.newPassword.length < 8) {
      setPasswordMessage("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordMessage("Konfirmasi kata sandi belum sama.");
      return;
    }
    try {
      onChangePassword({ userId: user.id, currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
      setPasswordMessage("Kata sandi berhasil diubah.");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setIsChangingPassword(false);
    } catch (error) {
      setPasswordMessage(error?.message || "Gagal mengubah kata sandi.");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeading title="Akun Saya" subtitle="Data diri pengguna" onBack={onBack} />
      <div className="space-y-2">
        {fields.map((field) => (
          <div key={field.label} className="rounded-[14px] bg-white px-3.5 py-2.5">
            <p className="text-[10px] text-[#6B6E5C]">{field.label}</p>
            <p className="mt-1 text-xs font-medium text-[#1C2B1D]">{field.value}</p>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          setIsChangingPassword((value) => !value);
          setPasswordMessage("");
        }}
        className={primaryButtonClass}
      >
        Ubah kata sandi
      </button>
      {isChangingPassword && (
        <form onSubmit={submitPasswordChange} className={`${cardClass} space-y-3`}>
          {["currentPassword", "newPassword", "confirmPassword"].map((key) => (
            <label key={key} className="block text-[10px] font-medium text-[#6B6E5C]">
              {key === "currentPassword" ? "Kata sandi saat ini" : key === "newPassword" ? "Kata sandi baru" : "Ulangi kata sandi baru"}
              <input
                type="password"
                required
                minLength={key === "currentPassword" ? undefined : 8}
                autoComplete="new-password"
                value={passwordForm[key]}
                onChange={(event) => setPasswordForm((current) => ({ ...current, [key]: event.target.value }))}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#C9D1BC] bg-white px-3 text-xs text-[#141414] focus:border-[#647747] focus:outline-none"
              />
            </label>
          ))}
          {passwordMessage && (
            <p role="status" className="text-[11px] text-[#6B6E5C]">
              {passwordMessage}
            </p>
          )}
          <button type="submit" className={primaryButtonClass}>
            Simpan kata sandi
          </button>
        </form>
      )}
      {!isChangingPassword && passwordMessage && (
        <p role="status" className="text-[11px] text-[#6B6E5C]">
          {passwordMessage}
        </p>
      )}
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
  const [categoryFilter, setCategoryFilter] = useState("Semua");

  useEffect(() => {
    let isMounted = true;
    let isFetching = false;

    const loadNews = async () => {
      if (isFetching) return;
      isFetching = true;
      try {
        const items = await fetchBeritaPertanian(20);
        if (isMounted) {
          setBerita(items);
          setError("");
        }
      } catch (fetchError) {
        if (isMounted) {
          setBerita([]);
          setError(fetchError?.message || "Berita gagal dimuat dari server.");
        }
      } finally {
        isFetching = false;
        if (isMounted) setLoading(false);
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

  const categoryFor = (item) => {
    const category = String(item.category || "").toLowerCase();
    const title = String(item.title || "").toLowerCase();
    if (category.includes("harga") || /harga|pasar|panen raya/.test(title)) return "Harga";
    if (category.includes("cuaca") || /hujan|cuaca|iklim|kemarau/.test(title)) return "Cuaca";
    if (category.includes("alat") || /traktor|alsintan|mesin|alat/.test(title)) return "Alat";
    if (category.includes("penyakit") || /penyakit|busuk|hama/.test(title)) return "Penyakit";
    if (category.includes("program") || /bantuan|program|pendataan/.test(title)) return "Program";
    return "Berita";
  };

  const visibleNews = categoryFilter === "Semua" ? berita : berita.filter((item) => categoryFor(item) === categoryFilter);

  return (
    <div className="space-y-4">
      <PageHeading title="Berita Pertanian" subtitle="Informasi pertanian terkini" onBack={onBack} />
      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter kategori berita">
        {["Semua", "Harga", "Alat"].map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={categoryFilter === category}
            onClick={() => setCategoryFilter(category)}
            className={`shrink-0 rounded-full px-4 py-2 text-[11px] font-semibold transition ${categoryFilter === category ? "bg-[#374521] text-white" : "border border-[#ECECD9] bg-white text-[#374521]"}`}
          >
            {category}
          </button>
        ))}
      </div>
      {loading && (
        <div role="status" className={`${cardClass} text-xs text-[#6B6E5C]`}>
          Memuat berita pertanian...
        </div>
      )}
      {!loading && error && (
        <div role="status" className="rounded-2xl border border-[#E2E2D4] bg-[#F4F2D3] p-3.5 text-xs text-[#6B6E5C]">
          {error}
        </div>
      )}
      {!loading && visibleNews.length === 0 && <div className={`${cardClass} text-xs text-[#6B6E5C]`}>Belum ada berita pada kategori ini.</div>}
      {!loading && visibleNews.length > 0 && (
        <div className="space-y-2.5">
          {visibleNews.map((item, index) => {
            const article = (
              <>
                <NewsThumbnail item={item} className="h-14! w-14!" />
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-bold uppercase tracking-wide text-[#B45309]">
                    {String(item.category || categoryFor(item))
                      .split("·")[0]
                      .trim()}
                  </p>
                  <h2 className="mt-0.5 text-xs font-bold leading-snug text-[#141414] line-clamp-2">{item.title}</h2>
                  <p className="mt-1 text-[10px] text-[#6B6E5C]">{formatNewsByline(item)}</p>
                </div>
              </>
            );
            const className = `${cardClass} flex items-center gap-3 hover:border-[#AAA35D] transition`;
            return item.link ? (
              <a key={`${item.link}-${index}`} href={item.link} target="_blank" rel="noreferrer" className={className}>
                {article}
              </a>
            ) : (
              <article key={`${item.title}-${index}`} className={className}>
                {article}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
