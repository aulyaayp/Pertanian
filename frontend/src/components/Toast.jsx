import { useState } from "react";
import { CloseIcon } from "./Icons.jsx";

const TOAST_META = {
  positive: { title: "Berhasil", className: "bg-[#16794A]", glyph: "✓" },
  error: { title: "Gagal", className: "bg-[#D83333]", glyph: "×" },
  neutral: { title: "Informasi", className: "bg-[#141414]", glyph: "i" },
};

export default function Toast({ message, title, tone = "positive", onClose, className = "" }) {
  const normalizedTone = tone === "success" ? "positive" : tone === "danger" ? "error" : tone;
  const meta = TOAST_META[normalizedTone] || TOAST_META.positive;
  const [dismissed, setDismissed] = useState(false);
  if (!message || dismissed) return null;

  const handleClose = () => {
    setDismissed(true);
    onClose?.();
  };

  return (
    <div
      role={normalizedTone === "error" ? "alert" : "status"}
      aria-live={normalizedTone === "error" ? "assertive" : "polite"}
      className={`flex min-h-16.5 items-center gap-3 rounded-lg px-3.5 py-3 text-white shadow-lg ${meta.className} ${className}`}
    >
      <span
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold ${normalizedTone === "error" ? "text-[#D83333]" : normalizedTone === "neutral" ? "text-[#141414]" : "text-[#16794A]"}`}
        aria-hidden="true"
      >
        {meta.glyph}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title || meta.title}</p>
        <p className="text-xs leading-relaxed">{message}</p>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Tutup notifikasi"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
