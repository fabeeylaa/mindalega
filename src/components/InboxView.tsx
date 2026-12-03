import React, { useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import type { InboxConversation, Psychologist } from '../types/sehatjiwa';
import { PsychologistAvatar } from './MoodVisuals';

interface InboxViewProps {
  conversations: InboxConversation[];
  psychologists: Psychologist[];
  onSendMessage: (conversationId: string, text: string) => void;
  onMarkRead: (conversationId: string) => void;
}

export function InboxView({
  conversations,
  psychologists,
  onSendMessage,
  onMarkRead,
}: InboxViewProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;
  const activePsych = activeConv
    ? psychologists.find((p) => p.id === activeConv.psychologistId) ?? null
    : null;

  if (activeConv && activePsych) {
    return (
      <div className="flex flex-col h-full min-h-[620px] bg-[#EEF4F2]" data-testid="inbox-thread-view">
        <div className="px-4 py-3 bg-white border-b border-[#E4ECE9] flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveId(null)}
            aria-label="Kembali ke daftar pesan"
            className="min-w-[40px] min-h-[40px] -ml-1 rounded-full flex items-center justify-center hover:bg-[#EEF4F2] cursor-pointer"
          >
            <ArrowLeft size={19} />
          </button>
          <PsychologistAvatar
            src={activePsych.photo}
            name={activePsych.name}
            className="w-10 h-10 rounded-full"
            online={activePsych.online}
          />
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-[#1F2A27] truncate">{activePsych.name}</p>
            <p className="text-[11px] text-[#6F7F7A] truncate">{activePsych.specialization}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeConv.messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[82%] rounded-[16px] px-3.5 py-2.5 text-[14px] leading-relaxed ${
                    isUser
                      ? 'bg-[#2E7D6E] text-white rounded-br-[4px]'
                      : 'bg-white border border-[#E4ECE9] text-[#1F2A27] rounded-bl-[4px]'
                  }`}
                >
                  {m.text}
                </div>
                <span className="text-[10px] text-[#6F7F7A] mt-1 px-1 tabular-nums">{m.time}</span>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onSendMessage(activeConv.id, draft.trim());
            setDraft('');
          }}
          className="p-3 bg-white border-t border-[#E4ECE9] flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Balas ${activePsych.name}...`}
            aria-label="Balas pesan"
            className="flex-1 min-h-[44px] px-3.5 rounded-[12px] bg-[#EEF4F2] border border-[#E4ECE9] text-[14px] text-[#1F2A27] placeholder:text-[#6F7F7A] focus:outline-none focus:border-[#2E7D6E]"
          />
          <button
            type="submit"
            aria-label="Kirim pesan"
            className="min-w-[44px] min-h-[44px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white flex items-center justify-center cursor-pointer"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="px-5 pt-4 pb-6 space-y-3 bg-white" data-testid="inbox-list-view">
      <p className="text-[13px] text-[#6F7F7A]">
        Obrolan tindak lanjut dan pengingat jadwal dari psikologmu.
      </p>

      <div className="space-y-2.5">
        {conversations.map((conv) => {
          const psych = psychologists.find((p) => p.id === conv.psychologistId);
          if (!psych) return null;
          const lastMsg = conv.messages[conv.messages.length - 1];
          return (
            <button
              key={conv.id}
              type="button"
              onClick={() => {
                setActiveId(conv.id);
                onMarkRead(conv.id);
              }}
              className="w-full text-left rounded-[16px] bg-white border border-[#E4ECE9] hover:border-[#2E7D6E] p-3.5 flex items-center gap-3 shadow-[0_1px_3px_rgba(31,42,39,0.03)] transition-colors cursor-pointer"
            >
              <PsychologistAvatar
                src={psych.photo}
                name={psych.name}
                className="w-13 h-13 rounded-full"
                online={psych.online}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-semibold text-[#1F2A27] truncate">{psych.name}</p>
                  <span className="text-[11px] text-[#6F7F7A] tabular-nums shrink-0">
                    {lastMsg?.time ?? ''}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <p className="text-[13px] text-[#6F7F7A] truncate">
                    {lastMsg?.text ?? 'Belum ada pesan'}
                  </p>
                  {conv.unreadCount > 0 && (
                    <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-[#2E7D6E] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
