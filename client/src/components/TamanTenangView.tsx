import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Pause, Play, Sprout } from 'lucide-react';
import type { GardenElement, MoodType, ScreenId } from '../types/sehatjiwa';
import {
  CYCLE_DURATION_SEC,
  calculateBreathingPhase,
  filterGardenByRange,
  formatIndonesianDateLabel,
  moodToGardenInfo,
} from '../utils/logic';
import { TamanTenangScene } from './TamanTenangScene';

interface TamanTenangViewProps {
  gardenElements: GardenElement[];
  currentMood: MoodType;
  reduceMotion: boolean;
  plusActive: boolean;
  onGrowElement: (mood: MoodType) => GardenElement;
  onDone: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenPremium: () => void;
}

const SESSION_DURATION_SEC = 60;

export function TamanTenangView({
  gardenElements,
  currentMood,
  reduceMotion,
  plusActive,
  onGrowElement,
  onDone,
  onNavigate,
  onOpenPremium,
}: TamanTenangViewProps) {
  const [rangeDays, setRangeDays] = useState<7 | 30>(plusActive ? 30 : 7);
  const [isBreathing, setIsBreathing] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [selectedElement, setSelectedElement] = useState<GardenElement | null>(null);
  const [justGrownNotice, setJustGrownNotice] = useState<string | null>(null);

  const elapsedRef = useRef(0);
  const completedCyclesRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced && !reduceMotion) {
      // Handled smoothly inside scene via effectiveReduceMotion
    }
  }, [reduceMotion]);

  const effectiveReduceMotion =
    reduceMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!isBreathing) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = lastTickRef.current ? (now - lastTickRef.current) / 1000 : 0.1;
      lastTickRef.current = now;

      const nextElapsed = Math.min(SESSION_DURATION_SEC, elapsedRef.current + dt);
      elapsedRef.current = nextElapsed;
      setElapsedSeconds(nextElapsed);

      const completedNow = Math.floor(nextElapsed / CYCLE_DURATION_SEC);
      if (completedNow > completedCyclesRef.current) {
        completedCyclesRef.current = completedNow;
        const grown = onGrowElement(currentMood);
        const info = moodToGardenInfo(grown.mood);
        setSelectedElement(grown);
        setJustGrownNotice(`Satu ${info.elementName} baru tumbuh di tamanmu!`);
      }

      if (nextElapsed >= SESSION_DURATION_SEC) {
        setIsBreathing(false);
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [isBreathing, currentMood, onGrowElement]);

  const effectiveRangeDays: 7 | 30 = plusActive ? rangeDays : 7;

  const visibleElements = useMemo(
    () => filterGardenByRange(gardenElements, effectiveRangeDays),
    [gardenElements, effectiveRangeDays],
  );

  const breathing = calculateBreathingPhase(elapsedSeconds);
  const remainingSec = Math.max(0, Math.ceil(SESSION_DURATION_SEC - elapsedSeconds));
  const currentMoodInfo = moodToGardenInfo(currentMood);

  const handleToggleBreathing = () => {
    if (elapsedRef.current >= SESSION_DURATION_SEC) {
      elapsedRef.current = 0;
      completedCyclesRef.current = 0;
      setElapsedSeconds(0);
      setJustGrownNotice(null);
    }
    setIsBreathing((prev) => !prev);
  };

  const handleCompleteCycleNow = () => {
    const grown = onGrowElement(currentMood);
    const info = moodToGardenInfo(grown.mood);
    setSelectedElement(grown);
    setJustGrownNotice(`Satu ${info.elementName} baru tumbuh di tamanmu!`);
  };

  return (
    <div className="px-5 pt-4 pb-6 space-y-3.5 bg-white" data-testid="taman-tenang-view">
      {/* Top header + 7 / 30 days switcher */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[20px] font-bold text-[#1F2A27] leading-tight">Taman Tenang</h2>
          <p className="text-[13px] text-[#6F7F7A]">
            Geser untuk memutar, ketuk tanaman untuk lihat riwayat
          </p>
        </div>

        <div
          className="flex items-center p-1 rounded-full bg-[#EEF4F2] border border-[#E4ECE9] shrink-0"
          role="tablist"
          aria-label="Rentang riwayat taman"
        >
          <button
            type="button"
            role="tab"
            aria-selected={rangeDays === 7}
            onClick={() => setRangeDays(7)}
            className={`px-3 min-h-[32px] rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
              rangeDays === 7 ? 'bg-[#2E7D6E] text-white' : 'text-[#6F7F7A] hover:text-[#1F2A27]'
            }`}
          >
            7 hari
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={rangeDays === 30}
            onClick={() => setRangeDays(30)}
            className={`px-3 min-h-[32px] rounded-full text-[12px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
              rangeDays === 30 ? 'bg-[#2E7D6E] text-white' : 'text-[#6F7F7A] hover:text-[#1F2A27]'
            }`}
          >
            {!plusActive && <Lock size={11} />}
            <span>30 hari</span>
          </button>
        </div>
      </div>

      {!plusActive && rangeDays === 30 && (
        <div
          className="rounded-[14px] bg-[#E3F0EC] border border-[#CFE2DC] px-3.5 py-2.5 flex items-center justify-between gap-3"
          data-testid="taman-plus-banner"
        >
          <p className="text-[12px] font-medium text-[#1F2A27] leading-snug">
            Riwayat 30 hari penuh tersedia di <span className="font-bold">SehatJiwa Plus</span> · Saat ini menampilkan 7 hari terakhir.
          </p>
          <button
            type="button"
            onClick={onOpenPremium}
            className="min-h-[34px] px-3 rounded-[10px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Coba gratis
          </button>
        </div>
      )}

      {/* Dedicated 3D Scene Container */}
      <div className="w-full h-[270px] relative">
        <TamanTenangScene
          elements={visibleElements}
          elapsedRef={elapsedRef}
          elapsedSnapshot={elapsedSeconds}
          isBreathing={isBreathing}
          reduceMotion={effectiveReduceMotion}
          selectedElementId={selectedElement?.id ?? null}
          onSelectElement={(el) => {
            setSelectedElement(el);
            setJustGrownNotice(null);
          }}
        />
      </div>

      {/* Selected element tooltip OR growth notice */}
      {selectedElement && (
        <div
          className="rounded-[14px] bg-[#EEF4F2] border border-[#DCE7E3] px-3.5 py-2.5 flex items-center justify-between gap-3"
          data-testid="garden-element-detail"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
              style={{ backgroundColor: moodToGardenInfo(selectedElement.mood).hexColor }}
            />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#1F2A27] truncate">
                {moodToGardenInfo(selectedElement.mood).elementName} ·{' '}
                {moodToGardenInfo(selectedElement.mood).moodLabel}
              </p>
              <p className="text-[12px] text-[#6F7F7A]">
                {justGrownNotice
                  ? justGrownNotice
                  : `Ditumbuhkan ${formatIndonesianDateLabel(selectedElement.date)}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedElement(null)}
            className="text-[12px] font-medium text-[#6F7F7A] hover:text-[#1F2A27] px-2 min-h-[32px] cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Breathing Guide Card (4-4-6 rhythm) */}
      <div className="rounded-[16px] bg-white border border-[#E4ECE9] p-4 shadow-[0_1px_3px_rgba(31,42,39,0.04)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[12px] font-medium text-[#6F7F7A]">
              Panduan napas 4-4-6 · Mood: {currentMoodInfo.moodLabel}
            </p>
            <p
              className="text-[20px] font-bold text-[#2E7D6E] leading-snug mt-0.5"
              data-testid="breathing-guide-label"
            >
              {remainingSec === 0 ? 'Sesi 60 detik selesai' : breathing.label}
            </p>
            <p className="text-[13px] text-[#6F7F7A]">{breathing.subLabel}</p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[20px] font-bold text-[#1F2A27] tabular-nums">{remainingSec}d</p>
            <p className="text-[11px] text-[#6F7F7A] tabular-nums">
              Siklus {breathing.cycleNumber}
            </p>
          </div>
        </div>

        {/* Thin 4-4-6 cycle progress bar */}
        <div className="w-full h-1.5 rounded-full bg-[#EEF4F2] overflow-hidden">
          <div
            className="h-full bg-[#2E7D6E] transition-all duration-150"
            style={{ width: `${Math.round(breathing.cycleProgress * 100)}%` }}
          />
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleToggleBreathing}
            className="flex-1 min-h-[44px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isBreathing ? <Pause size={16} /> : <Play size={16} />}
            <span>
              {remainingSec === 0 ? 'Ulangi 60 detik' : isBreathing ? 'Jeda Napas' : 'Lanjut Napas'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleCompleteCycleNow}
            className="min-h-[44px] px-3.5 rounded-[12px] bg-[#E3F0EC] hover:bg-[#D5E9E3] text-[#2E7D6E] text-[13px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sprout size={15} />
            <span>Tumbuhkan</span>
          </button>
        </div>
      </div>

      {/* Bottom CTAs */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onDone}
          className="min-h-[46px] rounded-[12px] border border-[#E4ECE9] bg-white hover:bg-[#EEF4F2] text-[#1F2A27] text-[14px] font-semibold cursor-pointer transition-colors"
        >
          Selesai
        </button>
        <button
          type="button"
          onClick={() => onNavigate('daftar-psikolog')}
          className="min-h-[46px] rounded-[12px] bg-[#E3F0EC] hover:bg-[#D5E9E3] text-[#2E7D6E] text-[13px] font-semibold px-2 cursor-pointer transition-colors"
        >
          Butuh bantuan psikolog?
        </button>
      </div>
    </div>
  );
}
