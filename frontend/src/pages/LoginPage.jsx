import { useEffect, useRef, useState } from "react";
import FarmIllustration from "../components/FarmIllustration.jsx";
import TanzoraLogo from "../components/TanzoraLogo.jsx";
import Input from "../components/Input.jsx";

const outerClass = "min-h-dvh w-full overflow-x-hidden bg-[#ECEFD9] text-[#141414] antialiased";
const shellClass = "mx-auto flex min-h-dvh w-full max-w-107.5 flex-col overflow-x-hidden bg-[#F9F9F1] pt-[env(safe-area-inset-top)] sm:border-x sm:border-[#DDE0C7] sm:shadow-xl sm:shadow-[#374521]/10";

function AuthField({ id, label, value, onChange, type = "text", placeholder, hint, error = false, autoComplete }) {
  return (
    <div>
      <div className={`rounded-[14px] border bg-white px-3.5 py-2.5 shadow-[0_4px_14px_rgba(55,69,33,0.07)] ${error ? "border-[#D83333]" : "border-transparent"}`}>
        <label htmlFor={id} className="block text-[10px] text-[#6B7565]">
          {label}
        </label>
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          required
          value={value}
          placeholder={placeholder}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={onChange}
          className="w-full bg-transparent pt-0.5 text-[13px] font-medium text-[#1C2B1D] placeholder:text-[#8A9183] focus:outline-none"
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className="px-3.5 pt-1.5 text-[10px] text-[#6B7565]">
          {hint}
        </p>
      )}
    </div>
  );
}

function SplashPage({ onNavigate }) {
  const navigateRef = useRef(onNavigate);

  useEffect(() => {
    navigateRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    const timer = window.setTimeout(() => navigateRef.current("/login", { replace: true }), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className={`${outerClass} screen-transition`}>
      <div className={`${shellClass} items-center justify-center px-4`}>
        <TanzoraLogo size="splash" className="items-center [&_img]:max-w-full" />
        <p className="mt-3 text-center text-body font-medium text-[#374521]">Tani Zona Rakyat Nusantara</p>
      </div>
    </div>
  );
}

function LoginForm({ onLogin, isSubmitting, loginError, onClearLoginError, onNavigate }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    await onLogin({ email, password });
  };

  return (
    <div className={`${outerClass} screen-transition`}>
      <div className={`${shellClass} pb-[max(env(safe-area-inset-bottom),1rem)]`}>
        <FarmIllustration variant="hero" className="w-full max-w-none flex-none self-stretch" />
        <div className="relative z-10 -mt-7 flex flex-1 flex-col rounded-t-[28px] bg-[#F9F9F1] px-7 pb-7 pt-7 shadow-[0_-8px_24px_rgba(55,69,33,0.06)]">
          <TanzoraLogo size="md" />
          <p className="mb-5 mt-2 text-[13px] text-[#6B7565]">Masuk sebagai pengurus atau admin</p>
          <form onSubmit={submit} className="space-y-3">
            {loginError && (
              <p role="alert" className="rounded-lg border border-[#D83333] bg-[#FDECEC] px-3.5 py-2 text-[11px] font-medium text-[#D83333]">
                {loginError}
              </p>
            )}
            <AuthField
              id="login-email"
              label="Email"
              value={email}
              placeholder="nama@gmail.com"
              autoComplete="email"
              error={Boolean(loginError)}
              onChange={(event) => {
                setEmail(event.target.value);
                onClearLoginError?.();
              }}
            />
            <AuthField
              id="login-password"
              label="Kata sandi"
              value={password}
              placeholder="Kata sandi"
              hint="Gunakan kata sandi minimal 8 karakter."
              type="password"
              autoComplete="current-password"
              error={Boolean(loginError)}
              onChange={(event) => {
                setPassword(event.target.value);
                onClearLoginError?.();
              }}
            />
            <button type="submit" disabled={isSubmitting} className="mt-5 min-h-13 w-full rounded-full bg-[#374521] px-4 py-3 text-[13px] font-semibold text-white transition hover:bg-[#2B3719] disabled:opacity-60">
              {isSubmitting ? "Memeriksa akses..." : "Masuk"}
            </button>
          </form>
          <p className="mt-5 text-caption font-medium text-[#5C7030]">Lupa kata sandi? Hubungi admin koperasi.</p>
          <button type="button" onClick={() => onNavigate("/daftar")} className="mt-3 self-start text-[13px] font-bold text-[#374521] hover:underline">
            Belum punya akun? Daftar
          </button>
        </div>
      </div>
    </div>
  );
}

function RegisterPage({ onNavigate, onRegister }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Format email tidak valid.");
    if (form.password.length < 8) return setError("Kata sandi minimal 8 karakter.");
    if (form.password !== form.confirmPassword) return setError("Kata sandi dan konfirmasi belum sama.");

    setIsSubmitting(true);
    setError("");
    try {
      await onRegister({
        namaLengkap: form.name.trim(),
        email,
        noHp: form.phone.trim(),
        password: form.password,
      });
    } catch (registrationError) {
      setError(registrationError.message || "Pendaftaran gagal. Silakan coba kembali.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const fields = [
    { key: "name", label: "Nama lengkap", placeholder: "Nama sesuai identitas", type: "text", autoComplete: "name" },
    { key: "email", label: "Email", placeholder: "nama@gmail.com", type: "email", autoComplete: "email" },
    { key: "phone", label: "Nomor HP", placeholder: "08xx-xxxx-xxxx", type: "tel", autoComplete: "tel" },
    { key: "password", label: "Kata sandi", placeholder: "Minimal 8 karakter", type: "password", autoComplete: "new-password" },
    { key: "confirmPassword", label: "Ulangi kata sandi", placeholder: "Ketik ulang kata sandi", type: "password", autoComplete: "new-password" },
  ];

  return (
    <div className={`${outerClass} screen-transition`}>
      <div className={`${shellClass} px-5 pb-0`}>
        <div className="flex-1 pt-4">
          <h1 className="text-[20px] font-bold tracking-tight text-[#374521]">Daftar Akun</h1>
          <p className="mt-1 text-[11px] text-[#6B7565]">Akun baru aktif setelah disetujui Admin koperasi.</p>
          <form onSubmit={submit} className="mt-7 space-y-3.5">
            {fields.map(({ key, label, placeholder, type, autoComplete }) => (
              <Input
                key={key}
                id={`register-${key}`}
                label={label}
                type={type}
                autoComplete={autoComplete}
                required
                minLength={key === "password" || key === "confirmPassword" ? 8 : undefined}
                value={form[key]}
                onChange={(event) => update(key, event.target.value)}
                placeholder={placeholder}
                className="space-y-1"
                inputClassName="min-h-10 rounded-lg px-3 py-2 text-xs"
              />
            ))}
            {error && (
              <p role="alert" className="text-[11px] text-[#D83333]">
                {error}
              </p>
            )}
            <button type="submit" disabled={isSubmitting} className="mt-4 min-h-11 w-full rounded-lg bg-[#374521] py-3 text-[13px] font-semibold text-white transition hover:bg-[#2B3719] disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? "Mengirim pendaftaran..." : "Daftar"}
            </button>
          </form>
          <button type="button" onClick={() => onNavigate("/login")} className="mt-3 text-left text-xs font-semibold text-[#374521] hover:underline">
            Sudah punya akun? Masuk
          </button>
        </div>
        <div className="-mx-5 mt-auto aspect-[2.4] w-[calc(100%+2.5rem)] shrink-0 overflow-hidden">
          <FarmIllustration variant="footer" fitFrame />
        </div>
      </div>
    </div>
  );
}

function PendingPage({ onNavigate, status = "PENDING" }) {
  return (
    <div className={`${outerClass} screen-transition`}>
      <div className={`${shellClass} px-5 pb-0`}>
        <div className="flex-1 pt-4">
          <h1 className="text-[20px] font-bold tracking-tight text-[#374521]">Menunggu Persetujuan</h1>
          <p className="mt-1 text-[11px] text-[#6B7565]">Pendaftaran Anda sudah terkirim dengan status {status}.</p>
          <p className="mt-12 text-[13px] leading-relaxed text-[#141414]">Admin akan memeriksa data dan menentukan peran Anda. Anda baru bisa masuk setelah akun disetujui.</p>
          <button type="button" onClick={() => onNavigate("/login")} className="mt-12 min-h-11 w-full rounded-lg bg-[#374521] py-3 text-[13px] font-semibold text-white transition hover:bg-[#2B3719]">
            Kembali ke halaman masuk
          </button>
        </div>
        <div className="-mx-5 mt-auto aspect-[2.4] w-[calc(100%+2.5rem)] shrink-0 overflow-hidden">
          <FarmIllustration variant="footer" fitFrame />
        </div>
      </div>
    </div>
  );
}

export default function LoginPage({ route, onNavigate, onLogin, onRegister, registrationStatus, isSubmitting = false, loginError = "", onClearLoginError }) {
  if (route === "/splash") return <SplashPage onNavigate={onNavigate} />;
  if (route === "/daftar") return <RegisterPage onNavigate={onNavigate} onRegister={onRegister} />;
  if (route === "/daftar/menunggu") return <PendingPage onNavigate={onNavigate} status={registrationStatus || "PENDING"} />;
  return <LoginForm onLogin={onLogin} isSubmitting={isSubmitting} loginError={loginError} onClearLoginError={onClearLoginError} onNavigate={onNavigate} />;
}
