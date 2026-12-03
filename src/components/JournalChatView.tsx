import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookHeart, CalendarDays, Send, X } from 'lucide-react';
import type { JournalMessage, MoodCheckIn, MoodType, ScreenId } from '../types/sehatjiwa';
import { formatIsoDateOffset } from '../data/seedData';
import { FREE_JOURNAL_DAILY_LIMIT, formatIndonesianDateLabel } from '../utils/logic';
import { OrganicMoodShape } from './MoodVisuals';
import { api } from '../api/sehatjiwa';
import { ApiError } from '../api/client';

interface JournalChatViewProps {
  messages: JournalMessage[];
  currentMood: MoodType | null;
  moodHistory: MoodCheckIn[];
  plusActive: boolean;
  remainingFreeMessages: number;
  onConsumeFreeQuota: () => void;
  onAddMessages: (newMessages: JournalMessage[]) => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenPremium: () => void;
}

const DEFAULT_CHIPS = [
  'Lagi kepikiran kerjaan',
  'Susah tidur semalam',
  'Presentasi bikin deg-degan',
  'Lagi bersyukur hari ini',
];

export function JournalChatView({
  messages,
  currentMood,
  moodHistory,
  plusActive,
  remainingFreeMessages,
  onConsumeFreeQuota,
  onAddMessages,
  onNavigate,
  onOpenPremium,
}: JournalChatViewProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showWeeklyPattern, setShowWeeklyPattern] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const lastAssistantChips =
    [...messages].reverse().find((m) => m.role === 'assistant' && m.chips?.length)?.chips ??
    DEFAULT_CHIPS;

  const isFreeLimitReached = !plusActive && remainingFreeMessages <= 0;

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading || isFreeLimitReached) return;

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const userMessage: JournalMessage = {
      id: `jm-u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: timeStr,
    };

    onAddMessages([userMessage]);
    if (!plusActive) {
      onConsumeFreeQuota();
    }
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      // Dikirim ke backend Express: server menyimpan catatan ke PostgreSQL,
      // mengecek kuota, lalu memanggil Gemini (API key hanya ada di server).
      const data = await api.sendJournalMessage({
        message: text,
        currentMood: currentMood ?? undefined,
        timestamp: timeStr,
      });

      const replyMessage: JournalMessage = {
        id: `jm-a-${Date.now() + 1}`,
        role: 'assistant',
        text: data.reply || 'Terima kasih sudah cerita hari ini. Aku dengerin kamu kok.',
        timestamp: timeStr,
        suggestPsychologist: Boolean(data.suggestPsychologist),
        urgentSupport: Boolean(data.urgentSupport),
        chips: data.followUpChips && data.followUpChips.length > 0 ? data.followUpChips : DEFAULT_CHIPS.slice(0, 3),
      };

      onAddMessages([replyMessage]);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Koneksi ke server jurnal terputus. Coba kirim ulang sebentar lagi ya.',
      );
    } finally {
      setLoading(false);
    }
  };

  const weeklyMoods = Array.from({ length: 7 }, (_, i) => {
    const iso = formatIsoDateOffset(i - 6);
    const found = moodHistory.find((m) => m.date === iso);
    const mood: MoodType = i === 6 && currentMood ? currentMood : found?.mood ?? 'biasa';
    return {
      iso,
      label: formatIndonesianDateLabel(iso),
      mood,
    };
  });

  return (
    <div className="flex flex-col h-full min-h-[620px] bg-[#EEF4F2] relative" data-testid="journal-chat-view">
      {/* Top Action Strip */}
      <div className="px-5 py-2.5 bg-white border-b border-[#E4ECE9] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[#1F2A27] truncate" data-testid="journal-quota-label">
            {plusActive
              ? 'Plus aktif · Curhat tanpa batas'
              : `Sisa ${remainingFreeMessages}/${FREE_JOURNAL_DAILY_LIMIT} pesan gratis hari ini`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowWeeklyPattern(true)}
          className="text-[12px] font-semibold text-[#2E7D6E] hover:text-[#256A5D] inline-flex items-center gap-1 cursor-pointer min-h-[32px] shrink-0"
        >
          <CalendarDays size={14} />
          <span>Pola minggu ini</span>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[85%] rounded-[16px] px-4 py-3 text-[14px] leading-relaxed ${
                  isUser
                    ? 'bg-[#2E7D6E] text-white rounded-br-[4px]'
                    : 'bg-white border border-[#E4ECE9] text-[#1F2A27] rounded-bl-[4px]'
                }`}
              >
                <p>{msg.text}</p>

                {msg.suggestPsychologist && !isUser && (
                  <button
                    type="button"
                    onClick={() => onNavigate('daftar-psikolog')}
                    className="mt-2.5 w-full min-h-[38px] px-3 rounded-[10px] bg-[#E3F0EC] text-[#2E7D6E] text-[12px] font-semibold inline-flex items-center justify-between cursor-pointer"
                  >
                    <span>Lihat psikolog yang siap dengar</span>
                    <ArrowRight size={14} />
                  </button>
                )}

                {msg.urgentSupport && !isUser && (
                  <button
                    type="button"
                    onClick={() => onNavigate('darurat')}
                    className="mt-2 w-full min-h-[38px] px-3 rounded-[10px] bg-[#D64545] text-white text-[12px] font-semibold inline-flex items-center justify-between cursor-pointer"
                  >
                    <span>Buka bantuan darurat sekarang</span>
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
              <span className="text-[10px] text-[#6F7F7A] mt-1 px-1 tabular-nums">
                {msg.timestamp}
              </span>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-start">
            <div className="rounded-[16px] rounded-bl-[4px] bg-white border border-[#E4ECE9] px-4 py-3 text-[13px] text-[#6F7F7A]">
              Lagi nyimak ceritamu...
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-[14px] bg-white border border-[#E4ECE9] p-3 text-[12px] text-[#1F2A27]"
          >
            {errorMsg}
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Quick Chips + Input Bar OR Free Limit Prompt */}
      {isFreeLimitReached ? (
        <div
          className="bg-white border-t border-[#E4ECE9] px-5 py-4 space-y-2.5"
          data-testid="journal-limit-reached"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#E3F0EC] text-[#2E7D6E] flex items-center justify-center shrink-0">
              <BookHeart size={16} />
            </div>
            <div>
              <p className="text-[14px] font-bold text-[#1F2A27]">
                Batas {FREE_JOURNAL_DAILY_LIMIT} pesan gratis hari ini sudah terpakai
              </p>
              <p className="text-[12px] text-[#6F7F7A] mt-0.5">
                Lanjutkan curhat tanpa batas lewat uji coba gratis 7 hari atau SehatJiwa Plus Rp29.000/bulan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPremium}
            className="w-full min-h-[44px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[13px] font-semibold cursor-pointer"
          >
            Coba Gratis 7 Hari · Rp29.000/bln
          </button>
        </div>
      ) : (
        <div className="bg-white border-t border-[#E4ECE9] px-4 pt-2.5 pb-4 space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {lastAssistantChips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={loading}
                onClick={() => sendMessage(chip)}
                className="min-h-[34px] px-3 rounded-full bg-[#EEF4F2] hover:bg-[#E3F0EC] border border-[#E4ECE9] text-[12px] font-medium text-[#1F2A27] whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis apa yang lagi kamu rasakan..."
              aria-label="Tulis jurnal mood"
              className="flex-1 min-h-[44px] px-3.5 rounded-[12px] bg-[#EEF4F2] border border-[#E4ECE9] text-[14px] text-[#1F2A27] placeholder:text-[#6F7F7A] focus:outline-none focus:border-[#2E7D6E]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Kirim jurnal"
              className="min-w-[44px] min-h-[44px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] disabled:opacity-50 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      )}

      {/* Weekly Pattern Modal */}
      {showWeeklyPattern && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pola mood minggu ini"
        >
          <div className="w-full max-w-[390px] bg-white rounded-t-[24px] md:rounded-[20px] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-[#1F2A27]">Pola mood minggu ini</h3>
              <button
                type="button"
                onClick={() => setShowWeeklyPattern(false)}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-[#EEF4F2] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {weeklyMoods.map((item) => (
                <div
                  key={item.iso}
                  className="flex items-center justify-between rounded-[12px] bg-[#EEF4F2] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
                    <OrganicMoodShape mood={item.mood} size={32} />
                    <span className="text-[13px] font-semibold text-[#1F2A27] capitalize">
                      {item.mood === 'biasa' ? 'Biasa saja' : item.mood}
                    </span>
                  </div>
                  <span className="text-[12px] text-[#6F7F7A]">{item.label}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setShowWeeklyPattern(false);
                onNavigate('taman-tenang');
              }}
              className="w-full min-h-[46px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[14px] font-semibold cursor-pointer"
            >
              Lihat di Taman Tenang 3D
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
