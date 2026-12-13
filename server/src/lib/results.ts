import { and, asc, desc, eq, gte, inArray } from 'drizzle-orm';
import { db } from '../db/client.js';
import {
  bookings,
  consultationResults,
  moodCheckins,
  notifications,
  psychologists,
} from '../db/schema.js';
import { isoDate } from './dates.js';
import { buildRecap, type RecapResultInput } from './recap.js';

type ResultRow = typeof consultationResults.$inferSelect;
type NotificationRow = typeof notifications.$inferSelect;

/** Bentuk hasil konsultasi yang dikirim ke frontend (lihat ConsultationResult di types/mindalega.ts). */
export function toResult(r: ResultRow, booking: Pick<typeof bookings.$inferSelect, 'date' | 'timeSlot' | 'mode'>) {
  return {
    id: r.id,
    bookingId: r.bookingId,
    psychologistId: r.psychologistId,
    sessionDate: booking.date,
    sessionTime: booking.timeSlot,
    sessionMode: booking.mode,
    summary: r.summary,
    advice: r.advice,
    tasks: r.tasks,
    followUp: r.followUp,
    followUpNote: r.followUpNote,
    progressScore: r.progressScore,
    readAt: r.readAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export type ResultDto = ReturnType<typeof toResult>;

export function toNotification(n: NotificationRow) {
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    resultId: n.resultId,
    riskSignalId: n.riskSignalId ?? null,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  };
}

/** Semua hasil konsultasi milik SATU pasien (privasi: selalu difilter userId). */
export async function getResultsForUser(userId: string): Promise<ResultDto[]> {
  const rows = await db
    .select({ r: consultationResults, b: bookings })
    .from(consultationResults)
    .innerJoin(bookings, eq(bookings.id, consultationResults.bookingId))
    .where(eq(consultationResults.userId, userId))
    .orderBy(desc(bookings.date), desc(consultationResults.createdAt));
  return rows.map(({ r, b }) => toResult(r, b));
}

export async function getNotificationsForUser(userId: string) {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
  return rows.map(toNotification);
}

/** Rekap 7 hari dan 30 hari untuk satu pasien. */
export async function getRecaps(userId: string) {
  const results = await getResultsForUser(userId);
  const psychIds = [...new Set(results.map((r) => r.psychologistId))];
  const psychRows = psychIds.length
    ? await db
        .select({ id: psychologists.id, name: psychologists.name })
        .from(psychologists)
        .where(inArray(psychologists.id, psychIds))
    : [];
  const nameOf = (id: string) => psychRows.find((p) => p.id === id)?.name ?? 'Psikolog';
  const today = isoDate(0);
  const moods = await db
    .select({ date: moodCheckins.date, mood: moodCheckins.mood })
    .from(moodCheckins)
    .where(and(eq(moodCheckins.userId, userId), gte(moodCheckins.date, isoDate(-30))));

  const input: RecapResultInput[] = results.map((r) => ({
    id: r.id,
    psychologistId: r.psychologistId,
    psychologistName: nameOf(r.psychologistId),
    sessionDate: r.sessionDate,
    createdAt: r.createdAt,
    advice: r.advice,
    tasks: r.tasks,
    followUp: r.followUp,
    progressScore: r.progressScore,
  }));

  return {
    weekly: buildRecap(input, moods, 7, today),
    monthly: buildRecap(input, moods, 30, today),
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Rekap otomatis: setiap kali pasien membuka aplikasi, server mengecek apakah
 * rekap mingguan (tiap 7 hari) atau ringkasan 30 hari sudah waktunya dibuat.
 * Hitungan dimulai dari hasil konsultasi pertama pasien. Kalau sudah waktunya
 * dan ada sesi di rentang itu, dibuatkan notifikasi baru. Jadi tidak perlu cron job.
 */
export async function ensurePeriodicRecaps(userId: string): Promise<boolean> {
  const [first] = await db
    .select({ createdAt: consultationResults.createdAt })
    .from(consultationResults)
    .where(eq(consultationResults.userId, userId))
    .orderBy(asc(consultationResults.createdAt))
    .limit(1);
  if (!first) return false;

  const lastOf = async (type: 'rekap_mingguan' | 'rekap_bulanan') => {
    const [row] = await db
      .select({ createdAt: notifications.createdAt })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.type, type)))
      .orderBy(desc(notifications.createdAt))
      .limit(1);
    return row?.createdAt.getTime() ?? 0;
  };

  const now = Date.now();
  const firstAt = first.createdAt.getTime();
  const weeklyDue = now - Math.max(firstAt, await lastOf('rekap_mingguan')) >= WEEK_MS;
  const monthlyDue = now - Math.max(firstAt, await lastOf('rekap_bulanan')) >= MONTH_MS;
  if (!weeklyDue && !monthlyDue) return false;

  const { weekly, monthly } = await getRecaps(userId);
  let created = false;
  if (weeklyDue && weekly.sessionCount > 0) {
    await db.insert(notifications).values({
      userId,
      type: 'rekap_mingguan',
      title: 'Rekap mingguan kamu sudah siap',
      body: weekly.narrative,
    });
    created = true;
  }
  if (monthlyDue && monthly.sessionCount > 0) {
    await db.insert(notifications).values({
      userId,
      type: 'rekap_bulanan',
      title: 'Ringkasan 30 hari kamu sudah siap',
      body: monthly.narrative,
    });
    created = true;
  }
  return created;
}
