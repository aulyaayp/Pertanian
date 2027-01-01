import { useState } from "react";
import { CloseIcon } from "./Icons.jsx";

const ALERT_META = {
  info: { className: "border-[#1D5FC4] bg-[#E8F0FD] text-[#1D5FC4]", iconBg: "bg-[#1D5FC4]", mark: "i" },
  positive: { className: "border-[#16794A] bg-[#E7F6EC] text-[#16794A]", iconBg: "bg-[#16794A]", mark: "✓" },
  warning: { className: "border-[#B45309] bg-[#FFF1E2] text-[#B45309]", iconBg: "bg-[#B45309]", mark: "!" },
  error: { className: "border-[#D83333] bg-[#FDECEC] text-[#D83333]", iconBg: "bg-[#D83333]", mark: "×" },
};

export default function Alert({ tone = "info", title, message, dismissible = false, onDismiss, className = "" }) {
  const [dismissed, setDismissed] = useState(false);
  const meta = ALERT_META[tone] || ALERT_META.info;
  if (dismissed) return null;

  const close = () => {
    setDismissed(true);
    onDismiss?.();
  };

  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex min-h-[66px] items-center gap-3 rounded-lg border px-3.5 py-3 ${meta.className} ${className}`}>
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${meta.iconBg}`} aria-hidden="true">
        {meta.mark}
      </span>
      <div className="min-w-0 flex-1">
        {title && <p className="text-sm font-semibold">{title}</p>}
        {message && <p className="text-xs leading-relaxed text-[#141414]">{message}</p>}
      </div>
      {dismissible && (
        <button
          type="button"
          onClick={close}
          aria-label="Tutup pesan"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
