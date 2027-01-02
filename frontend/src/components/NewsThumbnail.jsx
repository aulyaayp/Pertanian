import { useState } from "react";

function getNewsTopic(item) {
  const text = `${item?.title || ""} ${item?.category || ""}`.toLowerCase();
  if (/harga|pasar|rupiah|pangan|ekonomi|ekspor|impor/.test(text)) return "market";
  if (/hujan|cuaca|iklim|kemarau|banjir|kering/.test(text)) return "weather";
  if (/traktor|alsintan|mesin|alat pertanian|mekanisasi/.test(text)) return "equipment";
  if (/hama|penyakit|busuk|wereng|pestisida/.test(text)) return "plant-health";
  if (/berkelanjutan|keberlanjutan|lestari|lingkungan|organik|pangan/.test(text)) return "sustainable";
  return "farm";
}

function TopicIllustration({ topic }) {
  const common = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: 2.5 };

  if (topic === "weather") {
    return (
      <>
        <path d="M22 35h34a11 11 0 0 0 0-22 15 15 0 0 0-28-3 13 13 0 0 0-6 25Z" {...common} />
        <path d="m25 43-3 7m17-7-3 7m17-7-3 7" {...common} />
      </>
    );
  }
  if (topic === "equipment") {
    return (
      <>
        <path d="M13 38h39l-4-12H32l-5-9H17v21Z" {...common} />
        <path d="M27 17v9m-6 12a6 6 0 1 0 12 0m14 0a6 6 0 1 0 12 0M33 26h15" {...common} />
      </>
    );
  }
  if (topic === "market") {
    return (
      <>
        <path d="M14 51V34h10v17m5 0V23h10v28m5 0V13h10v38M10 54h48" {...common} />
        <path d="m14 26 12-9 10 3 15-12" {...common} />
      </>
    );
  }
  if (topic === "plant-health") {
    return (
      <>
        <path d="M34 53V25m0 14C19 39 15 29 15 19c12 0 19 5 19 17Zm0-2c0-14 8-21 21-21 0 12-5 21-21 21Z" {...common} />
        <path d="M25 51h18" {...common} />
      </>
    );
  }
  if (topic === "sustainable") {
    return (
      <>
        <path d="M34 51V29m0 12C18 41 16 30 16 20c12 0 18 5 18 17Zm0-5c0-13 8-20 21-20 0 12-5 20-21 20Z" {...common} />
        <path d="M13 53h42M18 48c7-5 25-5 32 0" {...common} />
      </>
    );
  }
  return (
    <>
      <circle cx="48" cy="15" r="6" fill="currentColor" />
      <path d="M8 48 24 31l9 9 10-13 17 21v7H8v-7Z" {...common} />
      <path d="M18 54V43m11 11V40m12 14V39m11 15V43" {...common} />
    </>
  );
}

export default function NewsThumbnail({ item, className = "" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const topic = getNewsTopic(item);
  const hasImage = typeof item?.thumbnail === "string" && item.thumbnail.trim() && !imageFailed;

  if (hasImage) {
    return <img src={item.thumbnail} alt="" loading="lazy" onError={() => setImageFailed(true)} className={`h-16 w-16 shrink-0 rounded-xl bg-[#E8E7C4] object-cover ${className}`} />;
  }

  const palettes = {
    market: "bg-[#F4E8C8] text-[#85621F]",
    weather: "bg-[#DCEBF1] text-[#39708A]",
    equipment: "bg-[#E8E2D6] text-[#665B43]",
    "plant-health": "bg-[#F0E3D8] text-[#A65A40]",
    sustainable: "bg-[#DDE8D2] text-[#4C713B]",
    farm: "bg-[#E8E7C4] text-[#526044]",
  };

  return (
    <span role="img" aria-label={`Ilustrasi berita: ${item?.title || "pertanian"}`} className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl ${palettes[topic]} ${className}`}>
      <svg viewBox="0 0 68 68" aria-hidden="true" className="h-12 w-12">
        <TopicIllustration topic={topic} />
      </svg>
    </span>
  );
}
