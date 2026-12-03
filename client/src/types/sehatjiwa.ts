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
  | 'premium';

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

export interface SehatJiwaState {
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
}
