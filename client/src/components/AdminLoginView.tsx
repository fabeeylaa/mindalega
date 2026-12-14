import React, { useState } from 'react';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { api, DEMO_MODE } from '../api/mindalega';
import { BrandLogo } from './BrandLogo';

/**
 * Halaman masuk khusus admin (http://localhost:3000/admin).
 * Akun selain admin ditolak di sini; pasien dan psikolog tetap masuk lewat halaman utama.
 */
export function AdminLoginView({ onAuthenticated, onBack }: { onAuthenticated: () => void; onBack: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const user = await api.login(email.trim(), password);
      if (user.role !== 'admin') {
        api.logout();
        setError('Akun ini bukan akun admin. Pasien dan psikolog masuk lewat halaman utama.');
        setLoading(false);
        return;
      }
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
      setLoading(false);
    }
  };

  const box = 'flex items-center gap-2.5 rounded-[12px] border border-[#DCE6F4] bg-white px-3.5 h-12 focus-within:border-[#2F6BE0] focus-within:ring-2 focus-within:ring-[#2F6BE0]/15';
  return (
    <div className="min-h-screen bg-[#16213A] flex items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-[24px] bg-white p-7 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.3)]" data-testid="admin-login">
        <div className="flex items-center justify-between">
          <BrandLogo size={36} />
          <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-1 rounded-md bg-[#16213A] text-white">Admin</span>
        </div>
        <div>
          <h1 className="text-[20px] font-extrabold text-[#16213A]">Masuk ke Portal Admin</h1>
          <p className="text-[13px] text-[#5F6C85] mt-1">Khusus pemilik dan tim pengelola MindaLega.</p>
        </div>
        <label className="block">
          <span className="block text-[13px] font-semibold text-[#16213A] mb-1.5">Email</span>
          <span className={box}>
            <Mail size={17} className="text-[#5F6C85]" />
            <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="flex-1 min-w-0 outline-none text-[15px]" placeholder="admin@mindalega.id" />
          </span>
        </label>
        <label className="block">
          <span className="block text-[13px] font-semibold text-[#16213A] mb-1.5">Password</span>
          <span className={box}>
            <Lock size={17} className="text-[#5F6C85]" />
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="flex-1 min-w-0 outline-none text-[15px]" />
          </span>
        </label>
        {error && (
          <p role="alert" className="rounded-[10px] bg-[#FCEBEB] text-[#B83434] px-3.5 py-2.5 text-[13px] font-medium">
            {error}
          </p>
        )}
        <button type="submit" disabled={loading} className="w-full h-12 rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] disabled:opacity-60 text-white text-[15px] font-semibold flex items-center justify-center gap-2 cursor-pointer">
          <ShieldCheck size={17} />
          {loading ? 'Memeriksa...' : 'Masuk'}
        </button>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12.5px] text-[#5F6C85]">
          {DEMO_MODE && (
          <>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@mindalega.id');
              setPassword('admin12345');
              setError(null);
            }}
            className="hover:text-[#16213A] hover:underline cursor-pointer"
            data-testid="admin-demo"
          >
            Pakai akun admin demo
          </button>
          <span aria-hidden="true">·</span>
          </>
          )}
          <button type="button" onClick={onBack} className="hover:text-[#16213A] hover:underline cursor-pointer">
            Kembali ke halaman masuk
          </button>
        </div>
      </form>
    </div>
  );
}
