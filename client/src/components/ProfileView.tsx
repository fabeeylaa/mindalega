import React, { useEffect, useState } from 'react';
import { Bell, ChevronRight, GraduationCap, LogOut, Receipt, RotateCcw, Shield, SlidersHorizontal } from 'lucide-react';
import type { ScreenId, SubscriptionInfo, CampusInfo, PaymentCheckout, PaymentHistoryItem, PaymentStatus } from '../types/mindalega';
import { api } from '../api/mindalega';
import { formatRupiah, getRemainingTrialDays, hasPlusAccess } from '../utils/logic';

interface ProfileViewProps {
  userName: string;
  userEmail: string | null;
  isGuest: boolean;
  /** Tombol reset data contoh hanya untuk akun tamu / akun demo, supaya data asli user tidak terhapus. */
  canResetDemo: boolean;
  onLogout: () => void;
  completedSessions: number;
  checkInDays: number;
  gardenCount: number;
  anonymousMode: boolean;
  aliasName: string;
  reduceMotion: boolean;
  reminderEnabled: boolean;
  subscription: SubscriptionInfo;
  campus: CampusInfo | null;
  onToggleAnonymous: (val: boolean) => void;
  onToggleReduceMotion: (val: boolean) => void;
  onToggleReminder: (val: boolean) => void;
  onResetDemo: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenPremium: () => void;
  /** Buka lagi popup pembayaran yang masih menunggu. */
  onResumePayment?: (checkout: PaymentCheckout) => void;
}

export function ProfileView({
  userName,
  userEmail,
  isGuest,
  canResetDemo,
  onLogout,
  completedSessions,
  checkInDays,
  gardenCount,
  anonymousMode,
  aliasName,
  reduceMotion,
  reminderEnabled,
  subscription,
  campus,
  onToggleAnonymous,
  onToggleReduceMotion,
  onToggleReminder,
  onResetDemo,
  onNavigate,
  onOpenPremium,
  onResumePayment,
}: ProfileViewProps) {
  const [history, setHistory] = useState<PaymentHistoryItem[] | null>(null);
  useEffect(() => {
    if (isGuest) return;
    let alive = true;
    api
      .getPayments()
      .then((rows) => alive && setHistory(rows))
      .catch(() => alive && setHistory([]));
    return () => {
      alive = false;
    };
  }, [isGuest, subscription]);
  const plusActive = hasPlusAccess(subscription);
  const remainingTrialDays = getRemainingTrialDays(subscription);
  const initials =
    userName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'SJ';

  return (
    <div
      className="pb-10 lg:pb-0 lg:mx-5 lg:mb-10 lg:bg-white lg:rounded-[24px] lg:border lg:border-[#E3EAF5] lg:shadow-[0_6px_20px_rgba(40,72,140,0.07)] lg:overflow-hidden"
      data-testid="profile-view"
    >
      <div className="lg:hidden">
      {/* Curved Teal Header */}
      <div className="relative bg-[#2F6BE0] text-white pt-6 pb-16 px-5 rounded-b-[36px] lg:rounded-[24px] lg:pt-8">
        <div className="flex flex-col items-center text-center">
          <div className="w-[84px] h-[84px] rounded-full bg-[#E6EEFD] border-4 border-white text-[#2F6BE0] flex items-center justify-center text-[28px] font-bold shadow-sm">
            {initials}
          </div>
          <h2 className="text-[20px] font-bold mt-3">{userName}</h2>
          <p className="text-[13px] text-white/85">
            {isGuest ? 'Akun tamu · data belum tersimpan permanen' : userEmail}
          </p>
        </div>
      </div>

      {/* Overlapping Summary Stats Card */}
      <div className="px-5 -mt-8 relative z-10">
        <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-4 shadow-[0_2px_8px_rgba(22,33,58,0.06)] grid grid-cols-3 text-center tabular-nums">
          <div>
            <p className="text-[18px] font-bold text-[#16213A]">{checkInDays}</p>
            <p className="text-[11px] text-[#5F6C85]">Hari check-in</p>
          </div>
          <div className="border-x border-[#E3EAF5]">
            <p className="text-[18px] font-bold text-[#16213A]">{gardenCount}</p>
            <p className="text-[11px] text-[#5F6C85]">Elemen taman</p>
          </div>
          <div>
            <p className="text-[18px] font-bold text-[#16213A]">{completedSessions}</p>
            <p className="text-[11px] text-[#5F6C85]">Sesi selesai</p>
          </div>
        </div>
      </div>
      </div>

      {/* Kepala profil desktop (menyatu dengan isi di bawahnya) */}
      <header className="hidden lg:block" data-testid="profile-card-desktop">
        <div className="relative h-[96px] bg-[linear-gradient(135deg,#3C7AEB_0%,#2F6BE0_55%,#2457BD_100%)] overflow-hidden">
          <span className="absolute right-[18%] -top-12 w-40 h-40 rounded-full bg-white/10" aria-hidden="true" />
          <span className="absolute -right-10 -bottom-16 w-36 h-36 rounded-full bg-white/10" aria-hidden="true" />
        </div>
        <div className="px-6 pb-5 flex items-end gap-5 border-b border-[#E3EAF5]">
          <div className="-mt-10 w-[88px] h-[88px] rounded-full bg-[#E6EEFD] border-4 border-white text-[#2F6BE0] flex items-center justify-center text-[28px] font-bold shadow-[0_4px_12px_rgba(22,33,58,0.12)] relative shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0 pt-3">
            <h2 className="text-[21px] font-bold text-[#16213A] leading-tight truncate">{userName}</h2>
            <p className="text-[13px] text-[#5F6C85] truncate">
              {isGuest ? 'Akun tamu · data belum tersimpan permanen' : userEmail}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#E6EEFD] text-[#2457BD] text-[11px] font-semibold px-2.5 py-1">
                {subscription.plan === 'plus' ? 'MindaLega Plus' : subscription.plan === 'trial' && plusActive ? 'Uji coba Plus' : 'Paket Gratis'}
              </span>
              {campus && (
                <span className="rounded-full bg-[#E6F6EE] text-[#1F7A4D] text-[11px] font-semibold px-2.5 py-1">
                  Mitra {campus.name}
                </span>
              )}
              {anonymousMode && (
                <span className="rounded-full bg-[#F1ECFB] text-[#5B3FA3] text-[11px] font-semibold px-2.5 py-1">Mode anonim</span>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 tabular-nums text-center shrink-0">
            {[
              [checkInDays, 'Hari check-in'],
              [gardenCount, 'Elemen taman'],
              [completedSessions, 'Sesi selesai'],
            ].map(([value, label], i) => (
              <div key={label as string} className={`px-5 ${i > 0 ? 'border-l border-[#E3EAF5]' : ''}`}>
                <p className="text-[22px] font-bold text-[#16213A] leading-none">{value}</p>
                <p className="mt-1.5 text-[11px] text-[#5F6C85] whitespace-nowrap">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="px-5 mt-4 space-y-4 lg:space-y-0 lg:p-6 lg:mt-0 lg:grid lg:grid-cols-2 lg:gap-4 lg:items-start">

        {/* Unified Membership & Campus Card */}
        <div className="rounded-[16px] bg-white divide-y divide-[#DCE6F4] overflow-hidden lg:border lg:border-[#E3EAF5]">
          <div
            className="p-4 flex items-center justify-between gap-3"
            data-testid="profile-subscription-card"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-[#16213A] leading-snug">
                {subscription.plan === 'plus'
                  ? 'MindaLega Plus · Rp29.000/bln'
                  : subscription.plan === 'trial' && plusActive
                    ? `Uji Coba Gratis · Sisa ${remainingTrialDays} hari`
                    : 'Paket Gratis'}
              </p>
              <p className="text-[12px] text-[#5F6C85] mt-0.5 leading-snug">
                {plusActive
                  ? 'Jurnal tanpa batas, taman 30 hari, & hemat 15% aktif.'
                  : 'Coba gratis 7 hari atau langganan Rp29.000/bulan.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenPremium}
              className="min-h-[38px] px-3 rounded-[10px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {plusActive ? 'Kelola' : subscription.trialUsed ? 'Lihat Plus' : 'Coba 7 Hari'}
            </button>
          </div>

          {campus && (
            <div className="p-4 flex items-start gap-3" data-testid="profile-campus-card">
              <GraduationCap size={18} className="text-[#2F6BE0] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-semibold text-[#16213A]">Mitra {campus.name}</p>
                  <span className="rounded-full bg-[#E6F6EE] text-[#1F7A4D] text-[10.5px] font-bold px-2 py-0.5">Aktif</span>
                </div>
                <p className="text-[12px] text-[#5F6C85] mt-0.5">
                  Sisa <b className="text-[#16213A]">{campus.remaining}</b> dari {campus.sessionsPerStudent} sesi gratis bulan ini,
                  untuk psikolog mana pun.
                </p>
                <div className="mt-2 h-1.5 rounded-full bg-[#EEF2F8] overflow-hidden" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[#2F6BE0]"
                    style={{ width: `${campus.sessionsPerStudent ? (Math.min(campus.usedThisMonth, campus.sessionsPerStudent) / campus.sessionsPerStudent) * 100 : 0}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#97A2B8] mt-1.5">
                  Kampus hanya menerima angka pemakaian, bukan cerita atau identitasmu.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Preferences */}
        <div className="rounded-[16px] bg-white border border-[#E3EAF5] divide-y divide-[#E3EAF5]">
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Shield size={18} className="text-[#2F6BE0] shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#16213A]">Mode Anonim Default</p>
                <p className="text-[12px] text-[#5F6C85]">Pakai nama samaran ({aliasName})</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={anonymousMode}
              aria-label="Mode Anonim Default"
              onClick={() => onToggleAnonymous(!anonymousMode)}
              className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                anonymousMode ? 'bg-[#2F6BE0] justify-end' : 'bg-[#C5D0E2] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white block" />
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Bell size={18} className="text-[#2F6BE0] shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#16213A]">Pengingat Napas Malam</p>
                <p className="text-[12px] text-[#5F6C85]">Sapaan lembut jam 20:00 WIB</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              aria-label="Pengingat Napas Malam"
              onClick={() => onToggleReminder(!reminderEnabled)}
              className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                reminderEnabled ? 'bg-[#2F6BE0] justify-end' : 'bg-[#C5D0E2] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white block" />
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SlidersHorizontal size={18} className="text-[#2F6BE0] shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#16213A]">Kurangi Animasi 3D</p>
                <p className="text-[12px] text-[#5F6C85]">Gerak lebih minim di Taman Tenang</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reduceMotion}
              aria-label="Kurangi Animasi"
              onClick={() => onToggleReduceMotion(!reduceMotion)}
              className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                reduceMotion ? 'bg-[#2F6BE0] justify-end' : 'bg-[#C5D0E2] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white block" />
            </button>
          </div>
        </div>

        {/* Shortcuts & Reset */}
        <div className="rounded-[16px] bg-white border border-[#E3EAF5] divide-y divide-[#E3EAF5]">
          <button
            type="button"
            onClick={() => onNavigate('skrining')}
            className="w-full px-4 py-3.5 text-left flex items-center justify-between text-[14px] font-semibold text-[#16213A] hover:bg-[#EEF4FC]/50 cursor-pointer"
          >
            <span>Cek Perasaan</span>
            <ChevronRight size={16} className="text-[#5F6C85]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('jurnal')}
            className="w-full px-4 py-3.5 text-left flex items-center justify-between text-[14px] font-semibold text-[#16213A] hover:bg-[#EEF4FC]/50 cursor-pointer"
          >
            <span>Jurnal Mood</span>
            <ChevronRight size={16} className="text-[#5F6C85]" />
          </button>
        </div>

        {/* Riwayat pembayaran */}
        {!isGuest && (
          <section className="rounded-[16px] bg-white border border-[#E3EAF5] lg:col-span-2" data-testid="payment-history">
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <Receipt size={18} className="text-[#2F6BE0]" />
              <h3 className="text-[14px] font-semibold text-[#16213A]">Riwayat pembayaran</h3>
            </div>
            {history === null ? (
              <p className="px-4 pb-4 text-[12.5px] text-[#5F6C85]">Memuat...</p>
            ) : history.length === 0 ? (
              <p className="px-4 pb-4 text-[12.5px] text-[#5F6C85]">Belum ada pembayaran.</p>
            ) : (
              <ul className="divide-y divide-[#E3EAF5]">
                {history.slice(0, 8).map((h) => (
                  <li key={h.id} className="px-4 py-3 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-[#16213A] truncate">{h.title}</p>
                      <p className="text-[11.5px] text-[#5F6C85] truncate">
                        {new Date(h.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {h.method ? ` · ${h.method.replace(/_/g, ' ')}` : ''}
                        {h.orderId ? ` · ${h.orderId}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-[13.5px] font-bold text-[#16213A] tabular-nums">{formatRupiah(h.amount)}</p>
                      <PaymentPill status={h.status} />
                    </div>
                    {h.checkout && onResumePayment && (
                      <button
                        type="button"
                        onClick={() => onResumePayment(h.checkout!)}
                        className="min-h-[34px] px-3 rounded-[10px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Bayar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] rounded-[12px] border border-[#E3EAF5] text-[#C2553A] hover:bg-[#FDECE4] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          data-testid="profile-logout"
        >
          <LogOut size={17} />
          <span>{isGuest ? 'Keluar & buat akun' : 'Keluar'}</span>
        </button>

        {canResetDemo && (
        <button
          type="button"
          onClick={onResetDemo}
          className="w-full min-h-[44px] rounded-[12px] text-[#5F6C85] hover:text-[#16213A] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer lg:col-span-2"
        >
          <RotateCcw size={15} />
          <span>Reset data contoh ke awal</span>
        </button>
        )}
      </div>
    </div>
  );
}

const PAYMENT_LABEL: Record<PaymentStatus, [string, string]> = {
  menunggu: ['Menunggu', 'bg-[#FFF4DE] text-[#8A5A00]'],
  berhasil: ['Berhasil', 'bg-[#E6F6EE] text-[#1F7A4D]'],
  gagal: ['Gagal', 'bg-[#FDECE4] text-[#9A4A2A]'],
  kedaluwarsa: ['Kedaluwarsa', 'bg-[#EEF2F8] text-[#5F6C85]'],
  refund: ['Refund', 'bg-[#F1ECFB] text-[#5B3FA3]'],
};

function PaymentPill({ status }: { status: PaymentStatus }) {
  const [label, cls] = PAYMENT_LABEL[status] ?? PAYMENT_LABEL.gagal;
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[10.5px] font-bold ${cls}`}>{label}</span>;
}
