import CommodityBadge from "./CommodityBadge.jsx";
import FarmerAvatar from "./FarmerAvatar.jsx";

export default function FarmerRegistrationPage({ form, setForm, onBack, onSubmit, isSaving }) {
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <div className="flex flex-col">
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Kembali ke daftar petani" className="w-10 h-10 rounded-full bg-white border border-[#E6E6D4] flex items-center justify-center text-[#374521] shadow-sm cursor-pointer">
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div>
          <h1 className="text-[20px] font-bold tracking-tight text-[#374521]">Daftar Petani Baru</h1>
          <p className="text-[11px] text-[#6B6E5C]">Identitas, blok lahan awal & persetujuan data</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        <div className="flex justify-center py-1">
          <FarmerAvatar size="lg" className="w-20 h-20 ring-4 ring-[#E8E7C4]" />
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
          <label htmlFor="farmer-name" className="block text-[10px] text-[#6B6E5C]">
            Nama lengkap
          </label>
          <input
            id="farmer-name"
            type="text"
            required
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="Nama petani"
            className="w-full pt-1 text-sm font-medium text-[#141414] placeholder:text-[#8E917F] focus:outline-none"
          />
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
          <label htmlFor="farmer-phone" className="block text-[10px] text-[#6B6E5C]">
            Nomor HP
          </label>
          <input
            id="farmer-phone"
            type="tel"
            required
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
            placeholder="08xx-xxxx-xxxx"
            className="w-full pt-1 text-sm font-medium text-[#141414] placeholder:text-[#8E917F] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
            <label htmlFor="farmer-region" className="block text-[10px] text-[#6B6E5C]">
              Wilayah
            </label>
            <input
              id="farmer-region"
              type="text"
              required
              value={form.region}
              onChange={(event) => update("region", event.target.value)}
              placeholder="Pilih wilayah"
              className="w-full pt-1 text-xs font-medium text-[#141414] placeholder:text-[#8E917F] focus:outline-none"
            />
          </div>
          <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
            <label htmlFor="farmer-area" className="block text-[10px] text-[#6B6E5C]">
              Luas lahan (ha)
            </label>
            <input
              id="farmer-area"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={form.areaHa}
              onChange={(event) => update("areaHa", event.target.value)}
              className="w-full pt-1 text-xs font-bold text-[#141414] tabular-nums focus:outline-none"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
          <label htmlFor="farmer-block" className="block text-[10px] text-[#6B6E5C]">
            Blok lahan awal
          </label>
          <input
            id="farmer-block"
            type="text"
            required
            value={form.blockLabel}
            onChange={(event) => update("blockLabel", event.target.value)}
            placeholder="Blok E1 - Sawah Tengah"
            className="w-full pt-1 text-sm font-medium text-[#141414] placeholder:text-[#8E917F] focus:outline-none"
          />
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <label htmlFor="farmer-commodity" className="block text-[10px] text-[#6B6E5C]">
              Komoditas utama
            </label>
            <input id="farmer-commodity" required value={form.commodity} onChange={(event) => update("commodity", event.target.value)} className="w-full pt-1 text-xs font-semibold bg-white text-[#141414] focus:outline-none" />
          </div>
          <CommodityBadge name={form.commodity} size="sm" />
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E2D4] px-3.5 py-2.5">
          <label htmlFor="farmer-block-location" className="block text-[10px] text-[#6B6E5C]">
            Lokasi blok lahan
          </label>
          <input id="farmer-block-location" type="text" value={form.blockLocation} onChange={(event) => update("blockLocation", event.target.value)} className="w-full pt-1 text-xs font-medium text-[#141414] focus:outline-none" />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block rounded-2xl border border-[#E2E2D4] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
            Tanggal tanam
            <input type="date" value={form.plantingDate} onChange={(event) => update("plantingDate", event.target.value)} className="mt-1 w-full text-xs text-[#141414]" />
          </label>
          <label className="block rounded-2xl border border-[#E2E2D4] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
            Perkiraan panen
            <input type="date" value={form.expectedHarvest} onChange={(event) => update("expectedHarvest", event.target.value)} className="mt-1 w-full text-xs text-[#141414]" />
          </label>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-[10px] font-semibold text-[#6B6E5C]">Status anggota</legend>
          <div className="flex gap-2">
            {[
              { id: "aktif", label: "Anggota" },
              { id: "calon", label: "Non-anggota" },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => update("membershipStatus", option.id)}
                className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${form.membershipStatus === option.id ? "bg-[#374521] text-white" : "bg-white border border-[#E2E2D4] text-[#374521]"}`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-4">
          <label className="flex items-start gap-2.5 rounded-2xl bg-[#E8E7C4]/80 p-3 text-[11px] leading-relaxed text-[#374521] cursor-pointer">
            <input type="checkbox" required checked={form.dataConsent} onChange={(event) => update("dataConsent", event.target.checked)} className="mt-0.5 accent-[#374521]" />
            <span>Petani menyetujui penggunaan datanya untuk layanan koperasi, analisis harga & sewa alat.</span>
          </label>
          <button type="submit" disabled={isSaving || !form.dataConsent} className="w-full rounded-full bg-[#374521] hover:bg-[#2B3719] text-white py-3.5 text-sm font-semibold disabled:bg-[#D5D7CF] disabled:text-[#666960] cursor-pointer">
            {isSaving ? "Menyimpan..." : "+ Simpan petani"}
          </button>
        </div>
      </form>
    </div>
  );
}
