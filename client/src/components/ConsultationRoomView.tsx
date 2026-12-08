import { PsychologistAvatar } from './MoodVisuals';
import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Shield,
  Video,
  VideoOff,
} from 'lucide-react';
import type {
  Booking,
  ConsultationChatMessage,
  Psychologist,
  ScreenId,
} from '../types/mindalega';

interface ConsultationRoomViewProps {
  userName: string;
  booking: Booking | null;
  psychologist: Psychologist;
  anonymousMode: boolean;
  aliasName: string;
  onToggleAnonymous: (val: boolean) => void;
  onEndCall: (bookingId?: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

const PSYCH_REPLIES = [
  'Aku dengerin ya. Nggak usah buru-buru, ceritain aja pelan-pelan.',
  'Wajar banget kamu ngerasa kayak gitu setelah minggu yang padat. Bagian mana yang paling bikin sesak?',
  'Coba kita tarik napas sebentar bareng-bareng dulu ya, terus lanjut lagi kalau sudah nyaman.',
];

export function ConsultationRoomView({
  userName,
  booking,
  psychologist,
  anonymousMode,
  aliasName,
  onToggleAnonymous,
  onEndCall,
  onNavigate,
}: ConsultationRoomViewProps) {
  const [viewMode, setViewMode] = useState<'video' | 'chat'>(
    booking?.mode === 'chat' ? 'chat' : 'video',
  );
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [seconds, setSeconds] = useState(83);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ConsultationChatMessage[]>([
    {
      id: 'c1',
      sender: 'system',
      text: 'Ruang konsultasi privat dan terenkripsi telah tersambung.',
      timestamp: 'Baru saja',
    },
    {
      id: 'c2',
      sender: 'psychologist',
      text: `Halo ${anonymousMode ? aliasName : userName}, aku ${psychologist.name}. Hari ini pengen cerita tentang apa dulu nih?`,
      timestamp: '19:31',
    },
  ]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  const displayName = anonymousMode ? aliasName : userName;

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const userMsg: ConsultationChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: timeStr,
    };
    const replyIdx = messages.filter((m) => m.sender === 'user').length % PSYCH_REPLIES.length;
    const psychReply: ConsultationChatMessage = {
      id: `p-${Date.now() + 1}`,
      sender: 'psychologist',
      text: PSYCH_REPLIES[replyIdx],
      timestamp: timeStr,
    };

    setMessages((prev) => [...prev, userMsg, psychReply]);
    setChatInput('');
  };

  return (
    <div
      className="h-full flex flex-col bg-[#16213A] text-white relative"
      data-testid="consultation-room-view"
    >
      {/* Top Privacy & Anonymous Bar */}
      <div className="px-4 pt-3.5 pb-2.5 bg-[#111A2E] border-b border-white/10 space-y-2 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-medium text-[#C9DAFA]">
            <Lock size={12} />
            <span>Privat dan terenkripsi</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('darurat')}
            className="min-h-[34px] px-3 rounded-full bg-[#D64545] hover:bg-[#BE3939] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <AlertCircle size={13} />
            <span>Darurat</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[14px] font-bold truncate">{psychologist.name}</p>
            <p className="text-[11px] text-white/70 tabular-nums">
              Durasi {mins}:{secs} · Tampil sebagai <span className="text-white font-semibold">{displayName}</span>
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={anonymousMode}
            onClick={() => onToggleAnonymous(!anonymousMode)}
            className={`min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors shrink-0 ${
              anonymousMode
                ? 'bg-[#2F6BE0] border-[#5BB8A4] text-white'
                : 'bg-white/10 border-white/15 text-white/85'
            }`}
          >
            <Shield size={12} />
            <span>Mode Anonim: {anonymousMode ? 'Aktif' : 'Mati'}</span>
          </button>
        </div>
      </div>

      {/* Main Video OR Chat Body */}
      {viewMode === 'video' ? (
        <div className="flex-1 relative overflow-hidden bg-[#0F1729]">
          <div className="w-full h-full flex items-center justify-center bg-[#16213A]">
            <PsychologistAvatar
              name={psychologist.name}
              className="w-36 h-36 rounded-full"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

          {/* Self Thumbnail */}
          <div className="absolute bottom-4 right-4 w-24 h-32 rounded-[16px] bg-[#2457BD] border-2 border-white/30 overflow-hidden flex flex-col items-center justify-center shadow-lg">
            {camOn && !anonymousMode ? (
              <div className="w-full h-full bg-[#2F6BE0] flex flex-col items-center justify-center p-2 text-center">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-[15px] font-bold">
                  D
                </div>
                <span className="text-[11px] font-semibold mt-1.5">{displayName}</span>
              </div>
            ) : (
              <div className="w-full h-full bg-[#16213A] flex flex-col items-center justify-center p-2 text-center">
                <Shield size={20} className="text-[#7FD1B9]" />
                <span className="text-[11px] font-semibold mt-1">{displayName}</span>
                <span className="text-[10px] text-white/65">
                  {anonymousMode ? 'Kamera disamarkan' : 'Kamera mati'}
                </span>
              </div>
            )}
          </div>

          <div className="absolute bottom-4 left-4">
            <p className="text-[15px] font-bold text-white">{psychologist.name}</p>
            <p className="text-[12px] text-white/80">{psychologist.specialization}</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 bg-[#EEF4FC] text-[#16213A] flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg) => {
              if (msg.sender === 'system') {
                return (
                  <p
                    key={msg.id}
                    className="text-center text-[11px] font-medium text-[#5F6C85] py-1"
                  >
                    {msg.text}
                  </p>
                );
              }
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {isUser && (
                    <span className="text-[10px] text-[#5F6C85] mb-0.5 px-1">{displayName}</span>
                  )}
                  <div
                    className={`max-w-[80%] rounded-[16px] px-3.5 py-2.5 text-[14px] leading-relaxed ${
                      isUser
                        ? 'bg-[#2F6BE0] text-white rounded-br-[4px]'
                        : 'bg-white border border-[#E3EAF5] text-[#16213A] rounded-bl-[4px]'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-[#5F6C85] mt-0.5 px-1 tabular-nums">
                    {msg.timestamp}
                  </span>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSendChat}
            className="p-3 bg-white border-t border-[#E3EAF5] flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Tulis pesan sebagai ${displayName}...`}
              aria-label="Tulis pesan konsultasi"
              className="flex-1 min-h-[44px] px-3.5 rounded-[12px] bg-[#EEF4FC] border border-[#E3EAF5] text-[14px] text-[#16213A] placeholder:text-[#5F6C85] focus:outline-none focus:border-[#2F6BE0]"
            />
            <button
              type="submit"
              aria-label="Kirim pesan"
              className="min-w-[44px] min-h-[44px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white flex items-center justify-center cursor-pointer"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      )}

      {/* Bottom Round Controls */}
      <div className="px-5 py-4 bg-[#111A2E] border-t border-white/10 flex items-center justify-around gap-2">
        <button
          type="button"
          onClick={() => setMicOn((m) => !m)}
          aria-label={micOn ? 'Matikan mikrofon' : 'Nyalakan mikrofon'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            micOn ? 'bg-white/15 hover:bg-white/25 text-white' : 'bg-white text-[#16213A]'
          }`}
        >
          {micOn ? <Mic size={20} /> : <MicOff size={20} />}
        </button>

        <button
          type="button"
          onClick={() => setCamOn((c) => !c)}
          aria-label={camOn ? 'Matikan kamera' : 'Nyalakan kamera'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            camOn ? 'bg-white/15 hover:bg-white/25 text-white' : 'bg-white text-[#16213A]'
          }`}
        >
          {camOn ? <Video size={20} /> : <VideoOff size={20} />}
        </button>

        <button
          type="button"
          onClick={() => setViewMode((m) => (m === 'video' ? 'chat' : 'video'))}
          aria-label={viewMode === 'video' ? 'Buka chat' : 'Buka video'}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            viewMode === 'chat' ? 'bg-[#2F6BE0] text-white' : 'bg-white/15 hover:bg-white/25 text-white'
          }`}
        >
          <MessageSquare size={20} />
        </button>

        <button
          type="button"
          onClick={() => onEndCall(booking?.id)}
          aria-label="Akhiri panggilan"
          className="h-12 px-5 rounded-full bg-[#D64545] hover:bg-[#BE3939] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <PhoneOff size={18} />
          <span>Akhiri</span>
        </button>
      </div>
    </div>
  );
}
