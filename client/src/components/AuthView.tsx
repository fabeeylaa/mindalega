import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, MailCheck, User } from 'lucide-react';
import { api, DEMO_ACCOUNT, type ApiUser } from '../api/sehatjiwa';
import { ApiError } from '../api/client';

type AuthMode = 'masuk' | 'daftar' | 'cek-email';

export interface AuthNotice {
  type: 'success' | 'error';
  text: string;
}

interface AuthViewProps {
  /** Dipanggil setelah login/daftar berhasil (token JWT sudah disimpan). */
  onAuthenticated: (user: ApiUser) => void;
  /** Pesan dari hasil klik link verifikasi (mis. "Email berhasil diverifikasi"). */
  notice?: AuthNotice | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Halaman Masuk & Daftar.
 * Daftar : isi form -> POST /api/auth/register -> layar "Cek emailmu"
 *          -> user klik link di email -> balik ke sini dan masuk.
 * Masuk  : POST /api/auth/login -> server balas token JWT -> disimpan di
 *          localStorage -> aplikasi dibuka. Kalau email belum diverifikasi,
 *          server menolak (403) dan layar "Cek emailmu" ditampilkan lagi.
 */
export function AuthView({ onAuthenticated, notice = null }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('masuk');
  const [pendingEmail, setPendingEmail] = useState('');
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
    if (!isRegister && password.length === 0) return 'Password wajib diisi.';
    if (isRegister && password !== confirmPassword) return 'Konfirmasi password belum sama.';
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
      if (isRegister) {
        // Daftar berhasil -> belum boleh masuk, tampilkan layar "Cek emailmu".
        const res = await api.register(name.trim(), email.trim(), password);
        setPendingEmail(res.email);
        setMode('cek-email');
        setLoading(false);
      } else {
        onAuthenticated(await api.login(email.trim(), password));
      }
    } catch (err) {
      // Server bilang email belum diverifikasi -> arahkan ke layar "Cek emailmu".
      if (err instanceof ApiError && (err.data as { code?: string } | null)?.code === 'EMAIL_NOT_VERIFIED') {
        setPendingEmail(email.trim().toLowerCase());
        setMode('cek-email');
        setInfo({ type: 'error', text: err.message });
      } else {
        setError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
      }
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.resendVerification(pendingEmail);
      setInfo({ type: 'success', text: res.message });
    } catch (err) {
      setInfo({ type: 'error', text: err instanceof Error ? err.message : 'Gagal mengirim ulang.' });
    }
    setLoading(false);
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

  const inputWrap =
    'flex items-center gap-2.5 rounded-[12px] border border-[#DCE7E3] bg-white px-3.5 min-h-[48px] focus-within:border-[#2E7D6E] focus-within:ring-2 focus-within:ring-[#2E7D6E]/15 transition';
  const inputCls =
    'flex-1 min-w-0 bg-transparent outline-none text-[15px] text-[#1F2A27] placeholder:text-[#9AABA6]';

  return (
    <div className="min-h-screen w-full bg-[#EEF4F2] flex flex-col items-center justify-start md:justify-center md:py-5">
      <div
        className="w-full max-w-[390px] min-h-[100dvh] md:min-h-0 md:h-[844px] bg-white md:rounded-[32px] md:border md:border-[#DCE7E3] md:shadow-[0_18px_48px_rgba(31,42,39,0.08)] flex flex-col relative overflow-y-auto"
        data-testid="auth-screen"
      >
        {/* Header teal melengkung, senada dengan header Profil */}
        <div className="bg-[#2E7D6E] text-white px-6 pt-10 pb-12 rounded-b-[36px] text-center">
          <div className="mx-auto w-16 h-16 rounded-full bg-white/15 flex items-center justify-center">
            <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none" aria-hidden="true">
              <path
                d="M10 26C10 17 17 11 25 11C33 11 39 17 39 25C39 31 34 35 28 35H17L11 39L12.5 33.5C10.8 31.3 10 28.8 10 26Z"
                fill="#FFFFFF"
              />
              <circle cx="19" cy="24" r="2.2" fill="#2E7D6E" />
              <circle cx="25" cy="24" r="2.2" fill="#7FD1B9" />
              <circle cx="31" cy="24" r="2.2" fill="#2E7D6E" />
            </svg>
          </div>
          <h1 className="mt-3 text-[22px] font-bold">SehatJiwa</h1>
          <p className="mt-1 text-[14px] text-white/85">
            {mode === 'cek-email'
              ? 'Satu langkah lagi sebelum mulai.'
              : isRegister
                ? 'Bikin akun dulu, biar ceritamu tersimpan aman.'
                : 'Hai, senang kamu balik lagi.'}
          </p>
        </div>

        <div className="px-6 -mt-6 pb-8 flex-1 flex flex-col">
          {mode === 'cek-email' ? (
            <div
              className="rounded-[16px] bg-white border border-[#E4ECE9] p-5 shadow-[0_2px_8px_rgba(31,42,39,0.06)] text-center"
              data-testid="auth-check-email"
            >
              <div className="mx-auto w-14 h-14 rounded-full bg-[#E3F0EC] text-[#2E7D6E] flex items-center justify-center">
                <MailCheck size={28} />
              </div>
              <h2 className="mt-3 text-[18px] font-bold text-[#1F2A27]">Cek emailmu dulu ya</h2>
              <p className="mt-2 text-[14px] text-[#6F7F7A] leading-relaxed">
                Kami sudah kirim link verifikasi ke <span className="font-semibold text-[#1F2A27] break-all">{pendingEmail}</span>.
                Klik link-nya (berlaku 24 jam), lalu balik ke sini untuk masuk.
              </p>
              <p className="mt-2 text-[12px] text-[#6F7F7A]">Nggak ketemu? Coba cek folder Spam/Promosi.</p>

              {info && (
                <p
                  role="status"
                  className={`mt-4 rounded-[10px] px-3.5 py-2.5 text-[13px] font-medium text-left ${
                    info.type === 'success' ? 'bg-[#E3F0EC] text-[#256A5D]' : 'bg-[#FDECE4] text-[#9A4A2A]'
                  }`}
                >
                  {info.text}
                </p>
              )}

              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="mt-4 w-full min-h-[46px] rounded-[12px] border border-[#2E7D6E] text-[#2E7D6E] hover:bg-[#EEF4F2] disabled:opacity-60 text-[14px] font-semibold cursor-pointer"
                data-testid="auth-resend"
              >
                {loading ? 'Mengirim...' : 'Kirim ulang link verifikasi'}
              </button>
              <button
                type="button"
                onClick={() => {
                  switchMode('masuk');
                  setEmail(pendingEmail);
                }}
                className="mt-2 w-full min-h-[46px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[14px] font-semibold cursor-pointer"
              >
                Sudah verifikasi? Masuk
              </button>
            </div>
          ) : (
          <>
          {/* Tab Masuk / Daftar */}
          <div
            className="grid grid-cols-2 rounded-[14px] bg-white border border-[#E4ECE9] p-1 shadow-[0_2px_8px_rgba(31,42,39,0.06)]"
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
                  mode === m ? 'bg-[#2E7D6E] text-white' : 'text-[#6F7F7A] hover:text-[#1F2A27]'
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
                info.type === 'success' ? 'bg-[#E3F0EC] text-[#256A5D]' : 'bg-[#FDECE4] text-[#9A4A2A]'
              }`}
              data-testid="auth-notice"
            >
              {info.text}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3" noValidate>
            {isRegister && (
              <label className="block">
                <span className="text-[13px] font-semibold text-[#1F2A27]">Nama panggilan</span>
                <div className={`${inputWrap} mt-1.5`}>
                  <User size={18} className="text-[#6F7F7A] shrink-0" />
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
              <span className="text-[13px] font-semibold text-[#1F2A27]">Email</span>
              <div className={`${inputWrap} mt-1.5`}>
                <Mail size={18} className="text-[#6F7F7A] shrink-0" />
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
              <span className="text-[13px] font-semibold text-[#1F2A27]">Password</span>
              <div className={`${inputWrap} mt-1.5`}>
                <Lock size={18} className="text-[#6F7F7A] shrink-0" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'Minimal 8 karakter' : 'Password kamu'}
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
                  className="min-w-[32px] min-h-[32px] -mr-1 flex items-center justify-center text-[#6F7F7A] hover:text-[#1F2A27] cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {isRegister && (
              <label className="block">
                <span className="text-[13px] font-semibold text-[#1F2A27]">Ulangi password</span>
                <div className={`${inputWrap} mt-1.5`}>
                  <Lock size={18} className="text-[#6F7F7A] shrink-0" />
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
              className="w-full min-h-[48px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer"
              data-testid="auth-submit"
            >
              {loading ? 'Sebentar ya...' : isRegister ? 'Daftar' : 'Masuk'}
            </button>
          </form>

          <p className="mt-4 text-center text-[13px] text-[#6F7F7A]">
            {isRegister ? 'Sudah punya akun? ' : 'Belum punya akun? '}
            <button
              type="button"
              onClick={() => switchMode(isRegister ? 'masuk' : 'daftar')}
              className="font-semibold text-[#2E7D6E] hover:underline cursor-pointer"
            >
              {isRegister ? 'Masuk di sini' : 'Daftar gratis'}
            </button>
          </p>
          </>
          )}

          <div className="mt-auto pt-6 flex items-center justify-center gap-3 text-[12px] text-[#6F7F7A]">
            <button type="button" onClick={handleGuest} className="hover:text-[#1F2A27] underline-offset-2 hover:underline cursor-pointer">
              Coba dulu tanpa akun
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={fillDemo} className="hover:text-[#1F2A27] underline-offset-2 hover:underline cursor-pointer">
              Pakai akun demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
