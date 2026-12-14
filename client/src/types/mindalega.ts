export type MoodType = 'tenang' | 'biasa' | 'cemas' | 'sedih' | 'kewalahan';

export type ScreenId =
  | 'onboarding'
  | 'beranda'
  | 'jadwal'
  | 'pesan'
  | 'profil'
  | 'taman-tenang'
  | 'perasaan'
  | 'daftar-psikolog'
  | 'detail-psikolog'
  | 'ruang-konsultasi'
  | 'skrining'
  | 'jurnal'
  | 'darurat'
  | 'premium'
  | 'analisis-mood'
  | 'hasil-konsultasi'
  | 'notifikasi';

export type SubscriptionPlan = 'free' | 'trial' | 'plus';

export interface SubscriptionInfo {
  plan: SubscriptionPlan;
  trialUsed: boolean;
  startedAt: string | null; // YYYY-MM-DD
  endsAt: string | null; // YYYY-MM-DD
  paymentMethod?: string;
}

export type PsychologistFilter =
  | 'semua'
  | 'online'
  | 'chat'
  | 'video'
  | 'termurah'
  | 'rating';

export type GardenElementKind =
  | 'bunga_mint'
  | 'daun_teal'
  | 'batu_peach'
  | 'embun_lilac'
  | 'kelopak_peach';

export interface MoodCheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  mood: MoodType;
  note?: string;
}

export interface GardenElement {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  mood: MoodType;
  kind: GardenElementKind;
  x: number;
  z: number;
  rotation: number;
  scale: number;
}

export interface FeelingTopic {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  pastelBg: string;
  iconColor: string;
  iconName: 'moon' | 'mic' | 'coffee' | 'book' | 'users' | 'compass';
  featuredOnHome?: boolean;
}

export interface Psychologist {
  id: string;
  name: string;
  degree: string;
  specialization: string;
  topics: string[];
  feelingIds: string[];
  rating: number;
  reviewCount: number;
  experienceYears: number;
  sessionCount: number;
  price: number;
  originalPrice?: number;
  campusCovered?: boolean;
  campusLabel?: string;
  online: boolean;
  formats: Array<'chat' | 'video'>;
  photo: string;
  bio: string;
  nextSlot: string;
}

export type BookingStatus = 'akan_datang' | 'selesai' | 'dibatalkan';
export type SessionMode = 'video' | 'chat';

export interface Booking {
  id: string;
  psychologistId: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g. "19:30"
  period: 'pagi' | 'siang' | 'malam';
  mode: SessionMode;
  status: BookingStatus;
  shareSummary: boolean;
}

export interface ConsultationChatMessage {
  id: string;
  sender: 'user' | 'psychologist' | 'system';
  text: string;
  timestamp: string;
}

export interface JournalMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestPsychologist?: boolean;
  urgentSupport?: boolean;
  chips?: string[];
}

export interface ScreeningQuestion {
  id: string;
  question: string;
}

export interface ScreeningResult {
  completedAt: string;
  level: 'ringan' | 'sedang' | 'butuh_ruang';
  headline: string;
  summary: string;
  recommendation: string;
}

export interface InboxConversation {
  id: string;
  psychologistId: string;
  unreadCount: number;
  messages: Array<{
    id: string;
    sender: 'user' | 'psychologist';
    text: string;
    time: string;
  }>;
}

export interface HospitalItem {
  id: string;
  name: string;
  distanceKm: number;
  address: string;
  phone: string;
  emergencyUnit: string;
  travelMinutes: number;
  directions: string[];
}

/** Paket kampus milik pasien (null kalau bukan mahasiswa kampus mitra). */
export interface CampusInfo {
  name: string;
  emailDomain: string;
  sessionsPerStudent: number;
  usedThisMonth: number;
  /** Sisa sesi gratis bulan ini (jatah mahasiswa, dibatasi juga kuota kampus). */
  remaining: number;
}

export interface MindaLegaState {
  onboardingDone: boolean;
  todayMood: MoodType | null;
  moodHistory: MoodCheckIn[];
  gardenElements: GardenElement[];
  bookings: Booking[];
  shareSummaryToPsychologist: boolean;
  screeningResult: ScreeningResult | null;
  journalMessages: JournalMessage[];
  inbox: InboxConversation[];
  anonymousMode: boolean;
  aliasName: string;
  reduceMotionPref: boolean;
  reminderEnabled: boolean;
  subscription: SubscriptionInfo;
  dailyJournalCount: number;
  dailyJournalDate: string;
  consultationResults: ConsultationResult[];
  notifications: AppNotification[];
  campus?: CampusInfo | null;
}

// ---- Hasil konsultasi dari psikolog ----

export type FollowUpPlan = 'tidak_perlu' | '1_minggu' | '2_minggu' | '1_bulan';

export interface ResultTask {
  text: string;
  done: boolean;
}

export interface ConsultationResult {
  id: string;
  bookingId: string;
  psychologistId: string;
  sessionDate: string; // YYYY-MM-DD
  sessionTime: string;
  sessionMode: SessionMode;
  summary: string;
  advice: string;
  tasks: ResultTask[];
  followUp: FollowUpPlan;
  followUpNote: string | null;
  /** 1 = berat, 5 = jauh membaik (penilaian psikolog). */
  progressScore: number | null;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultationRecap {
  rangeDays: number;
  from: string;
  to: string;
  sessionCount: number;
  resultIds: string[];
  tasks: { total: number; done: number; percent: number };
  advices: Array<{ resultId: string; psychologistName: string; sessionDate: string; advice: string }>;
  nextFollowUp: { psychologistName: string; plan: FollowUpPlan; dueDate: string } | null;
  progress: { first: number; last: number; average: number; trend: 'membaik' | 'menurun' | 'stabil' } | null;
  moods: { count: number; dominant: MoodType | null; distribution: Record<MoodType, number> };
  narrative: string;
}

export interface AppNotification {
  id: string;
  type: 'hasil_konsultasi' | 'rekap_mingguan' | 'rekap_bulanan' | 'sinyal_risiko';
  title: string;
  body: string;
  resultId: string | null;
  readAt: string | null;
  createdAt: string;
}

/** Satu sesi di Portal Psikolog. */
export interface PsychologistSession {
  bookingId: string;
  date: string;
  timeSlot: string;
  mode: SessionMode;
  status: BookingStatus;
  patient: { displayName: string; anonymous: boolean };
  sharedMoods: Array<{ date: string; mood: MoodType }> | null;
  result: ConsultationResult | null;
  /** true kalau pasien ini punya sinyal risiko yang belum ditangani. */
  riskOpen?: boolean;
}

/** Sinyal risiko pasien untuk psikolog (lihat server/src/lib/risk.ts). */
export interface RiskSignal {
  id: string;
  patient: { displayName: string; anonymous: boolean };
  source: 'jurnal' | 'skrining';
  level: 'tinggi' | 'krisis';
  reason: string;
  excerpt: string | null;
  status: 'baru' | 'ditangani';
  createdAt: string;
  handledAt: string | null;
}

export interface ConsultationResultInput {
  summary: string;
  advice: string;
  tasks: string[];
  followUp: FollowUpPlan;
  followUpNote?: string | null;
  progressScore?: number | null;
}

// ---- Pembayaran (payment gateway) ----

export type PaymentStatus = 'menunggu' | 'berhasil' | 'gagal' | 'kedaluwarsa' | 'refund';

/** Data checkout dari server (Midtrans Snap atau mode simulasi). */
export interface PaymentCheckout {
  orderId: string;
  amount: number;
  title: string;
  status: PaymentStatus;
  mode: 'midtrans' | 'simulasi';
  snapToken: string | null;
  redirectUrl: string | null;
  clientKey: string | null;
  snapJsUrl: string | null;
  expiresAt: string | null;
}

export interface PaymentHistoryItem {
  id: string;
  orderId: string | null;
  type: 'langganan' | 'konsultasi';
  title: string;
  amount: number;
  status: PaymentStatus;
  method: string | null;
  createdAt: string;
  paidAt: string | null;
  checkout: PaymentCheckout | null;
}
