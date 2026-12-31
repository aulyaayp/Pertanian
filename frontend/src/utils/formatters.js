const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const idrDecimalFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat('id-ID');

export function formatIdr(value, { allowDecimal = false } = {}) {
  const numeric = Number(value) || 0;
  return allowDecimal
    ? idrDecimalFormatter.format(numeric)
    : idrFormatter.format(numeric);
}

export function formatIdrCompact(value) {
  const numeric = Number(value) || 0;
  const sign = numeric < 0 ? '-' : '';
  const abs = Math.abs(numeric);
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  return idrFormatter.format(numeric);
}

export function formatKg(value) {
  return `${numberFormatter.format(Number(value) || 0)} kg`;
}

export function formatPercent(value, { signed = false } = {}) {
  const numeric = Number(value) || 0;
  const prefix = signed && numeric > 0 ? '+' : '';
  return `${prefix}${numeric.toFixed(1).replace('.', ',')}%`;
}

export function formatShortDate(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString.length === 10 ? `${isoString}T00:00:00` : isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTimeWib(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return (
    new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date) + ' WIB'
  );
}

export function formatDateTimeWib(isoString) {
  if (!isoString) return '-';
  return `${formatShortDate(isoString)} · ${formatTimeWib(isoString)}`;
}

/**
 * Warna status pill mengikuti `11 · Panduan Desain.png`:
 * Menunggu (#B45309), Terkunci (#16794A), Ditolak (#D83333), Draf (#1D5FC4).
 */
export const DRAFT_STATUS_META = {
  pending_approval: {
    label: 'Menunggu',
    badgeClass: 'bg-[#FFF0DC] text-[#B45309]',
    dotClass: 'bg-[#B45309]',
    accentBorder: 'border-l-[#AAA35D]',
  },
  approved: {
    label: 'Disetujui & Terkunci',
    shortLabel: 'Terkunci',
    badgeClass: 'bg-[#E2F4EA] text-[#16794A]',
    dotClass: 'bg-[#16794A]',
    accentBorder: 'border-l-[#16794A]',
  },
  rejected: {
    label: 'Ditolak',
    shortLabel: 'Ditolak',
    badgeClass: 'bg-[#FDE8E8] text-[#D83333]',
    dotClass: 'bg-[#D83333]',
    accentBorder: 'border-l-[#D83333]',
  },
};

export const LAND_STATUS_LABEL = {
  masa_panen: { label: 'Masa Panen', cls: 'bg-[#FFF0DC] text-[#B45309]' },
  pasca_panen: { label: 'Pasca Panen', cls: 'bg-[#E8F0FE] text-[#1D5FC4]' },
  tanam: { label: 'Masa Tanam', cls: 'bg-[#E2F4EA] text-[#16794A]' },
  persiapan_lahan: { label: 'Persiapan Lahan', cls: 'bg-[#E8E7C4] text-[#374521]' },
};

export const AUDIT_ACTION_META = {
  setujui_dan_kunci: { label: 'Setujui & Kunci', cls: 'bg-[#E2F4EA] text-[#16794A]' },
  tolak_draf: { label: 'Tolak Draf', cls: 'bg-[#FDE8E8] text-[#D83333]' },
  ubah_hitung_ulang: { label: 'Revisi & Hitung Ulang', cls: 'bg-[#E8F0FE] text-[#1D5FC4]' },
  hitung_ulang: { label: 'Tinjau Ulang', cls: 'bg-[#FFF0DC] text-[#B45309]' },
  buat_draf: { label: 'Buat Draf AI', cls: 'bg-[#F4F2D3] text-[#374521]' },
  buat_draf_jual: { label: 'Draf Jalur A', cls: 'bg-[#E8E7C4] text-[#374521]' },
  buat_draf_sewa: { label: 'Draf Jalur B', cls: 'bg-[#F5E6D3] text-[#95590F]' },
  kirim_pesan: { label: 'Kirim Pesan', cls: 'bg-[#E2F4EA] text-[#16794A]' },
  tambah_petani: { label: 'Tambah Petani', cls: 'bg-[#E2F4EA] text-[#16794A]' },
  input_harga_manual: { label: 'Harga Manual', cls: 'bg-[#FFF0DC] text-[#B45309]' },
  perbarui_pasar: { label: 'Sync Pasar/BMKG', cls: 'bg-[#E8F0FE] text-[#1D5FC4]' },
};
