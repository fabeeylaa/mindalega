// Rekap hasil konsultasi untuk rentang 7 hari (mingguan) dan 30 hari (bulanan).
// Fungsi di file ini "murni" (tanpa database), jadi gampang dites.

export type Mood = 'tenang' | 'biasa' | 'cemas' | 'sedih' | 'kewalahan';
export type FollowUp = 'tidak_perlu' | '1_minggu' | '2_minggu' | '1_bulan';

export interface RecapResultInput {
  id: string;
  psychologistId: string;
  psychologistName: string;
  sessionDate: string; // YYYY-MM-DD
  createdAt: string; // ISO
  advice: string;
  tasks: Array<{ text: string; done: boolean }>;
  followUp: FollowUp;
  progressScore: number | null;
}

export interface RecapMoodInput {
  date: string; // YYYY-MM-DD
  mood: Mood;
}

export interface Recap {
  rangeDays: number;
  from: string;
  to: string;
  sessionCount: number;
  resultIds: string[];
  tasks: { total: number; done: number; percent: number };
  advices: Array<{ resultId: string; psychologistName: string; sessionDate: string; advice: string }>;
  nextFollowUp: { psychologistName: string; plan: FollowUp; dueDate: string } | null;
  progress: { first: number; last: number; average: number; trend: 'membaik' | 'menurun' | 'stabil' } | null;
  moods: { count: number; dominant: Mood | null; distribution: Record<Mood, number> };
  narrative: string;
}

export const FOLLOW_UP_DAYS: Record<FollowUp, number> = {
  tidak_perlu: 0,
  '1_minggu': 7,
  '2_minggu': 14,
  '1_bulan': 30,
};

export const FOLLOW_UP_LABEL: Record<FollowUp, string> = {
  tidak_perlu: 'Tidak perlu sesi lanjutan',
  '1_minggu': 'Sesi lanjutan 1 minggu lagi',
  '2_minggu': 'Sesi lanjutan 2 minggu lagi',
  '1_bulan': 'Sesi lanjutan 1 bulan lagi',
};

const MOOD_LABEL: Record<Mood, string> = {
  tenang: 'tenang',
  biasa: 'biasa saja',
  cemas: 'cemas',
  sedih: 'sedih',
  kewalahan: 'kewalahan',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** 2026-12-22 -> "22 Des 2026" */
export function formatDateId(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * @param today   tanggal hari ini (YYYY-MM-DD, zona waktu aplikasi)
 * @param days    7 untuk rekap mingguan, 30 untuk ringkasan 30 hari
 */
export function buildRecap(
  results: RecapResultInput[],
  moods: RecapMoodInput[],
  days: number,
  today: string,
): Recap {
  const from = addDays(today, -(days - 1));
  const inRange = results
    .filter((r) => r.sessionDate >= from && r.sessionDate <= today)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.createdAt.localeCompare(b.createdAt));

  const allTasks = inRange.flatMap((r) => r.tasks);
  const doneTasks = allTasks.filter((t) => t.done).length;
  const percent = allTasks.length ? Math.round((doneTasks / allTasks.length) * 100) : 0;

  const scores = inRange.map((r) => r.progressScore).filter((s): s is number => typeof s === 'number');
  let progress: Recap['progress'] = null;
  if (scores.length) {
    const first = scores[0];
    const last = scores[scores.length - 1];
    const average = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    const trend = last > first ? 'membaik' : last < first ? 'menurun' : 'stabil';
    progress = { first, last, average, trend };
  }

  // Tindak lanjut terdekat diambil dari hasil konsultasi terbaru (di seluruh riwayat, bukan cuma rentang ini).
  const latest = [...results].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const nextFollowUp =
    latest && latest.followUp !== 'tidak_perlu'
      ? {
          psychologistName: latest.psychologistName,
          plan: latest.followUp,
          dueDate: addDays(latest.sessionDate, FOLLOW_UP_DAYS[latest.followUp]),
        }
      : null;

  const distribution: Record<Mood, number> = { tenang: 0, biasa: 0, cemas: 0, sedih: 0, kewalahan: 0 };
  const moodsInRange = moods.filter((m) => m.date >= from && m.date <= today);
  for (const m of moodsInRange) distribution[m.mood] += 1;
  let dominant: Mood | null = null;
  for (const mood of Object.keys(distribution) as Mood[]) {
    if (distribution[mood] > 0 && (!dominant || distribution[mood] > distribution[dominant])) dominant = mood;
  }

  const periodLabel = `${days} hari terakhir`;
  const parts: string[] = [];
  if (inRange.length === 0) {
    parts.push(`Belum ada sesi konsultasi dalam ${periodLabel}.`);
  } else {
    parts.push(`Kamu menjalani ${inRange.length} sesi konsultasi dalam ${periodLabel}.`);
    if (allTasks.length) {
      parts.push(`${doneTasks} dari ${allTasks.length} latihan dari psikolog sudah kamu kerjakan (${percent}%).`);
    }
    if (progress) {
      parts.push(
        progress.trend === 'membaik'
          ? 'Menurut catatan psikolog, kondisimu membaik.'
          : progress.trend === 'menurun'
            ? 'Catatan psikolog menunjukkan kamu sedang butuh dukungan lebih, jadi jangan ragu cerita lagi ya.'
            : 'Menurut catatan psikolog, kondisimu cukup stabil.',
      );
    }
  }
  if (dominant) parts.push(`Mood yang paling sering kamu catat: ${MOOD_LABEL[dominant]}.`);
  if (nextFollowUp) parts.push(`Jadwalkan sesi lanjutan dengan ${nextFollowUp.psychologistName} sekitar ${formatDateId(nextFollowUp.dueDate)}.`);

  return {
    rangeDays: days,
    from,
    to: today,
    sessionCount: inRange.length,
    resultIds: inRange.map((r) => r.id),
    tasks: { total: allTasks.length, done: doneTasks, percent },
    advices: inRange
      .slice()
      .reverse()
      .map((r) => ({ resultId: r.id, psychologistName: r.psychologistName, sessionDate: r.sessionDate, advice: r.advice })),
    nextFollowUp,
    progress,
    moods: { count: moodsInRange.length, dominant, distribution },
    narrative: parts.join(' '),
  };
}
