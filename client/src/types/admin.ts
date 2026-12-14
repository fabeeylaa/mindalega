// Tipe data Portal Admin (lihat server/src/routes/admin.ts).

export interface AdminOverview {
  users: { total: number; newToday: number; new7d: number; newMonth: number; active7d: number; active30d: number };
  sessions: { today: number; month: number; completedMonth: number; upcomingMonth: number; canceledMonth: number };
  revenue: { today: number; month: number; prevMonth: number };
  plus: { active: number; mrr: number };
  risk: { open: number };
  psychologists: { pending: number; active: number };
  signups: Array<{ day: string; count: number }>;
}

export interface AdminPlusStats {
  activePlus: number;
  activeTrial: number;
  newThisMonth: number;
  churnedThisMonth: number;
  churnRate: number;
  mrr: number;
  price: number;
}

export interface AdminTransaction {
  id: string;
  code: string;
  createdAt: string;
  type: 'langganan' | 'konsultasi';
  description: string;
  customer: string;
  amount: number;
  method: string | null;
  status: 'berhasil' | 'gagal' | 'refund' | 'menunggu' | 'kedaluwarsa';
}

export interface AdminRevenue {
  plus: AdminPlusStats;
  month: { total: number; langganan: number; konsultasi: number; count: number };
  trend: Array<{ month: string; langganan: number; konsultasi: number; total: number; plusSubscribers: number }>;
  transactions: AdminTransaction[];
}

export type PsychologistStatus = 'menunggu' | 'aktif' | 'nonaktif';

export interface AdminPsychologist {
  id: string;
  name: string;
  degree: string;
  specialization: string;
  status: PsychologistStatus;
  licenseNumber: string | null;
  verifiedAt: string | null;
  registeredAt: string;
  rating: number;
  reviewCount: number;
  price: number;
  campusCovered: boolean;
  sessionsTotal: number;
  sessionsCompleted: number;
  sessionsUpcoming: number;
  sessionsMonth: number;
  revenueMonth: number;
  openRisks: number;
}

export interface AdminRisk {
  summary: {
    total: number;
    last30d: number;
    open: number;
    handled: number;
    krisis: number;
    tinggi: number;
    fromJournal: number;
    fromScreening: number;
    avgResponseMin: number | null;
    medianResponseMin: number | null;
    oldestOpenMin: number | null;
  };
  weekly: Array<{ week: string; n: number }>;
  cases: Array<{
    code: string;
    psychologist: string;
    level: 'tinggi' | 'krisis';
    source: 'jurnal' | 'skrining';
    status: 'baru' | 'ditangani';
    createdAt: string;
    handledAt: string | null;
    responseMin: number | null;
  }>;
}

export interface AdminCampus {
  id: string;
  name: string;
  emailDomain: string;
  monthlyQuota: number;
  sessionsPerStudent: number;
  contractValue: number;
  active: boolean;
  usedThisMonth: number;
  remaining: number;
  usagePct: number;
  studentsUsingThisMonth: number;
  studentsRegistered: number;
  /** Jumlah mahasiswa contoh (tombol demo). */
  demoStudents: number;
}

export type AdminCampusInput = Pick<
  AdminCampus,
  'name' | 'emailDomain' | 'monthlyQuota' | 'sessionsPerStudent' | 'contractValue' | 'active'
>;
