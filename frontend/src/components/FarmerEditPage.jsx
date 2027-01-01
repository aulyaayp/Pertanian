import FarmerScreenFooter from "./FarmerScreenFooter.jsx";
import { CheckCircleIcon } from "./Icons.jsx";

function Field({ label, value, onChange, type = "text", readOnly = false }) {
  return (
    <label className="block rounded-2xl bg-white px-3.5 py-2">
      <span className="block text-[10px] text-[#6B6E5C]">{label}</span>
      <input type={type} value={value} onChange={onChange} readOnly={readOnly} className="w-full pt-0.5 text-xs font-medium text-[#141414] focus:outline-none read-only:cursor-default" />
    </label>
  );
}

export default function FarmerEditPage({ farmer, form, setForm, onBack, onSave, isSaving = false }) {
  return (
    <div className="flex min-h-[calc(100dvh-1rem)] flex-col">
      <div className="mb-3 flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Kembali" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#374521]">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <div>
          <h1 className="text-[18px] font-bold leading-tight text-[#374521]">Ubah Data Petani</h1>
          <p className="text-[10px] text-[#6B6E5C]">ID {farmer.id}</p>
        </div>
      </div>

      <form onSubmit={onSave} className="space-y-1.5">
        <Field label="Nama lengkap" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
        <Field label="Nomor HP" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} type="tel" />
        <Field label="Wilayah" value={form.region} onChange={(event) => setForm((current) => ({ ...current, region: event.target.value }))} />
        <label className="block rounded-2xl bg-white px-3.5 py-2">
          <span className="block text-[10px] text-[#6B6E5C]">Status anggota</span>
          <select
            value={form.membershipStatus}
            onChange={(event) => setForm((current) => ({ ...current, membershipStatus: event.target.value }))}
            className="w-full bg-transparent pt-0.5 text-xs font-medium text-[#141414] focus:outline-none"
          >
            <option value="aktif">Anggota</option>
            <option value="calon">Non-anggota</option>
          </select>
        </label>
        <label className="block rounded-2xl bg-white px-3.5 py-2">
          <span className="block text-[10px] text-[#6B6E5C]">Persetujuan penggunaan data</span>
          <select
            value={form.dataConsent ? "yes" : "no"}
            onChange={(event) => setForm((current) => ({ ...current, dataConsent: event.target.value === "yes" }))}
            className="w-full bg-transparent pt-0.5 text-xs font-medium text-[#141414] focus:outline-none"
          >
            <option value="yes">Disetujui</option>
            <option value="no">Belum disetujui</option>
          </select>
        </label>
        <button type="submit" disabled={isSaving} className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#374521] py-3 text-xs font-semibold text-white disabled:opacity-60">
          <CheckCircleIcon className="h-4 w-4" />
          {isSaving ? "Menyimpan..." : "Simpan perubahan"}
        </button>
      </form>
      <FarmerScreenFooter />
    </div>
  );
}
