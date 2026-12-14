import type {
  GardenElement,
  GardenElementKind,
  JournalMessage,
  MoodCheckIn,
  MoodType,
  Psychologist,
  PsychologistFilter,
  ScreeningResult,
  SubscriptionInfo,
} from '../types/mindalega';

export const PLUS_PRICE_MONTHLY = 29000;
export const FREE_JOURNAL_DAILY_LIMIT = 3;
export const PLUS_CONSULTATION_DISCOUNT = 0.15;

export interface BreathingState {
  phase: 'inhale' | 'hold' | 'exhale';
  label: string;
  subLabel: string;
  phaseProgress: number; // 0..1 inside current phase
  scaleFactor: number; // 0.82 .. 1.28
  cycleNumber: number;
  cycleProgress: number; // 0..1 inside 14s cycle
  secondsRemainingInPhase: number;
}

const INHALE_SEC = 4;
const HOLD_SEC = 4;
const EXHALE_SEC = 6;
export const CYCLE_DURATION_SEC = INHALE_SEC + HOLD_SEC + EXHALE_SEC; // 14s

export function calculateBreathingPhase(elapsedSeconds: number): BreathingState {
  const safeElapsed = Math.max(0, elapsedSeconds);
  const cycleNumber = Math.floor(safeElapsed / CYCLE_DURATION_SEC) + 1;
  const inCycle = safeElapsed % CYCLE_DURATION_SEC;
  const cycleProgress = inCycle / CYCLE_DURATION_SEC;

  if (inCycle < INHALE_SEC) {
    const p = inCycle / INHALE_SEC;
    const smooth = 0.5 - 0.5 * Math.cos(Math.PI * p);
    return {
      phase: 'inhale',
      label: 'Tarik napas...',
      subLabel: 'Pelan-pelan lewat hidung selama 4 detik',
      phaseProgress: p,
      scaleFactor: 0.85 + smooth * 0.43,
      cycleNumber,
      cycleProgress,
      secondsRemainingInPhase: Math.ceil(INHALE_SEC - inCycle),
    };
  }

  if (inCycle < INHALE_SEC + HOLD_SEC) {
    const p = (inCycle - INHALE_SEC) / HOLD_SEC;
    return {
      phase: 'hold',
      label: 'Tahan...',
      subLabel: 'Rasakan bahu turun lebih rileks',
      phaseProgress: p,
      scaleFactor: 1.28,
      cycleNumber,
      cycleProgress,
      secondsRemainingInPhase: Math.ceil(INHALE_SEC + HOLD_SEC - inCycle),
    };
  }

  const p = (inCycle - INHALE_SEC - HOLD_SEC) / EXHALE_SEC;
  const smooth = 0.5 - 0.5 * Math.cos(Math.PI * p);
  return {
    phase: 'exhale',
    label: 'Hembuskan...',
    subLabel: 'Lepaskan perlahan lewat mulut selama 6 detik',
    phaseProgress: p,
    scaleFactor: 1.28 - smooth * 0.43,
    cycleNumber,
    cycleProgress,
    secondsRemainingInPhase: Math.ceil(CYCLE_DURATION_SEC - inCycle),
  };
}

export function filterPsychologists(
  list: Psychologist[],
  filter: PsychologistFilter,
  searchQuery: string = '',
  feelingId: string | null = null,
): Psychologist[] {
  const q = searchQuery.trim().toLowerCase();

  let result = list.filter((p) => {
    if (feelingId && !p.feelingIds.includes(feelingId)) {
      return false;
    }
    if (q) {
      const haystack = [p.name, p.specialization, ...p.topics, p.bio].join(' ').toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    if (filter === 'online') return p.online;
    if (filter === 'chat') return p.formats.includes('chat');
    if (filter === 'video') return p.formats.includes('video');
    return true;
  });

  if (filter === 'termurah') {
    result = [...result].sort((a, b) => a.price - b.price);
  } else if (filter === 'rating') {
    result = [...result].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  }

  return result;
}

export function moodToGardenInfo(mood: MoodType): {
  kind: GardenElementKind;
  elementName: string;
  moodLabel: string;
  hexColor: string;
  secondaryColor: string;
} {
  switch (mood) {
    case 'tenang':
      return {
        kind: 'bunga_mint',
        elementName: 'Bunga Mint',
        moodLabel: 'Tenang',
        hexColor: '#7FD1B9',
        secondaryColor: '#2E7D6E',
      };
    case 'biasa':
      return {
        kind: 'daun_teal',
        elementName: 'Daun Teal',
        moodLabel: 'Biasa saja',
        hexColor: '#56A997',
        secondaryColor: '#256A5D',
      };
    case 'cemas':
      return {
        kind: 'batu_peach',
        elementName: 'Batu Kecil Peach',
        moodLabel: 'Cemas',
        hexColor: '#F2B694',
        secondaryColor: '#E59D79',
      };
    case 'sedih':
      return {
        kind: 'embun_lilac',
        elementName: 'Embun Lilac',
        moodLabel: 'Sedih',
        hexColor: '#C3B1E1',
        secondaryColor: '#8E78B8',
      };
    case 'kewalahan':
      return {
        kind: 'kelopak_peach',
        elementName: 'Kelopak Peach',
        moodLabel: 'Kewalahan',
        hexColor: '#F4C5B3',
        secondaryColor: '#D98E73',
      };
  }
}

export function computeGardenPlacement(existingCount: number): {
  x: number;
  z: number;
  rotation: number;
  scale: number;
} {
  // Golden-angle spiral on the circular island (ring between radius 0.65 and 1.55)
  const goldenAngle = 2.399963229728653;
  const angle = existingCount * goldenAngle;
  const ringRatio = ((existingCount % 7) + 1) / 8;
  const radius = 0.68 + ringRatio * 0.85;
  return {
    x: Number((Math.cos(angle) * radius).toFixed(3)),
    z: Number((Math.sin(angle) * radius).toFixed(3)),
    rotation: Number(((existingCount * 1.15) % (Math.PI * 2)).toFixed(3)),
    scale: Number((0.88 + (existingCount % 4) * 0.06).toFixed(2)),
  };
}

export function filterGardenByRange(
  elements: GardenElement[],
  days: 7 | 30,
  referenceDate: Date = new Date(),
): GardenElement[] {
  const ref = new Date(referenceDate);
  ref.setHours(23, 59, 59, 999);
  const cutoff = new Date(ref);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  cutoff.setHours(0, 0, 0, 0);

  return elements.filter((item) => {
    const [y, m, d] = item.date.split('-').map(Number);
    if (!y || !m || !d) return false;
    const itemDate = new Date(y, m - 1, d, 12, 0, 0);
    return itemDate >= cutoff && itemDate <= ref;
  });
}

export function summarizeScreening(answers: number[]): ScreeningResult {
  const total = answers.reduce((acc, v) => acc + (Number.isFinite(v) ? v : 0), 0);
  const completedAt = new Date().toISOString();

  if (total <= 6) {
    return {
      completedAt,
      level: 'ringan',
      headline: 'Pikiranmu lagi cukup terjaga',
      summary:
        'Belakangan ini kamu tampak masih bisa menjaga ritme harian meski sesekali ada hal yang kepikiran. Terus rawat waktu istirahatmu ya.',
      recommendation:
        'Kalau suatu malam pikiran mulai ramai lagi, kamu bisa mampir ke Taman Tenang atau menulis jurnal singkat.',
    };
  }

  if (total <= 13) {
    return {
      completedAt,
      level: 'sedang',
      headline: 'Pikiranmu lagi lumayan penuh belakangan ini',
      summary:
        'Ada beberapa hal yang bikin tubuh dan pikiranmu agak tegang beberapa hari terakhir. Wajar banget kalau kamu butuh jeda dan teman cerita.',
      recommendation:
        'Ngobrol 1 sesi santai dengan psikolog bisa bantu mengurai beban pikiranmu sebelum makin menumpuk.',
    };
  }

  return {
    completedAt,
    level: 'butuh_ruang',
    headline: 'Kamu lagi memikul beban yang cukup berat',
    summary:
      'Beberapa hari terakhir rasa gelisah dan lelah terlihat cukup sering hadir. Kamu nggak harus melewati semua ini sendirian.',
    recommendation:
      'Kami menyarankan kamu menjadwalkan sesi konsultasi dengan psikolog agar ada ruang aman untuk bercerita dan mencari napas lega.',
  };
}

export function buildPsychologistSummary(
  moodHistory: MoodCheckIn[],
  journalMessages: JournalMessage[],
  screeningResult: ScreeningResult | null,
): string {
  const recentMoods = moodHistory.slice(-7);
  const moodCounts: Record<MoodType, number> = {
    tenang: 0,
    biasa: 0,
    cemas: 0,
    sedih: 0,
    kewalahan: 0,
  };
  for (const entry of recentMoods) {
    moodCounts[entry.mood] += 1;
  }

  const dominantEntry = (Object.entries(moodCounts) as Array<[MoodType, number]>).sort(
    (a, b) => b[1] - a[1],
  )[0];

  const moodLabelMap: Record<MoodType, string> = {
    tenang: 'tenang',
    biasa: 'biasa saja',
    cemas: 'cemas',
    sedih: 'sedih',
    kewalahan: 'kewalahan',
  };

  const dominantText =
    recentMoods.length > 0 && dominantEntry
      ? `Dalam ${recentMoods.length} hari terakhir, perasaan yang paling sering muncul adalah ${moodLabelMap[dominantEntry[0]]}.`
      : 'Belum ada catatan mood mingguan yang tersimpan.';

  const userJournals = journalMessages.filter((m) => m.role === 'user');
  const latestNote = userJournals[userJournals.length - 1]?.text;
  const journalText = latestNote
    ? `Catatan jurnal terbaru: "${latestNote.slice(0, 95)}${latestNote.length > 95 ? '...' : ''}".`
    : 'Belum ada catatan jurnal tambahan.';

  const screeningText = screeningResult
    ? `Refleksi skrining terakhir: ${screeningResult.headline}.`
    : 'Skrining singkat belum diisi.';

  return `${dominantText} ${journalText} ${screeningText}`;
}

export function formatRupiah(amount: number): string {
  if (amount <= 0) return 'Gratis';
  return `Rp${amount.toLocaleString('id-ID')}`;
}

export function formatIndonesianDateLabel(isoDate: string, referenceDate: Date = new Date()): string {
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);

  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const target = new Date(y, m - 1, d);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Hari ini';
  if (diffDays === 1) return 'Besok';
  if (diffDays === -1) return 'Kemarin';

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  return `${d} ${months[m - 1] ?? ''} ${y}`;
}

export function hasPlusAccess(
  subscription: SubscriptionInfo,
  referenceDate: Date = new Date(),
): boolean {
  if (subscription.plan === 'plus') return true;
  if (subscription.plan === 'trial' && subscription.endsAt) {
    return getRemainingTrialDays(subscription, referenceDate) > 0;
  }
  return false;
}

export function getRemainingTrialDays(
  subscription: SubscriptionInfo,
  referenceDate: Date = new Date(),
): number {
  if (subscription.plan !== 'trial' || !subscription.endsAt) return 0;
  const [y, m, d] = subscription.endsAt.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const today = new Date(referenceDate);
  today.setHours(0, 0, 0, 0);
  const end = new Date(y, m - 1, d, 0, 0, 0);
  const diff = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function computeSessionPrice(
  basePrice: number,
  originalPrice: number | undefined,
  plusActive: boolean,
  /** true kalau mahasiswa kampus mitra masih punya sisa kuota sesi gratis bulan ini. */
  campusFree = false,
): {
  finalPrice: number;
  crossedPrice: number | undefined;
  isPlusDiscount: boolean;
  isCampus?: boolean;
} {
  if (basePrice <= 0) {
    return {
      finalPrice: 0,
      crossedPrice: originalPrice,
      isPlusDiscount: false,
    };
  }
  if (campusFree) {
    return { finalPrice: 0, crossedPrice: basePrice, isPlusDiscount: false, isCampus: true };
  }
  if (!plusActive) {
    return {
      finalPrice: basePrice,
      crossedPrice: originalPrice,
      isPlusDiscount: false,
    };
  }
  const discounted = Math.round(basePrice * (1 - PLUS_CONSULTATION_DISCOUNT));
  return {
    finalPrice: discounted,
    crossedPrice: basePrice,
    isPlusDiscount: true,
  };
}

export function getRemainingFreeJournalMessages(
  usedToday: number,
  plusActive: boolean,
): number {
  if (plusActive) return Number.POSITIVE_INFINITY;
  return Math.max(0, FREE_JOURNAL_DAILY_LIMIT - Math.max(0, usedToday));
}
