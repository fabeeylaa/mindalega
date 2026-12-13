/**
 * Deteksi SINYAL RISIKO dari jurnal dan skrining pasien.
 *
 * Fungsi di file ini murni (tanpa database) supaya mudah dites. Penyimpanan
 * dan notifikasi ke psikolog ada di lib/riskSignals.ts.
 *
 * Catatan penting: ini alat bantu penyaring, bukan diagnosis. Psikolog tetap
 * yang menilai. Daftar frasa sengaja dibuat cukup luas, jadi lebih baik ada
 * tanda yang ternyata aman daripada tanda krisis yang terlewat.
 */

export type RiskLevel = 'tinggi' | 'krisis';
export type RiskSource = 'jurnal' | 'skrining';

export interface RiskDetection {
  level: RiskLevel;
  source: RiskSource;
  /** Alasan singkat yang ditampilkan ke psikolog. */
  reason: string;
  /** Frasa yang cocok (khusus jurnal). */
  matched: string[];
}

/** Frasa tanda krisis (ide bunuh diri / menyakiti diri). Ditulis tanpa huruf berulang. */
const CRISIS_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: 'bunuh diri', re: /\bbunuh\s*diri\b|\bsuicide\b|\bsuicidal\b/ },
  {
    label: 'ingin mati',
    re: /\b(ingin|pengen|pingin|pgn|mau|kepengen|kepingin|lebih baik|mending)\s+(aku\s+|saya\s+|gue\s+|gw\s+)?mati\b/,
  },
  { label: 'mengakhiri hidup', re: /\b(meng)?akhiri\s+(hidup|nyawa)\b|\bakhirin\s+(hidup|semua)\b/ },
  {
    label: 'tidak ingin hidup',
    re: /\b((gak|ga|nggak|ngga|enggak|tidak|tak)\s+(mau|ingin|pengen|kuat|sanggup)|gamau|ogah)\s+(untuk\s+)?hidup\b/,
  },
  {
    label: 'menyakiti diri',
    re: /\b(menyakiti|nyakitin|melukai|ngelukain|lukain|sakitin)\s+(diri|badan)\b|\bself\s*-?\s*harm\b/,
  },
  { label: 'menyayat diri', re: /\b(sayat|menyayat|nyayat|silet)\b/ },
  { label: 'gantung diri', re: /\bgantung\s+diri\b/ },
  { label: 'overdosis', re: /\boverdosis\b|\boverdose\b|\bminum\s+obat\s+(banyak|sekaligus)\b/ },
  { label: 'lompat dari ketinggian', re: /\b(lompat|loncat)\s+dari\s+(gedung|jembatan|atap|lantai)\b/ },
  { label: 'menghilang selamanya', re: /\b(hilang|lenyap|pergi)\s+(dari\s+dunia|selamanya)\b/ },
];

/** Huruf kecil, buang tanda baca, dan rapatkan huruf berulang ("matiii" -> "mati"). */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/([a-z])\1{2,}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Cek satu catatan jurnal.
 * `aiUrgent` = penilaian Gemini (urgentSupport). Dipakai sebagai sinyal tambahan,
 * tetapi kata kunci tetap dicek sendiri supaya tetap jalan walau AI mati.
 */
export function detectJournalRisk(text: string, aiUrgent = false): RiskDetection | null {
  const norm = normalizeText(text);
  const matched = CRISIS_PATTERNS.filter((p) => p.re.test(norm)).map((p) => p.label);
  if (matched.length > 0) {
    return {
      level: 'krisis',
      source: 'jurnal',
      reason: `Jurnal menyebut: ${matched.join(', ')}`,
      matched,
    };
  }
  if (aiUrgent) {
    return {
      level: 'tinggi',
      source: 'jurnal',
      reason: 'Asisten jurnal menilai ada tanda panik berat atau krisis',
      matched: [],
    };
  }
  return null;
}

/** Skor skrining (7 pertanyaan x 0-3, maksimum 21) yang dianggap tinggi. */
export const SCREENING_HIGH_SCORE = 15;

/**
 * Cek hasil skrining. Skor 15 ke atas = gejala cemas berat.
 * Jawaban 3 ("hampir setiap hari") di semua pertanyaan dinaikkan ke level krisis.
 */
export function detectScreeningRisk(answers: number[], totalScore: number): RiskDetection | null {
  if (totalScore < SCREENING_HIGH_SCORE) return null;
  const allMax = answers.length > 0 && answers.every((a) => a >= 3);
  return {
    level: allMax ? 'krisis' : 'tinggi',
    source: 'skrining',
    reason: `Skor skrining ${totalScore}/21 (cemas berat)`,
    matched: [],
  };
}

/** Potongan teks jurnal untuk psikolog (maks. 220 karakter). */
export function makeExcerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}
