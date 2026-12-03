import React, { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface OnboardingViewProps {
  onComplete: () => void;
}

const SLIDES = [
  {
    id: 0,
    title: 'Cerita tanpa takut dihakimi',
    body: 'Ruang aman buat mahasiswa dan pekerja muda saat pikiran terasa penuh. Semua obrolan bersifat privat dan terjaga.',
    accentBg: '#E3F0EC',
    illustration: (
      <svg viewBox="0 0 220 180" className="w-52 h-44" fill="none" aria-hidden="true">
        <circle cx="110" cy="92" r="68" fill="#E3F0EC" />
        <path
          d="M66 110C66 84 86 64 112 64C138 64 156 83 156 107C156 125 142 138 124 138H84L68 148L72 132C68 125 66 118 66 110Z"
          fill="#FFFFFF"
          stroke="#2E7D6E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="96" cy="102" r="4" fill="#2E7D6E" />
        <circle cx="112" cy="102" r="4" fill="#7FD1B9" />
        <circle cx="128" cy="102" r="4" fill="#2E7D6E" />
        <path
          d="M150 54C158 46 172 48 174 58C176 68 164 76 154 70C148 66 146 58 150 54Z"
          fill="#F2B694"
        />
      </svg>
    ),
  },
  {
    id: 1,
    title: 'Tarik napas di Taman Tenang',
    body: 'Saat jantung berdebar atau cemas datang tiba-tiba, ikuti panduan napas pelan 4-4-6 dan lihat tamanmu tumbuh setiap hari.',
    accentBg: '#EEF4F2',
    illustration: (
      <svg viewBox="0 0 220 180" className="w-52 h-44" fill="none" aria-hidden="true">
        <circle cx="110" cy="92" r="68" fill="#E3F0EC" />
        <ellipse cx="110" cy="130" rx="56" ry="18" fill="#C7E8DD" />
        <circle cx="110" cy="84" r="32" fill="#2E7D6E" />
        <circle cx="110" cy="84" r="22" fill="#7FD1B9" />
        <path d="M68 122C68 110 78 102 86 114C78 122 72 124 68 122Z" fill="#4D9E8E" />
        <circle cx="146" cy="122" r="8" fill="#F2B694" />
        <circle cx="156" cy="126" r="5" fill="#C3B1E1" />
      </svg>
    ),
  },
  {
    id: 2,
    title: 'Ngobrol dengan psikolog ramah',
    body: 'Pilih psikolog lewat perasaanmu, mulai dari Rp65.000 atau gratis lewat program kampus. Bisa chat maupun video call.',
    accentBg: '#FDECE4',
    illustration: (
      <svg viewBox="0 0 220 180" className="w-52 h-44" fill="none" aria-hidden="true">
        <circle cx="110" cy="92" r="68" fill="#FDECE4" />
        <rect
          x="62"
          y="56"
          width="96"
          height="74"
          rx="18"
          fill="#FFFFFF"
          stroke="#2E7D6E"
          strokeWidth="2.5"
        />
        <circle cx="90" cy="92" r="14" fill="#E3F0EC" />
        <path d="M76 116C80 108 100 108 104 116" stroke="#2E7D6E" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="116" y1="84" x2="144" y2="84" stroke="#2E7D6E" strokeWidth="3" strokeLinecap="round" />
        <line x1="116" y1="96" x2="138" y2="96" stroke="#9AD4C2" strokeWidth="3" strokeLinecap="round" />
        <circle cx="144" cy="112" r="6" fill="#F2B84B" />
      </svg>
    ),
  },
];

export function OnboardingView({ onComplete }: OnboardingViewProps) {
  const [step, setStep] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const current = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setStep((s) => Math.min(SLIDES.length - 1, s + 1));
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    touchStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const delta = e.clientX - touchStartX.current;
    touchStartX.current = null;
    if (delta < -40 && step < SLIDES.length - 1) {
      setStep((s) => s + 1);
    } else if (delta > 40 && step > 0) {
      setStep((s) => s - 1);
    }
  };

  return (
    <div
      className="min-h-full flex flex-col justify-between px-5 pt-6 pb-8 bg-white select-none"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      data-testid="onboarding-screen"
    >
      <div className="flex items-center justify-between">
        <span className="text-[16px] font-bold text-[#2E7D6E]">SehatJiwa</span>
        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] px-3 text-[14px] font-medium text-[#6F7F7A] hover:text-[#1F2A27] cursor-pointer"
        >
          Lewati
        </button>
      </div>

      <div className="flex flex-col items-center text-center my-auto py-6">
        <div className="mb-6 flex items-center justify-center">{current.illustration}</div>
        <h2 className="text-[22px] font-bold text-[#1F2A27] leading-snug max-w-[280px] text-balance">
          {current.title}
        </h2>
        <p className="mt-3 text-[15px] text-[#6F7F7A] leading-relaxed max-w-[300px]">
          {current.body}
        </p>
      </div>

      <div className="space-y-5">
        <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Langkah pengenalan">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Langkah ${idx + 1}`}
              aria-selected={idx === step}
              className="min-w-[28px] min-h-[28px] flex items-center justify-center cursor-pointer"
            >
              <span
                className={`block h-2 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-[#2E7D6E]' : 'w-2 bg-[#D6E3DF]'
                }`}
              />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[48px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[15px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>{isLast ? 'Mulai Sekarang' : 'Lanjut'}</span>
          <ArrowRight size={18} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
