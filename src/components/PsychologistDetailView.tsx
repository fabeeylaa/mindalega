import React, { useMemo, useState } from 'react';
import { CalendarCheck, MessageSquare, Star, Video } from 'lucide-react';
import type { Psychologist, SessionMode } from '../types/sehatjiwa';
import { formatIsoDateOffset } from '../data/seedData';
import { computeSessionPrice, formatRupiah } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';

interface PsychologistDetailViewProps {
  psychologist: Psychologist;
  plusActive: boolean;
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
  const pricing = computeSessionPrice(psychologist.price, psychologist.originalPrice, plusActive);

  const handlePeriodChange = (nextPeriod: 'pagi' | 'siang' | 'malam') => {
    setPeriod(nextPeriod);
    setSelectedSlot(SLOTS_BY_PERIOD[nextPeriod][0]);
  };

  return (
    <div className="px-5 pt-4 pb-8 space-y-5 bg-white" data-testid="psychologist-detail-view">
      {/* Header Profile */}
      <div className="flex items-start gap-4">
        <PsychologistAvatar
          src={psychologist.photo}
          name={psychologist.name}
          className="w-20 h-20 rounded-[18px]"
          online={psychologist.online}
        />
        <div className="flex-1 min-w-0">
          {psychologist.campusCovered && (
            <p className="mb-1 text-[11px] font-semibold text-[#2E7D6E]">
              {psychologist.campusLabel}
            </p>
          )}
          <h2 className="text-[20px] font-bold text-[#1F2A27] leading-tight">
            {psychologist.name}
          </h2>
          <p className="text-[13px] text-[#6F7F7A]">{psychologist.degree}</p>
          <p className="text-[13px] font-semibold text-[#2E7D6E] mt-1">
            {psychologist.specialization}
          </p>
        </div>
      </div>

      {/* Topic Metadata (unboxed with typographic dot separators) */}
      <p className="text-[12px] font-medium text-[#6F7F7A] leading-relaxed">
        Fokus topik: {psychologist.topics.join(' · ')}
      </p>

      {/* 3 Stats Row */}
      <div className="grid grid-cols-3 gap-2.5 rounded-[16px] bg-[#EEF4F2] border border-[#E4ECE9] p-3.5 text-center tabular-nums">
        <div>
          <p className="text-[16px] font-bold text-[#1F2A27]">{psychologist.experienceYears} thn</p>
          <p className="text-[11px] text-[#6F7F7A]">Pengalaman</p>
        </div>
        <div className="border-x border-[#D6E3DF]">
          <p className="text-[16px] font-bold text-[#1F2A27]">{psychologist.sessionCount}+</p>
          <p className="text-[11px] text-[#6F7F7A]">Sesi selesai</p>
        </div>
        <div>
          <p className="text-[16px] font-bold text-[#1F2A27] inline-flex items-center justify-center gap-1">
            <Star size={14} className="fill-[#F2B84B] text-[#F2B84B]" />
            {psychologist.rating.toFixed(1)}
          </p>
          <p className="text-[11px] text-[#6F7F7A]">{psychologist.reviewCount} ulasan</p>
        </div>
      </div>

      {/* Tentang */}
      <section className="space-y-1.5">
        <h3 className="text-[16px] font-semibold text-[#1F2A27]">Tentang psikolog</h3>
        <p className="text-[14px] text-[#6F7F7A] leading-relaxed">{psychologist.bio}</p>
      </section>

      {/* Horizontal Date Picker */}
      <section className="space-y-2.5">
        <h3 className="text-[16px] font-semibold text-[#1F2A27]">Pilih tanggal</h3>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {dateOptions.map((d) => {
            const active = selectedDate === d.iso;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                aria-pressed={active}
                className={`min-w-[74px] min-h-[58px] px-3 py-2 rounded-[14px] border flex flex-col items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2E7D6E] border-[#2E7D6E] text-white'
                    : 'bg-white border-[#E4ECE9] text-[#1F2A27] hover:bg-[#EEF4F2]'
                }`}
              >
                <span className={`text-[11px] ${active ? 'text-white/85' : 'text-[#6F7F7A]'}`}>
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
        <h3 className="text-[16px] font-semibold text-[#1F2A27]">Pilih jam sesi</h3>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-[#EEF4F2]">
          {(['pagi', 'siang', 'malam'] as const).map((p) => {
            const active = period === p;
            const label = p === 'pagi' ? 'Pagi' : p === 'siang' ? 'Siang' : 'Malam';
            return (
              <button
                key={p}
                type="button"
                onClick={() => handlePeriodChange(p)}
                className={`min-h-[38px] rounded-[10px] text-[13px] font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-white text-[#2E7D6E] shadow-xs' : 'text-[#6F7F7A] hover:text-[#1F2A27]'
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
                className={`min-h-[44px] rounded-[12px] border text-[13px] font-semibold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E3F0EC] border-[#2E7D6E] text-[#2E7D6E]'
                    : 'bg-white border-[#E4ECE9] text-[#1F2A27] hover:bg-[#EEF4F2]'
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
        <h3 className="text-[16px] font-semibold text-[#1F2A27]">Pilih cara ngobrol</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!psychologist.formats.includes('video')}
            onClick={() => setMode('video')}
            className={`min-h-[52px] rounded-[14px] border px-3 flex items-center justify-center gap-2 text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              mode === 'video'
                ? 'bg-[#E3F0EC] border-[#2E7D6E] text-[#2E7D6E]'
                : 'bg-white border-[#E4ECE9] text-[#1F2A27]'
            }`}
          >
            <Video size={17} />
            <span>Video Call</span>
          </button>

          <button
            type="button"
            disabled={!psychologist.formats.includes('chat')}
            onClick={() => setMode('chat')}
            className={`min-h-[52px] rounded-[14px] border px-3 flex items-center justify-center gap-2 text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              mode === 'chat'
                ? 'bg-[#E3F0EC] border-[#2E7D6E] text-[#2E7D6E]'
                : 'bg-white border-[#E4ECE9] text-[#1F2A27]'
            }`}
          >
            <MessageSquare size={17} />
            <span>Chat</span>
          </button>
        </div>
      </section>

      {/* Pesan Sesi CTA */}
      <div className="pt-2 border-t border-[#E4ECE9] space-y-2">
        {!plusActive && psychologist.price > 0 && (
          <button
            type="button"
            onClick={onOpenPremium}
            className="text-[12px] font-semibold text-[#2E7D6E] hover:text-[#256A5D] cursor-pointer"
          >
            Hemat 15% dengan SehatJiwa Plus (Gratis 7 hari) →
          </button>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="tabular-nums">
            <p className="text-[11px] text-[#6F7F7A]">
              {pricing.isPlusDiscount ? 'Biaya sesi (Hemat 15% Plus)' : 'Biaya sesi 50 menit'}
            </p>
            <div className="flex items-baseline gap-1.5">
              {pricing.crossedPrice ? (
                <span className="text-[12px] text-[#6F7F7A] line-through">
                  {formatRupiah(pricing.crossedPrice)}
                </span>
              ) : null}
              <p className="text-[17px] font-bold text-[#1F2A27]">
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
            className="flex-1 min-h-[48px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <CalendarCheck size={18} />
            <span>Pesan Sesi</span>
          </button>
        </div>
      </div>
    </div>
  );
}
