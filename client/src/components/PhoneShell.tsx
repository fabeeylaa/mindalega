import React, { useEffect, useRef } from 'react';
import { ArrowLeft, BarChart3, Bell, Calendar, ClipboardCheck, Home, Leaf, MessageCircle, Phone, User } from 'lucide-react';
import type { ScreenId } from '../types/mindalega';
import { BrandLogo } from './BrandLogo';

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
  /** Jumlah notifikasi belum dibaca (lonceng). */
  notificationCount?: number;
  /** Jumlah hasil konsultasi yang belum dibaca. */
  newResultCount?: number;
  hideBottomNav?: boolean;
  hideTopBar?: boolean;
  children: React.ReactNode;
}

const SIDE_ITEMS: Array<{ screen: ScreenId; label: string; icon: React.ReactNode }> = [
  { screen: 'beranda', label: 'Beranda', icon: <Home size={19} strokeWidth={1.9} /> },
  { screen: 'jadwal', label: 'Jadwal', icon: <Calendar size={19} strokeWidth={1.9} /> },
  { screen: 'taman-tenang', label: 'Taman Tenang', icon: <Leaf size={19} strokeWidth={1.9} /> },
  { screen: 'analisis-mood', label: 'Analisis Mood', icon: <BarChart3 size={19} strokeWidth={1.9} /> },
  { screen: 'hasil-konsultasi', label: 'Hasil Konsultasi', icon: <ClipboardCheck size={19} strokeWidth={1.9} /> },
  { screen: 'pesan', label: 'Pesan', icon: <MessageCircle size={19} strokeWidth={1.9} /> },
  { screen: 'profil', label: 'Profil', icon: <User size={19} strokeWidth={1.9} /> },
];

/**
 * Lebar konten di desktop. Semua layar memakai lebar yang sama dengan judul
 * halaman, supaya rata kiri dengan judul dan tidak terlihat sempit di tengah.
 * Layar berbentuk formulir pendek tetap dibatasi supaya baris teks tidak terlalu panjang.
 */
const DESKTOP_MAX = 'lg:max-w-[1160px]';
const NARROW_SCREENS: ScreenId[] = ['skrining', 'perasaan'];

/** Sapaan sesuai jam di perangkat user. */
export function greeting(): string {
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
  notificationCount = 0,
  newResultCount = 0,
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

  // Di HP, saat keyboard ditutup browser kadang menyisakan halaman tergeser ke atas
  // (menu bawah jadi "melayang"). Kembalikan posisi halaman ke paling atas.
  useEffect(() => {
    const reset = () => {
      if (window.innerWidth >= 768 || window.scrollY === 0) return;
      window.scrollTo(0, 0);
    };
    const onFocusOut = () => window.setTimeout(reset, 120);
    window.addEventListener('focusout', onFocusOut);
    window.visualViewport?.addEventListener('resize', reset);
    return () => {
      window.removeEventListener('focusout', onFocusOut);
      window.visualViewport?.removeEventListener('resize', reset);
    };
  }, []);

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

  const tabClass = (tab: typeof activeTab) =>
    `min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] transition-colors cursor-pointer ${
      activeTab === tab ? 'text-[#2F6BE0] font-semibold' : 'text-[#8A96AD] font-medium hover:text-[#5F6C85]'
    }`;

  return (
    <div className="h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible w-full bg-[#EEF4FC] md:bg-[#DCE6F4] flex flex-col items-center justify-start md:justify-center md:py-5 lg:py-0 lg:block">
      <div
        className="w-full md:max-w-[390px] h-[100dvh] md:h-[844px] bg-[#EEF4FC] md:rounded-[36px] md:shadow-[0_24px_60px_rgba(20,40,90,0.16)] lg:max-w-none lg:h-screen lg:rounded-none lg:shadow-none flex flex-col lg:flex-row relative overflow-hidden"
        data-testid="phone-frame"
      >
        {!hideBottomNav && (
          <aside
            className="hidden lg:flex w-[256px] shrink-0 flex-col bg-white border-r border-[#E3EAF5] px-4 py-6"
            aria-label="Menu samping"
          >
            <button
              type="button"
              onClick={() => onNavigate('beranda')}
              aria-label="MindaLega, ke Beranda"
              className="flex items-center px-3 cursor-pointer"
            >
              <BrandLogo size={40} />
            </button>
            <nav className="mt-8 space-y-1" aria-label="Navigasi utama desktop">
              {SIDE_ITEMS.map((item) => {
                const active =
                  currentScreen === item.screen ||
                  (item.screen === 'beranda' && ['daftar-psikolog', 'detail-psikolog', 'perasaan'].includes(currentScreen));
                return (
                  <button
                    key={item.screen}
                    type="button"
                    onClick={() => onNavigate(item.screen)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full h-11 px-3 rounded-[12px] flex items-center gap-3 text-[14px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E6EEFD] text-[#2F6BE0] font-bold'
                        : 'text-[#5F6C85] font-semibold hover:bg-[#F3F7FE] hover:text-[#16213A]'
                    }`}
                  >
                    {item.icon}
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.screen === 'pesan' && unreadCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#2F6BE0] text-white text-[11px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                    {item.screen === 'hasil-konsultasi' && newResultCount > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#1F9D6B] text-white text-[11px] font-bold flex items-center justify-center">
                        {newResultCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="mt-auto rounded-[16px] bg-[#FCEBEB] p-4">
              <p className="text-[13px] font-bold text-[#16213A]">Butuh bantuan sekarang?</p>
              <p className="text-[12px] text-[#5F6C85] mt-1 leading-snug">Napas pelan dulu, lalu hubungi layanan darurat.</p>
              <button
                type="button"
                onClick={() => onNavigate('darurat')}
                className="mt-3 w-full h-10 rounded-[12px] bg-[#D64545] hover:bg-[#BE3939] text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Phone size={14} strokeWidth={2} />
                Bantuan Darurat
              </button>
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {!hideTopBar && !isConsultation && (
          <header
            className={`shrink-0 z-30 px-5 pt-3 pb-2 lg:px-0 lg:pt-6 lg:pb-3 ${
              isProfile ? 'bg-[#2F6BE0] text-white lg:bg-[#EEF4FC] lg:text-[#16213A]' : 'bg-[#EEF4FC] text-[#16213A]'
            }`}
          >
            <div className={`flex items-center justify-between gap-2 lg:mx-auto lg:px-10 ${DESKTOP_MAX}`}>
            <div className="flex items-center gap-2 min-w-0">
              {showBack && onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label="Kembali"
                  className={`w-10 h-10 rounded-[14px] flex items-center justify-center transition-colors cursor-pointer ${
                    isProfile
                      ? 'bg-white/15 hover:bg-white/25 text-white'
                      : 'bg-white shadow-[0_4px_14px_rgba(40,72,140,0.08)] text-[#16213A] hover:bg-[#F6F9FE]'
                  }`}
                >
                  <ArrowLeft size={19} strokeWidth={1.9} />
                </button>
              ) : null}

              {isHome && (
                <h1 className="hidden lg:block text-[24px] font-extrabold tracking-[-0.02em] text-[#16213A]">Beranda</h1>
              )}
              {isHome ? (
                <div className="flex items-center lg:hidden">
                  <BrandLogo size={32} />
                </div>
              ) : (
                <h1
                  className={`text-[17px] lg:text-[24px] lg:font-extrabold font-bold truncate tracking-[-0.01em] ${
                    isProfile ? 'text-white lg:text-[#16213A]' : 'text-[#16213A]'
                  }`}
                >
                  {title || 'MindaLega'}
                </h1>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('darurat')}
                aria-label="Bantuan Darurat"
                className="lg:hidden h-[34px] px-3 rounded-[12px] bg-[#FCEBEB] hover:bg-[#F9DCDC] text-[#D64545] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Phone size={14} strokeWidth={2} />
                <span>Darurat</span>
              </button>
              {isHome && (
                <button
                  type="button"
                  onClick={() => onNavigate('notifikasi')}
                  aria-label={notificationCount > 0 ? `Notifikasi, ${notificationCount} belum dibaca` : 'Notifikasi'}
                  className="relative w-10 h-10 rounded-[14px] bg-white shadow-[0_4px_14px_rgba(40,72,140,0.08)] flex items-center justify-center text-[#16213A] hover:bg-[#F6F9FE] transition-colors cursor-pointer"
                >
                  <Bell size={18} strokeWidth={1.85} />
                  {notificationCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D64545] text-white text-[10px] font-bold flex items-center justify-center border-2 border-white box-content">
                      {notificationCount}
                    </span>
                  )}
                </button>
              )}
            </div>
            </div>
          </header>
        )}

        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto overflow-x-hidden bg-[#EEF4FC] ${
            !hideBottomNav && currentScreen !== 'jurnal' && currentScreen !== 'pesan'
              ? 'pb-6'
              : ''
          }`}
        >
          <div
            className={`lg:mx-auto lg:px-5 ${DESKTOP_MAX} ${
              currentScreen === 'jurnal' || currentScreen === 'pesan' ? 'h-full lg:pt-2 lg:pb-6' : 'lg:pt-2 lg:pb-10'
            }`}
          >
            <div className={NARROW_SCREENS.includes(currentScreen) ? 'lg:max-w-[760px]' : 'h-full'}>{children}</div>
          </div>
        </main>

        {!hideBottomNav && (
          <nav
            aria-label="Navigasi utama"
            className="lg:hidden shrink-0 bg-white rounded-t-[24px] shadow-[0_-6px_24px_rgba(40,72,140,0.08)] px-2 pt-2 pb-3 relative z-30"
          >
            <div className="grid grid-cols-5 items-end">
              <button
                type="button"
                onClick={() => onNavigate('beranda')}
                aria-current={activeTab === 'beranda' ? 'page' : undefined}
                className={tabClass('beranda')}
              >
                <Home size={21} strokeWidth={activeTab === 'beranda' ? 2.1 : 1.7} />
                <span>Beranda</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('jadwal')}
                aria-current={activeTab === 'jadwal' ? 'page' : undefined}
                className={tabClass('jadwal')}
              >
                <Calendar size={21} strokeWidth={activeTab === 'jadwal' ? 2.1 : 1.7} />
                <span>Jadwal</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('taman-tenang')}
                aria-label="Taman Tenang"
                aria-current={activeTab === 'taman' ? 'page' : undefined}
                className="group flex flex-col items-center justify-end cursor-pointer"
              >
                <span
                  className={`-mt-8 w-[58px] h-[58px] rounded-full flex items-center justify-center border-[5px] border-white shadow-[0_8px_20px_rgba(47,107,224,0.35)] transition-transform group-active:scale-95 text-white ${
                    activeTab === 'taman' ? 'bg-[#2457BD]' : 'bg-[#2F6BE0] group-hover:bg-[#2457BD]'
                  }`}
                >
                  <Leaf size={23} strokeWidth={2} />
                </span>
                <span
                  className={`text-[11px] mt-1 whitespace-nowrap font-semibold ${
                    activeTab === 'taman' ? 'text-[#2F6BE0]' : 'text-[#16213A]'
                  }`}
                >
                  Taman Tenang
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('pesan')}
                aria-current={activeTab === 'pesan' ? 'page' : undefined}
                className={`relative ${tabClass('pesan')}`}
              >
                <div className="relative">
                  <MessageCircle size={21} strokeWidth={activeTab === 'pesan' ? 2.1 : 1.7} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#2F6BE0] text-white text-[9px] font-bold flex items-center justify-center">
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
                className={tabClass('profil')}
              >
                <User size={21} strokeWidth={activeTab === 'profil' ? 2.1 : 1.7} />
                <span>Profil</span>
              </button>
            </div>
          </nav>
        )}
        </div>
      </div>
    </div>
  );
}
