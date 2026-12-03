import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Info } from 'lucide-react';
import { SCREENING_OPTIONS, SCREENING_QUESTIONS } from '../data/seedData';
import type { ScreeningResult, ScreenId } from '../types/sehatjiwa';
import { summarizeScreening } from '../utils/logic';

interface ScreeningViewProps {
  existingResult: ScreeningResult | null;
  onComplete: (result: ScreeningResult, answers: number[]) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function ScreeningView({
  existingResult,
  onComplete,
  onNavigate,
}: ScreeningViewProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<ScreeningResult | null>(existingResult);

  const total = SCREENING_QUESTIONS.length;
  const currentQuestion = SCREENING_QUESTIONS[step];

  const handleSelectOption = (val: number) => {
    const nextAnswers = [...answers];
    nextAnswers[step] = val;
    setAnswers(nextAnswers);

    if (step + 1 < total) {
      setStep(step + 1);
    } else {
      const computed = summarizeScreening(nextAnswers);
      setResult(computed);
      onComplete(computed, nextAnswers);
    }
  };

  const handleRestart = () => {
    setAnswers([]);
    setStep(0);
    setResult(null);
  };

  if (result) {
    return (
      <div className="px-5 pt-5 pb-8 space-y-5 bg-white" data-testid="screening-result-view">
        <div className="rounded-[16px] bg-[#E3F0EC] border border-[#CFE2DC] p-5 space-y-3">
          <div className="w-11 h-11 rounded-full bg-white text-[#2E7D6E] flex items-center justify-center">
            <CheckCircle2 size={22} />
          </div>
          <h2 className="text-[20px] font-bold text-[#1F2A27] leading-snug">
            {result.headline}
          </h2>
          <p className="text-[14px] text-[#1F2A27] leading-relaxed">{result.summary}</p>
          <p className="text-[14px] text-[#256A5D] font-medium leading-relaxed">
            {result.recommendation}
          </p>
        </div>

        <div className="rounded-[14px] bg-[#EEF4F2] border border-[#E4ECE9] p-3.5 flex items-start gap-2.5">
          <Info size={18} className="text-[#2E7D6E] shrink-0 mt-0.5" />
          <p className="text-[12px] text-[#6F7F7A] leading-relaxed">
            <span className="font-semibold text-[#1F2A27]">Ini bukan diagnosis.</span>{' '}
            Hasil ini hanya gambaran ringan untuk membantu kamu mengenali beban pikiranmu saat ini.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('daftar-psikolog')}
            className="w-full min-h-[48px] rounded-[12px] bg-[#2E7D6E] hover:bg-[#256A5D] text-white text-[15px] font-semibold cursor-pointer transition-colors"
          >
            Ngobrol dengan psikolog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('taman-tenang')}
            className="w-full min-h-[46px] rounded-[12px] bg-[#E3F0EC] hover:bg-[#D5E9E3] text-[#2E7D6E] text-[14px] font-semibold cursor-pointer transition-colors"
          >
            Coba napas di Taman Tenang
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="w-full min-h-[44px] rounded-[12px] text-[#6F7F7A] hover:text-[#1F2A27] text-[13px] font-semibold cursor-pointer"
          >
            Isi ulang pertanyaan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 pt-4 pb-8 flex flex-col justify-between min-h-[580px] bg-white" data-testid="screening-question-view">
      <div className="space-y-5">
        {/* Thin Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#6F7F7A] tabular-nums">
            <span>{step + 1} dari {total}</span>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1 text-[#2E7D6E] cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Sebelumnya</span>
              </button>
            )}
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#EEF4F2] overflow-hidden">
            <div
              className="h-full bg-[#2E7D6E] transition-all duration-200"
              style={{ width: `${Math.round(((step + 1) / total) * 100)}%` }}
            />
          </div>
        </div>

        <h2 className="text-[20px] font-bold text-[#1F2A27] leading-snug pt-2">
          {currentQuestion.question}
        </h2>

        <div className="space-y-2.5 pt-2">
          {SCREENING_OPTIONS.map((opt) => {
            const selected = answers[step] === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelectOption(opt.value)}
                className={`w-full text-left rounded-[16px] border p-4 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#E3F0EC] border-[#2E7D6E]'
                    : 'bg-white border-[#E4ECE9] hover:border-[#2E7D6E] hover:bg-[#EEF4F2]/60'
                }`}
              >
                <p className="text-[15px] font-semibold text-[#1F2A27]">{opt.label}</p>
                <p className="text-[12px] text-[#6F7F7A] mt-0.5">{opt.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[12px] text-[#6F7F7A] text-center pt-6">
        Jawabanmu tersimpan privat di perangkatmu dan tidak dibagikan tanpa izin.
      </p>
    </div>
  );
}
