export default function Skeleton({ className = "", rounded = "rounded-xl", label = "Memuat konten" }) {
  return (
    <div aria-label={label} role="status" className={`animate-pulse bg-[#E8E7C4]/70 ${rounded} ${className}`}>
      <span className="sr-only">{label}</span>
    </div>
  );
}
