/**
 * Ikon ilustrasi komoditas dan alat sewa pada kotak pastel membulat,
 * sesuai `11 · Panduan Desain.png` (Komoditas dan Alat Sewa).
 */
export default function CommodityBadge({
  name = '',
  track,
  size = 'md',
  className = '',
}) {
  const key = String(name).toLowerCase();
  const isEquipment =
    track === 'B' ||
    key.includes('traktor') ||
    key.includes('harvester') ||
    key.includes('transplanter') ||
    key.includes('dryer') ||
    key.includes('pengering') ||
    key.includes('panen') ||
    key.includes('alat');

  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl p-1.5'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl p-2'
        : 'w-11 h-11 rounded-2xl p-1.5';

  const bgClass = isEquipment ? 'bg-[#F5ED6E]' : 'bg-[#DCEEA2]';

  let icon = null;

  if (key.includes('cabai')) {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <path d="M18 7 C20 4, 24 4, 25 6" stroke="#4D6821" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M17 9 C24 9, 28 18, 22 28 C18 33, 12 31, 14 25 C17 19, 12 14, 17 9 Z" fill="#D83333" />
        <path d="M18 12 C21 15, 22 20, 19 26" stroke="#F47171" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  } else if (key.includes('padi') || key.includes('beras') || key.includes('gabah')) {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <path d="M18 31 V12" stroke="#7A8A2A" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M18 26 Q11 21 9 12" stroke="#7A8A2A" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M18 26 Q25 21 27 12" stroke="#7A8A2A" strokeWidth="2" fill="none" strokeLinecap="round" />
        <g fill="#E5B928">
          <ellipse cx="18" cy="10" rx="2.6" ry="4" />
          <ellipse cx="14" cy="14" rx="2.5" ry="3.5" transform="rotate(-25 14 14)" />
          <ellipse cx="22" cy="14" rx="2.5" ry="3.5" transform="rotate(25 22 14)" />
          <ellipse cx="10" cy="12" rx="2.2" ry="3.2" transform="rotate(-35 10 12)" />
          <ellipse cx="26" cy="12" rx="2.2" ry="3.2" transform="rotate(35 26 12)" />
        </g>
      </svg>
    );
  } else if (key.includes('kakao') || key.includes('kopi')) {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <path d="M18 6 C27 6, 30 15, 27 23 C24 30, 18 31, 18 31 C18 31, 12 30, 9 23 C6 15, 9 6, 18 6 Z" fill="#8C4A19" />
        <path d="M18 8 V29" stroke="#C68B49" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M13 11 Q11 19 14 27" stroke="#5E2F0E" strokeWidth="1.3" fill="none" opacity="0.65" />
        <path d="M23 11 Q25 19 22 27" stroke="#5E2F0E" strokeWidth="1.3" fill="none" opacity="0.65" />
      </svg>
    );
  } else if (key.includes('jagung')) {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <ellipse cx="18" cy="16" rx="6.5" ry="11" fill="#E5B928" />
        <path d="M18 29 C11 27, 8 21, 9 14 C12 18, 15 23, 18 29 Z" fill="#5C7030" />
        <path d="M18 29 C25 27, 28 21, 27 14 C24 18, 21 23, 18 29 Z" fill="#6D843B" />
      </svg>
    );
  } else if (key.includes('dryer') || key.includes('pengering')) {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <rect x="9" y="8" width="18" height="21" rx="4" fill="#6A7665" />
        <rect x="12" y="12" width="12" height="10" rx="2" fill="#E8E7C4" />
        <path d="M15 17 C15 15, 17 15, 17 17 C17 19, 15 19, 15 17 Z" fill="#D83333" />
        <path d="M19 17 C19 15, 21 15, 21 17 C21 19, 19 19, 19 17 Z" fill="#D83333" />
        <rect x="12" y="29" width="3" height="3" rx="1" fill="#374521" />
        <rect x="21" y="29" width="3" height="3" rx="1" fill="#374521" />
      </svg>
    );
  } else if (isEquipment) {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <rect x="16" y="9" width="11" height="10" rx="2" fill="#5C7030" />
        <rect x="10" y="15" width="18" height="8" rx="2" fill="#374521" />
        <rect x="11" y="10" width="2.5" height="6" rx="1" fill="#2A2C2F" />
        <circle cx="13" cy="24" r="5" fill="#2A2C2F" />
        <circle cx="13" cy="24" r="2.2" fill="#E8E7C4" />
        <circle cx="25" cy="23" r="6" fill="#2A2C2F" />
        <circle cx="25" cy="23" r="2.6" fill="#E8E7C4" />
      </svg>
    );
  } else {
    icon = (
      <svg viewBox="0 0 36 36" className="w-full h-full" aria-hidden="true">
        <circle cx="18" cy="19" r="9.5" fill="#D83333" />
        <path d="M18 10 C15 7, 13 8, 12 10 M18 10 C21 7, 23 8, 24 10" stroke="#4D6821" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <div
      className={`${sizeClass} ${bgClass} flex items-center justify-center shrink-0 ${className}`}
    >
      {icon}
    </div>
  );
}
