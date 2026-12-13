import { and, eq, gte, lte, ne, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { bookings, campusPartners } from '../db/schema.js';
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

/** Info paket kampus untuk ditampilkan di Profil pasien. */
export async function getCampusInfo(campusId: string | null, userId: string) {
  if (!campusId) return null;
  const [campus] = await db.select().from(campusPartners).where(eq(campusPartners.id, campusId));
  if (!campus || !campus.active) return null;
  const usage = await campusUsage(campus.id, userId);
  return {
    name: campus.name,
    sessionsPerStudent: campus.sessionsPerStudent,
    usedThisMonth: usage.studentUsed,
  };
}
