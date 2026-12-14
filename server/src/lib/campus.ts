import { and, eq, gte, lte, ne, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { bookings, campusPartners, users } from '../db/schema.js';
import { isoDate } from './dates.js';

/** Tanggal awal & akhir bulan berjalan (YYYY-MM-DD, zona waktu aplikasi). */
export function currentMonthRange(): { start: string; end: string } {
  const today = isoDate(0);
  const [y, m] = today.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

/** Cari kampus mitra aktif dari domain email (mis. nama@ui.ac.id -> Universitas Indonesia). */
export async function findCampusByEmail(email: string | null | undefined) {
  const domain = email?.split('@')[1]?.toLowerCase().trim();
  if (!domain) return null;
  const [row] = await db.select().from(campusPartners).where(eq(campusPartners.emailDomain, domain));
  return row ?? null;
}

/** Pemakaian kuota bulan ini: total kampus dan milik satu mahasiswa. */
export async function campusUsage(campusId: string, userId?: string) {
  const { start, end } = currentMonthRange();
  const base = and(
    eq(bookings.campusId, campusId),
    ne(bookings.status, 'dibatalkan'),
    gte(bookings.date, start),
    lte(bookings.date, end),
  );
  const [total] = await db.select({ n: sql<number>`count(*)::int` }).from(bookings).where(base);
  const [mine] = userId
    ? await db.select({ n: sql<number>`count(*)::int` }).from(bookings).where(and(base, eq(bookings.userId, userId)))
    : [{ n: 0 }];
  return { campusUsed: total.n, studentUsed: mine.n };
}

/** Prefix email akun mahasiswa CONTOH (dibuat tombol demo di Portal Admin). */
export const CAMPUS_DEMO_PREFIX = 'contoh.mindalega.';

/**
 * Kampus mitra aktif milik user + sisa kuota sesi gratis bulan ini.
 * Kalau user belum terhubung tapi domain emailnya cocok dengan kampus aktif
 * (mis. kampus baru ditambahkan admin setelah dia daftar), langsung dihubungkan.
 */
export async function resolveStudentCampus(user: { id: string; email: string | null; campusId: string | null }) {
  let campusId = user.campusId;
  if (!campusId) {
    const match = await findCampusByEmail(user.email);
    if (!match?.active) return null;
    await db.update(users).set({ campusId: match.id }).where(eq(users.id, user.id));
    campusId = match.id;
  }
  const [campus] = await db.select().from(campusPartners).where(eq(campusPartners.id, campusId));
  if (!campus || !campus.active) return null;
  const usage = await campusUsage(campus.id, user.id);
  const remaining = Math.max(
    0,
    Math.min(campus.sessionsPerStudent - usage.studentUsed, campus.monthlyQuota - usage.campusUsed),
  );
  return { campus, usage, remaining };
}

/**
 * Info paket kampus untuk aplikasi pasien. Hanya berisi nama kampus dan angka kuota;
 * kampus tidak pernah menerima isi cerita atau identitas mahasiswa.
 */
export async function getCampusInfo(user: { id: string; email: string | null; campusId: string | null }) {
  const info = await resolveStudentCampus(user);
  if (!info) return null;
  return {
    name: info.campus.name,
    emailDomain: info.campus.emailDomain,
    sessionsPerStudent: info.campus.sessionsPerStudent,
    usedThisMonth: info.usage.studentUsed,
    remaining: info.remaining,
  };
}
