import React, { useMemo, useState } from 'react';
import { CalendarClock, FileText, Video, MessageSquare, X } from 'lucide-react';
import type {
  Booking,
  BookingStatus,
  ConsultationResult,
  JournalMessage,
  MoodCheckIn,
  Psychologist,
  ScreeningResult,
} from '../types/mindalega';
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
  results: ConsultationResult[];
  onOpenResult: (resultId: string) => void;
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
  results,
  onOpenResult,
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
    <div
      className="px-5 pt-4 pb-6 space-y-5 relative lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-x-6 lg:gap-y-5 lg:items-start"
      data-testid="schedule-view"
    >
      {/* Status Tabs */}
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-white border border-[#E3EAF5] lg:col-start-1 lg:row-start-1"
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
                active ? 'bg-white text-[#2F6BE0] shadow-xs' : 'text-[#5F6C85] hover:text-[#16213A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Ringkasan untuk psikolog */}
      <section className="rounded-[16px] bg-white border border-[#DCE6F4] p-4 space-y-3 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#E6EEFD] text-[#2F6BE0] flex items-center justify-center shrink-0">
              <FileText size={16} />
            </div>
            <div>
              <h2 className="text-[14px] font-bold text-[#16213A]">Ringkasan untuk psikolog</h2>
              <p className="text-[11px] text-[#5F6C85]">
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
              shareSummary ? 'bg-[#2F6BE0] justify-end' : 'bg-[#C5D0E2] justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
          </button>
        </div>

        <p className="text-[13px] text-[#16213A] leading-relaxed bg-white rounded-[12px] border border-[#E3EAF5] p-3">
          {summaryText}
        </p>

        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[#5F6C85]">Bagikan ke psikolog sebelum sesi</span>
          <span className={`font-semibold ${shareSummary ? 'text-[#2F6BE0]' : 'text-[#5F6C85]'}`}>
            {shareSummary ? 'Aktif' : 'Tidak dibagikan'}
          </span>
        </div>
      </section>

      {/* Bookings List */}
      {grouped.length === 0 ? (
        <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-6 lg:py-12 text-center space-y-3 lg:col-start-1 lg:row-start-2">
          <CalendarClock size={28} className="mx-auto text-[#5F6C85]" strokeWidth={1.6} />
          <div>
            <p className="text-[15px] font-semibold text-[#16213A]">Belum ada jadwal di sini</p>
            <p className="text-[13px] text-[#5F6C85] mt-0.5">
              Kamu bisa pilih psikolog yang cocok kapan pun kamu siap.
            </p>
          </div>
          <button
            type="button"
            onClick={onFindPsychologist}
            className="min-h-[44px] px-5 rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
          >
            Cari Psikolog
          </button>
        </div>
      ) : (
        <div className="space-y-4 lg:col-start-1 lg:row-start-2">
          {grouped.map((group) => (
            <section key={group.date} className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[#16213A]">{group.label}</h3>
              <div className="space-y-2.5 xl:space-y-0 xl:grid xl:grid-cols-2 xl:gap-3 xl:items-start">
              {group.items.map((bk) => {
                const psych = psychologists.find((p) => p.id === bk.psychologistId);
                if (!psych) return null;
                return (
                  <div
                    key={bk.id}
                    className="rounded-[16px] bg-white border border-[#E3EAF5] p-4 shadow-[0_1px_3px_rgba(22,33,58,0.04)] space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <PsychologistAvatar
                        src={psych.photo}
                        name={psych.name}
                        className="w-13 h-13 rounded-full"
                        online={psych.online}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[15px] font-bold text-[#16213A] truncate">
                          {psych.name}
                        </p>
                        <p className="text-[12px] text-[#5F6C85] truncate">
                          {psych.specialization}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[12px] font-medium text-[#2F6BE0] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            {bk.mode === 'video' ? <Video size={13} /> : <MessageSquare size={13} />}
                            {bk.mode === 'video' ? 'Video Call' : 'Chat'}
                          </span>
                          <span>·</span>
                          <span>{bk.timeSlot} WIB</span>
                        </div>
                      </div>
                    </div>

                    {bk.status === 'selesai' &&
                      (() => {
                        const result = results.find((r) => r.bookingId === bk.id);
                        return result ? (
                          <button
                            type="button"
                            onClick={() => onOpenResult(result.id)}
                            className="w-full min-h-[42px] rounded-[12px] bg-[#E6EEFD] hover:bg-[#D9E5FC] text-[#2F6BE0] text-[13px] font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <FileText size={15} />
                            Lihat hasil konsultasi
                            {!result.readAt && (
                              <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#2F6BE0] text-white">Baru</span>
                            )}
                          </button>
                        ) : (
                          <p className="text-[12px] text-[#5F6C85] bg-[#F6F9FE] rounded-[10px] px-3 py-2">
                            Menunggu catatan hasil konsultasi dari psikolog. Kamu akan langsung dapat notifikasi begitu keluar.
                          </p>
                        );
                      })()}

                    {bk.status === 'akan_datang' && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openReschedule(bk)}
                          className="min-h-[42px] rounded-[12px] border border-[#E3EAF5] bg-white hover:bg-[#EEF4FC] text-[#16213A] text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          Ubah jadwal
                        </button>
                        <button
                          type="button"
                          onClick={() => onJoinSession(bk.id)}
                          className="min-h-[42px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          Gabung
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              </div>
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
          <div className="w-full md:max-w-[390px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#16213A]">Ubah jadwal sesi</h3>
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EEF4FC] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-[13px] font-semibold text-[#16213A] mb-1.5">Pilih tanggal baru</p>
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
                            ? 'bg-[#E6EEFD] border-[#2F6BE0] text-[#2F6BE0]'
                            : 'bg-white border-[#E3EAF5] text-[#16213A]'
                        }`}
                      >
                        {formatIndonesianDateLabel(iso)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[13px] font-semibold text-[#16213A] mb-1.5">Pilih jam baru</p>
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
                            ? 'bg-[#E6EEFD] border-[#2F6BE0] text-[#2F6BE0]'
                            : 'bg-white border-[#E3EAF5] text-[#16213A]'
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
                className="w-full min-h-[46px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[14px] font-semibold cursor-pointer"
              >
                Simpan perubahan jadwal
              </button>
              <button
                type="button"
                onClick={() => {
                  onCancelBooking(editingBooking.id);
                  setEditingBooking(null);
                }}
                className="w-full min-h-[44px] rounded-[12px] border border-[#E3EAF5] text-[#5F6C85] hover:text-[#16213A] text-[13px] font-semibold cursor-pointer"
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
