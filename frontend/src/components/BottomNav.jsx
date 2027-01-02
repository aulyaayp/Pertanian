import { GridIcon, HomeIcon, PlusIcon, TrendUpIcon, UsersIcon } from "./Icons.jsx";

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
    { id: "more", label: "Lainnya", icon: GridIcon },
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
        className={`relative flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#AAA35D] cursor-pointer ${isActive ? "bg-[#F4F2D3]/70 text-[#374521] font-bold" : "text-[#6A6E5C] font-medium hover:bg-[#F9F9F1] hover:text-[#374521]"}`}
      >
        <span className="relative inline-flex">
          <Icon className="h-5.25 w-5.25" />
        </span>
        <span className="truncate max-w-full">{item.label}</span>
      </button>
    );
  };

  return (
    <div className="relative grid min-h-16 grid-cols-5 items-end gap-0.5 px-1 pt-1 pb-1">
      {leftItems.map(renderItem)}

      {/* Tombol tengah bulat menonjol (+) untuk Jalur A & B */}
      <div className="flex min-h-11 flex-col items-center justify-end -mt-6">
        <button
          type="button"
          onClick={() => onChangeTab("farmer-create")}
          aria-label="Daftarkan petani baru"
          aria-current={activeTab === "farmer-create" ? "page" : undefined}
          className={`h-13 w-13 rounded-full flex items-center justify-center text-white shadow-lg shadow-[#374521]/25 ring-4 ring-white transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#AAA35D] cursor-pointer ${
            activeTab === "farmer-create" ? "bg-[#374521]" : "bg-[#5C7030] hover:bg-[#4B5C26]"
          }`}
        >
          <PlusIcon className="w-6 h-6" />
        </button>
        <span aria-hidden="true" className={`text-[10px] mt-1 ${activeTab === "farmer-create" ? "text-[#374521] font-bold" : "text-[#6A6E5C] font-medium"}`}>
          +
        </span>
      </div>

      {rightItems.map(renderItem)}
    </div>
  );
}
