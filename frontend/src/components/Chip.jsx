export default function Chip({ selected = false, onClick, className = "", children, ...props }) {
  return (
    <button
      {...props}
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] disabled:cursor-not-allowed disabled:opacity-60 ${selected ? "border-[#374521] bg-[#374521] text-white" : "border-[#ECECD9] bg-white text-[#374521] hover:bg-[#F4F2D3]"} ${className}`}
    >
      {children}
    </button>
  );
}
