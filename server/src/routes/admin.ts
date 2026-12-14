import { Router } from 'express';
import { and, asc, desc, eq, gte, inArray, like, lte, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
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
} from '../db/schema.js';
import { env } from '../env.js';
import { CAMPUS_DEMO_PREFIX, currentMonthRange } from '../lib/campus.js';
import { clearCampusSamples, seedCampusSamples } from '../db/campusDemo.js';
import { expireStale } from '../lib/payments.js';
import { toCsv } from '../lib/csv.js';
import { ISO_DATE_RE, isoDate } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { PLUS_PRICE } from './subscription.js';
import { clearRiskSamples, seedRiskSamples } from '../db/adminDemoSeed.js';

/**
 * Portal ADMIN (pemilik/pengembang MindaLega). Dipasang di /api/admin dengan
 * requireAuth + requireAdmin.
 *
 * Privasi: admin hanya melihat angka agregat dan status. Isi jurnal, ringkasan
 * skrining, dan identitas pasien di sinyal risiko TIDAK pernah dikirim dari sini.
 */
export const adminRouter = Router();

const TZ = env.timezone;
const n = sql<number>`count(*)::int`;
const sumAmount = sql<number>`coalesce(sum(${payments.amount}), 0)::int`;
/** Tanggal (zona waktu aplikasi) dari kolom timestamp. */
const localDate = (col: unknown) => sql`(${col} at time zone ${TZ})::date`;

/** Awal hari ini dan awal bulan ini sebagai Date (zona waktu aplikasi). */
function boundaries() {
  const today = isoDate(0);
  const { start: monthStart } = currentMonthRange();
  const [y, m] = monthStart.split('-').map(Number);
  const prevMonthStart = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}-01`;
  return { today, monthStart, prevMonthStart };
}

/** Daftar 'YYYY-MM' untuk N bulan terakhir (termasuk bulan ini), urut lama ke baru. */
export function lastMonths(count: number, fromIso = isoDate(0)): string[] {
  const [y, m] = fromIso.split('-').map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

/** Pengguna aktif = pernah check-in mood, menulis jurnal, atau memesan sesi sejak tanggal tsb. */
async function activeUsersSince(fromIso: string): Promise<number> {
  const result = await db.execute<{ n: number }>(sql`
    select count(distinct user_id)::int as n from (
      select ${moodCheckins.userId} as user_id from ${moodCheckins} where ${localDate(moodCheckins.createdAt)} >= ${fromIso}::date
      union all
      select ${journalMessages.userId} from ${journalMessages} where ${journalMessages.role} = 'user' and ${localDate(journalMessages.createdAt)} >= ${fromIso}::date
      union all
      select ${bookings.userId} from ${bookings} where ${localDate(bookings.createdAt)} >= ${fromIso}::date
    ) a`);
  return Number(result.rows[0]?.n ?? 0);
}

async function plusStats(monthStart: string, today: string) {
  const [active] = await db
    .select({ n })
    .from(subscriptions)
    .where(and(eq(subscriptions.plan, 'plus'), gte(subscriptions.endsAt, today)));
  const [trial] = await db
    .select({ n })
    .from(subscriptions)
    .where(and(eq(subscriptions.plan, 'trial'), gte(subscriptions.endsAt, today)));
  // Pelanggan baru bulan ini = pembayaran langganan PERTAMA terjadi bulan ini.
  const newRes = await db.execute<{ n: number }>(sql`
    select count(*)::int as n from (
      select ${payments.userId}, min(${localDate(payments.createdAt)}) as first_paid
      from ${payments} where ${payments.type} = 'langganan' and ${payments.status} = 'berhasil'
      group by ${payments.userId}
    ) f where f.first_paid >= ${monthStart}::date`);
  // Berhenti bulan ini = membatalkan Plus, atau masa Plus habis tanpa perpanjangan.
  const churnRes = await db.execute<{ n: number }>(sql`
    select count(*)::int as n from ${subscriptions}
    where (${subscriptions.canceledAt} is not null and ${localDate(subscriptions.canceledAt)} >= ${monthStart}::date)
       or (${subscriptions.plan} = 'plus' and ${subscriptions.endsAt} >= ${monthStart}::date and ${subscriptions.endsAt} < ${today}::date)`);
  const activePlus = active.n;
  const newThisMonth = Number(newRes.rows[0]?.n ?? 0);
  const churnedThisMonth = Number(churnRes.rows[0]?.n ?? 0);
  const startOfMonthBase = activePlus + churnedThisMonth - newThisMonth;
  return {
    activePlus,
    activeTrial: trial.n,
    newThisMonth,
    churnedThisMonth,
    churnRate: startOfMonthBase > 0 ? churnedThisMonth / startOfMonthBase : 0,
    mrr: activePlus * PLUS_PRICE,
    price: PLUS_PRICE,
  };
}

async function revenueBetween(fromIso: string, toIso?: string) {
  const conds = [eq(payments.status, 'berhasil'), sql`${localDate(payments.createdAt)} >= ${fromIso}::date`];
  if (toIso) conds.push(sql`${localDate(payments.createdAt)} <= ${toIso}::date`);
  const rows = await db
    .select({ type: payments.type, total: sumAmount, count: n })
    .from(payments)
    .where(and(...conds))
    .groupBy(payments.type);
  const langganan = rows.find((r) => r.type === 'langganan')?.total ?? 0;
  const konsultasi = rows.find((r) => r.type === 'konsultasi')?.total ?? 0;
  return { total: langganan + konsultasi, langganan, konsultasi, count: rows.reduce((a, r) => a + r.count, 0) };
}

// ---------------------------------------------------------------- Ringkasan

adminRouter.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const { today, monthStart, prevMonthStart } = boundaries();
    const patientOnly = eq(users.role, 'pasien');

    const [[totalUsers], [newToday], [new7], [newMonth], active7, active30] = await Promise.all([
      db.select({ n }).from(users).where(and(patientOnly, eq(users.isGuest, false))),
      db.select({ n }).from(users).where(and(patientOnly, sql`${localDate(users.createdAt)} = ${today}::date`)),
      db.select({ n }).from(users).where(and(patientOnly, sql`${localDate(users.createdAt)} >= ${isoDate(-6)}::date`)),
      db.select({ n }).from(users).where(and(patientOnly, sql`${localDate(users.createdAt)} >= ${monthStart}::date`)),
      activeUsersSince(isoDate(-6)),
      activeUsersSince(isoDate(-29)),
    ]);

    const sessionRows = await db
      .select({ status: bookings.status, n })
      .from(bookings)
      .where(and(gte(bookings.date, monthStart), lte(bookings.date, currentMonthRange().end)))
      .groupBy(bookings.status);
    const [sessionsToday] = await db
      .select({ n })
      .from(bookings)
      .where(and(eq(bookings.date, today), ne(bookings.status, 'dibatalkan')));

    const [revToday, revMonth, revPrev, plus] = await Promise.all([
      revenueBetween(today, today),
      revenueBetween(monthStart),
      revenueBetween(prevMonthStart, isoDate(-1, new Date(`${monthStart}T12:00:00Z`))),
      plusStats(monthStart, today),
    ]);

    const [[riskOpen], [pendingPsych], [activePsych]] = await Promise.all([
      db.select({ n }).from(riskSignals).where(eq(riskSignals.status, 'baru')),
      db.select({ n }).from(psychologists).where(eq(psychologists.status, 'menunggu')),
      db.select({ n }).from(psychologists).where(eq(psychologists.status, 'aktif')),
    ]);

    // Grafik kecil: pendaftar baru per hari, 14 hari terakhir.
    const signupRows = await db
      .select({ day: sql<string>`to_char(${localDate(users.createdAt)}, 'YYYY-MM-DD')`, n })
      .from(users)
      .where(and(patientOnly, sql`${localDate(users.createdAt)} >= ${isoDate(-13)}::date`))
      .groupBy(sql`1`);
    const signups = Array.from({ length: 14 }, (_, i) => {
      const day = isoDate(i - 13);
      return { day, count: signupRows.find((r) => r.day === day)?.n ?? 0 };
    });

    const byStatus = (s: string) => sessionRows.find((r) => r.status === s)?.n ?? 0;
    res.json({
      users: { total: totalUsers.n, newToday: newToday.n, new7d: new7.n, newMonth: newMonth.n, active7d: active7, active30d: active30 },
      sessions: {
        today: sessionsToday.n,
        month: byStatus('akan_datang') + byStatus('selesai'),
        completedMonth: byStatus('selesai'),
        upcomingMonth: byStatus('akan_datang'),
        canceledMonth: byStatus('dibatalkan'),
      },
      revenue: { today: revToday.total, month: revMonth.total, prevMonth: revPrev.total },
      plus: { active: plus.activePlus, mrr: plus.mrr },
      risk: { open: riskOpen.n },
      psychologists: { pending: pendingPsych.n, active: activePsych.n },
      signups,
    });
  }),
);

// ------------------------------------------------------ Pendapatan & langganan

adminRouter.get(
  '/revenue',
  asyncHandler(async (req, res) => {
    const months = z.coerce.number().int().min(3).max(24).catch(6).parse(req.query.months);
    const { today, monthStart } = boundaries();
    const keys = lastMonths(months, today);

    const rows = await db
      .select({
        month: sql<string>`to_char(${localDate(payments.createdAt)}, 'YYYY-MM')`,
        type: payments.type,
        total: sumAmount,
        subscribers: sql<number>`count(distinct ${payments.userId})::int`,
      })
      .from(payments)
      .where(and(eq(payments.status, 'berhasil'), sql`${localDate(payments.createdAt)} >= ${`${keys[0]}-01`}::date`))
      .groupBy(sql`1`, payments.type);

    const trend = keys.map((month) => {
      const langganan = rows.find((r) => r.month === month && r.type === 'langganan');
      const konsultasi = rows.find((r) => r.month === month && r.type === 'konsultasi');
      return {
        month,
        langganan: langganan?.total ?? 0,
        konsultasi: konsultasi?.total ?? 0,
        total: (langganan?.total ?? 0) + (konsultasi?.total ?? 0),
        plusSubscribers: langganan?.subscribers ?? 0,
      };
    });

    await expireStale();
    const tx = await db
      .select({ p: payments, userName: users.name, psychName: psychologists.name })
      .from(payments)
      .innerJoin(users, eq(users.id, payments.userId))
      .leftJoin(psychologists, eq(psychologists.id, payments.psychologistId))
      .orderBy(desc(payments.createdAt))
      .limit(50);

    res.json({
      plus: await plusStats(monthStart, today),
      month: await revenueBetween(monthStart),
      trend,
      transactions: tx.map(({ p, userName, psychName }) => ({
        id: p.id,
        code: p.orderId ?? `TRX-${p.id.slice(0, 8).toUpperCase()}`,
        createdAt: p.createdAt.toISOString(),
        type: p.type,
        description: p.type === 'langganan' ? 'MindaLega Plus 1 bulan' : `Sesi dengan ${psychName ?? 'psikolog'}`,
        customer: userName,
        amount: p.amount,
        method: p.method,
        status: p.status,
      })),
    });
  }),
);

// ------------------------------------------------------------- Kelola psikolog

adminRouter.get(
  '/psychologists',
  asyncHandler(async (_req, res) => {
    const { monthStart } = boundaries();
    const list = await db.select().from(psychologists).orderBy(asc(psychologists.status), asc(psychologists.sortOrder));
    const stats = await db
      .select({
        psychologistId: bookings.psychologistId,
        completed: sql<number>`count(*) filter (where ${bookings.status} = 'selesai')::int`,
        upcoming: sql<number>`count(*) filter (where ${bookings.status} = 'akan_datang')::int`,
        month: sql<number>`count(*) filter (where ${bookings.status} <> 'dibatalkan' and ${bookings.date} >= ${monthStart})::int`,
      })
      .from(bookings)
      .groupBy(bookings.psychologistId);
    const risks = await db
      .select({ psychologistId: riskSignals.psychologistId, open: n })
      .from(riskSignals)
      .where(eq(riskSignals.status, 'baru'))
      .groupBy(riskSignals.psychologistId);
    const revenue = await db
      .select({ psychologistId: payments.psychologistId, total: sumAmount })
      .from(payments)
      .where(and(eq(payments.type, 'konsultasi'), eq(payments.status, 'berhasil'), sql`${localDate(payments.createdAt)} >= ${monthStart}::date`))
      .groupBy(payments.psychologistId);

    res.json(
      list.map((p) => {
        const s = stats.find((x) => x.psychologistId === p.id);
        return {
          id: p.id,
          name: p.name,
          degree: p.degree,
          specialization: p.specialization,
          status: p.status,
          licenseNumber: p.licenseNumber,
          verifiedAt: p.verifiedAt?.toISOString() ?? null,
          registeredAt: p.createdAt.toISOString(),
          rating: p.rating,
          reviewCount: p.reviewCount,
          price: p.price,
          campusCovered: p.campusCovered,
          // Total sesi = riwayat sebelum aplikasi (sessionCount) + sesi di aplikasi.
          sessionsTotal: p.sessionCount + (s?.completed ?? 0),
          sessionsCompleted: s?.completed ?? 0,
          sessionsUpcoming: s?.upcoming ?? 0,
          sessionsMonth: s?.month ?? 0,
          revenueMonth: revenue.find((r) => r.psychologistId === p.id)?.total ?? 0,
          openRisks: risks.find((r) => r.psychologistId === p.id)?.open ?? 0,
        };
      }),
    );
  }),
);

adminRouter.patch(
  '/psychologists/:id',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['menunggu', 'aktif', 'nonaktif']) }).parse(req.body);
    const [current] = await db.select().from(psychologists).where(eq(psychologists.id, req.params.id));
    if (!current) throw new HttpError(404, 'Psikolog tidak ditemukan.');
    const [updated] = await db
      .update(psychologists)
      .set({
        status,
        // Tanggal verifikasi dicatat saat pertama kali disetujui.
        verifiedAt: status === 'aktif' ? current.verifiedAt ?? new Date() : current.verifiedAt,
      })
      .where(eq(psychologists.id, current.id))
      .returning();
    res.json({ id: updated.id, status: updated.status, verifiedAt: updated.verifiedAt?.toISOString() ?? null });
  }),
);

// ---------------------------------------------------- Sinyal risiko (agregat)

// Data contoh untuk demo: hanya memakai pasien contoh @demo.mindalega.id.
adminRouter.post(
  '/risk/contoh',
  asyncHandler(async (_req, res) => {
    const created = await db.transaction((tx) => seedRiskSamples(tx));
    res.json({ created });
  }),
);

adminRouter.delete(
  '/risk/contoh',
  asyncHandler(async (_req, res) => {
    const removed = await db.transaction((tx) => clearRiskSamples(tx));
    res.json({ removed });
  }),
);

adminRouter.get(
  '/risk',
  asyncHandler(async (_req, res) => {
    const since = isoDate(-29);
    const rows = await db
      .select({ r: riskSignals, psychName: psychologists.name })
      .from(riskSignals)
      .innerJoin(psychologists, eq(psychologists.id, riskSignals.psychologistId))
      .orderBy(desc(riskSignals.createdAt))
      .limit(200);

    const minutes = (r: typeof riskSignals.$inferSelect) =>
      r.handledAt ? Math.max(0, Math.round((r.handledAt.getTime() - r.createdAt.getTime()) / 60000)) : null;
    const handledTimes = rows
      .map(({ r }) => minutes(r))
      .filter((m): m is number => m !== null)
      .sort((a, b) => a - b);
    const open = rows.filter(({ r }) => r.status === 'baru');
    const now = Date.now();

    const weekly = await db
      .select({
        week: sql<string>`to_char(date_trunc('week', ${localDate(riskSignals.createdAt)}), 'YYYY-MM-DD')`,
        n,
      })
      .from(riskSignals)
      .where(sql`${localDate(riskSignals.createdAt)} >= ${isoDate(-55)}::date`)
      .groupBy(sql`1`)
      .orderBy(sql`1`);

    res.json({
      summary: {
        total: rows.length,
        last30d: rows.filter(({ r }) => isoDate(0, r.createdAt) >= since).length,
        open: open.length,
        handled: rows.length - open.length,
        krisis: rows.filter(({ r }) => r.level === 'krisis').length,
        tinggi: rows.filter(({ r }) => r.level === 'tinggi').length,
        fromJournal: rows.filter(({ r }) => r.source === 'jurnal').length,
        fromScreening: rows.filter(({ r }) => r.source === 'skrining').length,
        avgResponseMin: handledTimes.length ? Math.round(handledTimes.reduce((a, b) => a + b, 0) / handledTimes.length) : null,
        medianResponseMin: handledTimes.length ? handledTimes[Math.floor(handledTimes.length / 2)] : null,
        oldestOpenMin: open.length
          ? Math.round((now - Math.min(...open.map(({ r }) => r.createdAt.getTime()))) / 60000)
          : null,
      },
      weekly,
      // Tanpa nama pasien, isi jurnal, atau alasan detail: hanya kode kasus dan status.
      cases: rows.slice(0, 100).map(({ r, psychName }) => ({
        code: `RS-${r.id.slice(0, 6).toUpperCase()}`,
        psychologist: psychName,
        level: r.level,
        source: r.source,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        handledAt: r.handledAt?.toISOString() ?? null,
        responseMin: minutes(r),
      })),
    });
  }),
);

// ---------------------------------------------------------- Paket kampus (B2B)

async function campusList() {
  const { start, end } = currentMonthRange();
  const list = await db.select().from(campusPartners).orderBy(asc(campusPartners.name));
  const usage = await db
    .select({ campusId: bookings.campusId, used: n, students: sql<number>`count(distinct ${bookings.userId})::int` })
    .from(bookings)
    .where(and(ne(bookings.status, 'dibatalkan'), gte(bookings.date, start), lte(bookings.date, end)))
    .groupBy(bookings.campusId);
  const students = await db
    .select({ campusId: users.campusId, n })
    .from(users)
    .groupBy(users.campusId);
  const demo = await db
    .select({ campusId: users.campusId, n })
    .from(users)
    .where(like(users.email, `${CAMPUS_DEMO_PREFIX}%`))
    .groupBy(users.campusId);
  return list.map((c) => {
    const u = usage.find((x) => x.campusId === c.id);
    const used = u?.used ?? 0;
    return {
      id: c.id,
      name: c.name,
      emailDomain: c.emailDomain,
      monthlyQuota: c.monthlyQuota,
      sessionsPerStudent: c.sessionsPerStudent,
      contractValue: c.contractValue,
      active: c.active,
      usedThisMonth: used,
      remaining: Math.max(0, c.monthlyQuota - used),
      usagePct: c.monthlyQuota > 0 ? Math.min(1, used / c.monthlyQuota) : 0,
      studentsUsingThisMonth: u?.students ?? 0,
      studentsRegistered: students.find((s) => s.campusId === c.id)?.n ?? 0,
      demoStudents: demo.find((d) => d.campusId === c.id)?.n ?? 0,
    };
  });
}

adminRouter.get(
  '/campus',
  asyncHandler(async (_req, res) => {
    res.json(await campusList());
  }),
);

const campusSchema = z.object({
  name: z.string().trim().min(3, 'Nama kampus minimal 3 huruf.').max(120),
  emailDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Domain email belum benar, contoh: ui.ac.id'),
  monthlyQuota: z.coerce.number().int().min(0).max(100000),
  sessionsPerStudent: z.coerce.number().int().min(0).max(50),
  contractValue: z.coerce.number().int().min(0).max(10_000_000_000),
  active: z.boolean().default(true),
});

adminRouter.post(
  '/campus',
  asyncHandler(async (req, res) => {
    const body = campusSchema.parse(req.body);
    const [dupe] = await db.select({ id: campusPartners.id }).from(campusPartners).where(eq(campusPartners.emailDomain, body.emailDomain));
    if (dupe) throw new HttpError(409, 'Domain email ini sudah dipakai kampus lain.');
    const [created] = await db.insert(campusPartners).values(body).returning();
    // Mahasiswa yang sudah terdaftar dengan domain ini langsung ikut paketnya.
    await db
      .update(users)
      .set({ campusId: created.id })
      .where(and(sql`lower(split_part(${users.email}, '@', 2)) = ${body.emailDomain}`, sql`${users.campusId} is null`));
    res.status(201).json((await campusList()).find((c) => c.id === created.id));
  }),
);

adminRouter.patch(
  '/campus/:id',
  asyncHandler(async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new HttpError(404, 'Kampus tidak ditemukan.');
    const body = campusSchema.partial().parse(req.body);
    if (body.emailDomain) {
      const [dupe] = await db
        .select({ id: campusPartners.id })
        .from(campusPartners)
        .where(and(eq(campusPartners.emailDomain, body.emailDomain), ne(campusPartners.id, req.params.id)));
      if (dupe) throw new HttpError(409, 'Domain email ini sudah dipakai kampus lain.');
    }
    const [updated] = await db.update(campusPartners).set(body).where(eq(campusPartners.id, req.params.id)).returning();
    if (!updated) throw new HttpError(404, 'Kampus tidak ditemukan.');
    if (updated.active) {
      // Mahasiswa dengan domain ini yang belum terhubung langsung ikut paketnya.
      await db
        .update(users)
        .set({ campusId: updated.id })
        .where(and(sql`lower(split_part(${users.email}, '@', 2)) = ${updated.emailDomain}`, sql`${users.campusId} is null`));
    }
    res.json((await campusList()).find((c) => c.id === updated.id));
  }),
);

/** Data contoh: mahasiswa contoh + pemakaian sesi bulan ini untuk satu kampus. */
adminRouter.post(
  '/campus/:id/contoh',
  asyncHandler(async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new HttpError(404, 'Kampus tidak ditemukan.');
    const created = await db.transaction((tx) => seedCampusSamples(tx, req.params.id));
    if (created === null) throw new HttpError(404, 'Kampus tidak ditemukan.');
    res.json({ created, campus: (await campusList()).find((c) => c.id === req.params.id) });
  }),
);

adminRouter.delete(
  '/campus/:id/contoh',
  asyncHandler(async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new HttpError(404, 'Kampus tidak ditemukan.');
    const removed = await db.transaction((tx) => clearCampusSamples(tx, req.params.id));
    res.json({ removed, campus: (await campusList()).find((c) => c.id === req.params.id) });
  }),
);

// ------------------------------------------------------------------ Ekspor CSV

const rangeSchema = z.object({
  from: z.string().regex(ISO_DATE_RE).optional(),
  to: z.string().regex(ISO_DATE_RE).optional(),
});

function sendCsv(res: import('express').Response, filename: string, csv: string) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

adminRouter.get(
  '/export/pendapatan.csv',
  asyncHandler(async (req, res) => {
    const { from = isoDate(-29), to = isoDate(0) } = rangeSchema.parse(req.query);
    const rows = await db
      .select({ p: payments, userName: users.name, userEmail: users.email, psychName: psychologists.name })
      .from(payments)
      .innerJoin(users, eq(users.id, payments.userId))
      .leftJoin(psychologists, eq(psychologists.id, payments.psychologistId))
      .where(and(sql`${localDate(payments.createdAt)} >= ${from}::date`, sql`${localDate(payments.createdAt)} <= ${to}::date`))
      .orderBy(asc(payments.createdAt));
    const csv = toCsv(
      ['Tanggal', 'Jam', 'Kode transaksi', 'Jenis', 'Keterangan', 'Pelanggan', 'Email', 'Jumlah (Rp)', 'Metode', 'Status'],
      rows.map(({ p, userName, userEmail, psychName }) => [
        isoDate(0, p.createdAt),
        new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(p.createdAt),
        `TRX-${p.id.slice(0, 8).toUpperCase()}`,
        p.type === 'langganan' ? 'Langganan Plus' : 'Konsultasi',
        p.type === 'langganan' ? 'MindaLega Plus 1 bulan' : `Sesi dengan ${psychName ?? 'psikolog'}`,
        userName,
        userEmail ?? '',
        p.amount,
        p.method ?? '',
        p.status,
      ]),
    );
    sendCsv(res, `MindaLega_Pendapatan_${from}_sd_${to}.csv`, csv);
  }),
);

adminRouter.get(
  '/export/pengguna.csv',
  asyncHandler(async (req, res) => {
    const { from, to } = rangeSchema.parse(req.query);
    const conds = [eq(users.role, 'pasien'), eq(users.isGuest, false)];
    if (from) conds.push(sql`${localDate(users.createdAt)} >= ${from}::date`);
    if (to) conds.push(sql`${localDate(users.createdAt)} <= ${to}::date`);
    const rows = await db
      .select({ u: users, plan: subscriptions.plan, endsAt: subscriptions.endsAt, campus: campusPartners.name })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
      .leftJoin(campusPartners, eq(campusPartners.id, users.campusId))
      .where(and(...conds))
      .orderBy(asc(users.createdAt));
    const ids = rows.map((r) => r.u.id);
    const sessions = ids.length
      ? await db
          .select({ userId: bookings.userId, done: sql<number>`count(*) filter (where ${bookings.status} = 'selesai')::int` })
          .from(bookings)
          .where(inArray(bookings.userId, ids))
          .groupBy(bookings.userId)
      : [];
    const today = isoDate(0);
    const csv = toCsv(
      ['Tanggal daftar', 'Nama', 'Email', 'Email terverifikasi', 'Paket', 'Plus berlaku s/d', 'Kampus', 'Sesi selesai'],
      rows.map(({ u, plan, endsAt, campus }) => [
        isoDate(0, u.createdAt),
        u.name,
        u.email ?? '',
        u.emailVerifiedAt ? 'Ya' : 'Belum',
        plan === 'plus' && endsAt && endsAt >= today ? 'Plus' : plan === 'trial' && endsAt && endsAt >= today ? 'Uji coba' : 'Gratis',
        plan === 'plus' ? endsAt ?? '' : '',
        campus ?? '',
        sessions.find((s) => s.userId === u.id)?.done ?? 0,
      ]),
    );
    sendCsv(res, `MindaLega_Pengguna_${from ?? 'awal'}_sd_${to ?? today}.csv`, csv);
  }),
);

adminRouter.get(
  '/export/kampus.csv',
  asyncHandler(async (_req, res) => {
    const { start } = currentMonthRange();
    const list = await campusList();
    const csv = toCsv(
      ['Bulan', 'Kampus', 'Domain email', 'Status', 'Kuota sesi/bulan', 'Terpakai', 'Sisa', 'Pemakaian (%)', 'Mahasiswa terdaftar', 'Mahasiswa memakai bulan ini', 'Sesi gratis/mahasiswa', 'Nilai kontrak/bulan (Rp)'],
      list.map((c) => [
        start.slice(0, 7),
        c.name,
        c.emailDomain,
        c.active ? 'Aktif' : 'Nonaktif',
        c.monthlyQuota,
        c.usedThisMonth,
        c.remaining,
        Math.round(c.usagePct * 100),
        c.studentsRegistered,
        c.studentsUsingThisMonth,
        c.sessionsPerStudent,
        c.contractValue,
      ]),
    );
    sendCsv(res, `MindaLega_Paket_Kampus_${start.slice(0, 7)}.csv`, csv);
  }),
);
