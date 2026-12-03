import React, { useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Calendar,
  Home,
  MessageCircle,
  Search,
  User,
  Wind,
} from 'lucide-react';
import type { ScreenId } from '../types/sehatjiwa';

interface PhoneShellProps {
  currentScreen: ScreenId;
  title?: string;
  /** Nama user yang login, untuk sapaan di Beranda. */
  userName?: string;
  showBack?: boolean;
  onBack?: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenSearch?: () => void;
  unreadCount?: number;
  hideBottomNav?: boolean;
  hideTopBar?: boolean;
  children: React.ReactNode;
}

/** Sapaan sesuai jam di perangkat user. */
function greeting(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function PhoneShell({
  currentScreen,
  title,
  userName = 'Kamu',
  showBack = false,
  onBack,
  onNavigate,
  onOpenSearch,
  unreadCount = 0,
  hideBottomNav = false,
  hideTopBar = false,
  children,
}: PhoneShellProps) {
  const mainRef = useRef<HTMLElement | null>(null);
  const isHome = currentScreen === 'beranda';
  const isProfile = currentScreen === 'profil';
  const isConsultation = currentScreen === 'ruang-konsultasi';

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [currentScreen]);

  const activeTab: 'beranda' | 'jadwal' | 'pesan' | 'profil' | 'taman' | null =
    currentScreen === 'beranda'
      ? 'beranda'
      : currentScreen === 'jadwal'
        ? 'jadwal'
        : currentScreen === 'pesan'
          ? 'pesan'
          : currentScreen === 'profil'
            ? 'profil'
            : currentScreen === 'taman-tenang'
              ? 'taman'
              : null;

  return (
    <div className="min-h-screen w-full bg-[#EEF4F2] flex flex-col items-center justify-start md:justify-center md:py-5">
      <div
        className="w-full max-w-[390px] h-[100dvh] md:h-[844px] bg-white md:rounded-[32px] md:border md:border-[#DCE7E3] md:shadow-[0_18px_48px_rgba(31,42,39,0.08)] flex flex-col relative overflow-hidden"
        data-testid="phone-frame"
      >
        {!hideTopBar && !isConsultation && (
          <header
            className={`shrink-0 z-30 px-4 pt-3 pb-2.5 flex items-center justify-between gap-2 border-b ${
              isProfile
                ? 'bg-[#2E7D6E] border-[#256A5D] text-white'
                : 'bg-white border-[#E4ECE9] text-[#1F2A27]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {showBack && onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Kembali"
                  className={`min-w-[44px] min-h-[44px] -ml-2 rounded-full flex items-center justify-center transition-colors ${
                    isProfile ? 'hover:bg-white/15 text-white' : 'hover:bg-[#EEF4F2] text-[#1F2A27]'
                  }`}
                >
                  <ArrowLeft size={20} strokeWidth={1.9} />
                </button>
              ) : null}

              {isHome ? (
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#6F7F7A] leading-tight">SehatJiwa</p>
                  <h1 className="text-[16px] font-bold text-[#1F2A27] leading-tight whitespace-nowrap">
                    {greeting()}, {userName}
                  </h1>
                </div>
              ) : (
                <h1
                  className={`text-[16px] font-semibold truncate ${
                    isProfile ? 'text-white' : 'text-[#1F2A27]'
                  }`}
                >
                  {title || 'SehatJiwa'}
                </h1>
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              {isHome && (
                <>
                  <button
                    type="button"
                    onClick={() => (onOpenSearch ? onOpenSearch() : onNavigate('daftar-psikolog'))}
                    aria-label="Cari psikolog"
                    className="min-w-[40px] min-h-[44px] rounded-full flex items-center justify-center text-[#1F2A27] hover:bg-[#EEF4F2] transition-colors cursor-pointer"
                  >
                    <Search size={18} strokeWidth={1.85} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('pesan')}
                    aria-label="Notifikasi pesan"
                    className="relative min-w-[40px] min-h-[44px] rounded-full flex items-center justify-center text-[#1F2A27] hover:bg-[#EEF4F2] transition-colors cursor-pointer"
                  >
                    <Bell size={18} strokeWidth={1.85} />
                    {unreadCount > 0 && (
                      <span className="absolute top-2.5 right-2 w-2 h-2 rounded-full bg-[#2E7D6E]" />
                    )}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onNavigate('darurat')}
                aria-label="Bantuan Darurat"
                className="min-h-[36px] px-2.5 rounded-full bg-[#D64545] hover:bg-[#BE3939] text-white text-[12px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <AlertCircle size={13} strokeWidth={2.2} />
                <span>Darurat</span>
              </button>
            </div>
          </header>
        )}

        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto overflow-x-hidden bg-white ${
            !hideBottomNav && currentScreen !== 'jurnal' && currentScreen !== 'pesan'
              ? 'pb-6'
              : ''
          }`}
        >
          {children}
        </main>

        {!hideBottomNav && (
          <nav
            aria-label="Navigasi utama"
            className="shrink-0 bg-white border-t border-[#E4ECE9] px-2 pt-1.5 pb-2 relative z-30"
          >
            <div className="grid grid-cols-5 items-end">
              <button
                type="button"
                onClick={() => onNavigate('beranda')}
                aria-current={activeTab === 'beranda' ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  activeTab === 'beranda' ? 'text-[#2E7D6E] font-semibold' : 'text-[#6F7F7A]'
                }`}
              >
                <Home size={20} strokeWidth={activeTab === 'beranda' ? 2.2 : 1.75} />
                <span>Beranda</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('jadwal')}
                aria-current={activeTab === 'jadwal' ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  activeTab === 'jadwal' ? 'text-[#2E7D6E] font-semibold' : 'text-[#6F7F7A]'
                }`}
              >
                <Calendar size={20} strokeWidth={activeTab === 'jadwal' ? 2.2 : 1.75} />
                <span>Jadwal</span>
              </button>

              <div className="flex flex-col items-center justify-end -mt-5">
                <button
                  type="button"
                  onClick={() => onNavigate('taman-tenang')}
                  aria-label="Tenangkan Aku"
                  aria-current={activeTab === 'taman' ? 'page' : undefined}
                  className={`w-13 h-13 rounded-full flex items-center justify-center shadow-[0_6px_16px_rgba(46,125,110,0.28)] border-4 border-white transition-transform active:scale-95 cursor-pointer ${
                    activeTab === 'taman'
                      ? 'bg-[#256A5D] text-white'
                      : 'bg-[#2E7D6E] hover:bg-[#256A5D] text-white'
                  }`}
                >
                  <Wind size={22} strokeWidth={2} />
                </button>
                <span
                  className={`text-[10px] mt-0.5 whitespace-nowrap ${
                    activeTab === 'taman'
                      ? 'text-[#2E7D6E] font-semibold'
                      : 'text-[#1F2A27] font-medium'
                  }`}
                >
                  Tenangkan Aku
                </span>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('pesan')}
                aria-current={activeTab === 'pesan' ? 'page' : undefined}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  activeTab === 'pesan' ? 'text-[#2E7D6E] font-semibold' : 'text-[#6F7F7A]'
                }`}
              >
                <div className="relative">
                  <MessageCircle size={20} strokeWidth={activeTab === 'pesan' ? 2.2 : 1.75} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#2E7D6E] text-white text-[9px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <span>Pesan</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('profil')}
                aria-current={activeTab === 'profil' ? 'page' : undefined}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  activeTab === 'profil' ? 'text-[#2E7D6E] font-semibold' : 'text-[#6F7F7A]'
                }`}
              >
                <User size={20} strokeWidth={activeTab === 'profil' ? 2.2 : 1.75} />
                <span>Profil</span>
              </button>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
