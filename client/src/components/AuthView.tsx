import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { BrandMark } from './BrandLogo';
import { api, DEMO_ACCOUNT, DEMO_MODE, DEMO_PSYCHOLOGIST_ACCOUNT, type ApiUser } from '../api/mindalega';

type AuthMode = 'masuk' | 'daftar';

export interface AuthNotice {
  type: 'success' | 'error';
  text: string;
}

interface AuthViewProps {
  /** Dipanggil setelah login/daftar berhasil (sesi sudah disimpan server di cookie httpOnly). */
  onAuthenticated: (user: ApiUser) => void;
  /** Membuka halaman login khusus admin. */
  onAdminLogin?: () => void;
  /** Pesan info di atas form (opsional). */
  notice?: AuthNotice | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Halaman Masuk & Daftar.
 * Daftar : isi form + setujui Kebijakan Privasi -> POST /api/auth/register -> akun langsung aktif.
 * Masuk  : POST /api/auth/login -> server menyimpan sesi di cookie httpOnly -> aplikasi dibuka.
 * Pengaman di server: password kuat, hash bcrypt, rate limit percobaan, dan cookie aman.
 */
export function AuthView({ onAuthenticated, onAdminLogin, notice = null }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('masuk');
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [info, setInfo] = useState<AuthNotice | null>(notice);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === 'daftar';

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
    setPassword('');
    setConfirmPassword('');
  };

  /** Validasi di sisi client supaya user langsung tahu salahnya (server tetap validasi ulang). */
  const validate = (): string | null => {
    if (isRegister && name.trim().length < 2) return 'Nama minimal 2 huruf ya.';
    if (!EMAIL_RE.test(email.trim())) return 'Format email belum benar.';
    if (isRegister && password.length < 8) return 'Password minimal 8 karakter.';
    if (isRegister && (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))) return 'Password harus berisi huruf dan angka.';
    if (!isRegister && password.length === 0) return 'Password wajib diisi.';
    if (isRegister && password !== confirmPassword) return 'Konfirmasi password belum sama.';
    if (isRegister && !agreePrivacy) return 'Centang persetujuan Kebijakan Privasi dulu ya.';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      onAuthenticated(
        isRegister
          ? await api.register(name.trim(), email.trim(), password, agreePrivacy)
          : await api.login(email.trim(), password),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      onAuthenticated(await api.loginAsGuest());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
      setLoading(false);
    }
  };

  const fillDemo = () => {
    switchMode('masuk');
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
  };

  const fillPsychologistDemo = () => {
    switchMode('masuk');
    setEmail(DEMO_PSYCHOLOGIST_ACCOUNT.email);
    setPassword(DEMO_PSYCHOLOGIST_ACCOUNT.password);
  };

  const inputWrap =
    'flex items-center gap-2.5 rounded-[12px] border border-[#DCE6F4] bg-white px-3.5 min-h-[48px] focus-within:border-[#2F6BE0] focus-within:ring-2 focus-within:ring-[#2F6BE0]/15 transition';
  const inputCls =
    'flex-1 min-w-0 bg-transparent outline-none text-[15px] text-[#16213A] placeholder:text-[#9AABA6]';

  return (
    <div className="min-h-screen w-full bg-[#EEF4FC] flex flex-col items-center justify-start md:justify-center md:py-5 lg:px-8 lg:py-10">
      <div
        className="w-full max-w-[390px] min-h-[100dvh] md:min-h-0 md:h-[844px] bg-white md:rounded-[32px] md:border md:border-[#DCE6F4] md:shadow-[0_18px_48px_rgba(22,33,58,0.08)] flex flex-col relative overflow-y-auto lg:max-w-[1040px] lg:h-auto lg:min-h-[620px] lg:flex-row lg:overflow-hidden"
        data-testid="auth-screen"
      >
        {/* Header teal melengkung, senada dengan header Profil */}
        <div className="bg-[#2F6BE0] text-white px-6 pt-10 pb-12 rounded-b-[36px] text-center lg:w-[44%] lg:shrink-0 lg:rounded-none lg:flex lg:flex-col lg:justify-center lg:items-start lg:text-left lg:px-12 lg:py-12 lg:bg-[linear-gradient(160deg,#3C7AEB_0%,#2F6BE0_55%,#2457BD_100%)]">
          <div className="flex justify-center lg:justify-start">
            <BrandMark size={60} variant="putih" className="drop-shadow-[0_6px_16px_rgba(10,30,80,0.25)]" />
          </div>
          <h1 className="mt-3 text-[22px] lg:mt-5 lg:text-[32px] font-bold lg:font-extrabold tracking-[-0.01em]">MindaLega</h1>
          <p className="mt-1 text-[14px] lg:text-[16px] text-white/85">
            {isRegister ? 'Bikin akun dulu, biar ceritamu tersimpan aman.' : 'Hai, senang kamu balik lagi.'}
          </p>
          <ul className="hidden lg:block mt-8 space-y-3 text-[14px] text-white/90">
            {[
              'Konsultasi dengan psikolog lewat chat atau video',
              'Jurnal mood yang menemani ceritamu setiap hari',
              'Taman Tenang untuk merawat napas dan pikiran',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-white/80 shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="px-6 -mt-6 pb-8 flex-1 flex flex-col lg:mt-0 lg:px-12 lg:py-10 lg:justify-center lg:overflow-y-auto">
          <div className="lg:w-full lg:max-w-[400px] lg:mx-auto flex-1 lg:flex-none flex flex-col">
          {/* Tab Masuk / Daftar */}
          <div
            className="grid grid-cols-2 rounded-[14px] bg-white border border-[#E3EAF5] p-1 shadow-[0_2px_8px_rgba(22,33,58,0.06)]"
            role="tablist"
          >
            {(['masuk', 'daftar'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={`min-h-[40px] rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer ${
                  mode === m ? 'bg-[#2F6BE0] text-white' : 'text-[#5F6C85] hover:text-[#16213A]'
                }`}
              >
                {m === 'masuk' ? 'Masuk' : 'Daftar'}
              </button>
            ))}
          </div>

          {info && (
            <p
              role="status"
              className={`mt-4 rounded-[10px] px-3.5 py-2.5 text-[13px] font-medium ${
                info.type === 'success' ? 'bg-[#E6EEFD] text-[#2457BD]' : 'bg-[#FDECE4] text-[#9A4A2A]'
              }`}
              data-testid="auth-notice"
            >
              {info.text}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
            {isRegister && (
              <label className="block">
                <span className="text-[13px] font-semibold text-[#16213A]">Nama panggilan</span>
                <div className={`${inputWrap} mt-1.5`}>
                  <User size={18} className="text-[#5F6C85] shrink-0" />
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Misal: Dina"
                    value={name}
                    onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                    className={inputCls}
                    data-testid="auth-name"
                  />
                </div>
              </label>
            )}

            <label className="block">
              <span className="text-[13px] font-semibold text-[#16213A]">Email</span>
              <div className={`${inputWrap} mt-1.5`}>
                <Mail size={18} className="text-[#5F6C85] shrink-0" />
                <input
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  className={inputCls}
                  data-testid="auth-email"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-[13px] font-semibold text-[#16213A]">Password</span>
              <div className={`${inputWrap} mt-1.5`}>
                <Lock size={18} className="text-[#5F6C85] shrink-0" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'Min. 8 karakter, huruf + angka' : 'Password kamu'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  className={inputCls}
                  data-testid="auth-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="min-w-[32px] min-h-[32px] -mr-1 flex items-center justify-center text-[#5F6C85] hover:text-[#16213A] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {isRegister && (
              <label className="block">
                <span className="text-[13px] font-semibold text-[#16213A]">Ulangi password</span>
                <div className={`${inputWrap} mt-1.5`}>
                  <Lock size={18} className="text-[#5F6C85] shrink-0" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Ketik ulang password"
                    value={confirmPassword}
                    onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError(null);
                  }}
                    className={inputCls}
                    data-testid="auth-confirm"
                  />
                </div>
              </label>
            )}

            {isRegister && (
              <label className="flex items-center gap-2 text-[13px] text-[#5F6C85] cursor-pointer" data-testid="auth-privacy">
                <input
                  type="checkbox"
                  checked={agreePrivacy}
                  onChange={(e) => {
                    setAgreePrivacy(e.target.checked);
                    setError(null);
                  }}
                  className="w-4 h-4 accent-[#2F6BE0] shrink-0"
                  data-testid="auth-agree"
                />
                <span>
                  Saya setuju dengan{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      setShowPrivacy(true);
                    }}
                    className="font-semibold text-[#2F6BE0] hover:underline cursor-pointer"
                  >
                    Kebijakan Privasi
                  </button>
                </span>
              </label>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-[10px] bg-[#FDECE4] text-[#9A4A2A] px-3.5 py-2.5 text-[13px] font-medium"
                data-testid="auth-error"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer"
              data-testid="auth-submit"
            >
              {loading ? 'Sebentar ya...' : isRegister ? 'Daftar' : 'Masuk'}
            </button>
          </form>

          <p className="mt-4 text-center text-[13px] text-[#5F6C85]">
            {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
            <button
              type="button"
              onClick={() => switchMode(isRegister ? 'masuk' : 'daftar')}
              className="font-semibold text-[#2F6BE0] hover:underline cursor-pointer"
            >
              {isRegister ? 'Masuk di sini' : 'Daftar gratis'}
            </button>
          </p>

          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-[#5F6C85]">
            <ShieldCheck size={13} className="text-[#2F6BE0]" />
            Sesi terenkripsi dan password tidak pernah disimpan apa adanya.
          </p>

          <div className="mt-auto pt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-[#5F6C85]">
            <button type="button" onClick={handleGuest} className="hover:text-[#16213A] underline-offset-2 hover:underline cursor-pointer">
              Coba dulu tanpa akun
            </button>
            {DEMO_MODE && (
              <>
                <span aria-hidden="true">·</span>
                <button type="button" onClick={fillDemo} className="hover:text-[#16213A] underline-offset-2 hover:underline cursor-pointer">
                  Pakai akun demo
                </button>
                <span aria-hidden="true">·</span>
                <button type="button" onClick={fillPsychologistDemo} className="hover:text-[#16213A] underline-offset-2 hover:underline cursor-pointer">
                  Masuk sebagai psikolog
                </button>
              </>
            )}
            {onAdminLogin && (
              <>
                <span aria-hidden="true">·</span>
                <button type="button" onClick={onAdminLogin} className="hover:text-[#16213A] underline-offset-2 hover:underline cursor-pointer" data-testid="auth-admin">
                  Masuk sebagai admin
                </button>
              </>
            )}
          </div>
          </div>
        </div>
      </div>
      {showPrivacy && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Kebijakan Privasi"
          onClick={() => setShowPrivacy(false)}
        >
          <div className="w-full max-w-[420px] bg-white rounded-t-[24px] md:rounded-[20px] p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[17px] font-bold text-[#16213A]">Kebijakan Privasi</h2>
            <ul className="mt-3 space-y-2 text-[13.5px] text-[#5F6C85] leading-relaxed list-disc pl-5">
              <li>Jurnal dan mood kamu cuma untukmu. Psikolog hanya lihat ringkasan kalau kamu izinkan.</li>
              <li>Password disimpan terenkripsi, tidak bisa dibaca siapa pun.</li>
              <li>Data tidak dijual atau dibagikan ke pihak lain.</li>
              <li>Pengguna minimal 17 tahun atau didampingi orang tua/wali.</li>
              <li>MindaLega bukan layanan darurat. Dalam bahaya, hubungi 119 ext 8.</li>
            </ul>
            <button
              type="button"
              onClick={() => {
                setAgreePrivacy(true);
                setShowPrivacy(false);
                setError(null);
              }}
              className="mt-4 w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
            >
              Saya setuju
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
