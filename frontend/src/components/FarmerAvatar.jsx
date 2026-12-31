/**
 * Avatar ilustrasi petani bertopi caping dalam lingkaran lembut,
 * mengikuti `03 · Petani dan Lahan.png`.
 */
export default function FarmerAvatar({ size = 'md', className = '' }) {
  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
        ? 'w-14 h-14'
        : 'w-11 h-11';

  return (
    <div
      className={`${sizeClass} rounded-full bg-[#DCE6AA] flex items-end justify-center overflow-hidden shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" className="w-full h-full">
        {/* Bahu / baju */}
        <path d="M10 48 C11 36, 17 31, 24 31 C31 31, 37 36, 38 48 Z" fill="#5C7030" />
        <path d="M18 32 L24 39 L30 32" fill="#E8E7C4" opacity="0.65" />
        {/* Leher & kepala */}
        <rect x="21" y="27" width="6" height="6" rx="2" fill="#C98F63" />
        <circle cx="24" cy="22" r="7" fill="#D49B6E" />
        {/* Mata & senyum */}
        <circle cx="21.5" cy="22.5" r="0.9" fill="#374521" />
        <circle cx="26.5" cy="22.5" r="0.9" fill="#374521" />
        <path d="M21.8 25.5 Q24 27 26.2 25.5" stroke="#8C4A19" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        {/* Topi caping */}
        <path d="M8 19 Q24 1 40 19 Z" fill="#D5A645" />
        <path d="M24 1 Q32 10 40 19 L24 19 Z" fill="#B8872F" opacity="0.65" />
        <ellipse cx="24" cy="19" rx="16" ry="2.6" fill="#C4953A" />
      </svg>
    </div>
  );
}
