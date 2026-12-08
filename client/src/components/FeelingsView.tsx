import React from 'react';
import { ArrowRight } from 'lucide-react';
import { FEELING_TOPICS } from '../data/seedData';
import type { ScreenId } from '../types/mindalega';
import { FeelingCircleIcon } from './MoodVisuals';

interface FeelingsViewProps {
  onSelectFeeling: (feelingId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function FeelingsView({ onSelectFeeling, onNavigate }: FeelingsViewProps) {
  return (
    <div className="px-5 pt-4 pb-6 space-y-5" data-testid="feelings-view">
      <div>
        <h2 className="text-[20px] font-bold text-[#16213A] leading-snug">
          Lagi ngerasain yang mana?
        </h2>
        <p className="text-[14px] text-[#5F6C85] mt-1">
          Pilih situasi yang paling dekat sama kondisimu sekarang, nanti kami pilihkan psikolog yang pas.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {FEELING_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => onSelectFeeling(topic.id)}
            className="rounded-[16px] bg-white border border-[#E3EAF5] hover:border-[#2F6BE0] p-4 text-left flex flex-col gap-3 shadow-[0_1px_3px_rgba(22,33,58,0.04)] transition-colors cursor-pointer"
          >
            <FeelingCircleIcon
              iconName={topic.iconName}
              pastelBg={topic.pastelBg}
              iconColor={topic.iconColor}
              size={48}
            />
            <div>
              <p className="text-[14px] font-semibold text-[#16213A] leading-snug">
                {topic.title}
              </p>
              <p className="text-[12px] text-[#5F6C85] mt-1 leading-relaxed line-clamp-2">
                {topic.description}
              </p>
            </div>
          </button>
        ))}
      </div>

      <div className="rounded-[16px] bg-white border border-[#E3EAF5] p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[#16213A]">Belum yakin pilih yang mana?</p>
          <p className="text-[12px] text-[#5F6C85] mt-0.5">
            Isi 7 pertanyaan ringan biar kami bantu arahkan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('skrining')}
          className="min-h-[44px] px-3.5 rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
        >
          <span>Isi skrining singkat</span>
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
