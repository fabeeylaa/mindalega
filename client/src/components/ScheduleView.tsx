import React, { useMemo, useState } from 'react';
import { CalendarClock, FileText, Video, MessageSquare, X } from 'lucide-react';
import type {
  Booking,
  BookingStatus,
  JournalMessage,
  MoodCheckIn,
  Psychologist,
  ScreeningResult,
} from '../types/sehatjiwa';
import { formatIsoDateOffset } from '../data/seedData';
import { buildPsychologistSummary, formatIndonesianDateLabel } from '../utils/logic';
import { PsychologistAvatar } from './MoodVisuals';

interface ScheduleViewProps {
  bookings: Booking[];
  psychologists: Psychologist[];
  moodHistory: MoodCheckIn[];
  journalMessages: JournalMessage[];
  screeningResult: ScreeningResult | null;
  shareSummary: boolean;
  onToggleShareSummary: (val: boolean) => void;
  onJoinSession: (bookingId: string) => void;
  onRescheduleBooking: (bookingId: string, newDate: string, newSlot: string) => void;
  onCancelBooking: (bookingId: string) => void;
  onFindPsychologist: () => void;
}

export function ScheduleView({
  bookings,
  psychologists,
  moodHistory,
  journalMessages,
  screeningResult,
  shareSummary,
  onToggleShareSummary,
  onJoinSession,
  onRescheduleBooking,
  onCancelBooking,
  onFindPsychologist,
}: ScheduleViewProps) {
  const [tab, setTab] = useState<BookingStatus>('akan_datang');
  const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState(formatIsoDateOffset(1));
  const [newSlot, setNewSlot] = useState('19:30');

  const summaryText = useMemo(
    () => buildPsychologistSummary(moodHistory, journalMessages, screeningResult),
    [moodHistory, journalMessages, screeningResult],
  );

  const filteredBookings = useMemo(
    () => bookings.filter((b) => b.status === tab),
    [bookings, tab],
  );

  // Group by Indonesian date label (Hari ini / Besok / etc.)
  const grouped = useMemo(() => {
    const groups: Array<{ date: string; label: string; items: Booking[] }> = [];
    const sorted = [...filteredBookings].sort((a, b) => a.date.localeCompare(b.date));
    for (const item of sorted) {
      const label = formatIndonesianDateLabel(item.date);
      const existing = groups.find((g) => g.date === item.date);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({ date: item.date, label, items: [item] });
      }
    }
    return groups;
  }, [filteredBookings]);

  const openReschedule = (bk: Booking) => {
    setEditingBooking(bk);
    setNewDate(bk.date);
    setNewSlot(bk.timeSlot);
  };

  return (
    <div className="px-5 pt-4 pb-6 space-y-5 bg-white relative" data-testid="schedule-view">
      {/* Status Tabs */}
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-[#EEF4F2] border border-[#E4ECE9]"
        role="tablist"
        aria-label="Status jadwal"
      >
        {(
          [
            { id: 'akan_datang', label: 'Akan datang' },
            { id: 'selesai', label: 'Selesai' },
            { id: 'dibatalkan', label: 'Dibatalkan' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] rounded-[10px] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active ? 'bg-white text-[#2E7D6E] shadow-xs' : 'text-[#6F7F7A] hover:text-[#1F2A27]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Ringkasan untuk psikolog */}
      <section className="rounded-[16px] bg-[#EEF4F2] border border-[#DCE7E3] p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#E3F0EC] text-[#2E7D6E] flex items-center justify-center shrink-0">
              <FileText size={16} />
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-[#1F2A27]">Ringkasan untuk psikolog</h2>
              <p className="text-[11px] text-[#6F7F7A]">
                Dari jurnal mood & skrining singkatmu
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={shareSummary}
            aria-label="Bagikan ke psikolog"
            onClick={() => onToggleShareSummary(!shareSummary)}
            className={`min-w-[48px] h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
              shareSummary ? 'bg-[#2E7D6E] justify-end' : 'bg-[#C7D5D0] justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
          </button>
        </div>

        <p className="text-[13px] text-[#1F2A27] leading-relaxed bg-white rounded-[12px] border border-[#E4ECE9] p-3">
          {summaryText}
        </p>

        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[#6F7F7A]">Bagikan ke psikolog sebelum sesi</span>
          <span className={`font-semibold ${shareSummary ? 'text-[#2E7D6E]' : 'text-[#6F7F7A]'}`}>
            {shareSummary ? 'Aktif' : 'Tidak dibagikan'}
          </span>
        </div>
      </section>

      {/* Bookings List */}
      {grouped.length === 0 ? (
        <div className="rounded-[16px] bg-white border border-[#E4ECE9] p-6 text-center space-y-3">
          <CalendarClock size={28} className="mx-auto text-[#6F7F7A]" strokeWidth={1.6} />
          <div>
            <p className="text-[15px] font-semibold text-[#1F2A27]">Belum ada jadwal di sini</p>
            <p className="text-[13px] text-[#6F7F7A] mt-0.5">
              Kamu bisa pilih psikolog yang cocok kapan pun kamu siap.
            </p>
          </div>
          <button
            type="button"
            onClick={onFindPsychologist}
            className="min-h-[44px] px-5 rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[14px] font-semibold cursor-pointer"
          >
            Cari Psikolog
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => (
            <section key={group.date} className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[#1F2A27]">{group.label}</h3>
              {group.items.map((bk) => {
                const psych = psychologists.find((p) => p.id === bk.psychologistId);
                if (!psych) return null;
                return (
                  <div
                    key={bk.id}
                    className="rounded-[16px] bg-white border border-[#E4ECE9] p-4 shadow-[0_1px_3px_rgba(31,42,39,0.04)] space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <PsychologistAvatar
                        src={psych.photo}
                        name={psych.name}
                        className="w-13 h-13 rounded-full"
                        online={psych.online}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] font-bold text-[#1F2A27] truncate">
                          {psych.name}
                        </p>
                        <p className="text-[12px] text-[#6F7F7A] truncate">
                          {psych.specialization}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[12px] font-medium text-[#2E7D6E] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            {bk.mode === 'video' ? <Video size={13} /> : <MessageSquare size={13} />}
                            {bk.mode === 'video' ? 'Video Call' : 'Chat'}
                          </span>
                          <span>·</span>
                          <span>{bk.timeSlot} WIB</span>
                        </div>
                      </div>
                    </div>

                    {bk.status === 'akan_datang' && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openReschedule(bk)}
                          className="min-h-[42px] rounded-[12px] border border-[#E4ECE9] bg-white hover:bg-[#EEF4F2] text-[#1F2A27] text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          Ubah jadwal
                        </button>
                        <button
                          type="button"
                          onClick={() => onJoinSession(bk.id)}
                          className="min-h-[42px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          Gabung
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {/* Reschedule / Cancel Modal */}
      {editingBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Ubah jadwal sesi"
        >
          <div className="w-full max-w-[390px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#1F2A27]">Ubah jadwal sesi</h3>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EEF4F2] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-[13px] font-semibold text-[#1F2A27] mb-1.5">Pilih tanggal baru</p>
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((off) => {
                    const iso = formatIsoDateOffset(off);
                    const active = newDate === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setNewDate(iso)}
                        className={`min-h-[42px] rounded-[12px] border text-[13px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-[#E3F0EC] border-[#2E7D6E] text-[#2E7D6E]'
                            : 'bg-white border-[#E4ECE9] text-[#1F2A27]'
                        }`}
                      >
                        {formatIndonesianDateLabel(iso)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[13px] font-semibold text-[#1F2A27] mb-1.5">Pilih jam baru</p>
                <div className="grid grid-cols-4 gap-2">
                  {['10:00', '14:00', '19:30', '20:30'].map((slot) => {
                    const active = newSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setNewSlot(slot)}
                        className={`min-h-[40px] rounded-[10px] border text-[13px] font-semibold tabular-nums cursor-pointer ${
                          active
                            ? 'bg-[#E3F0EC] border-[#2E7D6E] text-[#2E7D6E]'
                            : 'bg-white border-[#E4ECE9] text-[#1F2A27]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onRescheduleBooking(editingBooking.id, newDate, newSlot);
                  setEditingBooking(null);
                }}
                className="w-full min-h-[46px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[14px] font-semibold cursor-pointer"
              >
                Simpan perubahan jadwal
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelBooking(editingBooking.id);
                  setEditingBooking(null);
                }}
                className="w-full min-h-[44px] rounded-[12px] border border-[#E4ECE9] text-[#6F7F7A] hover:text-[#1F2A27] text-[13px] font-semibold cursor-pointer"
              >
                Batalkan sesi ini
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
