import { Router } from 'express';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { CAMPUS_DEMO_PREFIX } from '../lib/campus.js';
import { z } from 'zod';
import { db } from '../db/client.js';
import {
  bookings,
  consultationResults,
  conversationMessages,
  conversations,
  moodCheckins,
  notifications,
  psychologists,
  riskSignals,
  users,
} from '../db/schema.js';
import { psychId } from '../lib/auth.js';
import { clockTime, isoDate } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { publish } from '../lib/realtime.js';
import { getInbox } from '../lib/state.js';
import { toNotification, toResult } from '../lib/results.js';
import { toPsychologist } from '../lib/serializers.js';
import { sendResultReadyEmail } from '../services/mailer.js';
import { getRiskSignalsForPsychologist } from '../lib/riskSignals.js';

/**
 * Portal PSIKOLOG: daftar sesi miliknya dan form hasil konsultasi.
 * Privasi: semua query dibatasi `psychologistId = psikolog yang login`, jadi
 * psikolog hanya bisa melihat dan mengisi hasil untuk pasiennya sendiri.
 */
export const psychologistPortalRouter = Router();

psychologistPortalRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const [p] = await db.select().from(psychologists).where(eq(psychologists.id, psychId(req)));
    if (!p) throw new HttpError(404, 'Profil psikolog tidak ditemukan.');
    res.json(toPsychologist(p));
  }),
);

/** Sesi milik psikolog ini (terbaru dulu), lengkap dengan hasil yang sudah diisi. */
psychologistPortalRouter.get(
  '/sessions',
  asyncHandler(async (req, res) => {
    const me = psychId(req);
    const rows = await db
      .select({ b: bookings, u: users, r: consultationResults })
      .from(bookings)
      .innerJoin(users, eq(users.id, bookings.userId))
      .leftJoin(consultationResults, eq(consultationResults.bookingId, bookings.id))
      // Mahasiswa contoh (tombol demo Paket Kampus) tidak ditampilkan supaya portal psikolog tetap bersih.
      .where(and(eq(bookings.psychologistId, me), sql`coalesce(${users.email}, '') not like ${CAMPUS_DEMO_PREFIX + '%'}`))
      .orderBy(desc(bookings.date), desc(bookings.timeSlot))
      .limit(100);

    // Mood 7 hari terakhir hanya dikirim kalau pasien mengizinkan "Bagikan ringkasan ke psikolog".
    const sharedUserIds = [...new Set(rows.filter((x) => x.b.shareSummary).map((x) => x.u.id))];
    const moods = sharedUserIds.length
      ? await db
          .select({ userId: moodCheckins.userId, date: moodCheckins.date, mood: moodCheckins.mood })
          .from(moodCheckins)
          .where(and(inArray(moodCheckins.userId, sharedUserIds), gte(moodCheckins.date, isoDate(-6))))
      : [];

    // Pasien yang punya sinyal risiko belum ditangani (hanya yang masih mengizinkan berbagi).
    const openRiskUserIds = new Set(
      (
        await db
          .selectDistinct({ userId: riskSignals.userId })
          .from(riskSignals)
          .innerJoin(users, eq(users.id, riskSignals.userId))
          .where(
            and(
              eq(riskSignals.psychologistId, me),
              eq(riskSignals.status, 'baru'),
              eq(users.shareSummaryToPsychologist, true),
            ),
          )
      ).map((x) => x.userId),
    );

    res.json(
      rows.map(({ b, u, r }) => ({
        bookingId: b.id,
        date: b.date,
        timeSlot: b.timeSlot,
        mode: b.mode,
        status: b.status,
        patient: {
          // Kalau pasien memakai mode anonim, psikolog hanya melihat nama samarannya.
          displayName: u.anonymousMode ? u.aliasName : u.name,
          anonymous: u.anonymousMode,
        },
        sharedMoods: b.shareSummary
          ? moods
              .filter((m) => m.userId === u.id)
              .sort((a, c) => a.date.localeCompare(c.date))
              .map((m) => ({ date: m.date, mood: m.mood }))
          : null,
        result: r ? toResult(r, b) : null,
        riskOpen: b.shareSummary && openRiskUserIds.has(u.id),
      })),
    );
  }),
);

/** Sinyal risiko pasien milik psikolog ini (yang belum ditangani tampil lebih dulu). */
psychologistPortalRouter.get(
  '/risk-signals',
  asyncHandler(async (req, res) => {
    const list = await getRiskSignalsForPsychologist(psychId(req));
    // userId hanya dipakai di server, tidak dikirim ke browser.
    res.json(list.map(({ userId: _userId, ...rest }) => rest));
  }),
);

/** Tandai sinyal sudah ditangani (atau buka lagi). */
psychologistPortalRouter.patch(
  '/risk-signals/:id',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['baru', 'ditangani']) }).parse(req.body);
    if (!z.string().uuid().safeParse(req.params.id).success) throw new HttpError(404, 'Sinyal tidak ditemukan.');
    const [updated] = await db
      .update(riskSignals)
      .set({ status, handledAt: status === 'ditangani' ? new Date() : null })
      .where(and(eq(riskSignals.id, req.params.id), eq(riskSignals.psychologistId, psychId(req))))
      .returning({ id: riskSignals.id, status: riskSignals.status, handledAt: riskSignals.handledAt });
    if (!updated) throw new HttpError(404, 'Sinyal tidak ditemukan.');
    // Notifikasi terkait ikut ditandai sudah dibaca.
    if (status === 'ditangani') {
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.riskSignalId, updated.id), eq(notifications.userId, req.userId!)));
    }
    res.json({ id: updated.id, status: updated.status, handledAt: updated.handledAt?.toISOString() ?? null });
  }),
);

async function getOwnBooking(psychologistId: string, bookingId: string) {
  if (!z.string().uuid().safeParse(bookingId).success) throw new HttpError(404, 'Sesi tidak ditemukan.');
  const [booking] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.id, bookingId), eq(bookings.psychologistId, psychologistId)));
  if (!booking) throw new HttpError(404, 'Sesi tidak ditemukan.');
  return booking;
}

/** Psikolog menandai sesi sudah selesai (supaya bisa mengisi hasil). */
psychologistPortalRouter.patch(
  '/sessions/:bookingId/status',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['selesai', 'dibatalkan']) }).parse(req.body);
    const booking = await getOwnBooking(psychId(req), req.params.bookingId);
    await db.update(bookings).set({ status }).where(eq(bookings.id, booking.id));
    res.json({ bookingId: booking.id, status });
  }),
);

const resultSchema = z.object({
  summary: z.string().trim().min(10, 'Ringkasan sesi minimal 10 karakter.').max(3000),
  advice: z.string().trim().min(5, 'Saran minimal 5 karakter.').max(3000),
  tasks: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  followUp: z.enum(['tidak_perlu', '1_minggu', '2_minggu', '1_bulan']),
  followUpNote: z.string().trim().max(500).optional().nullable(),
  progressScore: z.number().int().min(1).max(5).optional().nullable(),
});

/**
 * Simpan (atau perbarui) hasil konsultasi untuk satu sesi.
 * Begitu tersimpan, pasien LANGSUNG mendapat:
 *   1. notifikasi di lonceng + event realtime (muncul tanpa refresh),
 *   2. pesan dari psikolog di menu Pesan,
 *   3. email pemberitahuan (tanpa isi hasil, demi privasi) kalau SMTP diatur.
 */
psychologistPortalRouter.put(
  '/sessions/:bookingId/result',
  asyncHandler(async (req, res) => {
    const body = resultSchema.parse(req.body);
    const me = psychId(req);
    const booking = await getOwnBooking(me, req.params.bookingId);
    if (booking.status === 'dibatalkan') throw new HttpError(400, 'Sesi ini dibatalkan, jadi tidak bisa diberi hasil.');

    const [psych] = await db.select().from(psychologists).where(eq(psychologists.id, me));
    const [patient] = await db.select().from(users).where(eq(users.id, booking.userId));

    const { result, notification, isUpdate } = await db.transaction(async (tx) => {
      // Sesi otomatis dianggap selesai kalau psikolog sudah mengisi hasilnya.
      if (booking.status !== 'selesai') {
        await tx.update(bookings).set({ status: 'selesai' }).where(eq(bookings.id, booking.id));
      }

      const [existing] = await tx
        .select()
        .from(consultationResults)
        .where(eq(consultationResults.bookingId, booking.id));
      // Kalau hasil diperbarui, centang tugas yang teksnya sama tetap dipertahankan.
      const tasks = body.tasks.map((text) => ({
        text,
        done: existing?.tasks.find((t) => t.text === text)?.done ?? false,
      }));
      const values = {
        summary: body.summary,
        advice: body.advice,
        tasks,
        followUp: body.followUp,
        followUpNote: body.followUpNote || null,
        progressScore: body.progressScore ?? null,
      };

      const [saved] = existing
        ? await tx
            .update(consultationResults)
            .set({ ...values, readAt: null, updatedAt: new Date() })
            .where(eq(consultationResults.id, existing.id))
            .returning()
        : await tx
            .insert(consultationResults)
            .values({ ...values, bookingId: booking.id, userId: booking.userId, psychologistId: me })
            .returning();

      const [notif] = await tx
        .insert(notifications)
        .values({
          userId: booking.userId,
          type: 'hasil_konsultasi',
          title: existing ? `${psych.name} memperbarui hasil konsultasi` : `Hasil konsultasi dari ${psych.name} sudah keluar`,
          body: `Ringkasan, saran, dan ${tasks.length} latihan untuk sesi ${booking.date} pukul ${booking.timeSlot} WIB sudah bisa kamu lihat.`,
          resultId: saved.id,
        })
        .returning();

      const [conv] = await tx
        .insert(conversations)
        .values({ userId: booking.userId, psychologistId: me, unreadCount: 1 })
        .onConflictDoUpdate({
          target: [conversations.userId, conversations.psychologistId],
          set: { unreadCount: sql`${conversations.unreadCount} + 1`, updatedAt: new Date() },
        })
        .returning();
      await tx.insert(conversationMessages).values({
        conversationId: conv.id,
        sender: 'psychologist',
        text: existing
          ? 'Aku baru memperbarui catatan hasil konsultasi kita. Cek lagi di menu Hasil Konsultasi ya.'
          : 'Terima kasih sudah cerita hari ini. Catatan hasil konsultasi, saran, dan latihan untukmu sudah aku kirim. Buka menu Hasil Konsultasi ya.',
        time: clockTime(),
      });

      return { result: toResult(saved, booking), notification: toNotification(notif), isUpdate: Boolean(existing) };
    });

    // Realtime: kirim langsung ke tab pasien yang sedang terbuka.
    await publish(booking.userId, 'hasil_konsultasi', {
      result,
      notification,
      inbox: await getInbox(booking.userId),
    });

    if (patient?.email && patient.emailVerifiedAt && !patient.isGuest) {
      sendResultReadyEmail(patient.email, patient.name, psych.name, isUpdate).catch((err) =>
        console.error('[email hasil konsultasi]', err),
      );
    }

    res.status(isUpdate ? 200 : 201).json(result);
  }),
);
