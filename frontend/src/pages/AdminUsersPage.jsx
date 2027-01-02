import { useEffect, useState } from "react";
import BackButton from "../components/BackButton.jsx";
import { CheckCircleIcon, UsersIcon, XCircleIcon } from "../components/Icons.jsx";
import { fetchPendingUsers, submitUserApproval } from "../services/api.js";

function formatRegistrationDate(value) {
  if (!value) return "Tanggal daftar tidak tersedia";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tanggal daftar tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export default function AdminUsersPage({ onBack }) {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let isMounted = true;
    fetchPendingUsers("PENDING")
      .then((items) => {
        if (isMounted) setUsers(items);
      })
      .catch((fetchError) => {
        if (isMounted) setError(fetchError?.message || "Gagal memuat daftar pendaftar.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const decide = async (user, status) => {
    const role = roles[user.id] || "PENGURUS";
    setSavingId(String(user.id));
    setError("");
    setMessage("");
    try {
      await submitUserApproval({ id: user.id, status, role });
      setUsers((current) => current.filter((item) => String(item.id) !== String(user.id)));
      const accountLabel = user.email || user.nama_lengkap || user.name || "akun";
      setMessage(status === "APPROVED" ? `Akun ${accountLabel} disetujui sebagai ${role}.` : `Pendaftaran ${accountLabel} ditolak.`);
    } catch (actionError) {
      setError(actionError?.message || "Persetujuan akun gagal disimpan.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3 pt-0.5">
        {onBack && <BackButton onClick={onBack} label="Kembali ke menu sebelumnya" />}
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-[#374521]">Persetujuan Akun</h1>
          <p className="text-[11px] text-[#6B6E5C]">Periksa pendaftar dan tentukan peran sebelum akun diaktifkan.</p>
        </div>
      </header>

      <div className="rounded-2xl bg-[#E8E7C4] p-3.5 flex items-center justify-between">
        <div>
          <p className="text-2xl font-bold text-[#374521] tabular-nums">{users.length}</p>
          <p className="text-[10px] font-semibold text-[#526044]">Akun menunggu persetujuan</p>
        </div>
        <span className="w-10 h-10 rounded-full bg-white/80 text-[#374521] flex items-center justify-center">
          <UsersIcon />
        </span>
      </div>

      {loading && (
        <div role="status" className="rounded-2xl border border-[#ECECD9] bg-white p-3.5 text-xs text-[#6B6E5C]">
          Memuat daftar pendaftar...
        </div>
      )}
      {!loading && error && (
        <div role="alert" className="rounded-2xl border border-[#F1C7C7] bg-[#FDE8E8] p-3.5 text-xs text-[#9F2525]">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="rounded-2xl border border-[#B8DDC6] bg-[#E2F4EA] p-3.5 text-xs text-[#16794A]">
          {message}
        </div>
      )}

      {!loading && !error && users.length === 0 && (
        <div className="rounded-2xl border border-[#ECECD9] bg-white p-6 text-center">
          <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#E2F4EA] text-[#16794A]">
            <CheckCircleIcon />
          </span>
          <p className="text-sm font-bold text-[#374521]">Tidak ada pendaftar tertunda</p>
          <p className="mt-1 text-[11px] text-[#6B6E5C]">Pendaftar baru akan muncul di halaman ini.</p>
        </div>
      )}

      {!loading && users.length > 0 && (
        <div className="space-y-3">
          {users.map((user) => {
            const saving = savingId === String(user.id);
            return (
              <article key={user.id} className="rounded-2xl border border-[#ECECD9] bg-white p-3.5 shadow-[0_2px_8px_rgba(55,69,33,0.04)] space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-[#141414]">{user.nama_lengkap || user.name || "Nama belum tersedia"}</h2>
                  <p className="mt-0.5 text-[11px] text-[#374521]">{user.email || "Email tidak tersedia"}</p>
                  {user.no_hp && <p className="mt-0.5 text-[10px] text-[#6B6E5C]">{user.no_hp}</p>}
                  <p className="mt-1 text-[10px] text-[#6B6E5C]">Terdaftar {formatRegistrationDate(user.created_at || user.createdAt)}</p>
                </div>

                <label className="block text-[10px] font-semibold text-[#6B6E5C]">
                  Pilih peran
                  <select
                    value={roles[user.id] || "PENGURUS"}
                    onChange={(event) => setRoles((current) => ({ ...current, [user.id]: event.target.value }))}
                    disabled={saving}
                    className="mt-1.5 w-full rounded-xl border border-[#C9D1BF] bg-[#F9F9F1] px-3 py-2.5 text-xs font-semibold text-[#374521] focus:border-[#647747] focus:outline-none"
                  >
                    <option value="PENGURUS">Pengurus</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => decide(user, "APPROVED")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#374521] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2B3719] disabled:opacity-50"
                  >
                    <CheckCircleIcon className="h-4 w-4" />
                    {saving ? "Menyimpan..." : "Setujui"}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => decide(user, "REJECTED")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#F1C7C7] bg-white px-3 py-2.5 text-xs font-semibold text-[#B42323] transition hover:bg-[#FDE8E8] disabled:opacity-50"
                  >
                    <XCircleIcon className="h-4 w-4" />
                    Tolak
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
