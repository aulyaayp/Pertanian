import { useEffect, useId, useRef } from "react";
import { CloseIcon } from "./Icons.jsx";

export default function Modal({ open = true, title, description, children, onClose, onConfirm, confirmLabel = "Simpan", cancelLabel = "Batal", showActions = true, className = "", closeOnBackdrop = false }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-70 flex items-end justify-center bg-[#141414]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={`flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border border-[#E2E2D4] bg-[#F9F9F1] shadow-2xl outline-none sm:rounded-[28px] ${className}`}
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-[#ECECD9] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-bold leading-tight text-[#374521]">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-[#6B7565]">
                {description}
              </p>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#374521] transition hover:bg-[#F4F2D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D]"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          )}
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
        {showActions && (
          <footer className="flex shrink-0 gap-2 border-t border-[#ECECD9] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 flex-1 rounded-full border border-[#C9D1BC] bg-white px-4 py-2.5 text-sm font-semibold text-[#374521] transition hover:bg-[#F4F2D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D]"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={!onConfirm}
              className="min-h-11 flex-1 rounded-full bg-[#374521] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2B3719] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {confirmLabel}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
