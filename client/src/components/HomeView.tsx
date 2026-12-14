import React from 'react';
import {
  ArrowRight,
  BookHeart,
  Calendar,
  ChevronRight,
  Clock,
  ClipboardList,
  GraduationCap,
  Leaf,
  MessageCircle,
  Search,
  SlidersHorizontal,
  Star,
  Video,
  Wind,
} from 'lucide-react';
import type {
  Booking,
  CampusInfo,
  MoodCheckIn,
  MoodType,
  Psychologist,
  ScreenId,
  SubscriptionInfo,
} from '../types/mindalega';
import { FEELING_TOPICS, MOOD_OPTIONS, formatIsoDateOffset } from '../data/seedData';
import {
  computeSessionPrice,
  formatIndonesianDateLabel,
  formatRupiah,
  getRemainingTrialDays,
  hasPlusAccess,
} from '../utils/logic';
import { OrganicMoodShape, PsychologistAvatar } from './MoodVisuals';
import { greeting } from './PhoneShell';

interface HomeViewProps {
  userName: string;
  todayMood: MoodType | null;
  moodHistory: MoodCheckIn[];
  psychologists: Psychologist[];
  bookings?: Booking[];
  subscription: SubscriptionInfo;
  campus?: CampusInfo | null;
  onSelectMood: (mood: MoodType) => void;
  onNavigate: (screen: ScreenId) => void;
  onSelectFeeling: (feelingId: string) => void;
  onSelectPsychologist: (psychologistId: string) => void;
}

export function HomeView({
  userName,
  todayMood,
  moodHistory,
  psychologists,
  bookings = [],
  subscription,
  campus = null,
  onSelectMood,
  onNavigate,
  onSelectFeeling,
  onSelectPsychologist,
}: HomeViewProps) {
  const plusActive = hasPlusAccess(subscription);
  const remainingTrialDays = getRemainingTrialDays(subscription);
  const isAnxiousMood = todayMood === 'cemas' || todayMood === 'kewalahan';
  const isCalmMood = todayMood === 'tenang';

  const onlinePsychologists = psychologists.filter((p) => p.online).slice(0, 2);
  const homeFeelings = FEELING_TOPICS.filter((f) => f.featuredOnHome);

  // Build 7-day strand ending today
  const sevenDayStrip = Array.from({ length: 7 }, (_, i) => {
    const offset = i - 6;
    const iso = formatIsoDateOffset(offset);
    const found = moodHistory.find((m) => m.date === iso);
    const mood: MoodType | null =
      offset === 0 && todayMood ? todayMood : found ? found.mood : null;
    const dayLetters = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const [y, m, d] = iso.split('-').map(Number);
    const dayIdx = new Date(y, m - 1, d).getDay();
    return {
      iso,
      dayShort: offset === 0 ? 'Hari ini' : dayLetters[dayIdx],
      label: formatIndonesianDateLabel(iso),
      mood,
    };
  });

  const moodDotColor = (mood: MoodType | null) => {
    switch (mood) {
      case 'tenang':
        return '#7FD1B9';
      case 'biasa':
        return '#A5D4C8';
      case 'cemas':
        return '#F2B694';
      case 'sedih':
        return '#C3B1E1';
      case 'kewalahan':
        return '#E8A5B8';
      default:
        return '#E3EAF5';
    }
  };

  const upcoming = bookings
    .filter((b) => b.status === 'akan_datang')
    .sort((a, b) => `${a.date} ${a.timeSlot}`.localeCompare(`${b.date} ${b.timeSlot}`))[0];
  const upcomingPsych = upcoming ? psychologists.find((p) => p.id === upcoming.psychologistId) : undefined;

  const cardShadow = 'shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]';

  const sectionHeader = (title: string, action?: { label: string; onClick: () => void }) => (
    <div className="flex items-baseline justify-between mb-2.5">
      <h2 className="text-[16px] font-bold text-[#16213A] tracking-[-0.01em]">{title}</h2>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="text-[12.5px] font-semibold text-[#2F6BE0] hover:text-[#2457BD] inline-flex items-center gap-0.5 cursor-pointer"
        >
          {action.label}
          <ChevronRight size={14} />
        </button>
      )}
    </div>
  );

  const services: Array<{
    label: string;
    sub: string;
    screen: ScreenId;
    icon: React.ReactNode;
    bg: string;
    fg: string;
  }> = [
    { label: 'Konsultasi', sub: 'Chat atau video', screen: 'daftar-psikolog', icon: <Video size={20} />, bg: '#E6EEFD', fg: '#2F6BE0' },
    { label: 'Cek Perasaan', sub: '2 menit', screen: 'skrining', icon: <ClipboardList size={20} />, bg: '#E3F5EC', fg: '#1F9D6B' },
    { label: 'Jurnal Mood', sub: 'Tulis harian', screen: 'jurnal', icon: <BookHeart size={20} />, bg: '#FDF1DD', fg: '#B7791F' },
    { label: 'Taman Tenang', sub: 'Napas 60 dtk', screen: 'taman-tenang', icon: <Leaf size={20} />, bg: '#EEE9FA', fg: '#6B54B8' },
  ];

  const renderAvailablePsychologists = () => (
    <section aria-label="Psikolog tersedia sekarang">
      {sectionHeader('Psikolog tersedia sekarang', {
        label: 'Lihat semua',
        onClick: () => onNavigate('daftar-psikolog'),
      })}
      <div className="space-y-3">
        {onlinePsychologists.map((p) => {
          const pricing = computeSessionPrice(p.price, p.originalPrice, plusActive, (campus?.remaining ?? 0) > 0);
          return (
            <div key={p.id} className={`rounded-[20px] bg-white p-3.5 flex items-center gap-3 ${cardShadow}`}>
              <PsychologistAvatar src={p.photo} name={p.name} className="w-[52px] h-[52px] rounded-full" online />
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] font-bold text-[#16213A] truncate">{p.name}</p>
                <p className="text-[12px] text-[#5F6C85] truncate">{p.specialization}</p>
                <div className="flex items-center gap-1.5 text-[12px] mt-1 tabular-nums">
                  <Star size={13} className="fill-[#F2B84B] text-[#F2B84B]" />
                  <span className="font-semibold text-[#16213A]">{p.rating.toFixed(1)}</span>
                  <span className="text-[#97A2B8]">·</span>
                  {(pricing.isPlusDiscount || pricing.isCampus) && pricing.crossedPrice ? (
                    <span className="text-[11px] text-[#97A2B8] line-through">{formatRupiah(pricing.crossedPrice)}</span>
                  ) : null}
                  <span className="font-bold text-[#16213A]">{pricing.finalPrice === 0 ? 'Gratis' : formatRupiah(pricing.finalPrice)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectPsychologist(p.id)}
                className="h-9 px-3.5 rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[12.5px] font-bold cursor-pointer transition-colors shrink-0"
              >
                Konsultasi
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="px-5 pt-2 pb-6 space-y-5" data-testid="home-view">
      {/* Sapaan */}
      <section>
        <p className="text-[14px] font-medium text-[#5F6C85]">
          {greeting()}, {userName}
        </p>
        <h2 className="text-[24px] leading-[1.22] font-extrabold tracking-[-0.02em] text-[#16213A] mt-1">
          Pelan-pelan aja,
          <br />
          kita jaga <span className="text-[#2F6BE0]">pikiranmu</span>.
        </h2>

        <div className="flex gap-2.5 mt-4">
          <button
            type="button"
            onClick={() => onNavigate('daftar-psikolog')}
            className={`flex-1 h-12 rounded-[16px] bg-white px-4 flex items-center gap-2.5 text-[13.5px] text-[#97A2B8] text-left cursor-pointer ${cardShadow}`}
          >
            <Search size={19} strokeWidth={1.8} />
            <span className="truncate">Cari psikolog atau perasaan…</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('perasaan')}
            aria-label="Cari lewat perasaan"
            className={`w-12 h-12 rounded-[16px] bg-white flex items-center justify-center text-[#2F6BE0] cursor-pointer ${cardShadow}`}
          >
            <SlidersHorizontal size={19} strokeWidth={1.8} />
          </button>
        </div>
      </section>

      {/* Mitra kampus */}
      {campus && (
        <button
          type="button"
          onClick={() => onNavigate('daftar-psikolog')}
          className={`w-full text-left rounded-[20px] bg-white p-4 flex items-center gap-3.5 cursor-pointer ${cardShadow}`}
          data-testid="home-campus-card"
        >
          <span className="w-11 h-11 rounded-[14px] bg-[#E6EEFD] text-[#2F6BE0] flex items-center justify-center shrink-0">
            <GraduationCap size={22} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="inline-flex items-center rounded-full bg-[#E6EEFD] text-[#2457BD] text-[10.5px] font-bold px-2 py-0.5">
              Mitra {campus.name}
            </span>
            <span className="block mt-1 text-[14px] font-bold text-[#16213A]">
              {campus.remaining > 0
                ? `${campus.remaining} dari ${campus.sessionsPerStudent} sesi gratis tersisa bulan ini`
                : 'Sesi gratis bulan ini sudah terpakai'}
            </span>
            <span className="block text-[12px] text-[#5F6C85]">
              {campus.remaining > 0 ? 'Pilih psikolog mana pun, biaya Rp0.' : 'Jatah kembali awal bulan depan.'}
            </span>
          </span>
          <ChevronRight size={18} className="text-[#97A2B8] shrink-0" />
        </button>
      )}

      {/* Banner Jadwalkan Konsultasi */}
      <section className="relative overflow-hidden rounded-[22px] bg-[#2F6BE0] text-white p-[18px]">
        <span
          className="absolute -right-10 -bottom-16 w-[190px] h-[190px] rounded-full bg-white/[0.09]"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-[190px]">
          <h2 className="text-[18px] font-bold">Jadwalkan Konsultasi</h2>
          <p className="text-[12.5px] text-white/85 mt-1.5 leading-relaxed">
            Ngobrol dengan psikolog berlisensi, lewat chat atau video.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('daftar-psikolog')}
            className="mt-3 h-[38px] px-4 rounded-[12px] bg-white text-[#2F6BE0] hover:bg-[#F3F7FE] text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            Pesan Sekarang
            <ArrowRight size={16} />
          </button>
        </div>
        <svg
          className="absolute right-4 top-4 z-10"
          width="100"
          height="100"
          viewBox="0 0 104 104"
          aria-hidden="true"
        >
          <rect x="8" y="16" width="80" height="74" rx="16" fill="#fff" opacity=".96" />
          <rect x="8" y="16" width="80" height="20" rx="10" fill="#D6E3FB" />
          <rect x="8" y="26" width="80" height="10" fill="#D6E3FB" />
          <rect x="26" y="8" width="8" height="18" rx="4" fill="#fff" stroke="#D6E3FB" strokeWidth="2" />
          <rect x="62" y="8" width="8" height="18" rx="4" fill="#fff" stroke="#D6E3FB" strokeWidth="2" />
          <g fill="#C5D7F8">
            <rect x="20" y="46" width="14" height="12" rx="4" />
            <rect x="41" y="46" width="14" height="12" rx="4" />
            <rect x="62" y="46" width="14" height="12" rx="4" />
            <rect x="20" y="66" width="14" height="12" rx="4" />
            <rect x="41" y="66" width="14" height="12" rx="4" />
          </g>
          <circle cx="78" cy="78" r="18" fill="#2F6BE0" stroke="#fff" strokeWidth="4" />
          <path d="m70 78 5.5 5.5L86 73" stroke="#fff" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </section>

      {/* Check-in mood */}
      <section className={`rounded-[20px] bg-white px-3 pt-3.5 pb-3 ${cardShadow}`} aria-label="Check-in hari ini">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[14.5px] font-bold text-[#16213A]">Hari ini lagi gimana?</h2>
          <span className="text-[11.5px] font-medium text-[#97A2B8]">Check-in 5 detik</span>
        </div>
        <div className="grid grid-cols-5 gap-1 mt-2.5">
          {MOOD_OPTIONS.map((opt) => {
            const active = todayMood === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectMood(opt.id)}
                aria-pressed={active}
                className={`py-2 rounded-[14px] flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                  active ? 'bg-[#E6EEFD]' : 'hover:bg-[#F3F7FE]'
                }`}
              >
                <OrganicMoodShape mood={opt.id} size={34} active={active} />
                <span
                  className={`text-[11px] leading-tight ${
                    active ? 'font-bold text-[#2F6BE0]' : 'font-semibold text-[#5F6C85]'
                  }`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Adaptif: cemas / kewalahan */}
      {isAnxiousMood && (
        <div className="space-y-5" data-testid="home-adaptive-anxious">
          <section className={`rounded-[20px] bg-white p-4 flex items-center justify-between gap-3 ${cardShadow}`}>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#2F6BE0]">Napas pelan dulu yuk</p>
              <h3 className="text-[15px] font-bold text-[#16213A] leading-snug mt-0.5">
                Tarik napas 60 detik di Taman Tenang
              </h3>
              <p className="text-[12.5px] text-[#5F6C85] mt-1">
                Bantu detak jantung lebih pelan sebelum lanjut beraktivitas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('taman-tenang')}
              className="h-11 px-4 rounded-[14px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[13px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Wind size={16} />
              Mulai
            </button>
          </section>
          {renderAvailablePsychologists()}
        </div>
      )}

      {/* Adaptif: tenang */}
      {isCalmMood && (
        <section
          className={`rounded-[20px] bg-white p-4 flex items-center justify-between gap-3 ${cardShadow}`}
          data-testid="home-adaptive-calm"
        >
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#2F6BE0]">Senang dengarnya, {userName}</p>
            <h3 className="text-[15px] font-bold text-[#16213A] leading-snug mt-0.5">
              Catat hal baik hari ini di Jurnal Mood
            </h3>
            <p className="text-[12.5px] text-[#5F6C85] mt-1">
              Simpan momen tenangmu supaya bisa dibaca ulang saat lagi capek.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('jurnal')}
            className="h-11 px-4 rounded-[14px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[13px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <BookHeart size={16} />
            Tulis
          </button>
        </section>
      )}

      {/* Jadwal terdekat */}
      {upcoming && upcomingPsych && (
        <section aria-label="Jadwal terdekat">
          {sectionHeader('Jadwal terdekat', { label: 'Lihat semua', onClick: () => onNavigate('jadwal') })}
          <button
            type="button"
            onClick={() => onNavigate('jadwal')}
            className={`w-full text-left rounded-[20px] bg-white p-3.5 flex items-center gap-3 cursor-pointer ${cardShadow}`}
          >
            <PsychologistAvatar src={upcomingPsych.photo} name={upcomingPsych.name} className="w-[50px] h-[50px] rounded-full" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-[#16213A] truncate">{upcomingPsych.name}</p>
                <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-[#E3F5EC] text-[#1F9D6B] shrink-0">
                  Terkonfirmasi
                </span>
              </div>
              <p className="text-[12px] text-[#5F6C85] truncate">{upcomingPsych.specialization}</p>
              <div className="flex items-center gap-3 mt-1.5 text-[11.5px] font-medium text-[#5F6C85]">
                <span className="inline-flex items-center gap-1">
                  <Calendar size={13} />
                  {formatIndonesianDateLabel(upcoming.date)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock size={13} />
                  {upcoming.timeSlot.replace(':', '.')}
                </span>
                <span className="inline-flex items-center gap-1">
                  {upcoming.mode === 'video' ? <Video size={13} /> : <MessageCircle size={13} />}
                  {upcoming.mode === 'video' ? 'Video' : 'Chat'}
                </span>
              </div>
            </div>
          </button>
        </section>
      )}

      {/* Layanan */}
      <section aria-label="Layanan">
        {sectionHeader('Layanan')}
        <div className="grid grid-cols-4 gap-2.5">
          {services.map((svc) => (
            <button
              key={svc.label}
              type="button"
              onClick={() => onNavigate(svc.screen)}
              className={`rounded-[18px] bg-white px-1 py-3 flex flex-col items-center text-center gap-2 cursor-pointer hover:-translate-y-0.5 transition-transform ${cardShadow}`}
            >
              <span
                className="w-11 h-11 rounded-[14px] flex items-center justify-center"
                style={{ backgroundColor: svc.bg, color: svc.fg }}
              >
                {svc.icon}
              </span>
              <span className="text-[11.5px] font-bold text-[#16213A] leading-tight">{svc.label}</span>
              <span className="text-[10px] text-[#97A2B8] leading-tight -mt-1">{svc.sub}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Cari lewat perasaan */}
      <section aria-label="Cari lewat perasaan">
        {sectionHeader('Cari lewat perasaan', { label: 'Semua topik', onClick: () => onNavigate('perasaan') })}
        <div className="flex flex-wrap gap-2">
          {homeFeelings.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectFeeling(topic.id)}
              className={`h-9 px-3.5 rounded-full bg-white text-[12.5px] font-semibold text-[#16213A] hover:text-[#2F6BE0] cursor-pointer transition-colors ${cardShadow}`}
            >
              {topic.title}
            </button>
          ))}
        </div>
      </section>

      {!isAnxiousMood && renderAvailablePsychologists()}

      {/* Pola mood 7 hari */}
      <section className={`rounded-[20px] bg-white p-4 ${cardShadow}`} aria-label="Strip Mood 7 hari">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-[14.5px] font-bold text-[#16213A]">Pola mood 7 hari</h2>
            <p className="text-[12px] text-[#5F6C85] mt-0.5">
              {isCalmMood
                ? 'Minggu ini ada beberapa momen tenang yang berhasil kamu jaga.'
                : 'Setiap perasaan valid. Lihat tamanmu tumbuh pelan-pelan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('taman-tenang')}
            className="text-[12px] font-semibold text-[#2F6BE0] hover:text-[#2457BD] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
          >
            Lihat taman
            <ChevronRight size={14} />
          </button>
        </div>
        <div className="relative mt-3.5">
          <div className="absolute left-4 right-4 top-[11px] h-[2px] bg-[#E3EAF5]" aria-hidden="true" />
          <div className="grid grid-cols-7 gap-1 relative z-10">
            {sevenDayStrip.map((day, idx) => (
              <button
                key={day.iso}
                type="button"
                onClick={() => onNavigate('taman-tenang')}
                title={`${day.label}: ${day.mood ?? 'Belum check-in'}`}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span
                  className="w-6 h-6 border-2 border-white transition-transform group-hover:scale-110"
                  style={{
                    backgroundColor: moodDotColor(day.mood),
                    borderRadius:
                      idx % 2 === 0 ? '54% 46% 58% 42% / 48% 55% 45% 52%' : '45% 55% 44% 56% / 56% 42% 58% 44%',
                  }}
                />
                <span className="text-[10px] font-medium text-[#5F6C85] truncate max-w-full">{day.dayShort}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* MindaLega Plus */}
      <button
        type="button"
        onClick={() => onNavigate('premium')}
        data-testid="home-plus-card"
        className={`w-full rounded-[20px] bg-white p-4 text-left flex items-center justify-between gap-3 cursor-pointer ${cardShadow}`}
      >
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#2F6BE0] leading-snug">
            {subscription.plan === 'plus'
              ? 'MindaLega Plus aktif'
              : subscription.plan === 'trial' && plusActive
                ? `Uji coba gratis · sisa ${remainingTrialDays} hari`
                : 'MindaLega Plus · coba gratis 7 hari'}
          </p>
          <p className="text-[12px] text-[#5F6C85] mt-0.5 leading-snug">
            {plusActive
              ? 'Jurnal tanpa batas, taman 30 hari, dan hemat 15% konsultasi.'
              : 'Curhat tanpa batas, taman 30 hari, hemat 15% sesi · Rp29.000/bln.'}
          </p>
        </div>
        <ChevronRight size={17} className="text-[#2F6BE0] shrink-0" />
      </button>
    </div>
  );
}
