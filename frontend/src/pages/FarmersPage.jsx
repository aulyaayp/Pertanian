import { useMemo, useState } from "react";
import CommodityBadge from "../components/CommodityBadge.jsx";
import FarmerAvatar from "../components/FarmerAvatar.jsx";
import FarmerProfilePage from "../components/FarmerProfilePage.jsx";
import FarmerEditPage from "../components/FarmerEditPage.jsx";
import FarmerRegistrationPage from "../components/FarmerRegistrationPage.jsx";
import LandBlockPage from "../components/LandBlockPage.jsx";
import StateFeedback from "../components/StateFeedback.jsx";
import { CheckCircleIcon, LeafIcon, PlusIcon, SearchIcon, UsersIcon, WrenchIcon } from "../components/Icons.jsx";
import { LAND_STATUS_LABEL, formatIdrCompact, formatShortDate } from "../utils/formatters.js";

/**
 * Halaman Petani dan Lahan (UC4) mengikuti `03 · Petani dan Lahan.png`
 * dan `09 · Error dan Kondisi.png` (empty state ilustrasi bundar).
 * Seluruh props, state, dan handler bisnis dipertahankan.
 */
export default function FarmersPage({
  farmers,
  onCreateFarmer,
  onUpdateFarmer,
  onSaveLandBlock,
  onStartTrack,
  onSubpageChange,
  onNavigate,
  onBackFromRoute,
  openRegistration = false,
  initialFarmerId = null,
  initialBlockId = null,
  initialProfileScreen = "profile",
  isSaving = false,
}) {
  const initialFarmer = farmers.find((farmer) => String(farmer.id) === String(initialFarmerId));
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedFarmerId, setSelectedFarmerId] = useState(initialFarmer?.id || null);
  const [profileScreen, setProfileScreen] = useState(initialProfileScreen || "profile");
  const [editingBlockId, setEditingBlockId] = useState(initialProfileScreen === "land-block" ? initialBlockId : null);
  const [editForm, setEditForm] = useState(() =>
    initialProfileScreen === "edit" && initialFarmer
      ? {
          name: initialFarmer.name,
          phone: initialFarmer.phone,
          region: initialFarmer.region,
          membershipStatus: initialFarmer.membershipStatus,
          dataConsent: initialFarmer.dataConsent,
        }
      : null,
  );
  const [showAddForm, setShowAddForm] = useState(openRegistration);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    region: "",
    membershipStatus: "calon",
    blockLabel: "",
    areaHa: "",
    blockLocation: "",
    commodity: "",
    plantingDate: "",
    expectedHarvest: "",
    dataConsent: false,
  });

  const filteredFarmers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return farmers.filter((f) => {
      if (statusFilter !== "all" && f.membershipStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.id.toLowerCase().includes(q) || f.memberNo.toLowerCase().includes(q) || f.phone.toLowerCase().includes(q) || f.region.toLowerCase().includes(q);
    });
  }, [farmers, query, statusFilter]);

  const selectedFarmer = useMemo(() => farmers.find((f) => f.id === selectedFarmerId) || null, [farmers, selectedFarmerId]);

  const closeProfile = () => {
    onSubpageChange?.(false);
    setSelectedFarmerId(null);
    setProfileScreen("profile");
    setEditingBlockId(null);
  };

  const closeRegistrationForm = () => {
    setShowAddForm(false);
    onSubpageChange?.(false);
  };

  const saveFarmerChanges = async (event) => {
    event.preventDefault();
    const saved = await onUpdateFarmer(selectedFarmer.id, editForm);
    if (saved) {
      onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}`, { replaceCurrent: true });
    }
  };

  const saveBlockChanges = async (block) => {
    const saved = await onSaveLandBlock(selectedFarmer.id, block);
    if (saved) {
      onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}`, { replaceCurrent: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.dataConsent) return;
    const created = await onCreateFarmer(form);
    if (created) {
      setShowAddForm(false);
      onNavigate(`/petani/${encodeURIComponent(created.id)}`, { replaceCurrent: true, farmerRecord: created });
      setForm({
        name: "",
        phone: "",
        region: "",
        membershipStatus: "calon",
        blockLabel: "",
        areaHa: "",
        blockLocation: "",
        commodity: "",
        plantingDate: "",
        expectedHarvest: "",
        dataConsent: false,
      });
    }
  };

  if (selectedFarmer) {
    if (profileScreen === "edit") {
      return <FarmerEditPage farmer={selectedFarmer} form={editForm} setForm={setEditForm} onBack={onBackFromRoute || (() => onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}`))} onSave={saveFarmerChanges} isSaving={isSaving} />;
    }
    if (profileScreen === "land-block") {
      const block = selectedFarmer.landBlocks.find((item) => item.id === editingBlockId) || null;
      return (
        <LandBlockPage
          key={editingBlockId || "new-land-block"}
          farmer={selectedFarmer}
          block={block}
          onBack={onBackFromRoute || (() => onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}`))}
          onSave={saveBlockChanges}
          onAddBlock={() => {
            setEditingBlockId(null);
            onSubpageChange?.(true);
          }}
          isSaving={isSaving}
        />
      );
    }
    return (
      <FarmerProfilePage
        farmer={selectedFarmer}
        onBack={onBackFromRoute || closeProfile}
        onStartTrack={onStartTrack}
        onEdit={() => {
          onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}/ubah`);
        }}
        onEditBlock={(blockId) => onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}/blok`, { blockId })}
        onAddBlock={() => {
          onNavigate(`/petani/${encodeURIComponent(selectedFarmer.id)}/blok`, { blockId: null });
        }}
      />
    );
  }

  if (showAddForm) {
    return <FarmerRegistrationPage form={form} setForm={setForm} onBack={onBackFromRoute || closeRegistrationForm} onSubmit={handleSubmit} isSaving={isSaving} />;
  }

  return (
    <div className="space-y-4">
      {/* Header gaya `03 · Petani dan Lahan.png` */}
      <div className="pt-0.5 space-y-3">
        <div>
          <h2 className="text-title font-bold tracking-tight text-[#141414] leading-tight">Petani dan Lahan</h2>
          <p className="text-xs text-[#6B6E5C] mt-0.5">{farmers.length} petani terdaftar · cari, daftarkan, atau pilih jalur</p>
        </div>

        {/* Pill search bar putih */}
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-[#374521] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nama, ID, atau nomor HP"
            className="w-full rounded-full border border-[#E4E4D4] bg-white pl-10 pr-4 py-3 text-sm text-[#141414] placeholder:text-[#8E917F] shadow-[0_2px_10px_rgba(55,69,33,0.04)] focus:outline-none focus:ring-2 focus:ring-[#374521]/15 focus:border-[#374521]"
          />
        </div>

        {/* Filter status anggota */}
        <div className="flex items-center gap-1.5">
          {[
            { id: "all", label: "Semua" },
            { id: "aktif", label: "Anggota" },
            { id: "calon", label: "Non-anggota" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${statusFilter === opt.id ? "bg-[#374521] text-white" : "bg-white text-[#374521] border border-[#E2E2D4] hover:bg-[#F4F2D3]/60"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar petani / Empty State gaya `09 · Error dan Kondisi.png` */}
      {filteredFarmers.length === 0 ? (
        <StateFeedback
          variant={farmers.length === 0 ? "error" : "search"}
          title={farmers.length === 0 ? "Data petani belum tersedia" : "Petani tidak ditemukan"}
          description={farmers.length === 0 ? "Belum ada data petani untuk ditampilkan. Daftarkan petani agar jalur jual dan sewa dapat digunakan." : "Cek ejaan, ID, atau nomor HP. Jika belum ada, daftarkan petani baru."}
          primaryLabel="Daftarkan petani"
          onPrimary={() => {
            setForm((prev) => ({ ...prev, name: query.trim() }));
            onNavigate("/petani/baru");
          }}
          secondaryLabel={farmers.length > 0 ? "Hapus pencarian" : undefined}
          onSecondary={
            farmers.length > 0
              ? () => {
                  setQuery("");
                  setStatusFilter("all");
                }
              : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredFarmers.map((farmer) => {
            const firstBlock = farmer.landBlocks[0];
            const isMember = farmer.membershipStatus === "aktif";
            return (
              <button
                key={farmer.id}
                type="button"
                onClick={() => onNavigate(`/petani/${encodeURIComponent(farmer.id)}`)}
                className="w-full bg-white rounded-2xl border border-[#ECECD9] px-3.5 py-3 text-left shadow-[0_2px_10px_rgba(55,69,33,0.04)] hover:border-[#AAA35D] transition cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FarmerAvatar size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#141414] truncate">{farmer.name}</p>
                    <p className="text-[11px] text-[#6B6E5C] truncate mt-0.5">
                      {farmer.id} · {firstBlock?.label?.split(" - ")[0] || farmer.region} · {firstBlock?.commodity?.split(" ")[0] || "Komoditas"}
                    </p>
                  </div>
                </div>

                <span className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${isMember ? "bg-[#E8E7C4] text-[#374521]" : "bg-[#F4F2D3] text-[#95590F]"}`}>{isMember ? "Anggota" : "Non"}</span>
              </button>
            );
          })}

          {/* CTA bawah "+ Daftarkan petani baru" */}
          <button
            type="button"
            onClick={() => onNavigate("/petani/baru")}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3.5 text-sm font-semibold shadow-sm cursor-pointer mt-2"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Daftarkan petani baru</span>
          </button>
        </div>
      )}

      {/* Modal Profil Petani mengikuti panel 2 `03 · Petani dan Lahan.png` */}
      {selectedFarmer && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#F9F9F1] rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-[#E2E2D4] pb-[env(safe-area-inset-bottom)]">
            {/* Header profil dengan tombol kembali bundar */}
            <div className="relative pt-4">
              <button
                type="button"
                onClick={() => setSelectedFarmerId(null)}
                aria-label="Tutup profil"
                className="absolute top-4 left-4 w-9 h-9 rounded-full bg-white shadow-md flex items-center justify-center text-[#374521] cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[#141414]/75 text-white px-3 py-0.5 text-[10px] font-semibold">{selectedFarmer.landBlocks.length} blok lahan</span>
            </div>

            <div className="p-4 space-y-4 -mt-3 bg-[#F9F9F1] rounded-t-3xl relative">
              {/* Header nama + kotak hitung riwayat */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[20px] font-bold text-[#141414] leading-tight truncate">{selectedFarmer.name}</h3>
                  <p className="text-[11px] text-[#6B6E5C] mt-0.5">
                    {selectedFarmer.id} · {selectedFarmer.phone} · {selectedFarmer.region}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F4F2D3] px-3 py-1.5 text-center shrink-0">
                  <p className="text-base font-bold text-[#374521] tabular-nums leading-none">{selectedFarmer.history.length}</p>
                  <p className="text-[9px] text-[#374521]/75 mt-0.5">riwayat</p>
                </div>
              </div>

              {/* Detail Petani 2x2 ikon bundar */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#141414]">Detail petani</h4>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
                      <LeafIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-[10px] text-[#6B6E5C]">Luas lahan</p>
                      <p className="font-bold text-[#141414] tabular-nums">
                        {selectedFarmer.landBlocks
                          .reduce((acc, b) => acc + (Number(b.areaHa) || 0), 0)
                          .toFixed(1)
                          .replace(".", ",")}{" "}
                        ha
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
                      <UsersIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-[10px] text-[#6B6E5C]">Status</p>
                      <p className="font-bold text-[#141414]">{selectedFarmer.membershipStatus === "aktif" ? "Anggota" : "Calon"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
                      <WrenchIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-[10px] text-[#6B6E5C]">Sewa alat</p>
                      <p className="font-bold text-[#141414] tabular-nums">{selectedFarmer.history.filter((h) => h.type === "sewa").length} kali</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#E8E7C4] text-[#374521] flex items-center justify-center shrink-0">
                      <CheckCircleIcon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-[10px] text-[#6B6E5C]">Persetujuan</p>
                      <p className="font-bold text-[#16794A]">{selectedFarmer.dataConsent ? "Ya" : "Belum"}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Tombol aksi cepat Jalur A & Jalur B */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedFarmer.id;
                    setSelectedFarmerId(null);
                    onStartTrack("A", id);
                  }}
                  className="flex-1 rounded-full bg-[#5C7030] hover:bg-[#4A5B25] text-white py-3 text-xs font-semibold cursor-pointer"
                >
                  Buat draf jual panen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedFarmer.id;
                    setSelectedFarmerId(null);
                    onStartTrack("B", id);
                  }}
                  className="rounded-full bg-[#E8E7C4] hover:bg-[#DDDCAB] text-[#374521] px-5 py-3 text-xs font-bold cursor-pointer"
                >
                  Sewa
                </button>
              </div>

              {/* Blok Lahan */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#141414]">Blok Lahan ({selectedFarmer.landBlocks.length})</h4>
                {selectedFarmer.landBlocks.map((block) => {
                  const st = LAND_STATUS_LABEL[block.status] || LAND_STATUS_LABEL.tanam;
                  return (
                    <div key={block.id} className="bg-white rounded-2xl border border-[#ECECD9] p-3 flex items-center justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-bold text-[#141414]">{block.label}</p>
                          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${st.cls}`}>{st.label}</span>
                        </div>
                        <p className="text-[11px] text-[#6B6E5C] mt-0.5">
                          {block.commodity} · {String(block.areaHa).replace(".", ",")} ha · {block.soilType}
                        </p>
                        <p className="text-[10px] text-[#8E917F]">{block.location}</p>
                      </div>
                      <CommodityBadge name={block.commodity} size="sm" />
                    </div>
                  );
                })}
              </div>

              {/* Riwayat Setor & Sewa */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#141414]">Riwayat Setor & Sewa</h4>
                {selectedFarmer.history.length === 0 ? (
                  <p className="text-xs text-[#6B6E5C] bg-white rounded-2xl border border-[#ECECD9] p-3">Belum ada riwayat transaksi.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedFarmer.history.map((h) => (
                      <div key={h.id} className="bg-white rounded-2xl border border-[#ECECD9] px-3.5 py-2.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${h.type === "jual" ? "bg-[#E2F4EA] text-[#16794A]" : "bg-[#F5E6D3] text-[#95590F]"}`}>{h.type === "jual" ? "Jual" : "Sewa"}</span>
                          <p className="text-xs font-semibold text-[#141414] mt-1">{h.summary}</p>
                          <p className="text-[10px] text-[#6B6E5C]">
                            {formatShortDate(h.date)} · {h.status}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#374521] tabular-nums shrink-0">{formatIdrCompact(h.valueIdr)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Daftar Petani Baru mengikuti panel 3 `03 · Petani dan Lahan.png` */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#F9F9F1] rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-[#E2E2D4] pb-[env(safe-area-inset-bottom)]">
            <div className="sticky top-0 bg-[#F9F9F1] border-b border-[#ECECD9] px-4 py-3.5 flex items-center gap-3 z-10">
              <button type="button" onClick={() => setShowAddForm(false)} aria-label="Kembali" className="w-9 h-9 rounded-full bg-white border border-[#E6E6D4] flex items-center justify-center text-[#374521] cursor-pointer">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <div>
                <h3 className="text-subtitle font-bold text-[#141414] leading-tight">Daftar Petani Baru</h3>
                <p className="text-[11px] text-[#6B6E5C]">Identitas, blok lahan awal & persetujuan data</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="flex justify-center py-1">
                <FarmerAvatar size="lg" className="w-16 h-16 ring-4 ring-[#E8E7C4]" />
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                <label className="block text-[11px] text-[#6B6E5C]">Nama lengkap</label>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama petani" className="w-full pt-0.5 text-sm font-medium text-[#141414] focus:outline-none" />
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                <label className="block text-[11px] text-[#6B6E5C]">Nomor HP</label>
                <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="08xx-xxxx-xxxx" className="w-full pt-0.5 text-sm font-medium text-[#141414] focus:outline-none" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                  <label className="block text-[11px] text-[#6B6E5C]">Wilayah</label>
                  <input
                    type="text"
                    required
                    value={form.region}
                    onChange={(e) => setForm({ ...form, region: e.target.value })}
                    placeholder="Desa, kecamatan, kabupaten"
                    className="w-full pt-0.5 text-xs font-medium text-[#141414] focus:outline-none"
                  />
                </div>
                <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                  <label className="block text-[11px] text-[#6B6E5C]">Luas lahan (ha)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={form.areaHa}
                    onChange={(e) => setForm({ ...form, areaHa: e.target.value })}
                    className="w-full pt-0.5 text-xs font-bold text-[#141414] tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                <label className="block text-[11px] text-[#6B6E5C]">Blok lahan awal</label>
                <input
                  type="text"
                  required
                  value={form.blockLabel}
                  onChange={(e) => setForm({ ...form, blockLabel: e.target.value })}
                  placeholder="Kode/nama blok"
                  className="w-full pt-0.5 text-xs font-medium text-[#141414] focus:outline-none"
                />
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 focus-within:border-[#374521]">
                <label className="block text-[11px] text-[#6B6E5C]">Lokasi blok lahan</label>
                <input value={form.blockLocation} onChange={(e) => setForm({ ...form, blockLocation: e.target.value })} className="w-full pt-0.5 text-xs font-medium text-[#141414] focus:outline-none" />
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2 flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] text-[#6B6E5C]">Komoditas utama</label>
                  <input required value={form.commodity} onChange={(e) => setForm({ ...form, commodity: e.target.value })} className="w-full pt-0.5 text-xs font-semibold bg-white text-[#141414] focus:outline-none" />
                </div>
                <CommodityBadge name={form.commodity} size="sm" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block rounded-2xl bg-white px-3.5 py-2 text-[10px] text-[#6B6E5C]">
                  Tanggal tanam
                  <input type="date" value={form.plantingDate} onChange={(e) => setForm({ ...form, plantingDate: e.target.value })} className="mt-1 w-full text-xs text-[#141414]" />
                </label>
                <label className="block rounded-2xl bg-white px-3.5 py-2 text-[10px] text-[#6B6E5C]">
                  Perkiraan panen
                  <input type="date" value={form.expectedHarvest} onChange={(e) => setForm({ ...form, expectedHarvest: e.target.value })} className="mt-1 w-full text-xs text-[#141414]" />
                </label>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#6B6E5C]">Status anggota</p>
                <div className="flex gap-2">
                  {[
                    { id: "aktif", label: "Anggota" },
                    { id: "calon", label: "Non-anggota" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setForm({ ...form, membershipStatus: opt.id })}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${form.membershipStatus === opt.id ? "bg-[#374521] text-white" : "bg-white border border-[#E2E2D4] text-[#374521]"}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-2xl bg-[#E8E7C4]/80 p-3 text-[11px] text-[#374521] cursor-pointer">
                <input type="checkbox" required checked={form.dataConsent} onChange={(e) => setForm({ ...form, dataConsent: e.target.checked })} className="mt-0.5 accent-[#374521]" />
                <span>Petani menyetujui penggunaan datanya untuk layanan koperasi, analisis harga & sewa alat.</span>
              </label>

              <button
                type="submit"
                disabled={isSaving || !form.dataConsent}
                className="w-full rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3.5 text-sm font-semibold disabled:bg-[#D5D7CF] disabled:text-[#666960] cursor-pointer"
              >
                {isSaving ? "Menyimpan..." : "+ Simpan petani"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
