import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Info, PhoneCall } from 'lucide-react';
import { SCREENING_OPTIONS, SCREENING_QUESTIONS } from '../data/seedData';
import type { ScreeningResult, ScreenId } from '../types/mindalega';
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
      <div className="px-5 pt-5 pb-8 space-y-5" data-testid="screening-result-view">
        <div className="rounded-[16px] bg-[#E6EEFD] border border-[#CFDDF8] p-5 space-y-3">
          <div className="w-11 h-11 rounded-full bg-white text-[#2F6BE0] flex items-center justify-center">
            <CheckCircle2 size={22} />
          </div>
          <h2 className="text-[20px] font-bold text-[#16213A] leading-snug">
            {result.headline}
          </h2>
          <p className="text-[14px] text-[#16213A] leading-relaxed">{result.summary}</p>
          <p className="text-[14px] text-[#2457BD] font-medium leading-relaxed">
            {result.recommendation}
          </p>
        </div>

        {result.level === 'butuh_ruang' && (
          <div className="rounded-[16px] bg-[#FCEBEB] border border-[#F3C9C9] p-4 space-y-3" data-testid="screening-crisis-card">
            <div>
              <p className="text-[14px] font-bold text-[#16213A]">Kalau rasanya terlalu berat sekarang</p>
              <p className="text-[13px] text-[#5F6C85] mt-1 leading-relaxed">
                Jangan tunggu sampai jadwal konsultasi. Kalau kamu merasa tidak aman, buka Bantuan Darurat untuk latihan
                napas dan nomor layanan 24 jam.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('darurat')}
              className="w-full min-h-[46px] rounded-[12px] bg-[#D64545] hover:bg-[#BE3939] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <PhoneCall size={17} />
              Buka Bantuan Darurat
            </button>
          </div>
        )}

        <div className="rounded-[14px] bg-white border border-[#E3EAF5] p-3.5 flex items-start gap-2.5">
          <Info size={18} className="text-[#2F6BE0] shrink-0 mt-0.5" />
          <p className="text-[12px] text-[#5F6C85] leading-relaxed">
            <span className="font-semibold text-[#16213A]">Ini bukan diagnosis.</span>{' '}
            Hasil ini hanya gambaran ringan untuk membantu kamu mengenali beban pikiranmu saat ini.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('daftar-psikolog')}
            className="w-full min-h-[48px] rounded-[12px] bg-[#2F6BE0] hover:bg-[#2457BD] text-white text-[15px] font-semibold cursor-pointer transition-colors"
          >
            Ngobrol dengan psikolog
          </button>
          <button
            type="button"
            onClick={() => onNavigate('taman-tenang')}
            className="w-full min-h-[46px] rounded-[12px] bg-[#E6EEFD] hover:bg-[#D6E3FB] text-[#2F6BE0] text-[14px] font-semibold cursor-pointer transition-colors"
          >
            Coba napas di Taman Tenang
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="w-full min-h-[44px] rounded-[12px] text-[#5F6C85] hover:text-[#16213A] text-[13px] font-semibold cursor-pointer"
          >
            Isi ulang pertanyaan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 pt-4 pb-8 flex flex-col justify-between min-h-[580px]" data-testid="screening-question-view">
      <div className="space-y-5">
        {/* Thin Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#5F6C85] tabular-nums">
            <span>{step + 1} dari {total}</span>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1 text-[#2F6BE0] cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Sebelumnya</span>
              </button>
            )}
          </div>
          <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
            <div
              className="h-full bg-[#2F6BE0] transition-all duration-200"
              style={{ width: `${Math.round(((step + 1) / total) * 100)}%` }}
            />
          </div>
        </div>

        <h2 className="text-[20px] font-bold text-[#16213A] leading-snug pt-2">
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
                    ? 'bg-[#E6EEFD] border-[#2F6BE0]'
                    : 'bg-white border-[#E3EAF5] hover:border-[#2F6BE0] hover:bg-[#EEF4FC]/60'
                }`}
              >
                <p className="text-[15px] font-semibold text-[#16213A]">{opt.label}</p>
                <p className="text-[12px] text-[#5F6C85] mt-0.5">{opt.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[12px] text-[#5F6C85] text-center pt-6">
        Jawabanmu tersimpan privat di perangkatmu dan tidak dibagikan tanpa izin.
      </p>
    </div>
  );
}
