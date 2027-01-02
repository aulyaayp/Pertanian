import { useState } from "react";
import CommodityBadge from "./CommodityBadge.jsx";
import FarmerScreenFooter from "./FarmerScreenFooter.jsx";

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
    label: block?.label || "",
    location: block?.location || "",
    areaHa: block ? String(block.areaHa) : "",
    commodity: block?.commodity || "",
    plantedAt: block?.plantedAt || "",
    expectedHarvestAt: block?.expectedHarvestAt || "",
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
        {block && <p className="rounded-2xl bg-[#FFF1E2] p-3 text-[11px] text-[#8A4B08]">Edit blok belum tersedia: backend belum menyediakan endpoint update blok lahan. Data tidak dapat disimpan sebagai perubahan.</p>}
        <Field label="Kode/nama blok" value={form.label} required={!block} readOnly={Boolean(block)} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} />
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
            <input
              required={!block}
              readOnly={Boolean(block)}
              value={form.commodity}
              onChange={(event) => setForm((current) => ({ ...current, commodity: event.target.value }))}
              className="w-full bg-transparent pt-0.5 text-xs font-medium text-[#141414] focus:outline-none"
            />
          </span>
          <CommodityBadge name={form.commodity} size="sm" />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Tanggal tanam" type="date" value={form.plantedAt} readOnly={Boolean(block)} onChange={(event) => setForm((current) => ({ ...current, plantedAt: event.target.value }))} />
          <Field label="Perkiraan panen" type="date" value={form.expectedHarvestAt} readOnly={Boolean(block)} onChange={(event) => setForm((current) => ({ ...current, expectedHarvestAt: event.target.value }))} />
        </div>
        <button
          type="submit"
          disabled={isSaving || Boolean(block) || !form.label.trim() || !form.commodity.trim() || !form.location.trim() || Number(form.areaHa) <= 0}
          className="w-full rounded-full bg-[#374521] py-3 text-xs font-semibold text-white disabled:opacity-60"
        >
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
