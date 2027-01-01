import { useState } from "react";
import CommodityBadge from "./CommodityBadge.jsx";
import FarmerScreenFooter from "./FarmerScreenFooter.jsx";

const COMMODITIES = ["Padi Gabah Kering Giling", "Biji Kakao Fermentasi", "Cabai Merah Keriting", "Beras Organik Pandan Wangi", "Kopi Arabika", "Jagung Pipil Kering"];

function Field({ label, value, onChange, type = "text", readOnly = false, trailing, required = false, min, step }) {
  return (
    <label className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2">
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] text-[#6B6E5C]">{label}</span>
        <input
          type={type}
          value={value}
          onChange={onChange}
          readOnly={readOnly}
          required={required}
          min={min}
          step={step}
          className="w-full bg-transparent pt-0.5 text-xs font-medium text-[#141414] focus:outline-none read-only:cursor-default"
        />
      </span>
      {trailing}
    </label>
  );
}

export default function LandBlockPage({ farmer, block, onBack, onSave, onAddBlock, isSaving = false }) {
  const [form, setForm] = useState(() => ({
    label: block?.label || `Blok ${String.fromCharCode(65 + farmer.landBlocks.length)}1`,
    location: block?.location || farmer.region || "",
    areaHa: String(block?.areaHa ?? "1.0"),
    commodity: block?.commodity || COMMODITIES[0],
    soilType: block?.soilType || "Latosol",
  }));

  const submit = (event) => {
    event.preventDefault();
    onSave({ ...form, id: block?.id, status: block?.status || "tanam" });
  };

  return (
    <div className="flex min-h-[calc(100dvh-1rem)] flex-col">
      <div className="mb-3 flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Kembali" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#374521]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div>
          <h1 className="text-[18px] font-bold leading-tight text-[#374521]">Blok Lahan</h1>
          <p className="text-[10px] text-[#6B6E5C]">
            Pak {farmer.name} · {block ? "ubah data blok" : "tambah blok lahan"}
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="space-y-1.5">
        <Field label="ID blok" value={block?.id || `BLK-${farmer.id.replace(/\D/g, "") || "001"}-0${farmer.landBlocks.length + 1}`} readOnly onChange={() => {}} />
        <Field label="Lokasi" value={form.location} required onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))} />
        <Field
          label="Luas"
          value={form.areaHa}
          type="number"
          min="0.1"
          step="0.1"
          required
          onChange={(event) => setForm((current) => ({ ...current, areaHa: event.target.value }))}
          trailing={<span className="text-[10px] text-[#6B6E5C]">ha</span>}
        />
        <label className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2">
          <span className="min-w-0 flex-1">
            <span className="block text-[10px] text-[#6B6E5C]">Komoditas</span>
            <select value={form.commodity} onChange={(event) => setForm((current) => ({ ...current, commodity: event.target.value }))} className="w-full bg-transparent pt-0.5 text-xs font-medium text-[#141414] focus:outline-none">
              {COMMODITIES.map((commodity) => (
                <option key={commodity} value={commodity}>
                  {commodity}
                </option>
              ))}
            </select>
          </span>
          <CommodityBadge name={form.commodity} size="sm" />
        </label>
        <button type="submit" disabled={isSaving || !form.location.trim() || Number(form.areaHa) <= 0} className="w-full rounded-full bg-[#374521] py-3 text-xs font-semibold text-white disabled:opacity-60">
          {isSaving ? "Menyimpan..." : "Simpan blok"}
        </button>
        <button type="button" onClick={onAddBlock} className="w-full rounded-full bg-[#E8E7C4] py-3 text-xs font-semibold text-[#374521]">
          + Tambah blok
        </button>
      </form>
      <FarmerScreenFooter />
    </div>
  );
}
