import React from 'react';
import { ArrowRight, BookHeart, ChevronRight, Star, Wind } from 'lucide-react';
import type {
  MoodCheckIn,
  MoodType,
  Psychologist,
  ScreenId,
  SubscriptionInfo,
} from '../types/sehatjiwa';
import { FEELING_TOPICS, MOOD_OPTIONS, formatIsoDateOffset } from '../data/seedData';
import {
  computeSessionPrice,
  formatIndonesianDateLabel,
  formatRupiah,
  getRemainingTrialDays,
  hasPlusAccess,
} from '../utils/logic';
import { FeelingCircleIcon, OrganicMoodShape, PsychologistAvatar } from './MoodVisuals';

interface HomeViewProps {
  userName: string;
  todayMood: MoodType | null;
  moodHistory: MoodCheckIn[];
  psychologists: Psychologist[];
  subscription: SubscriptionInfo;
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
  subscription,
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
        return '#E4ECE9';
    }
  };

  const renderAvailablePsychologists = () => (
    <section className="space-y-2.5" aria-label="Psikolog tersedia sekarang">
      <div className="flex items-center justify-between">
        <h2 className="text-[17px] font-semibold text-[#1F2A27]">Psikolog tersedia sekarang</h2>
        <button
          type="button"
          onClick={() => onNavigate('daftar-psikolog')}
          className="text-[13px] font-semibold text-[#2E7D6E] hover:text-[#256A5D] min-h-[36px] px-1 cursor-pointer"
        >
          Lihat semua
        </button>
      </div>

      <div className="rounded-[16px] bg-white border border-[#E4ECE9] divide-y divide-[#E4ECE9] overflow-hidden">
        {onlinePsychologists.map((p) => {
          const pricing = computeSessionPrice(p.price, p.originalPrice, plusActive);
          return (
            <div key={p.id} className="p-4 flex items-center gap-3.5">
              <PsychologistAvatar src={p.photo} name={p.name} className="w-14 h-14 rounded-full" online />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-semibold text-[#1F2A27] truncate">{p.name}</p>
                  <span className="text-[11px] font-semibold text-[#2E7D6E] shrink-0">
                    Online
                  </span>
                </div>
                <p className="text-[12px] text-[#6F7F7A] truncate mt-0.5">
                  {p.degree} · {p.specialization}
                </p>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[12px] tabular-nums min-w-0">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1F2A27] shrink-0">
                      <Star size={13} className="fill-[#F2B84B] text-[#F2B84B]" />
                      {p.rating.toFixed(1)}
                    </span>
                    <span className="text-[#6F7F7A]" aria-hidden="true">·</span>
                    {pricing.isPlusDiscount && pricing.crossedPrice ? (
                      <span className="text-[11px] text-[#6F7F7A] line-through shrink-0">
                        {formatRupiah(pricing.crossedPrice)}
                      </span>
                    ) : null}
                    <span className="font-semibold text-[#1F2A27] truncate">
                      {formatRupiah(pricing.finalPrice)}/sesi
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPsychologist(p.id)}
                    className="min-h-[38px] px-3.5 rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] active:scale-[0.98] text-white text-[13px] font-semibold cursor-pointer transition-all shrink-0"
                  >
                    Konsultasi
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="px-5 pt-4 pb-6 space-y-6 bg-white" data-testid="home-view">
      {/* Check-in Card (Primary Tactile Anchor) */}
      <section
        className="rounded-[16px] bg-white border border-[#E4ECE9] p-4 shadow-[0_1px_3px_rgba(31,42,39,0.03)]"
        aria-label="Check-in hari ini"
      >
        <p className="text-[12px] font-medium text-[#6F7F7A]">Check-in hari ini</p>
        <h2 className="text-[18px] font-bold text-[#1F2A27] mt-0.5 text-balance">
          Hari ini lagi gimana?
        </h2>

        <div className="grid grid-cols-5 gap-1.5 mt-3.5">
          {MOOD_OPTIONS.map((opt) => {
            const active = todayMood === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectMood(opt.id)}
                aria-pressed={active}
                className={`min-h-[72px] rounded-[14px] py-2 px-1 flex flex-col items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E3F0EC] border-[#2E7D6E]'
                    : 'bg-white border-transparent hover:bg-[#EEF4F2]'
                }`}
              >
                <OrganicMoodShape mood={opt.id} size={38} active={active} />
                <span
                  className={`text-[11px] leading-tight text-center ${
                    active ? 'font-bold text-[#2E7D6E]' : 'font-medium text-[#1F2A27]'
                  }`}
                >
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Adaptive Block 1: If Cemas/Kewalahan -> Tenangkan Aku + Psikolog online right away */}
      {isAnxiousMood && (
        <div className="space-y-5" data-testid="home-adaptive-anxious">
          <section className="rounded-[16px] bg-[#E3F0EC] p-4 flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-[12px] font-semibold text-[#2E7D6E]">
                Napas pelan dulu yuk
              </p>
              <h3 className="text-[16px] font-bold text-[#1F2A27] leading-snug text-balance">
                Tarik napas 60 detik di Taman Tenang
              </h3>
              <p className="text-[13px] text-[#6F7F7A]">
                Bantu detak jantung lebih pelan sebelum lanjut beraktivitas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('taman-tenang')}
              className="min-h-[44px] px-4 rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[13px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Wind size={16} />
              <span>Mulai</span>
            </button>
          </section>

          {renderAvailablePsychologists()}
        </div>
      )}

      {/* Adaptive Block 2: If Tenang -> Jurnal Mood */}
      {isCalmMood && (
        <div className="space-y-3" data-testid="home-adaptive-calm">
          <section className="rounded-[16px] bg-[#EEF4F2] p-4 flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-[12px] font-semibold text-[#2E7D6E]">
                Senang dengarnya, {userName}
              </p>
              <h3 className="text-[16px] font-bold text-[#1F2A27] leading-snug text-balance">
                Catat hal baik hari ini di Jurnal Mood
              </h3>
              <p className="text-[13px] text-[#6F7F7A]">
                Simpan momen tenangmu supaya bisa dibaca ulang saat lagi capek.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('jurnal')}
              className="min-h-[44px] px-4 rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[13px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <BookHeart size={16} />
              <span>Tulis</span>
            </button>
          </section>
        </div>
      )}

      {/* Main Teal Banner */}
      <section className="rounded-[16px] bg-[#2E7D6E] text-white p-4.5 flex items-center justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <h2 className="text-[17px] font-bold leading-snug text-balance">
            Cari psikolog yang cocok buat kamu?
          </h2>
          <p className="text-[13px] text-white/85 leading-snug">
            Mulai dari perasaan yang lagi kamu rasakan, tanpa istilah ribet.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('perasaan')}
            className="min-h-[40px] px-3.5 rounded-[12px] bg-white text-[#2E7D6E] hover:bg-[#EEF4F2] active:scale-[0.98] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <span>Cari sekarang</span>
            <ArrowRight size={15} />
          </button>
        </div>
        <PsychologistAvatar
          src={psychologists[0].photo}
          name={psychologists[0].name}
          className="w-20 h-20 rounded-[14px]"
        />
      </section>

      {/* Cari lewat perasaan (open soft-tinted tiles, not heavy boxes) */}
      <section className="space-y-3" aria-label="Cari lewat perasaan">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-[#1F2A27]">Cari lewat perasaan</h2>
          <button
            type="button"
            onClick={() => onNavigate('perasaan')}
            className="text-[13px] font-semibold text-[#2E7D6E] hover:text-[#256A5D] min-h-[36px] px-1 cursor-pointer"
          >
            Semua topik
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {homeFeelings.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => onSelectFeeling(topic.id)}
              className="rounded-[16px] bg-[#EEF4F2]/75 hover:bg-[#E3F0EC] active:scale-[0.99] p-3.5 text-left flex flex-col gap-2.5 transition-all cursor-pointer min-h-[100px]"
            >
              <FeelingCircleIcon
                iconName={topic.iconName}
                pastelBg={topic.pastelBg}
                iconColor={topic.iconColor}
                size={38}
              />
              <span className="text-[13px] font-semibold text-[#1F2A27] leading-snug">
                {topic.title}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Default position for Available Psychologists if not already elevated above */}
      {!isAnxiousMood && renderAvailablePsychologists()}

      {/* Strip Mood 7 hari (clean flat mint block without nested bordered button) */}
      <section
        className="rounded-[16px] bg-[#EEF4F2] p-4 space-y-3.5"
        aria-label="Strip Mood 7 hari"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1F2A27]">Pola mood 7 hari</h2>
            <p className="text-[12px] text-[#6F7F7A]">
              {isCalmMood
                ? 'Minggu ini ada beberapa momen tenang yang berhasil kamu jaga.'
                : 'Setiap perasaan valid, yuk lihat tamanmu tumbuh pelan-pelan.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('taman-tenang')}
            className="min-h-[36px] px-2 text-[12px] font-semibold text-[#2E7D6E] hover:text-[#256A5D] inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
          >
            <span>Lihat taman</span>
            <ChevronRight size={14} />
          </button>
        </div>

        {/* Organic connected strand of 7 dots */}
        <div className="relative pt-1">
          <div
            className="absolute left-4 right-4 top-[17px] h-[2px] bg-[#D6E3DF]"
            aria-hidden="true"
          />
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
                  className="w-6 h-6 border-2 border-white shadow-xs transition-transform group-hover:scale-110"
                  style={{
                    backgroundColor: moodDotColor(day.mood),
                    borderRadius:
                      idx % 2 === 0 ? '54% 46% 58% 42% / 48% 55% 45% 52%' : '45% 55% 44% 56% / 56% 42% 58% 44%',
                  }}
                />
                <span className="text-[10px] font-medium text-[#6F7F7A] truncate max-w-full">
                  {day.dayShort}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Quick Links + Quiet Plus Row */}
      <div className="border-t border-[#E4ECE9] pt-2 divide-y divide-[#E4ECE9]">
        {!isCalmMood && (
          <>
            <button
              type="button"
              onClick={() => onNavigate('jurnal')}
              className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#EEF4F2]/50 rounded-[12px] px-1 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-[14px] font-semibold text-[#1F2A27]">Jurnal Mood</p>
                <p className="text-[12px] text-[#6F7F7A]">Curhat santai bareng teman refleksi</p>
              </div>
              <ChevronRight size={17} className="text-[#6F7F7A] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('skrining')}
              className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#EEF4F2]/50 rounded-[12px] px-1 transition-colors cursor-pointer"
            >
              <div>
                <p className="text-[14px] font-semibold text-[#1F2A27]">Cek Perasaan</p>
                <p className="text-[12px] text-[#6F7F7A]">7 pertanyaan singkat, 2 menit</p>
              </div>
              <ChevronRight size={17} className="text-[#6F7F7A] shrink-0" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onNavigate('premium')}
          data-testid="home-plus-card"
          className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#EEF4F2]/50 rounded-[12px] px-1 transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#2E7D6E] leading-snug">
              {subscription.plan === 'plus'
                ? 'SehatJiwa Plus Aktif'
                : subscription.plan === 'trial' && plusActive
                  ? `Uji Coba Gratis · Sisa ${remainingTrialDays} hari`
                  : 'SehatJiwa Plus · Coba gratis 7 hari'}
            </p>
            <p className="text-[12px] text-[#6F7F7A] mt-0.5 leading-snug">
              {plusActive
                ? 'Jurnal tanpa batas, taman 30 hari, & hemat 15% konsultasi aktif.'
                : 'Curhat tanpa batas, taman 30 hari, & hemat 15% sesi · Rp29.000/bln.'}
            </p>
          </div>
          <ChevronRight size={17} className="text-[#2E7D6E] shrink-0" />
        </button>
      </div>
    </div>
  );
}
