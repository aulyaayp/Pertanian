import logoAsset from "../assets/logo.png";

/**
 * Logo TANZORA ("Tani Zona Rakyat Nusantara") sesuai `11 · Panduan Desain.png`.
 * Warna: Hijau tua #374521, Hijau sage #AAA35D.
 */
export default function TanzoraLogo({ size = "md", showSubtitle = false, className = "" }) {
  const dimensions = size === "splash" ? { width: 355, subClass: "text-[10px]" } : size === "lg" ? { width: 196, subClass: "text-[10px]" } : size === "sm" ? { width: 108, subClass: "text-[8px]" } : { width: 140, subClass: "text-[9px]" };

  return (
    <div className={`inline-flex flex-col items-start select-none ${className}`}>
      <img src={logoAsset} alt="Tanzora" className="block h-auto max-w-full object-contain" style={{ width: dimensions.width }} />
      {showSubtitle && <span className={`font-medium text-[#374521]/80 tracking-wide pl-1 mt-1 ${dimensions.subClass}`}>Tani Zona Rakyat Nusantara</span>}
    </div>
  );
}
