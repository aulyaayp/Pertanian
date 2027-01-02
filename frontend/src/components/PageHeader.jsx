export default function PageHeader({ title, subtitle, onBack, backLabel = "Kembali", actions, className = "" }) {
  return (
    <header className={`flex min-w-0 items-center gap-3 ${className}`}>
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#374521] transition hover:bg-[#F4F2D3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E6D4] bg-white shadow-sm">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </span>
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-bold leading-tight text-[#374521]">{title}</h1>
        {subtitle && <p className="mt-0.5 truncate text-xs leading-4 text-[#6B7565]">{subtitle}</p>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </header>
  );
}
