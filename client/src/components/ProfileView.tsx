import React from 'react';
import { Bell, ChevronRight, GraduationCap, LogOut, RotateCcw, Shield, SlidersHorizontal } from 'lucide-react';
import type { ScreenId, SubscriptionInfo, CampusInfo } from '../types/mindalega';
import { getRemainingTrialDays, hasPlusAccess } from '../utils/logic';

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
}: ProfileViewProps) {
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
      className="pb-10 lg:px-5 lg:grid lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] lg:gap-6 lg:items-start"
      data-testid="profile-view"
    >
      <div className="lg:sticky lg:top-2">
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

      <div className="px-5 mt-4 space-y-4 lg:px-0 lg:mt-0">

        {/* Unified Membership & Campus Card */}
        <div className="rounded-[16px] bg-white divide-y divide-[#DCE6F4] overflow-hidden">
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
              <div>
                <p className="text-[14px] font-semibold text-[#16213A]">Paket Kampus Aktif</p>
                <p className="text-[12px] text-[#5F6C85] mt-0.5">
                  {campus.name} · {campus.sessionsPerStudent} sesi gratis/bulan bersama psikolog mitra. Terpakai bulan
                  ini: {Math.min(campus.usedThisMonth, campus.sessionsPerStudent)}/{campus.sessionsPerStudent}.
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
          className="w-full min-h-[44px] rounded-[12px] text-[#5F6C85] hover:text-[#16213A] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw size={15} />
          <span>Reset data contoh ke awal</span>
        </button>
        )}
      </div>
    </div>
  );
}
