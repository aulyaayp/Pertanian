import { HomeIcon, PlusIcon, RouteIcon, TrendUpIcon, UsersIcon } from "./Icons.jsx";

/**
 * Navigasi bawah mengikuti frame utama Figma: Beranda, Petani, aksi cepat,
 * Harga, dan Lainnya.
 */
export default function BottomNav({ activeTab, onChangeTab }) {
  const leftItems = [
    { id: "dashboard", label: "Beranda", icon: HomeIcon },
    { id: "farmers", label: "Petani", icon: UsersIcon },
  ];
  const rightItems = [
    { id: "prices", label: "Harga", icon: TrendUpIcon },
    { id: "more", label: "Lainnya", icon: RouteIcon },
  ];

  const renderItem = (item) => {
    const isActive = activeTab === item.id;
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onChangeTab(item.id)}
        aria-current={isActive ? "page" : undefined}
        className={`relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 text-[10px] transition-colors cursor-pointer ${isActive ? "text-[#374521] font-bold" : "text-[#6A6E5C] font-medium hover:text-[#374521]"}`}
      >
        <span className="relative inline-flex">
          <Icon className="w-[21px] h-[21px]" />
        </span>
        <span className="truncate max-w-full">{item.label}</span>
      </button>
    );
  };

  return (
    <div className="relative grid grid-cols-5 items-end px-2 pt-1 pb-1">
      {leftItems.map(renderItem)}

      {/* Tombol tengah bulat menonjol (+) untuk Jalur A & B */}
      <div className="flex flex-col items-center justify-end -mt-6">
        <button
          type="button"
          onClick={() => onChangeTab("tracks")}
          aria-label="Buat draf Jalur A atau Jalur B"
          aria-current={activeTab === "tracks" ? "page" : undefined}
          className={`w-13 h-13 rounded-full flex items-center justify-center text-white shadow-lg shadow-[#374521]/25 ring-4 ring-white transition active:scale-95 cursor-pointer ${
            activeTab === "tracks" ? "bg-[#374521]" : "bg-[#5C7030] hover:bg-[#4B5C26]"
          }`}
        >
          <PlusIcon className="w-6 h-6" />
        </button>
        <span className={`text-[10px] mt-1 ${activeTab === "tracks" ? "text-[#374521] font-bold" : "text-[#6A6E5C] font-medium"}`}>+</span>
      </div>

      {rightItems.map(renderItem)}
    </div>
  );
}
