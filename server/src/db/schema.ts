import {
  type AnyPgColumn,
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const moodEnum = pgEnum('mood', ['tenang', 'biasa', 'cemas', 'sedih', 'kewalahan']);
export const planEnum = pgEnum('subscription_plan', ['free', 'trial', 'plus']);
export const bookingStatusEnum = pgEnum('booking_status', ['akan_datang', 'selesai', 'dibatalkan']);
export const sessionModeEnum = pgEnum('session_mode', ['video', 'chat']);
export const periodEnum = pgEnum('day_period', ['pagi', 'siang', 'malam']);
export const gardenKindEnum = pgEnum('garden_kind', [
  'bunga_mint',
  'daun_teal',
  'batu_peach',
  'embun_lilac',
  'kelopak_peach',
]);
export const screeningLevelEnum = pgEnum('screening_level', ['ringan', 'sedang', 'butuh_ruang']);
export const userRoleEnum = pgEnum('user_role', ['pasien', 'psikolog', 'admin']);
export const psychologistStatusEnum = pgEnum('psychologist_status', ['menunggu', 'aktif', 'nonaktif']);
export const paymentTypeEnum = pgEnum('payment_type', ['langganan', 'konsultasi']);
export const paymentStatusEnum = pgEnum('payment_status', ['berhasil', 'gagal', 'refund', 'menunggu', 'kedaluwarsa']);
export const followUpEnum = pgEnum('follow_up_plan', ['tidak_perlu', '1_minggu', '2_minggu', '1_bulan']);
export const riskLevelEnum = pgEnum('risk_level', ['tinggi', 'krisis']);
export const riskSourceEnum = pgEnum('risk_source', ['jurnal', 'skrining']);
export const riskStatusEnum = pgEnum('risk_status', ['baru', 'ditangani']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').unique(),
  passwordHash: text('password_hash'),
  name: text('name').notNull().default('Dina'),
  isGuest: boolean('is_guest').notNull().default(false),
  aliasName: text('alias_name').notNull().default('Senja #402'),
  onboardingDone: boolean('onboarding_done').notNull().default(false),
  anonymousMode: boolean('anonymous_mode').notNull().default(false),
  reduceMotionPref: boolean('reduce_motion_pref').notNull().default(false),
  reminderEnabled: boolean('reminder_enabled').notNull().default(true),
  shareSummaryToPsychologist: boolean('share_summary').notNull().default(true),
  dailyJournalCount: integer('daily_journal_count').notNull().default(0),
  dailyJournalDate: date('daily_journal_date'),
  emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
  /** Kapan pengguna menyetujui Kebijakan Privasi saat mendaftar. */
  privacyAcceptedAt: timestamp('privacy_accepted_at', { withTimezone: true }),
  verifyTokenHash: text('verify_token_hash'),
  verifyTokenExpiresAt: timestamp('verify_token_expires_at', { withTimezone: true }),
  verifyEmailSentAt: timestamp('verify_email_sent_at', { withTimezone: true }),
  // Peran akun: 'pasien' (default) atau 'psikolog'. Akun psikolog terhubung ke satu
  // baris di tabel psychologists lewat psychologistId.
  role: userRoleEnum('role').notNull().default('pasien'),
  psychologistId: text('psychologist_id').references(() => psychologists.id),
  // Mahasiswa mitra kampus (dicocokkan dari domain email saat daftar, atau diatur admin).
  campusId: uuid('campus_id').references((): AnyPgColumn => campusPartners.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Paket kampus (B2B): universitas membayar kuota sesi gratis untuk mahasiswanya.
 * monthlyQuota = total sesi per bulan untuk seluruh kampus,
 * sessionsPerStudent = batas sesi gratis per mahasiswa per bulan.
 */
export const campusPartners = pgTable('campus_partners', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  emailDomain: text('email_domain').notNull().unique(),
  monthlyQuota: integer('monthly_quota').notNull().default(100),
  sessionsPerStudent: integer('sessions_per_student').notNull().default(2),
  /** Nilai kontrak per bulan (Rupiah), untuk laporan B2B. */
  contractValue: integer('contract_value').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const subscriptions = pgTable('subscriptions', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  plan: planEnum('plan').notNull().default('free'),
  trialUsed: boolean('trial_used').notNull().default(false),
  startedAt: date('started_at'),
  endsAt: date('ends_at'),
  paymentMethod: text('payment_method'),
  /** Diisi saat pengguna berhenti berlangganan Plus (untuk hitung churn). */
  canceledAt: timestamp('canceled_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const psychologists = pgTable('psychologists', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  degree: text('degree').notNull(),
  specialization: text('specialization').notNull(),
  topics: text('topics').array().notNull().default([]),
  feelingIds: text('feeling_ids').array().notNull().default([]),
  rating: real('rating').notNull().default(0),
  reviewCount: integer('review_count').notNull().default(0),
  experienceYears: integer('experience_years').notNull().default(0),
  sessionCount: integer('session_count').notNull().default(0),
  price: integer('price').notNull(),
  originalPrice: integer('original_price'),
  campusCovered: boolean('campus_covered').notNull().default(false),
  campusLabel: text('campus_label'),
  online: boolean('online').notNull().default(false),
  formats: text('formats').array().notNull().default(['chat', 'video']),
  photo: text('photo').notNull(),
  bio: text('bio').notNull(),
  nextSlot: text('next_slot').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  /** 'menunggu' = mendaftar, belum diverifikasi admin. Hanya 'aktif' yang tampil ke pasien. */
  status: psychologistStatusEnum('status').notNull().default('aktif'),
  /** Nomor STR/SIPP yang dicek admin saat verifikasi. */
  licenseNumber: text('license_number'),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    psychologistId: text('psychologist_id')
      .notNull()
      .references(() => psychologists.id),
    date: date('date').notNull(),
    timeSlot: text('time_slot').notNull(),
    period: periodEnum('period').notNull(),
    mode: sessionModeEnum('mode').notNull(),
    status: bookingStatusEnum('status').notNull().default('akan_datang'),
    shareSummary: boolean('share_summary').notNull().default(true),
    /** Diisi kalau sesi ini memakai kuota paket kampus. */
    campusId: uuid('campus_id').references(() => campusPartners.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('bookings_user_idx').on(t.userId), index('bookings_campus_idx').on(t.campusId, t.date)],
);

/** Transaksi pembayaran (langganan Plus dan sesi konsultasi berbayar). Masih simulasi. */
/** Isi kolom payments.details. */
export interface PaymentDetails {
  title: string;
  booking?: {
    psychologistId: string;
    date: string;
    timeSlot: string;
    period: 'pagi' | 'siang' | 'malam';
    mode: 'chat' | 'video';
  };
}

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: paymentTypeEnum('type').notNull(),
    amount: integer('amount').notNull(),
    method: text('method'),
    status: paymentStatusEnum('status').notNull().default('berhasil'),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    psychologistId: text('psychologist_id').references(() => psychologists.id),
    /** Nomor pesanan unik yang dikirim ke payment gateway (mis. ML-20261214-AB12CD34). */
    orderId: text('order_id').unique(),
    /** 'midtrans' atau 'simulasi' (mode demo tanpa kunci). Transaksi lama: null. */
    provider: text('provider'),
    providerTransactionId: text('provider_transaction_id'),
    snapToken: text('snap_token'),
    redirectUrl: text('redirect_url'),
    /** Rincian pesanan: judul + data jadwal yang dibuat setelah pembayaran berhasil. */
    details: jsonb('details').$type<PaymentDetails>(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('payments_created_idx').on(t.createdAt), index('payments_user_idx').on(t.userId)],
);

export const moodCheckins = pgTable(
  'mood_checkins',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    mood: moodEnum('mood').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('mood_user_date_uq').on(t.userId, t.date)],
);

export const gardenElements = pgTable(
  'garden_elements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    mood: moodEnum('mood').notNull(),
    kind: gardenKindEnum('kind').notNull(),
    x: real('x').notNull(),
    z: real('z').notNull(),
    rotation: real('rotation').notNull(),
    scale: real('scale').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('garden_user_idx').on(t.userId)],
);

export const journalMessages = pgTable(
  'journal_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['user', 'assistant'] }).notNull(),
    text: text('text').notNull(),
    timestamp: text('timestamp').notNull(),
    suggestPsychologist: boolean('suggest_psychologist').notNull().default(false),
    urgentSupport: boolean('urgent_support').notNull().default(false),
    chips: text('chips').array(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('journal_user_idx').on(t.userId, t.createdAt)],
);

export const screeningResults = pgTable(
  'screening_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').$type<number[]>().notNull(),
    totalScore: integer('total_score').notNull(),
    level: screeningLevelEnum('level').notNull(),
    headline: text('headline').notNull(),
    summary: text('summary').notNull(),
    recommendation: text('recommendation').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('screening_user_idx').on(t.userId, t.completedAt)],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    psychologistId: text('psychologist_id')
      .notNull()
      .references(() => psychologists.id),
    unreadCount: integer('unread_count').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('conversation_user_psych_uq').on(t.userId, t.psychologistId)],
);

export const conversationMessages = pgTable(
  'conversation_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    sender: text('sender', { enum: ['user', 'psychologist'] }).notNull(),
    text: text('text').notNull(),
    time: text('time').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('conv_msg_idx').on(t.conversationId, t.createdAt)],
);

/** Satu tugas/latihan dari psikolog. Pasien bisa mencentangnya kalau sudah dikerjakan. */
export interface ResultTask {
  text: string;
  done: boolean;
}

/**
 * Hasil konsultasi: diisi psikolog setelah sesi selesai (satu hasil per sesi).
 * Hanya pasien pemilik sesi (userId) dan psikolog sesi itu (psychologistId) yang boleh membaca.
 */
export const consultationResults = pgTable(
  'consultation_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id')
      .notNull()
      .unique()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    psychologistId: text('psychologist_id')
      .notNull()
      .references(() => psychologists.id),
    summary: text('summary').notNull(),
    advice: text('advice').notNull(),
    tasks: jsonb('tasks').$type<ResultTask[]>().notNull().default([]),
    followUp: followUpEnum('follow_up').notNull().default('tidak_perlu'),
    followUpNote: text('follow_up_note'),
    /** Penilaian psikolog 1-5 (1 = berat, 5 = jauh membaik). Dipakai untuk tren 30 hari. */
    progressScore: integer('progress_score'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('results_user_idx').on(t.userId, t.createdAt),
    index('results_psych_idx').on(t.psychologistId, t.createdAt),
  ],
);

/**
 * Sinyal risiko: dibuat otomatis kalau jurnal atau skrining pasien menunjukkan tanda krisis.
 * Satu baris per psikolog yang menangani pasien itu, dan HANYA dibuat kalau pasien
 * mengizinkan "Bagikan ringkasan ke psikolog". Lihat lib/riskSignals.ts.
 */
export const riskSignals = pgTable(
  'risk_signals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    psychologistId: text('psychologist_id')
      .notNull()
      .references(() => psychologists.id),
    source: riskSourceEnum('source').notNull(),
    level: riskLevelEnum('level').notNull(),
    reason: text('reason').notNull(),
    /** Potongan jurnal (maks. 220 karakter) atau ringkasan skor skrining. */
    excerpt: text('excerpt'),
    journalMessageId: uuid('journal_message_id').references(() => journalMessages.id, { onDelete: 'set null' }),
    screeningId: uuid('screening_id').references(() => screeningResults.id, { onDelete: 'set null' }),
    status: riskStatusEnum('status').notNull().default('baru'),
    handledAt: timestamp('handled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('risk_psych_idx').on(t.psychologistId, t.status, t.createdAt),
    index('risk_user_idx').on(t.userId, t.createdAt),
  ],
);

/** Notifikasi di dalam aplikasi (lonceng di Beranda). */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ['hasil_konsultasi', 'rekap_mingguan', 'rekap_bulanan', 'sinyal_risiko'] }).notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    resultId: uuid('result_id').references(() => consultationResults.id, { onDelete: 'cascade' }),
    riskSignalId: uuid('risk_signal_id').references(() => riskSignals.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notif_user_idx').on(t.userId, t.createdAt)],
);

/**
 * Pencatat percobaan untuk rate limit (login, daftar, tamu).
 * Disimpan di database supaya tetap berlaku walau server berjalan di banyak instance (Vercel).
 */
export const rateLimitHits = pgTable(
  'rate_limit_hits',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    key: text('key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rate_limit_key_idx').on(t.key, t.createdAt)],
);

/**
 * Kotak keluar event realtime untuk hosting serverless (Vercel).
 * Di sana koneksi SSE tidak bisa dibagi antar-instance, jadi browser mengambil event baru
 * dari tabel ini secara berkala (polling ringan). Event lebih dari 1 hari dibersihkan otomatis.
 */
export const realtimeEvents = pgTable(
  'realtime_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    event: text('event').notNull(),
    data: jsonb('data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('realtime_user_idx').on(t.userId, t.id)],
);
