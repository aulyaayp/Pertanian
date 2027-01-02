import FarmIllustration from "../components/FarmIllustration.jsx";
import Modal from "../components/Modal.jsx";
import { AlertTriangleIcon, CheckCircleIcon, LockIcon, SearchIcon } from "../components/Icons.jsx";
import { formatIdr } from "../utils/formatters.js";

function WifiIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9a11 11 0 0 1 14 0" />
      <path d="M8 12a6.5 6.5 0 0 1 8 0" />
      <path d="M11 15a2 2 0 0 1 2 0" />
      <path d="m3 3 18 18" />
    </svg>
  );
}

const CONDITIONS = {
  server: { title: "Server sedang bermasalah", description: "Data Anda aman. Coba lagi beberapa saat. Kode: 500", Icon: AlertTriangleIcon, primaryLabel: "Coba lagi", secondaryLabel: "Ke beranda" },
  offline: { title: "Tidak ada koneksi internet", description: "Periksa jaringan Anda. Perubahan belum tersimpan ke server.", Icon: WifiIcon, primaryLabel: "Coba lagi", secondaryLabel: "Kembali" },
  notFound: { title: "Halaman tidak ditemukan", description: "Tautan salah atau data sudah dipindahkan. Kode: 404", Icon: SearchIcon, primaryLabel: "Ke beranda", secondaryLabel: "Kembali" },
  forbidden: { title: "Anda tidak punya akses", description: "Menu ini khusus Admin. Kode: 403", Icon: LockIcon, primaryLabel: "Ke beranda" },
  empty: { title: "Petani tidak ditemukan", description: "Cek ejaan, ID, atau nomor HP. Jika belum ada, daftarkan.", Icon: SearchIcon, primaryLabel: "Daftarkan petani", secondaryLabel: "Hapus pencarian" },
  expired: { title: "Sesi Anda berakhir", description: "Demi keamanan, silakan masuk kembali.", Icon: AlertTriangleIcon, primaryLabel: "Masuk lagi" },
  market: { title: "Harga terbaru gagal diambil", description: "Menampilkan data terakhir. Periksa sebelum dipakai.", Icon: AlertTriangleIcon, primaryLabel: "Input harga manual", secondaryLabel: "Coba lagi" },
  success: { title: "Rencana berhasil dikunci", description: "Keputusan tercatat di audit log. Periksa pesan sebelum dikirim.", Icon: CheckCircleIcon, primaryLabel: "Lihat draf pesan", secondaryLabel: "Ke beranda" },
};

export function ConditionPage({ kind, requestedRoute, onNavigate, onBack, onRetry }) {
  const condition = CONDITIONS[kind] || CONDITIONS.notFound;
  const Icon = condition.Icon;
  const primaryAction = () => {
    if (kind === "server" || kind === "offline") return onBack();
    if (kind === "market") return onNavigate("/harga/input");
    if (kind === "empty") return onNavigate("/petani/baru");
    if (kind === "expired") return onNavigate("/login", { replace: true });
    if (kind === "success") {
      if (requestedRoute?.track === "B") return onNavigate("/sewa/draf", requestedRoute?.draftId ? { initialDraftId: requestedRoute.draftId } : {});
      return onNavigate("/jual/draf-pesan", requestedRoute?.draftId ? { initialDraftId: requestedRoute.draftId } : {});
    }
    return onNavigate("/");
  };
  const secondaryAction = () => {
    if (kind === "success") return onNavigate("/");
    if (kind === "market") return onRetry();
    if (kind === "empty") return onNavigate("/petani");
    if (kind === "server") return onNavigate("/");
    return onBack();
  };

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-2rem)] w-full max-w-md flex-col items-center px-5 pb-8 pt-10 text-center">
      <FarmIllustration variant="hero" className="mt-3 h-60 w-full max-w-75 rounded-3xl object-cover" />
      <span className={`-mt-8 flex h-18 w-18 items-center justify-center rounded-full border-4 border-[#F9F9F1] ${kind === "success" ? "bg-[#AAA35D]" : "bg-[#F4F2D3]"} text-[#374521]`}>
        <Icon className="h-9 w-9" />
      </span>
      <h1 className="mt-7 text-[19px] font-semibold leading-6 text-[#1C2B1D]">{condition.title}</h1>
      <p className="mt-3 max-w-75 text-xs leading-relaxed text-[#6B7565]">{kind === "notFound" && requestedRoute ? `${condition.description} · ${requestedRoute}` : condition.description}</p>
      <div className="mt-auto w-full space-y-3 pt-10">
        <button type="button" onClick={primaryAction} className="min-h-13 w-full rounded-full bg-[#5C7030] px-4 py-3 text-[13px] font-semibold text-white">
          {condition.primaryLabel}
        </button>
        {condition.secondaryLabel && (
          <button type="button" onClick={secondaryAction} className="min-h-13 w-full rounded-full border border-[#E2E2D4] bg-white px-4 py-3 text-[13px] font-semibold text-[#374521]">
            {condition.secondaryLabel}
          </button>
        )}
      </div>
    </main>
  );
}

export function ValidationStatePage({ onBack, onNavigate }) {
  const fields = [
    ["Nama lengkap", "—", "Nama wajib diisi"],
    ["Nomor HP", "0812", "Nomor HP belum lengkap"],
    ["Berat bersih", "-5 kg", "Angka harus lebih dari 0"],
    ["Persetujuan data", "Belum dicentang", "Wajib disetujui petani"],
  ];
  return (
    <div className="space-y-4 pb-8">
      <header className="flex items-center gap-3 pt-1">
        <button type="button" onClick={onBack} aria-label="Kembali" className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl text-[#374521]">
          ‹
        </button>
        <h1 className="text-[17px] font-bold text-[#374521]">Daftar Petani Baru</h1>
      </header>
      {fields.map(([label, value, error]) => (
        <div key={label}>
          <div className="rounded-[14px] border border-[#D83333] bg-white px-3.5 py-2.5 shadow-card">
            <p className="text-[10px] text-[#6B7565]">{label}</p>
            <p className="mt-1 text-[13px] font-medium text-[#1C2B1D]">{value}</p>
          </div>
          <p className="mt-1 px-1 text-[11px] text-[#D83333]">⚠ {error}</p>
        </div>
      ))}
      <button type="button" disabled className="min-h-13 w-full rounded-full bg-[#B9C2AE] text-[13px] font-semibold text-white">
        Simpan petani
      </button>
      <button type="button" onClick={() => onNavigate("/petani/baru")} className="w-full text-xs font-semibold text-[#374521]">
        Kembali ke formulir
      </button>
    </div>
  );
}

export function LoadingStatePage({ onNavigate }) {
  return (
    <div className="space-y-5 pb-8 pt-5" aria-label="Memuat data" role="status">
      <div className="h-5.5 w-45 animate-pulse rounded-lg bg-[#E3E9D5]" />
      <div className="h-12 animate-pulse rounded-[14px] bg-[#E3E9D5]" />
      <div className="h-30 animate-pulse rounded-[18px] bg-[#E3E9D5]" />
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex h-18 animate-pulse items-center gap-3 rounded-[18px] bg-white p-3.5 shadow-card">
            <span className="h-12 w-12 rounded-full bg-[#E3E9D5]" />
            <span className="space-y-2">
              <span className="block h-3 w-45 rounded-md bg-[#E3E9D5]" />
              <span className="block h-2.5 w-30 rounded-md bg-[#E3E9D5]" />
            </span>
          </div>
        ))}
      </div>
      <p className="text-center text-xs font-medium text-[#6B7565]">Memuat data…</p>
      <nav aria-label="Pindah saat data dimuat" className="grid grid-cols-2 gap-2">
        {[
          ["Beranda", "/"],
          ["Petani", "/petani"],
          ["Harga", "/harga"],
          ["Lainnya", "/lainnya"],
        ].map(([label, route]) => (
          <button key={route} type="button" onClick={() => onNavigate(route)} className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#374521]">
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

export function ConfirmationConditionModal({ draft, onClose, onConfirm }) {
  const isRental = draft?.track === "B";
  return (
    <Modal
      title={isRental ? "Setujui dan kunci jadwal sewa?" : "Setujui dan kunci rencana?"}
      description={
        isRental
          ? `Jadwal ${draft?.inputs?.durationDays || 1} hari untuk ${draft?.title || "sewa alat"} akan dikunci.`
          : `Penawaran ${draft?.inputs?.commodity || "panen"} ${draft?.inputs?.netWeightKg || ""} kg akan dikunci. Perubahan setelahnya dibuat sebagai versi baru.`
      }
      confirmLabel={isRental ? "Ya, setujui sewa" : "Ya, kunci"}
      cancelLabel={isRental ? "Kembali ke draf sewa" : "Batal"}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      <div className="rounded-2xl bg-[#F4F2D3] p-3 text-xs leading-relaxed text-[#374521]">
        <p className="font-bold">{draft?.title || "Contoh rencana"}</p>
        {isRental ? (
          <p className="mt-1">
            Total sewa: {formatIdr(draft?.calculation?.totalCostIdr || 0)} · DP {formatIdr(draft?.calculation?.downPaymentIdr || 0)}
          </p>
        ) : (
          <p className="mt-1">Harga penawaran: {formatIdr(draft?.calculation?.targetPricePerKg || 0)}/kg</p>
        )}
      </div>
    </Modal>
  );
}
