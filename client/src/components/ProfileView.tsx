import React from 'react';
import { Bell, ChevronRight, GraduationCap, LogOut, RotateCcw, Shield, SlidersHorizontal } from 'lucide-react';
import type { ScreenId, SubscriptionInfo } from '../types/sehatjiwa';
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
    <div className="bg-white pb-10" data-testid="profile-view">
      {/* Curved Teal Header */}
      <div className="relative bg-[#2E7D6E] text-white pt-6 pb-16 px-5 rounded-b-[36px]">
        <div className="flex flex-col items-center text-center">
          <div className="w-[84px] h-[84px] rounded-full bg-[#E3F0EC] border-4 border-white text-[#2E7D6E] flex items-center justify-center text-[28px] font-bold shadow-sm">
            {initials}
          </div>
          <h2 className="text-[20px] font-bold mt-3">{userName}</h2>
          <p className="text-[13px] text-white/85">
            {isGuest ? 'Akun tamu · data belum tersimpan permanen' : userEmail}
          </p>
        </div>
      </div>

      {/* Overlapping Summary Stats Card */}
      <div className="px-5 -mt-8 relative z-10 space-y-4">
        <div className="rounded-[16px] bg-white border border-[#E4ECE9] p-4 shadow-[0_2px_8px_rgba(31,42,39,0.06)] grid grid-cols-3 text-center tabular-nums">
          <div>
            <p className="text-[18px] font-bold text-[#1F2A27]">{checkInDays}</p>
            <p className="text-[11px] text-[#6F7F7A]">Hari check-in</p>
          </div>
          <div className="border-x border-[#E4ECE9]">
            <p className="text-[18px] font-bold text-[#1F2A27]">{gardenCount}</p>
            <p className="text-[11px] text-[#6F7F7A]">Elemen taman</p>
          </div>
          <div>
            <p className="text-[18px] font-bold text-[#1F2A27]">{completedSessions}</p>
            <p className="text-[11px] text-[#6F7F7A]">Sesi selesai</p>
          </div>
        </div>

        {/* Unified Membership & Campus Card */}
        <div className="rounded-[16px] bg-[#EEF4F2] divide-y divide-[#DCE7E3] overflow-hidden">
          <div
            className="p-4 flex items-center justify-between gap-3"
            data-testid="profile-subscription-card"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-bold text-[#1F2A27] leading-snug">
                {subscription.plan === 'plus'
                  ? 'SehatJiwa Plus · Rp29.000/bln'
                  : subscription.plan === 'trial' && plusActive
                    ? `Uji Coba Gratis · Sisa ${remainingTrialDays} hari`
                    : 'Paket Gratis'}
              </p>
              <p className="text-[12px] text-[#6F7F7A] mt-0.5 leading-snug">
                {plusActive
                  ? 'Jurnal tanpa batas, taman 30 hari, & hemat 15% aktif.'
                  : 'Coba gratis 7 hari atau langganan Rp29.000/bulan.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenPremium}
              className="min-h-[38px] px-3 rounded-[10px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {plusActive ? 'Kelola' : subscription.trialUsed ? 'Lihat Plus' : 'Coba 7 Hari'}
            </button>
          </div>

          <div className="p-4 flex items-start gap-3">
            <GraduationCap size={18} className="text-[#2E7D6E] shrink-0 mt-0.5" />
            <div>
              <p className="text-[14px] font-semibold text-[#1F2A27]">Paket Kampus Aktif</p>
              <p className="text-[12px] text-[#6F7F7A] mt-0.5">
                Universitas Indonesia · 2 sesi gratis/bulan bersama psikolog mitra.
              </p>
            </div>
          </div>
        </div>

        {/* Preferences */}
        <div className="rounded-[16px] bg-white border border-[#E4ECE9] divide-y divide-[#E4ECE9]">
          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Shield size={18} className="text-[#2E7D6E] shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#1F2A27]">Mode Anonim Default</p>
                <p className="text-[12px] text-[#6F7F7A]">Pakai nama samaran ({aliasName})</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={anonymousMode}
              aria-label="Mode Anonim Default"
              onClick={() => onToggleAnonymous(!anonymousMode)}
              className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                anonymousMode ? 'bg-[#2E7D6E] justify-end' : 'bg-[#C7D5D0] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white block" />
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Bell size={18} className="text-[#2E7D6E] shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#1F2A27]">Pengingat Napas Malam</p>
                <p className="text-[12px] text-[#6F7F7A]">Sapaan lembut jam 20:00 WIB</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminderEnabled}
              aria-label="Pengingat Napas Malam"
              onClick={() => onToggleReminder(!reminderEnabled)}
              className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                reminderEnabled ? 'bg-[#2E7D6E] justify-end' : 'bg-[#C7D5D0] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white block" />
            </button>
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SlidersHorizontal size={18} className="text-[#2E7D6E] shrink-0" />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#1F2A27]">Kurangi Animasi 3D</p>
                <p className="text-[12px] text-[#6F7F7A]">Gerak lebih minim di Taman Tenang</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reduceMotion}
              aria-label="Kurangi Animasi"
              onClick={() => onToggleReduceMotion(!reduceMotion)}
              className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                reduceMotion ? 'bg-[#2E7D6E] justify-end' : 'bg-[#C7D5D0] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white block" />
            </button>
          </div>
        </div>

        {/* Shortcuts & Reset */}
        <div className="rounded-[16px] bg-white border border-[#E4ECE9] divide-y divide-[#E4ECE9]">
          <button
            type="button"
            onClick={() => onNavigate('skrining')}
            className="w-full px-4 py-3.5 text-left flex items-center justify-between text-[14px] font-semibold text-[#1F2A27] hover:bg-[#EEF4F2]/50 cursor-pointer"
          >
            <span>Cek Perasaan</span>
            <ChevronRight size={16} className="text-[#6F7F7A]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('jurnal')}
            className="w-full px-4 py-3.5 text-left flex items-center justify-between text-[14px] font-semibold text-[#1F2A27] hover:bg-[#EEF4F2]/50 cursor-pointer"
          >
            <span>Jurnal Mood</span>
            <ChevronRight size={16} className="text-[#6F7F7A]" />
          </button>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] rounded-[12px] border border-[#E4ECE9] text-[#C2553A] hover:bg-[#FDECE4] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          data-testid="profile-logout"
        >
          <LogOut size={17} />
          <span>{isGuest ? 'Keluar & buat akun' : 'Keluar'}</span>
        </button>

        {canResetDemo && (
        <button
          type="button"
          onClick={onResetDemo}
          className="w-full min-h-[44px] rounded-[12px] text-[#6F7F7A] hover:text-[#1F2A27] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw size={15} />
          <span>Reset data contoh ke awal</span>
        </button>
        )}
      </div>
    </div>
  );
}
