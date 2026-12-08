import React, { useMemo } from 'react';
import { ArrowLeft, TrendingUp, Calendar } from 'lucide-react';
import type { MoodType, ScreenId } from '../types/mindalega';

/**
 * Peta warna per jenis mood. Diexport karena juga dipakai di PsychologistPortalView
 * untuk menampilkan badge/indikator warna mood pasien.
 *
 * Catatan: kunci di sini memakai `string` (bukan MoodType langsung) supaya komponen
 * ini tetap aman dipakai walau ada nama mood baru yang belum terdaftar di sini -
 * akan otomatis jatuh ke FALLBACK_COLOR di bawah.
 */
export const MOOD_COLORS: Record<string, string> = {
  senang: '#F6B73C',
  bahagia: '#F6B73C',
  tenang: '#6FCF97',
  sedih: '#6FA8DC',
  cemas: '#B07CC6',
  khawatir: '#B07CC6',
  marah: '#E57373',
  lelah: '#9AA5B1',
  netral: '#9AA5B1',
};

const FALLBACK_COLOR = '#9AA5B1';

function getMoodColor(mood: string | null | undefined): string {
  if (!mood) return FALLBACK_COLOR;
  return MOOD_COLORS[mood] ?? FALLBACK_COLOR;
}

function formatMoodLabel(mood: string): string {
  return mood.charAt(0).toUpperCase() + mood.slice(1);
}

interface MoodHistoryEntry {
  id: string;
  date: string;
  mood: MoodType;
}

interface MoodAnalysisViewProps {
  moodHistory: MoodHistoryEntry[];
  todayMood: MoodType | null;
  onNavigate: (screen: ScreenId) => void;
}

export function MoodAnalysisView({ moodHistory, todayMood, onNavigate }: MoodAnalysisViewProps) {
  // Urutkan dari yang terbaru ke terlama untuk ditampilkan di daftar riwayat.
  const sortedHistory = useMemo(
    () => [...moodHistory].sort((a, b) => (a.date < b.date ? 1 : -1)),
    [moodHistory],
  );

  // Hitung frekuensi tiap mood untuk ringkasan sederhana.
  const moodCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of moodHistory) {
      const key = String(entry.mood);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [moodHistory]);

  const totalEntries = moodHistory.length;

  return (
    <div className="flex flex-col min-h-full bg-[#F7F9FC]">
      <div className="px-5 pt-4 pb-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('beranda')}
          className="w-9 h-9 rounded-full bg-white flex items-center justify-center shrink-0 cursor-pointer shadow-sm"
          aria-label="Kembali"
        >
          <ArrowLeft size={18} className="text-[#2F6BE0]" />
        </button>
        <div>
          <h1 className="text-[16px] font-bold text-[#1F2A44]">Analisis Mood</h1>
          <p className="text-[12px] text-[#5F6C85]">Ringkasan perasaanmu dari waktu ke waktu</p>
        </div>
      </div>

      <div className="px-5 mt-2">
        <div className="rounded-[18px] bg-white p-4 shadow-sm flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center text-white text-[13px] font-bold shrink-0"
            style={{ backgroundColor: getMoodColor(todayMood as unknown as string) }}
          >
            {todayMood ? formatMoodLabel(String(todayMood)).slice(0, 2) : '-'}
          </div>
          <div className="min-w-0">
            <p className="text-[12px] text-[#5F6C85]">Mood hari ini</p>
            <p className="text-[15px] font-bold text-[#1F2A44] truncate">
              {todayMood ? formatMoodLabel(String(todayMood)) : 'Belum diisi'}
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 mt-4">
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp size={16} className="text-[#2F6BE0]" />
          <h2 className="text-[13px] font-bold text-[#1F2A44]">Ringkasan mood</h2>
        </div>

        {totalEntries === 0 ? (
          <div className="rounded-[14px] bg-white p-4 text-center text-[12px] text-[#5F6C85] shadow-sm">
            Belum ada data mood yang tercatat. Yuk mulai catat perasaanmu hari ini!
          </div>
        ) : (
          <div className="rounded-[14px] bg-white p-4 shadow-sm">
            {moodCounts.map(([mood, count]) => {
              const percentage = Math.round((count / totalEntries) * 100);
              return (
                <div key={mood} className="mb-3 last:mb-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[12px] font-medium text-[#1F2A44]">
                      {formatMoodLabel(mood)}
                    </span>
                    <span className="text-[11px] text-[#5F6C85]">{count}x ({percentage}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EEF1F6] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${percentage}%`, backgroundColor: getMoodColor(mood) }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="px-5 mt-4 pb-6">
        <div className="flex items-center gap-2 mb-2">
          <Calendar size={16} className="text-[#2F6BE0]" />
          <h2 className="text-[13px] font-bold text-[#1F2A44]">Riwayat mood</h2>
        </div>

        {sortedHistory.length === 0 ? (
          <div className="rounded-[14px] bg-white p-4 text-center text-[12px] text-[#5F6C85] shadow-sm">
            Riwayat mood kamu akan muncul di sini.
          </div>
        ) : (
          <div className="rounded-[14px] bg-white shadow-sm divide-y divide-[#EEF1F6]">
            {sortedHistory.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: getMoodColor(entry.mood as unknown as string) }}
                />
                <span className="flex-1 text-[12px] text-[#1F2A44]">
                  {formatMoodLabel(String(entry.mood))}
                </span>
                <span className="text-[11px] text-[#5F6C85]">{entry.date}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}