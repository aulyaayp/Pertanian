import { useCallback, useEffect, useState } from "react";
import BackButton from "../components/BackButton.jsx";
import { fetchPendingUsers, submitUserApproval } from "../services/api.js";

const inputClass = "h-10 w-full rounded-lg border border-[#C9D1BC] bg-white px-3 text-xs text-[#141414] focus:border-[#647747] focus:outline-none";

export default function AdminUsersPage({ routeKey, coopRules = {}, marketPrices = [], onSaveRules, onNavigate, onBack }) {
  const [statusFilter, setStatusFilter] = useState(routeKey === "/admin/persetujuan-akun" ? "PENDING" : "");
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState({});
  const [loadedFilter, setLoadedFilter] = useState(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [decidingId, setDecidingId] = useState(null);
  const [usersError, setUsersError] = useState("");
  const [masterForm, setMasterForm] = useState(() => ({
    coopFeeIdrPerKg: String(coopRules.coopFeeIdrPerKg || 800),
    targetMarginPct: String(coopRules.minimumMarginPct ?? 10),
    qualityStandards: (coopRules.masterQualityStandards || ["A", "B", "C"]).map((grade) => grade.replace(/^Grade /, "")).join(", "),
    commodities: (coopRules.commodities || ["Cabai", "padi", "bawang", "tomat"]).join(", "),
  }));
  const isApproval = routeKey === "/admin/persetujuan-akun";
  const isUsersPage = routeKey === "/admin/akun" || isApproval;

  const loadUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    setUsersError("");
    try {
      const records = await fetchPendingUsers(statusFilter);
      setUsers(records);
      setRoles((current) => Object.fromEntries(records.map((user) => [user.id, current[user.id] || "PENGURUS"])));
    } catch (error) {
      setUsersError(error?.message || "Gagal memuat daftar akun. Silakan coba kembali.");
    } finally {
      setIsLoadingUsers(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (!isUsersPage) return undefined;
    let isMounted = true;
    fetchPendingUsers(statusFilter)
      .then((records) => {
        if (!isMounted) return;
        setUsers(records);
        setRoles((current) => Object.fromEntries(records.map((user) => [user.id, current[user.id] || "PENGURUS"])));
        setUsersError("");
      })
      .catch((error) => {
        if (isMounted) setUsersError(error?.message || "Gagal memuat daftar akun. Silakan coba kembali.");
      })
      .finally(() => {
        if (isMounted) setLoadedFilter(statusFilter);
      });
    return () => {
      isMounted = false;
    };
  }, [isUsersPage, statusFilter]);

  const isLoadingUsersPage = isLoadingUsers || (isUsersPage && loadedFilter !== statusFilter);

  const decide = async (user, status) => {
    if (decidingId != null) return;
    setDecidingId(user.id);
    setUsersError("");
    try {
      await submitUserApproval({ id: user.id, status, role: status === "APPROVED" ? roles[user.id] || "PENGURUS" : "UNASSIGNED" });
      await loadUsers();
    } catch (error) {
      setUsersError(error?.message || "Gagal memperbarui status akun.");
    } finally {
      setDecidingId(null);
    }
  };

  const statusOptions = [
    { value: "", label: "Semua" },
    { value: "PENDING", label: "Menunggu" },
    { value: "APPROVED", label: "Disetujui" },
    { value: "REJECTED", label: "Ditolak" },
  ];
  const statusLabel = (status) => ({ PENDING: "Menunggu", APPROVED: "Disetujui", REJECTED: "Ditolak" })[String(status || "").toUpperCase()] || status || "-";
  const statusFilters = (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter status akun">
      {statusOptions.map((option) => (
        <button
          key={option.value || "ALL"}
          type="button"
          aria-pressed={statusFilter === option.value}
          onClick={() => setStatusFilter(option.value)}
          className={`min-h-9 rounded-full px-3 text-[11px] font-semibold ${statusFilter === option.value ? "bg-[#374521] text-white" : "border border-[#C9D1BC] bg-white text-[#374521]"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  const renderUsersState = () => {
    if (isLoadingUsersPage)
      return (
        <p role="status" className="rounded-2xl bg-white p-5 text-center text-xs text-[#6B7565]">
          Memuat daftar akun...
        </p>
      );
    if (usersError) {
      return (
        <div className="space-y-3 rounded-2xl border border-[#F2CACA] bg-white p-4 text-center">
          <p role="alert" className="text-xs text-[#D83333]">
            {usersError}
          </p>
          <button type="button" onClick={loadUsers} className="min-h-10 rounded-full bg-[#374521] px-4 text-xs font-semibold text-white">
            Coba lagi
          </button>
        </div>
      );
    }
    if (users.length === 0) {
      return (
        <div className="rounded-2xl border border-[#ECECD9] bg-white p-5 text-center">
          <p className="text-sm font-bold text-[#374521]">{statusFilter === "PENDING" ? "Tidak ada pendaftar menunggu" : "Belum ada akun pada status ini"}</p>
          <p className="mt-1 text-[11px] text-[#6B7565]">Daftar akun akan diperbarui dari server.</p>
        </div>
      );
    }
    return users.map((user) => {
      const status = String(user.status || "").toUpperCase();
      const isPending = status === "PENDING";
      const name = user.nama_lengkap || user.namaLengkap || user.name || "-";
      const email = user.email || "-";
      const phone = user.no_hp || user.noHp || user.phone || "-";
      return (
        <article key={user.id} className="space-y-3 rounded-2xl border border-[#ECECD9] bg-white p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-xs font-semibold text-[#1C2B1D]">{name}</h2>
              <p className="mt-1 break-all text-[10px] text-[#6B7565]">Email: {email}</p>
              <p className="mt-1 text-[10px] text-[#6B7565]">Nomor HP: {phone}</p>
            </div>
            <span className={`shrink-0 rounded-xl px-3 py-1.5 text-[9px] font-semibold ${status === "APPROVED" ? "bg-[#E2F4EA] text-[#16794A]" : status === "REJECTED" ? "bg-[#FDECEC] text-[#D83333]" : "bg-[#F4F2D3] text-[#374521]"}`}>
              {statusLabel(status)}
            </span>
          </div>
          {!isApproval && <p className="text-[10px] text-[#6B7565]">Peran: {String(user.role || "").toUpperCase() === "ADMIN" ? "Admin" : String(user.role || "").toUpperCase() === "PENGURUS" ? "Pengurus" : "Belum ditentukan"}</p>}
          {isApproval && isPending && (
            <>
              <label className="block text-[11px] font-medium text-[#141414]">
                Peran (ditentukan Admin)
                <select value={roles[user.id] || "PENGURUS"} onChange={(event) => setRoles((current) => ({ ...current, [user.id]: event.target.value }))} className={`${inputClass} mt-1.5`}>
                  <option value="PENGURUS">Pengurus</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={decidingId != null} onClick={() => decide(user, "APPROVED")} className="min-h-11 rounded-lg bg-[#374521] text-[12px] font-semibold text-white disabled:opacity-60">
                  {decidingId === user.id ? "Memproses..." : "Setujui akun"}
                </button>
                <button type="button" disabled={decidingId != null} onClick={() => decide(user, "REJECTED")} className="min-h-11 rounded-lg border border-[#D83333] bg-white text-[12px] font-semibold text-[#D83333] disabled:opacity-60">
                  Tolak
                </button>
              </div>
            </>
          )}
        </article>
      );
    });
  };

  if (isApproval) {
    return (
      <div className="space-y-5">
        <header className="flex items-center gap-3">
          <BackButton onClick={onBack} label="Kembali ke halaman sebelumnya" />
          <div>
            <h1 className="text-[20px] font-bold tracking-tight text-[#374521]">Persetujuan Akun</h1>
            <p className="text-[11px] text-[#6B7565]">Khusus Admin</p>
          </div>
        </header>
        {statusFilters}
        <div className="space-y-3">{renderUsersState()}</div>
        <button type="button" onClick={() => onNavigate("/admin/akun", { replace: true })} className="min-h-11 w-full rounded-full border border-[#C9D1BC] bg-white text-xs font-semibold text-[#374521]">
          Kembali ke Akun dan Hak Akses
        </button>
      </div>
    );
  }

  if (routeKey === "/admin/master") {
    const masterFields = [
      { key: "coopFeeIdrPerKg", label: "Fee koperasi (Rp/kg)", type: "number" },
      { key: "targetMarginPct", label: "Margin minimum (%)", type: "number" },
      { key: "qualityStandards", label: "Standar mutu (pisahkan dengan koma)", type: "text" },
      { key: "commodities", label: "Daftar komoditas (pisahkan dengan koma)", type: "text" },
    ];
    return (
      <div className="space-y-4">
        <header className="flex items-center gap-3 pt-0.5">
          <BackButton onClick={onBack} label="Kembali ke halaman sebelumnya" />
          <div className="min-w-0">
            <h1 className="text-[17px] font-bold text-[#374521]">Master Data dan Fee</h1>
            <p className="text-[10px] text-[#6B7565]">Khusus Admin</p>
          </div>
        </header>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSaveRules?.({
              coopFeeIdrPerKg: Number(masterForm.coopFeeIdrPerKg),
              minimumMarginPct: Number(masterForm.targetMarginPct),
              targetMarginPct: Number(masterForm.targetMarginPct),
              minQualityStandards: masterForm.qualityStandards
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
              masterQualityStandards: masterForm.qualityStandards
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
              commodities: masterForm.commodities
                .split(",")
                .map((item) => item.trim())
                .filter(Boolean),
            });
          }}
          className="space-y-2.5"
        >
          {masterFields.map((field) => (
            <label key={field.key} className="block rounded-[14px] bg-white px-3.5 py-2.5 text-[10px] text-[#6B6E5C]">
              {field.label}
              <input
                required
                type={field.type}
                min={field.type === "number" ? "0" : undefined}
                value={masterForm[field.key]}
                onChange={(event) => setMasterForm((current) => ({ ...current, [field.key]: event.target.value }))}
                className="mt-1.5 h-7 w-full bg-transparent text-xs font-medium text-[#1C2B1D] outline-none"
              />
            </label>
          ))}
          <p className="px-1 text-[10px] text-[#6B7565]">Komoditas terdaftar: {marketPrices.length} harga referensi</p>
          <button type="submit" className="min-h-11 w-full rounded-full bg-[#374521] py-3 text-[13px] font-semibold text-white">
            Simpan aturan
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3 pt-0.5">
        <BackButton onClick={onBack} label="Kembali ke halaman sebelumnya" />
        <div className="min-w-0">
          <h1 className="text-[17px] font-bold tracking-tight text-[#374521]">Akun dan Hak Akses</h1>
          <p className="text-[10px] text-[#6B7565]">Khusus Admin</p>
        </div>
      </header>
      {statusFilters}
      <div className="space-y-2.5">{renderUsersState()}</div>
      <button type="button" onClick={() => onNavigate("/admin/persetujuan-akun")} className="min-h-11.5 w-full rounded-full bg-[#374521] text-[13px] font-semibold text-white">
        + Tambah akun
      </button>
    </div>
  );
}
