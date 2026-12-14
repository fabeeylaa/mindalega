import React, { useMemo, useState } from 'react';
import { CalendarCheck, MessageSquare, Star, Video } from 'lucide-react';
import type { CampusInfo, Psychologist, SessionMode } from '../types/mindalega';
import { formatIsoDateOffset } from '../data/seedData';
import { computeSessionPrice, formatRupiah } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';

interface PsychologistDetailViewProps {
  psychologist: Psychologist;
  plusActive: boolean;
  campus?: CampusInfo | null;
  onOpenPremium: () => void;
  onBookSession: (payload: {
    psychologistId: string;
    date: string;
    timeSlot: string;
    period: 'pagi' | 'siang' | 'malam';
    mode: SessionMode;
  }) => void;
}

const SLOTS_BY_PERIOD: Record<'pagi' | 'siang' | 'malam', string[]> = {
  pagi: ['08:30', '09:30', '10:30', '11:30'],
  siang: ['13:00', '14:00', '15:30', '16:30'],
  malam: ['18:30', '19:30', '20:30', '21:15'],
};

export function PsychologistDetailView({
  psychologist,
  plusActive,
  campus = null,
  onOpenPremium,
  onBookSession,
}: PsychologistDetailViewProps) {
  const dateOptions = useMemo(() => {
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return Array.from({ length: 6 }, (_, i) => {
      const iso = formatIsoDateOffset(i);
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return {
        iso,
        topLabel: i === 0 ? 'Hari ini' : i === 1 ? 'Besok' : dayNames[dt.getDay()],
        dateNum: `${d} ${monthNames[m - 1]}`,
      };
    });
  }, []);

  const [selectedDate, setSelectedDate] = useState(dateOptions[0].iso);
  const [period, setPeriod] = useState<'pagi' | 'siang' | 'malam'>('malam');
  const [selectedSlot, setSelectedSlot] = useState('19:30');
  const [mode, setMode] = useState<SessionMode>(
    psychologist.formats.includes('video') ? 'video' : 'chat',
  );

  const slots = SLOTS_BY_PERIOD[period];
  const pricing = computeSessionPrice(psychologist.price, psychologist.originalPrice, plusActive, (campus?.remaining ?? 0) > 0);

  const handlePeriodChange = (nextPeriod: 'pagi' | 'siang' | 'malam') => {
    setPeriod(nextPeriod);
    setSelectedSlot(SLOTS_BY_PERIOD[nextPeriod][0]);
  };

  return (
    <div className="px-5 pt-2 pb-8 space-y-5" data-testid="psychologist-detail-view">
      {/* Kartu profil */}
      <section className="rounded-[20px] bg-white shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)] px-4 pt-5 pb-4 text-center">
        <PsychologistAvatar
          src={psychologist.photo}
          name={psychologist.name}
          className="w-20 h-20 rounded-full mx-auto"
          online={psychologist.online}
        />
        <h2 className="text-[18px] font-extrabold text-[#16213A] leading-tight tracking-[-0.01em] mt-3">
          {psychologist.name}
        </h2>
        <p className="text-[12.5px] text-[#5F6C85] mt-0.5">{psychologist.degree}</p>
        <div className="flex flex-wrap justify-center gap-1.5 mt-2.5">
          {psychologist.online && (
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-[#E3F5EC] text-[#1F9D6B]">Online</span>
          )}
          <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-[#E6EEFD] text-[#2F6BE0]">
            {psychologist.specialization}
          </span>
          {psychologist.campusCovered && (
            <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-[#FDF1DD] text-[#9A6514]">
              {psychologist.campusLabel || 'Ditanggung kampus'}
            </span>
          )}
        </div>
        <div className="grid grid-cols-3 mt-4 rounded-[16px] bg-[#F3F7FE] py-3 tabular-nums">
          <div>
            <p className="text-[15px] font-bold text-[#16213A]">{psychologist.experienceYears} thn</p>
            <p className="text-[11px] text-[#5F6C85]">Pengalaman</p>
          </div>
          <div className="border-x border-[#E3EAF5]">
            <p className="text-[15px] font-bold text-[#16213A]">{psychologist.sessionCount}+</p>
            <p className="text-[11px] text-[#5F6C85]">Sesi selesai</p>
          </div>
          <div>
            <p className="text-[15px] font-bold text-[#16213A] inline-flex items-center justify-center gap-1">
              <Star size={14} className="fill-[#F2B84B] text-[#F2B84B]" />
              {psychologist.rating.toFixed(1)}
            </p>
            <p className="text-[11px] text-[#5F6C85]">{psychologist.reviewCount} ulasan</p>
          </div>
        </div>
      </section>

      {/* Tentang */}
      <section className="rounded-[20px] bg-white shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)] p-4">
        <h3 className="text-[14.5px] font-bold text-[#16213A]">Tentang</h3>
        <p className="text-[13px] text-[#5F6C85] leading-relaxed mt-1.5">{psychologist.bio}</p>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {psychologist.topics.map((t) => (
            <span key={t} className="text-[11px] font-semibold px-2.5 py-1 rounded-[8px] bg-[#F3F7FE] text-[#5F6C85]">
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* Horizontal Date Picker */}
      <section className="space-y-2.5">
        <h3 className="text-[16px] font-bold text-[#16213A] tracking-[-0.01em]">Pilih tanggal</h3>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pt-0.5 pb-2">
          {dateOptions.map((d) => {
            const active = selectedDate === d.iso;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                aria-pressed={active}
                className={`min-w-[70px] min-h-[58px] px-3 py-2 rounded-[14px] flex flex-col items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2F6BE0] text-white shadow-[0_6px_16px_rgba(47,107,224,0.3)]'
                    : 'bg-white text-[#16213A] hover:text-[#2F6BE0] shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]'
                }`}
              >
                <span className={`text-[11px] ${active ? 'text-white/85' : 'text-[#5F6C85]'}`}>
                  {d.topLabel}
                </span>
                <span className="text-[13px] font-bold tabular-nums mt-0.5">{d.dateNum}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pagi / Siang / Malam Tabs + Slot Grid */}
      <section className="space-y-3">
        <h3 className="text-[16px] font-bold text-[#16213A] tracking-[-0.01em]">Pilih jam sesi</h3>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-[14px] bg-[#E3EAF5]">
          {(['pagi', 'siang', 'malam'] as const).map((p) => {
            const active = period === p;
            const label = p === 'pagi' ? 'Pagi' : p === 'siang' ? 'Siang' : 'Malam';
            return (
              <button
                key={p}
                type="button"
                onClick={() => handlePeriodChange(p)}
                className={`min-h-[38px] rounded-[10px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-white text-[#2F6BE0] shadow-xs' : 'text-[#5F6C85] hover:text-[#16213A]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-4 gap-2">
          {slots.map((slot) => {
            const active = selectedSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setSelectedSlot(slot)}
                aria-pressed={active}
                className={`min-h-[42px] rounded-[12px] text-[13px] font-bold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E6EEFD] text-[#2F6BE0] ring-[1.5px] ring-inset ring-[#2F6BE0]'
                    : 'bg-white text-[#16213A] hover:text-[#2F6BE0] shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]'
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode Chat / Video */}
      <section className="space-y-2.5">
        <h3 className="text-[16px] font-bold text-[#16213A] tracking-[-0.01em]">Pilih cara ngobrol</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!psychologist.formats.includes('video')}
            onClick={() => setMode('video')}
            className={`min-h-[48px] rounded-[14px] px-3 flex items-center justify-center gap-2 text-[13.5px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              mode === 'video'
                ? 'bg-[#F3F7FE] text-[#2F6BE0] ring-[1.5px] ring-inset ring-[#2F6BE0]'
                : 'bg-white text-[#16213A] shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]'
            }`}
          >
            <Video size={17} />
            <span>Video Call</span>
          </button>

          <button
            type="button"
            disabled={!psychologist.formats.includes('chat')}
            onClick={() => setMode('chat')}
            className={`min-h-[48px] rounded-[14px] px-3 flex items-center justify-center gap-2 text-[13.5px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              mode === 'chat'
                ? 'bg-[#F3F7FE] text-[#2F6BE0] ring-[1.5px] ring-inset ring-[#2F6BE0]'
                : 'bg-white text-[#16213A] shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)]'
            }`}
          >
            <MessageSquare size={17} />
            <span>Chat</span>
          </button>
        </div>
      </section>

      {/* Pesan Sesi CTA */}
      <div className="sticky -bottom-6 z-10 -mx-5 -mb-8 px-5 pt-3 pb-9 bg-[#EEF4FC] space-y-2">
        <div className="rounded-[20px] bg-white shadow-[0_6px_20px_rgba(40,72,140,0.07),0_1px_3px_rgba(40,72,140,0.05)] p-3.5 space-y-2">
        {!plusActive && psychologist.price > 0 && (
          <button
            type="button"
            onClick={onOpenPremium}
            className="text-[12px] font-semibold text-[#2F6BE0] hover:text-[#2457BD] cursor-pointer"
          >
            Hemat 15% dengan MindaLega Plus (Gratis 7 hari) →
          </button>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="tabular-nums">
            <p className="text-[11px] text-[#5F6C85]">
              {pricing.isCampus && campus
                ? `Kuota ${campus.name} · sisa ${campus.remaining} sesi`
                : pricing.isPlusDiscount
                  ? 'Biaya sesi (Hemat 15% Plus)'
                  : 'Biaya sesi 50 menit'}
            </p>
            <div className="flex items-baseline gap-1.5">
              {pricing.crossedPrice ? (
                <span className="text-[12px] text-[#5F6C85] line-through">
                  {formatRupiah(pricing.crossedPrice)}
                </span>
              ) : null}
              <p className="text-[17px] font-bold text-[#16213A]">
                {pricing.finalPrice === 0 ? 'Gratis' : formatRupiah(pricing.finalPrice)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onBookSession({
                psychologistId: psychologist.id,
                date: selectedDate,
                timeSlot: selectedSlot,
                period,
                mode,
              })
            }
            className="flex-1 min-h-[48px] rounded-[14px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <CalendarCheck size={18} />
            <span>{pricing.finalPrice > 0 ? 'Bayar & Pesan' : 'Pesan Sesi'}</span>
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
