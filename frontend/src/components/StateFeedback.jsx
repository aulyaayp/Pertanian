import { AlertTriangleIcon, CheckCircleIcon, SearchIcon, TrendDownIcon, XCircleIcon } from "./Icons.jsx";

const VARIANT_META = {
  search: {
    bg: "bg-[#F4F2D3]",
    text: "text-[#374521]",
    icon: SearchIcon,
  },
  warning: {
    bg: "bg-[#FFF0DC]",
    text: "text-[#B45309]",
    icon: AlertTriangleIcon,
  },
  price_stale: {
    bg: "bg-[#F4F2D3]",
    text: "text-[#374521]",
    icon: TrendDownIcon,
  },
  error: {
    bg: "bg-[#FDE8E8]",
    text: "text-[#D83333]",
    icon: XCircleIcon,
  },
  success: {
    bg: "bg-[#E2F4EA]",
    text: "text-[#16794A]",
    icon: CheckCircleIcon,
  },
};

/**
 * Komponen kondisi kosong, error, peringatan data basi, dan sukses
 * mengikuti `09 · Error dan Kondisi.png` (ilustrasi sawah bundar + lencana ikon).
 */
export default function StateFeedback({ variant = "search", title, description, primaryLabel, onPrimary, secondaryLabel, onSecondary, compact = false, className = "" }) {
  const meta = VARIANT_META[variant] || VARIANT_META.search;
  const Icon = meta.icon;

  return (
    <div className={`bg-white rounded-3xl border border-[#ECECD9] text-center shadow-[0_2px_10px_rgba(55,69,33,0.04)] ${compact ? "p-5 space-y-3" : "p-6 space-y-4"} ${className}`}>
      <div className={`${compact ? "w-16 h-16" : "w-20 h-20"} rounded-full ${meta.bg} ${meta.text} border border-[#E5E6C8] mx-auto flex items-center justify-center shadow-sm`}>
        <Icon className="w-7 h-7" />
      </div>

      <div className="space-y-1">
        <h3 className={`font-bold text-[#141414] ${compact ? "text-sm" : "text-base"}`}>{title}</h3>
        {description && <p className="text-xs text-[#6B6E5C] leading-relaxed max-w-65 mx-auto">{description}</p>}
      </div>

      {(primaryLabel || secondaryLabel) && (
        <div className="space-y-2 pt-0.5">
          {primaryLabel && onPrimary && (
            <button
              type="button"
              onClick={onPrimary}
              className="min-h-11 w-full rounded-full bg-[#5C7030] hover:bg-[#4A5B25] text-white py-2.5 px-4 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] cursor-pointer"
            >
              {primaryLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="min-h-11 w-full rounded-full bg-white border border-[#E2E2D4] hover:bg-[#F4F2D3]/60 text-[#374521] py-2.5 px-4 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AAA35D] cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
