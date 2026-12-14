import { and, desc, eq, gte, inArray, ne, or, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { bookings, notifications, riskSignals, users } from '../db/schema.js';
import { isoDate } from './dates.js';
import { publish } from './realtime.js';
import { toNotification } from './results.js';
import type { RiskDetection } from './risk.js';

type RiskRow = typeof riskSignals.$inferSelect;
type UserRow = typeof users.$inferSelect;

/** Sinyal yang sama (pasien + psikolog + sumber) tidak dikirim ulang dalam rentang ini. */
const DEDUP_WINDOW_MS = 6 * 60 * 60 * 1000;
/** Psikolog dianggap "psikolog pasien ini" kalau ada sesi aktif atau sesi dalam 90 hari terakhir. */
const RELATION_DAYS = 90;

const LEVEL_RANK = { tinggi: 1, krisis: 2 } as const;

export function toRiskSignal(r: RiskRow, u: Pick<UserRow, 'name' | 'aliasName' | 'anonymousMode'>) {
  return {
    id: r.id,
    patient: {
      // Hormati mode anonim: psikolog hanya melihat nama samaran.
      displayName: u.anonymousMode ? u.aliasName : u.name,
      anonymous: u.anonymousMode,
    },
    source: r.source,
    level: r.level,
    reason: r.reason,
    excerpt: r.excerpt,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    handledAt: r.handledAt?.toISOString() ?? null,
  };
}

export type RiskSignalDto = ReturnType<typeof toRiskSignal>;

/** Psikolog yang sedang/baru saja menangani pasien ini DAN sesinya mengizinkan berbagi ringkasan. */
async function psychologistsSharedWith(userId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ psychologistId: bookings.psychologistId })
    .from(bookings)
    .where(
      and(
        eq(bookings.userId, userId),
        eq(bookings.shareSummary, true),
        ne(bookings.status, 'dibatalkan'),
        or(eq(bookings.status, 'akan_datang'), gte(bookings.date, isoDate(-RELATION_DAYS))),
      ),
    );
  return rows.map((r) => r.psychologistId);
}

/**
 * Simpan sinyal risiko dan kabari psikolog pasien (notifikasi + realtime).
 * Privasi: tidak melakukan apa pun kalau pasien mematikan "Bagikan ringkasan ke psikolog".
 * Tidak pernah melempar error, supaya jurnal/skrining pasien tetap tersimpan.
 * Mengembalikan jumlah psikolog yang dikabari.
 */
export async function recordRiskSignal(input: {
  userId: string;
  detection: RiskDetection;
  excerpt: string | null;
  journalMessageId?: string | null;
  screeningId?: string | null;
}): Promise<number> {
  try {
    const [patient] = await db.select().from(users).where(eq(users.id, input.userId));
    if (!patient || !patient.shareSummaryToPsychologist) return 0;

    const psychIds = await psychologistsSharedWith(input.userId);
    if (psychIds.length === 0) return 0;

    const since = new Date(Date.now() - DEDUP_WINDOW_MS);
    const recent = await db
      .select({ psychologistId: riskSignals.psychologistId, level: riskSignals.level })
      .from(riskSignals)
      .where(
        and(
          eq(riskSignals.userId, input.userId),
          eq(riskSignals.source, input.detection.source),
          eq(riskSignals.status, 'baru'),
          inArray(riskSignals.psychologistId, psychIds),
          gte(riskSignals.createdAt, since),
        ),
      );

    const targets = psychIds.filter(
      (pid) =>
        !recent.some(
          (r) => r.psychologistId === pid && LEVEL_RANK[r.level] >= LEVEL_RANK[input.detection.level],
        ),
    );
    if (targets.length === 0) return 0;

    // Akun login milik psikolog-psikolog tersebut (penerima notifikasi).
    const psychAccounts = await db
      .select({ id: users.id, psychologistId: users.psychologistId })
      .from(users)
      .where(and(eq(users.role, 'psikolog'), inArray(users.psychologistId, targets)));

    const displayName = patient.anonymousMode ? patient.aliasName : patient.name;
    let notified = 0;

    for (const psychologistId of targets) {
      const { signal, notifs } = await db.transaction(async (tx) => {
        const [signal] = await tx
          .insert(riskSignals)
          .values({
            userId: input.userId,
            psychologistId,
            source: input.detection.source,
            level: input.detection.level,
            reason: input.detection.reason,
            excerpt: input.excerpt,
            journalMessageId: input.journalMessageId ?? null,
            screeningId: input.screeningId ?? null,
          })
          .returning();

        const accounts = psychAccounts.filter((a) => a.psychologistId === psychologistId);
        const notifs = accounts.length
          ? await tx
              .insert(notifications)
              .values(
                accounts.map((a) => ({
                  userId: a.id,
                  type: 'sinyal_risiko' as const,
                  title: `${input.detection.level === 'krisis' ? 'Sinyal krisis' : 'Sinyal risiko tinggi'}: ${displayName}`,
                  body: `${input.detection.reason}. Pertimbangkan untuk segera menghubungi pasien ini.`,
                  riskSignalId: signal.id,
                })),
              )
              .returning()
          : [];
        return { signal, notifs };
      });

      const dto = toRiskSignal(signal, patient);
      for (const n of notifs) {
        await publish(n.userId, 'sinyal_risiko', { signal: dto, notification: toNotification(n) });
      }
      notified += 1;
    }
    return notified;
  } catch (err) {
    console.error('[sinyal risiko]', err instanceof Error ? err.message : err);
    return 0;
  }
}

/** Daftar sinyal untuk satu psikolog. Yang belum ditangani tampil lebih dulu. */
export async function getRiskSignalsForPsychologist(psychologistId: string, limit = 50) {
  const rows = await db
    .select({ r: riskSignals, u: users })
    .from(riskSignals)
    .innerJoin(users, eq(users.id, riskSignals.userId))
    // Kalau pasien kemudian mencabut izin berbagi, sinyalnya ikut disembunyikan.
    .where(and(eq(riskSignals.psychologistId, psychologistId), eq(users.shareSummaryToPsychologist, true)))
    .orderBy(sql`case when ${riskSignals.status} = 'baru' then 0 else 1 end`, desc(riskSignals.createdAt))
    .limit(limit);
  return rows.map(({ r, u }) => ({ ...toRiskSignal(r, u), userId: u.id }));
}
