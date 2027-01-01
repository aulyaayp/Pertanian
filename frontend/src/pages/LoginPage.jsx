import { useState } from "react";
import FarmIllustration from "../components/FarmIllustration.jsx";
import TanzoraLogo from "../components/TanzoraLogo.jsx";
import { registerUser } from "../services/api.js";

/**
 * Halaman Login Pengurus & Admin mengikuti `01 · Akses dan Akun.png`
 * dan `11 · Panduan Desain.png`.
 * Seluruh state, handler, dan props bisnis dipertahankan.
 */
export default function LoginPage({ onLogin, isSubmitting = false }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [screen, setScreen] = useState("login");
  const [authError, setAuthError] = useState("");
  const [registerError, setRegisterError] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    try {
      const normalizedEmail = email.trim();
      await onLogin({ email: normalizedEmail, password });
    } catch (error) {
      setAuthError(error?.message || "Username atau kata sandi salah. Coba periksa kembali.");
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const normalizedEmail = registerForm.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setRegisterError("Format email belum valid.");
      return;
    }
    if (registerForm.password !== registerForm.confirmPassword) {
      setRegisterError("Kata sandi dan konfirmasi belum sama.");
      return;
    }
    setRegisterError("");
    setIsRegistering(true);
    try {
      await registerUser({
        namaLengkap: registerForm.fullName.trim(),
        username: registerForm.username.trim(),
        email: normalizedEmail,
        noHp: registerForm.phone.trim(),
        password: registerForm.password,
      });
      setScreen("pending");
    } catch (error) {
      setRegisterError(error?.message || "Pendaftaran gagal. Silakan coba kembali.");
    } finally {
      setIsRegistering(false);
    }
  };

  return (
    <div className={`min-h-dvh w-full overflow-x-hidden bg-[#ECEFD9] text-[#141414] antialiased ${screen === "register" ? "pb-0" : "pb-[max(env(safe-area-inset-bottom),1rem)]"}`}>
      <div
        className={`w-full max-w-md mx-auto min-h-dvh overflow-x-hidden flex flex-col bg-[#F9F9F1] pt-[env(safe-area-inset-top)] ${screen === "register" ? "pb-0" : "pb-[max(env(safe-area-inset-bottom),1rem)]"} sm:border-x sm:border-[#DDE0C7] sm:shadow-xl sm:shadow-[#374521]/10`}
      >
        {screen === "login" && (
          <>
            <FarmIllustration variant="hero" />
            <div className="relative z-10 -mt-7 flex-1 rounded-t-[28px] bg-[#F9F9F1] px-7 pt-7 pb-7 flex flex-col shadow-[0_-8px_24px_rgba(55,69,33,0.06)]">
              <TanzoraLogo size="md" />
              <p className="text-sm text-[#6B6E5C] mt-2 mb-5">Masuk dengan email akun Anda</p>

              <form onSubmit={handleSubmit} className="space-y-3">
                {authError && (
                  <div role="alert" className="rounded-xl border border-red-500 bg-[#FFF1F0] px-3.5 py-2.5 text-[11px] leading-relaxed text-red-600">
                    {authError}
                  </div>
                )}
                <div className={`rounded-2xl border bg-white px-3.5 py-2.5 shadow-[0_4px_14px_rgba(55,69,33,0.07)] transition focus-within:border-[#AAA35D] ${authError ? "border-red-500" : "border-transparent"}`}>
                  <label htmlFor="login-email" className="block text-[10px] text-[#7D8573]">
                    Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    placeholder="nama@gmail.com"
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setAuthError("");
                    }}
                    className="w-full bg-transparent pt-0.5 text-sm font-medium text-[#141414] focus:outline-none"
                  />
                </div>

                <div className={`rounded-2xl border bg-white px-3.5 py-2.5 shadow-[0_4px_14px_rgba(55,69,33,0.07)] transition focus-within:border-[#AAA35D] ${authError ? "border-red-500" : "border-transparent"}`}>
                  <label htmlFor="login-password" className="block text-[10px] text-[#7D8573]">
                    Kata sandi
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setAuthError("");
                    }}
                    className="w-full bg-transparent pt-0.5 text-sm font-medium text-[#141414] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-full bg-[#374521] hover:bg-[#2B3719] active:bg-[#232D14] text-white py-3.5 px-4 text-sm font-semibold shadow-sm transition disabled:bg-[#D5D7CF] disabled:text-[#666960] cursor-pointer mt-5"
                >
                  {isSubmitting ? "Memeriksa akses..." : "Masuk"}
                </button>
              </form>

              <div className="mt-5 space-y-3 text-xs">
                <p className="text-[#526044]">Lupa kata sandi? Hubungi admin koperasi.</p>
                <button type="button" onClick={() => setScreen("register")} className="font-bold text-[#374521] hover:underline cursor-pointer">
                  Belum punya akun? Daftar
                </button>
              </div>
            </div>
          </>
        )}

        {screen === "register" && (
          <>
            <div className="flex-1 px-5 pt-4 pb-6 flex flex-col">
              <div className="mb-6">
                <h1 className="text-[20px] font-bold tracking-tight text-[#374521]">Daftar Akun</h1>
                <p className="text-[11px] text-[#6B6E5C] mt-1">Akun baru aktif setelah disetujui Admin koperasi.</p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {[
                  { key: "fullName", label: "Nama lengkap", placeholder: "Nama sesuai identitas", type: "text", autoComplete: "name" },
                  { key: "username", label: "Username", placeholder: "Contoh: budi.pengurus", type: "text", autoComplete: "username" },
                  { key: "email", label: "Email", placeholder: "nama@koperasi.id", type: "email", autoComplete: "email" },
                  { key: "phone", label: "Nomor HP", placeholder: "08xx-xxxx-xxxx", type: "tel", autoComplete: "tel" },
                  { key: "password", label: "Kata sandi", placeholder: "Minimal 8 karakter", type: "password", autoComplete: "new-password" },
                  { key: "confirmPassword", label: "Ulangi kata sandi", placeholder: "Ketik ulang kata sandi", type: "password", autoComplete: "new-password" },
                ].map((field) => (
                  <div key={field.key}>
                    <label htmlFor={`register-${field.key}`} className="block text-[11px] font-medium text-[#141414] mb-1">
                      {field.label}
                    </label>
                    <input
                      id={`register-${field.key}`}
                      type={field.type}
                      autoComplete={field.autoComplete}
                      required
                      minLength={field.key === "password" || field.key === "confirmPassword" ? 8 : undefined}
                      value={registerForm[field.key]}
                      onChange={(e) => {
                        setRegisterForm({ ...registerForm, [field.key]: e.target.value });
                        setRegisterError("");
                      }}
                      placeholder={field.placeholder}
                      className="w-full h-10 rounded-lg border border-[#C9D1BF] bg-white px-3 text-xs text-[#141414] placeholder:text-[#7D8573] focus:border-[#647747] focus:outline-none focus:ring-2 focus:ring-[#647747]/10"
                    />
                  </div>
                ))}

                {registerError && (
                  <p role="alert" className="text-[11px] text-red-600">
                    {registerError}
                  </p>
                )}

                <button type="submit" disabled={isRegistering} className="w-full rounded-lg bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-sm font-semibold transition cursor-pointer mt-4 disabled:opacity-60">
                  {isRegistering ? "Mengirim pendaftaran..." : "Daftar"}
                </button>
              </form>

              <button type="button" onClick={() => setScreen("login")} className="self-start mt-3 text-xs font-bold text-[#374521] hover:underline cursor-pointer">
                Sudah punya akun? Masuk
              </button>
            </div>
            <FarmIllustration variant="footer" className="mt-auto shrink-0" />
          </>
        )}

        {screen === "pending" && (
          <>
            <div className="flex-1 px-5 pt-4 pb-6 flex flex-col">
              <div>
                <h1 className="text-[20px] font-bold tracking-tight text-[#374521]">Menunggu Persetujuan</h1>
                <p className="text-[11px] text-[#6B6E5C] mt-1">Pendaftaran Anda sudah terkirim.</p>
              </div>
              <p className="mt-12 text-sm leading-relaxed text-[#141414]">Admin akan memeriksa data dan menentukan peran Anda. Anda baru bisa masuk setelah akun disetujui.</p>
              <button type="button" onClick={() => setScreen("login")} className="w-full rounded-lg bg-[#374521] hover:bg-[#2B3719] text-white py-3 text-sm font-semibold transition cursor-pointer mt-12">
                Kembali ke halaman masuk
              </button>
            </div>
            <FarmIllustration variant="footer" />
          </>
        )}
      </div>
    </div>
  );
}
