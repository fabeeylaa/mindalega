import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull, like } from 'drizzle-orm';
import type { Tx } from './client.js';
import {
  bookings,
  campusPartners,
  journalMessages,
  moodCheckins,
  payments,
  psychologists,
  riskSignals,
  subscriptions,
  users,
} from './schema.js';
import { isoDate } from '../lib/dates.js';
import type { PsychologistSeed } from './psychologistSeed.js';

/**
 * Data contoh untuk PORTAL ADMIN supaya dashboard tidak kosong saat demo.
 * Semua pasien contoh memakai domain @demo.mindalega.id dan dihapus lalu dibuat
 * ulang setiap kali seed dijalankan, jadi aman dijalankan berulang kali.
 */

export const ADMIN_EMAIL = 'admin@mindalega.id';
// Untuk deploy publik, isi SEED_ADMIN_PASSWORD di env sebelum seed supaya password admin tidak pakai contoh.
export const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'admin12345';
const DEMO_DOMAIN = 'demo.mindalega.id';

export const CAMPUS_SEED = [
  { name: 'Universitas Indonesia', emailDomain: 'ui.ac.id', monthlyQuota: 40, sessionsPerStudent: 2, contractValue: 12_000_000 },
  { name: 'Institut Teknologi Bandung', emailDomain: 'itb.ac.id', monthlyQuota: 30, sessionsPerStudent: 2, contractValue: 8_000_000 },
  { name: 'Universitas Gadjah Mada', emailDomain: 'ugm.ac.id', monthlyQuota: 20, sessionsPerStudent: 2, contractValue: 6_000_000 },
  { name: 'Universitas Airlangga', emailDomain: 'unair.ac.id', monthlyQuota: 15, sessionsPerStudent: 1, contractValue: 4_000_000, active: false },
];

/** Psikolog yang baru mendaftar dan menunggu verifikasi admin. */
export const PENDING_PSYCHOLOGISTS: Array<PsychologistSeed & { licenseNumber: string }> = [
  {
    id: 'laras',
    name: 'Laras Anindita',
    degree: 'M.Psi., Psikolog',
    specialization: 'Kecemasan Relasi & Keluarga',
    topics: ['Konflik keluarga', 'Hubungan', 'Rasa bersalah'],
    feelingIds: ['canggung-sosial', 'bingung-arah'],
    rating: 0,
    reviewCount: 0,
    experienceYears: 3,
    sessionCount: 0,
    price: 70000,
    online: false,
    formats: ['chat', 'video'],
    photo: '',
    bio: 'Laras mendampingi anak muda yang sedang menata hubungan dengan keluarga dan pasangan.',
    nextSlot: 'Belum tersedia',
    status: 'menunggu',
    licenseNumber: 'SIPP 0123-24-2-1',
  },
  {
    id: 'yoga',
    name: 'Yoga Saputra',
    degree: 'M.Psi., Psikolog',
    specialization: 'Stres Kerja & Karier Awal',
    topics: ['Burnout', 'Transisi karier', 'Imposter syndrome'],
    feelingIds: ['capek-kerja', 'bingung-arah'],
    rating: 0,
    reviewCount: 0,
    experienceYears: 4,
    sessionCount: 0,
    price: 80000,
    online: false,
    formats: ['video'],
    photo: '',
    bio: 'Yoga membantu pekerja muda yang baru memulai karier mengelola tekanan dan ekspektasi.',
    nextSlot: 'Belum tersedia',
    status: 'menunggu',
    licenseNumber: 'SIPP 0456-23-2-1',
  },
];

const FIRST_NAMES = ['Ayu', 'Bima', 'Citra', 'Dewa', 'Eka', 'Fajar', 'Gita', 'Hana', 'Indra', 'Joko', 'Kirana', 'Lutfi', 'Maya', 'Nanda', 'Oki', 'Putri', 'Rizky', 'Salsa', 'Tegar', 'Umi', 'Vina', 'Wulan', 'Yusuf', 'Zahra'];
const LAST_NAMES = ['Pratiwi', 'Santoso', 'Lestari', 'Hidayat', 'Nugroho', 'Wardani', 'Saputra', 'Permata'];
const PAID_PSYCHS = [
  { id: 'nadia', price: 75000 },
  { id: 'raka', price: 75000 },
  { id: 'bagas', price: 65000 },
  { id: 'tania', price: 85000 },
  { id: 'dimas', price: 70000 },
];
const METHODS = ['QRIS', 'GoPay', 'OVO', 'Transfer BCA', 'DANA'];
const SLOTS = [
  { timeSlot: '09:00', period: 'pagi' as const },
  { timeSlot: '13:30', period: 'siang' as const },
  { timeSlot: '19:30', period: 'malam' as const },
];

/** Angka acak yang selalu sama di setiap seed (supaya grafik demo stabil). */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const DAY = 24 * 60 * 60 * 1000;
const atDay = (offset: number, hour = 10) => new Date(Date.now() + offset * DAY + (hour - 10) * 60 * 60 * 1000);

/**
 * Tidak pernah menghapus atau mengubah akun dan data pengguna asli.
 * Yang dihapus ulang hanya pasien contoh ber-email @demo.mindalega.id (dan data milik mereka).
 * withSamples=false: hanya akun admin, paket kampus, dan psikolog yang menunggu verifikasi.
 */
export async function seedAdminDemo(tx: Tx, { withSamples = true }: { withSamples?: boolean } = {}) {
  // 1. Akun admin
  const adminValues = {
    email: ADMIN_EMAIL,
    passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10),
    name: 'Admin MindaLega',
    role: 'admin' as const,
    onboardingDone: true,
    emailVerifiedAt: new Date(),
  };
  await tx.insert(users).values(adminValues).onConflictDoUpdate({ target: users.email, set: adminValues });

  // 2. Paket kampus
  const campusIds: string[] = [];
  for (const c of CAMPUS_SEED) {
    const values = { active: true, ...c };
    const [row] = await tx
      .insert(campusPartners)
      .values(values)
      .onConflictDoUpdate({ target: campusPartners.emailDomain, set: values })
      .returning();
    campusIds.push(row.id);
  }

  // 3. Psikolog yang menunggu verifikasi (tidak menimpa status kalau admin sudah memprosesnya)
  for (const [i, p] of PENDING_PSYCHOLOGISTS.entries()) {
    await tx
      .insert(psychologists)
      .values({ ...p, sortOrder: 100 + i, createdAt: atDay(-2 - i) })
      .onConflictDoNothing({ target: psychologists.id });
  }
  // Nomor izin praktik contoh untuk psikolog yang sudah aktif.
  for (const [i, id] of ['nadia', 'raka', 'sinta', 'bagas', 'tania', 'dimas'].entries()) {
    await tx
      .update(psychologists)
      .set({ licenseNumber: `SIPP 07${i}${i}-2${i}-2-1`, verifiedAt: atDay(-200 + i * 7) })
      .where(and(eq(psychologists.id, id), eq(psychologists.status, 'aktif')));
  }

  // Mahasiswa yang SUDAH terdaftar dengan email kampus mitra ikut terhubung ke paketnya
  // (hanya yang belum punya kampus; data lain tidak diubah).
  for (const [i, c] of CAMPUS_SEED.entries()) {
    await tx
      .update(users)
      .set({ campusId: campusIds[i] })
      .where(and(isNull(users.campusId), like(users.email, `%@${c.emailDomain}`)));
  }

  if (!withSamples) return { campusIds };

  // 4. Pasien contoh (dibuat ulang setiap seed; HANYA akun @demo.mindalega.id)
  await tx.delete(users).where(like(users.email, `%@${DEMO_DOMAIN}`));
  const rand = rng(20261213);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const passwordHash = await bcrypt.hash('demo-tidak-untuk-login', 4);
  const today = isoDate(0);

  for (let i = 0; i < 60; i++) {
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 7) % LAST_NAMES.length];
    // Pendaftar makin banyak di bulan-bulan terakhir.
    const signupOffset = -Math.floor(Math.pow(rand(), 1.6) * 175);
    const campusIdx = rand() < 0.45 ? Math.floor(rand() * 3) : -1;
    const [u] = await tx
      .insert(users)
      .values({
        email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@${DEMO_DOMAIN}`,
        passwordHash,
        name: `${first} ${last}`,
        onboardingDone: true,
        emailVerifiedAt: atDay(signupOffset),
        anonymousMode: rand() < 0.3,
        campusId: campusIdx >= 0 ? campusIds[campusIdx] : null,
        createdAt: atDay(signupOffset, 8 + Math.floor(rand() * 12)),
      })
      .returning();

    // Aktivitas: check-in mood beberapa hari terakhir (untuk angka pengguna aktif).
    if (rand() < 0.7) {
      const days = Math.min(-signupOffset, 1 + Math.floor(rand() * 20));
      const moods = ['tenang', 'biasa', 'cemas', 'sedih', 'kewalahan'] as const;
      const rows = Array.from({ length: Math.min(days, 6) }, () => {
        const off = -Math.floor(rand() * days);
        return { userId: u.id, date: isoDate(off), mood: pick([...moods]), createdAt: atDay(off, 21) };
      }).filter((m, idx, arr) => arr.findIndex((x) => x.date === m.date) === idx);
      if (rows.length > 0) await tx.insert(moodCheckins).values(rows);
    }
    if (rand() < 0.4) {
      const off = -Math.floor(rand() * Math.min(25, -signupOffset));
      await tx.insert(journalMessages).values({
        userId: u.id,
        role: 'user',
        text: 'Catatan jurnal contoh.',
        timestamp: '21:00',
        createdAt: atDay(off, 21),
      });
    }

    // Langganan Plus: sebagian berlangganan, sebagian sudah berhenti.
    const roll = rand();
    if (roll < 0.38 && signupOffset < -3) {
      const start = signupOffset + Math.floor(rand() * 10);
      const stillActive = rand() < 0.72;
      const months = stillActive
        ? Math.floor((-start) / 30) + 1
        : Math.max(1, Math.floor(rand() * Math.max(1, Math.floor(-start / 30))));
      const method = pick(METHODS);
      for (let m = 0; m < months; m++) {
        const off = start + m * 30;
        if (off > 0) break;
        await tx.insert(payments).values({ userId: u.id, type: 'langganan', amount: 29000, method, createdAt: atDay(off, 12) });
      }
      const lastPaid = start + (months - 1) * 30;
      const endsOffset = lastPaid + 30;
      if (stillActive && endsOffset >= 0) {
        await tx.insert(subscriptions).values({ userId: u.id, plan: 'plus', trialUsed: true, startedAt: isoDate(start), endsAt: isoDate(endsOffset), paymentMethod: method });
      } else {
        await tx.insert(subscriptions).values({
          userId: u.id,
          plan: 'free',
          trialUsed: true,
          startedAt: isoDate(start),
          endsAt: null,
          paymentMethod: method,
          canceledAt: atDay(Math.min(-1, endsOffset), 9),
        });
      }
    } else if (roll < 0.5) {
      const off = -Math.floor(rand() * 6);
      await tx.insert(subscriptions).values({ userId: u.id, plan: 'trial', trialUsed: true, startedAt: isoDate(off), endsAt: isoDate(off + 7) });
    } else {
      await tx.insert(subscriptions).values({ userId: u.id, plan: 'free', trialUsed: false });
    }

    // Sesi konsultasi: berbayar, atau memakai kuota kampus (psikolog Sinta).
    const sessionCount = campusIdx >= 0 ? 1 + Math.floor(rand() * 4) : Math.floor(rand() * 4);
    for (let k = 0; k < sessionCount; k++) {
      const useCampus = campusIdx >= 0 && rand() < 0.8;
      const off = useCampus
        ? Math.max(signupOffset + 1, -1 - Math.floor(rand() * 13))
        : Math.max(signupOffset + 1, -Math.floor(rand() * 60)) + (rand() < 0.2 ? 3 : 0);
      const date = isoDate(off);
      const status = off > 0 || date === today ? 'akan_datang' : rand() < 0.1 ? 'dibatalkan' : 'selesai';
      const slot = pick(SLOTS);
      const psych = useCampus ? { id: 'sinta', price: 0 } : pick(PAID_PSYCHS);
      const [b] = await tx
        .insert(bookings)
        .values({
          userId: u.id,
          psychologistId: psych.id,
          date,
          ...slot,
          mode: rand() < 0.6 ? 'video' : 'chat',
          status,
          campusId: useCampus ? campusIds[campusIdx] : null,
          createdAt: atDay(Math.min(0, off - 2), 9),
        })
        .returning();
      if (psych.price > 0 && status !== 'dibatalkan') {
        await tx.insert(payments).values({
          userId: u.id,
          type: 'konsultasi',
          amount: psych.price,
          method: pick(METHODS),
          bookingId: b.id,
          psychologistId: psych.id,
          // Dibayar saat memesan (tidak pernah di masa depan).
          createdAt: atDay(Math.min(0, off - 2), 9),
        });
      }
    }
  }

  // Beberapa transaksi gagal / refund supaya status di tabel terlihat.
  const someUsers = await tx.select({ id: users.id }).from(users).where(like(users.email, `%@${DEMO_DOMAIN}`)).limit(3);
  if (someUsers[0]) await tx.insert(payments).values({ userId: someUsers[0].id, type: 'langganan', amount: 29000, method: 'OVO', status: 'gagal', createdAt: atDay(-1, 15) });
  if (someUsers[1]) await tx.insert(payments).values({ userId: someUsers[1].id, type: 'konsultasi', amount: 75000, method: 'QRIS', status: 'refund', psychologistId: 'nadia', createdAt: atDay(-4, 10) });

  // 5. Sinyal risiko contoh (hanya angka dan status untuk portal admin; tanpa isi jurnal).
  await seedRiskSamples(tx);

  return { campusIds };
}

const RISK_SAMPLE_COUNT = 14;

/**
 * Membuat ulang sinyal risiko CONTOH (aman dijalankan berulang kali).
 * Hanya menyentuh pasien contoh @demo.mindalega.id; sinyal risiko pasien asli tidak diubah.
 * Kalau pasien contoh belum ada, dibuat akun contoh minimal `risiko-N@demo.mindalega.id`.
 */
export async function seedRiskSamples(tx: Tx, count = RISK_SAMPLE_COUNT) {
  const rand = rng(Date.now() % 100000);
  let riskUsers = await tx.select({ id: users.id }).from(users).where(like(users.email, `%@${DEMO_DOMAIN}`)).limit(count);
  if (riskUsers.length < count) {
    const passwordHash = await bcrypt.hash(randomUUID(), 10);
    for (let i = riskUsers.length; i < count; i++) {
      await tx
        .insert(users)
        .values({ email: `risiko-${i + 1}@${DEMO_DOMAIN}`, passwordHash, name: `Pasien Contoh ${i + 1}`, onboardingDone: true, emailVerifiedAt: new Date() })
        .onConflictDoNothing();
    }
    riskUsers = await tx.select({ id: users.id }).from(users).where(like(users.email, `%@${DEMO_DOMAIN}`)).limit(count);
  }
  const ids = riskUsers.map((u) => u.id);
  if (ids.length === 0) return 0;

  // Izin berbagi dimatikan supaya data contoh ini tidak muncul di Portal Psikolog.
  await tx.update(users).set({ shareSummaryToPsychologist: false }).where(inArray(users.id, ids));
  // Hapus sinyal contoh lama dulu supaya tidak menumpuk.
  await tx.delete(riskSignals).where(inArray(riskSignals.userId, ids));

  const psychIds = (await tx.select({ id: psychologists.id }).from(psychologists).where(eq(psychologists.status, 'aktif'))).map((p) => p.id);
  if (psychIds.length === 0) return 0;

  const HOUR = 60 * 60 * 1000;
  for (const [i, id] of ids.entries()) {
    // 3 kasus terbaru masih terbuka (beberapa jam lalu), sisanya sudah ditangani dalam 15 menit sampai 2 hari.
    const open = i < 3;
    const created = open
      ? new Date(Date.now() - (2 + i * 5) * HOUR)
      : atDay(-1 - Math.floor(rand() * 50), 7 + Math.floor(rand() * 15));
    const responseMin = i % 5 === 0 ? 900 + Math.floor(rand() * 2000) : 15 + Math.floor(rand() * 400);
    await tx.insert(riskSignals).values({
      userId: id,
      psychologistId: psychIds[i % psychIds.length],
      source: i % 3 === 1 ? 'skrining' : 'jurnal',
      level: i % 4 === 0 ? 'krisis' : 'tinggi',
      reason: 'Data contoh',
      excerpt: null,
      status: open ? 'baru' : 'ditangani',
      handledAt: open ? null : new Date(created.getTime() + responseMin * 60000),
      createdAt: created,
    });
  }
  return ids.length;
}

/** Menghapus semua sinyal risiko milik pasien contoh @demo.mindalega.id. */
export async function clearRiskSamples(tx: Tx) {
  const demo = tx.select({ id: users.id }).from(users).where(like(users.email, `%@${DEMO_DOMAIN}`));
  const rows = await tx.delete(riskSignals).where(inArray(riskSignals.userId, demo)).returning({ id: riskSignals.id });
  return rows.length;
}
