const STATUS_META = {
  Menunggu: { className: "bg-[#FFF0DC] text-[#8A3F00]", marker: "◷" },
  Terkunci: { className: "bg-[#E2F4EA] text-[#105E39]", marker: "▣" },
  Ditolak: { className: "bg-[#FDE8E8] text-[#A91E1E]", marker: "×" },
  Draf: { className: "bg-[#E8F0FE] text-[#174C9C]", marker: "✎" },
  Cocok: { className: "bg-[#DDF8E9] text-[#145C39]", marker: "✓" },
  Kurang: { className: "bg-[#F4F2D3] text-[#5A4A00]", marker: "−" },
  Baru: { className: "bg-[#DDF8E9] text-[#145C39]", marker: "✦" },
  Basi: { className: "bg-[#FFF0DC] text-[#8A3F00]", marker: "!" },
  "Belum lunas": { className: "bg-[#FDE8E8] text-[#A91E1E]", marker: "○" },
  "Uang muka": { className: "bg-[#E8F0FE] text-[#174C9C]", marker: "◒" },
};

export default function StatusBadge({ status, className = "" }) {
  const meta = STATUS_META[status] || STATUS_META.Draf;

  return (
    <span className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-4 ${meta.className} ${className}`}>
      <span aria-hidden="true" className="font-bold">
        {meta.marker}
      </span>
      {status}
    </span>
  );
}
