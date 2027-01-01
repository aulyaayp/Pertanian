/**
 * Wrapper layout mobile-first mengikuti gaya visual TANZORA (`11 · Panduan Desain.png`).
 * Latar aplikasi: #F9F9F1, latar luar desktop: #EAEFD8.
 */
export default function MobileFrame({ children, header, title, subtitle, headerRight, bottomNav, flushBottom = false, outerClassName = "", className = "", contentClassName = "" }) {
  const hasDefaultHeader = !header && (title || subtitle || headerRight);

  return (
    <div className={`min-h-dvh w-full overflow-x-hidden bg-[#ECEFD9] text-[#141414] antialiased ${outerClassName}`}>
      <div className={`w-full max-w-md mx-auto min-h-dvh overflow-x-hidden flex flex-col bg-[#F9F9F1] relative sm:border-x sm:border-[#DDE0C7] sm:shadow-xl sm:shadow-[#374521]/10 ${className}`}>
        {header ? (
          <header className="sticky top-0 z-30 bg-[#EEF0D2]/92 backdrop-blur-md border-b border-[#E3E5C8]/80">{header}</header>
        ) : hasDefaultHeader ? (
          <header className="sticky top-0 z-30 bg-[#EEF0D2]/92 backdrop-blur-md border-b border-[#E3E5C8]/80 px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              {title && <h1 className="text-base font-bold tracking-tight text-[#141414] truncate">{title}</h1>}
              {subtitle && <p className="text-xs text-[#374521]/70 truncate mt-0.5">{subtitle}</p>}
            </div>
            {headerRight && <div className="shrink-0">{headerRight}</div>}
          </header>
        ) : null}

        <main className={`flex-1 w-full bg-[#F9F9F1] px-4 pt-[max(1rem,env(safe-area-inset-top))] ${bottomNav ? "pb-28" : flushBottom ? "pb-0" : "pb-[max(2rem,env(safe-area-inset-bottom))]"} ${contentClassName}`}>{children}</main>

        {bottomNav && (
          <nav
            aria-label="Navigasi utama"
            className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white rounded-t-[26px] border-t border-[#ECECD9] shadow-[0_-8px_28px_rgba(55,69,33,0.09)] pb-[max(env(safe-area-inset-bottom),0.5rem)]"
          >
            {bottomNav}
          </nav>
        )}
      </div>
    </div>
  );
}
