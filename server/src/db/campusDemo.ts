import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { eq, like } from 'drizzle-orm';
import type { Tx } from './client.js';
import { bookings, campusPartners, psychologists, users } from './schema.js';
import { CAMPUS_DEMO_PREFIX, currentMonthRange } from '../lib/campus.js';
import { isoDate } from '../lib/dates.js';

/**
 * Mahasiswa CONTOH untuk satu kampus mitra (tombol "Isi mahasiswa contoh" di Portal Admin).
 * Email: contoh.mindalega.N@<domain kampus>. Akun ini tidak bisa dipakai login (password acak),
 * tidak muncul di Portal Psikolog, dan bisa dihapus lagi kapan saja. Data pengguna asli tidak disentuh.
 */
const NAMES = [
  'Rizky Aditya', 'Nabila Putri', 'Fajar Nugroho', 'Salsabila Rahma', 'Dimas Prasetyo',
  'Aulia Safitri', 'Bima Saputra', 'Citra Lestari', 'Galih Firmansyah', 'Intan Permata',
];
const SLOTS = [
  { timeSlot: '09:00', period: 'pagi' as const },
  { timeSlot: '13:30', period: 'siang' as const },
  { timeSlot: '19:30', period: 'malam' as const },
];

export async function clearCampusSamples(tx: Tx, campusId: string) {
  const [campus] = await tx.select().from(campusPartners).where(eq(campusPartners.id, campusId));
  if (!campus) return 0;
  const rows = await tx
    .delete(users)
    .where(like(users.email, `${CAMPUS_DEMO_PREFIX}%@${campus.emailDomain}`))
    .returning({ id: users.id });
  return rows.length;
}

/** Membuat ulang mahasiswa contoh + sesi bulan ini yang memakai kuota kampus. Mengembalikan jumlah mahasiswa. */
export async function seedCampusSamples(tx: Tx, campusId: string) {
  const [campus] = await tx.select().from(campusPartners).where(eq(campusPartners.id, campusId));
  if (!campus) return null;
  await clearCampusSamples(tx, campusId);

  const psychIds = (await tx.select({ id: psychologists.id }).from(psychologists).where(eq(psychologists.status, 'aktif'))).map(
    (p) => p.id,
  );
  const passwordHash = await bcrypt.hash(randomUUID(), 10);
  const now = new Date();
  const { start, end } = currentMonthRange();
  const today = isoDate(0);
  const dayOf = (iso: string) => Number(iso.slice(8, 10));
  const startDay = dayOf(start);
  const endDay = dayOf(end);
  const todayDay = dayOf(today);
  const monthPrefix = start.slice(0, 8);

  // Sisakan ruang kuota: paling banyak 60% kuota bulanan dipakai data contoh.
  let budget = Math.floor(campus.monthlyQuota * 0.6);
  for (const [i, name] of NAMES.entries()) {
    const [student] = await tx
      .insert(users)
      .values({
        name,
        email: `${CAMPUS_DEMO_PREFIX}${i + 1}@${campus.emailDomain}`,
        passwordHash,
        campusId: campus.id,
        onboardingDone: true,
        emailVerifiedAt: now,
        privacyAcceptedAt: now,
        shareSummaryToPsychologist: false,
        createdAt: new Date(now.getTime() - (5 + i * 6) * 24 * 60 * 60 * 1000),
      })
      .returning({ id: users.id });

    // 7 dari 10 mahasiswa sudah memakai 1-2 sesi bulan ini.
    if (i >= 7 || psychIds.length === 0) continue;
    const sessions = Math.min(campus.sessionsPerStudent, i % 3 === 0 ? 2 : 1, budget);
    for (let k = 0; k < sessions; k++) {
      // Sebar tanggal di bulan berjalan: sebagian sudah lewat (selesai), sebagian akan datang.
      const day = Math.min(endDay, Math.max(startDay, ((i * 5 + k * 9) % endDay) + 1));
      const date = `${monthPrefix}${String(day).padStart(2, '0')}`;
      const status = day < todayDay ? 'selesai' : 'akan_datang';
      await tx.insert(bookings).values({
        userId: student.id,
        psychologistId: psychIds[(i + k) % psychIds.length],
        date,
        ...SLOTS[(i + k) % SLOTS.length],
        mode: (i + k) % 2 === 0 ? 'video' : 'chat',
        status,
        campusId: campus.id,
        shareSummary: false,
      });
      budget -= 1;
    }
  }
  return NAMES.length;
}

/** Dipakai untuk mengecek apakah sebuah email adalah mahasiswa contoh. */
export const isCampusSampleEmail = (email: string | null) => Boolean(email?.startsWith(CAMPUS_DEMO_PREFIX));
