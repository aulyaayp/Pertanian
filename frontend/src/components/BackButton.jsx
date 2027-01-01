export default function BackButton({ onClick, label = "Kembali" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="h-11 w-11 shrink-0 rounded-full border border-[#E6E6D4] bg-white flex items-center justify-center text-[#374521] shadow-sm transition hover:bg-[#F4F2D3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#AAA35D] cursor-pointer"
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 18-6-6 6-6" />
      </svg>
    </button>
  );
}
