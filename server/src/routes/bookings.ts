import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { bookings, psychologists } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { ISO_DATE_RE } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getInbox, getSubscription, getUserOrThrow, hasPlusAccess } from '../lib/state.js';
import { getCampusInfo, resolveStudentCampus } from '../lib/campus.js';
import { toBooking } from '../lib/serializers.js';
import { createCheckout, insertBooking } from '../lib/payments.js';

export const bookingsRouter = Router();

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

bookingsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await db
      .select()
      .from(bookings)
      .where(eq(bookings.userId, uid(req)))
      .orderBy(desc(bookings.createdAt));
    res.json(rows.map(toBooking));
  }),
);

const createSchema = z.object({
  psychologistId: z.string().min(1),
  date: z.string().regex(ISO_DATE_RE),
  timeSlot: z.string().regex(TIME_RE),
  period: z.enum(['pagi', 'siang', 'malam']),
  mode: z.enum(['video', 'chat']),
});

/**
 * Pesan sesi konsultasi. Sekaligus mengirim pesan konfirmasi dari psikolog ke
 * kotak masuk user (sama seperti perilaku versi AI Studio).
 */
bookingsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const userId = uid(req);
    const user = await getUserOrThrow(userId);
    const [psych] = await db.select().from(psychologists).where(eq(psychologists.id, body.psychologistId));
    if (!psych || psych.status !== 'aktif') throw new HttpError(404, 'Psikolog tidak ditemukan.');
    if (!psych.formats.includes(body.mode)) {
      throw new HttpError(400, `${psych.name} tidak melayani sesi ${body.mode}.`);
    }

    const [clash] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          // Cek bentrok per user. (Ketersediaan slot psikolog lintas user belum
          // dimodelkan karena setiap akun demo punya jadwal contoh yang sama.)
          eq(bookings.userId, userId),
          eq(bookings.psychologistId, body.psychologistId),
          eq(bookings.date, body.date),
          eq(bookings.timeSlot, body.timeSlot),
          eq(bookings.status, 'akan_datang'),
        ),
      );
    if (clash) throw new HttpError(409, 'Kamu sudah punya sesi di jam itu. Coba pilih jam lain ya.');

    // Paket kampus: mahasiswa kampus mitra memakai kuota sesi gratis (semua psikolog) selama masih ada.
    // Setelah kuota habis, sesi kembali berbayar seperti biasa.
    const student = await resolveStudentCampus(user);
    const campusId = student && student.remaining > 0 ? student.campus.id : null;

    // Harga sesi berbayar (Plus hemat 15%, sama dengan tampilan di aplikasi).
    const plus = hasPlusAccess(await getSubscription(userId));
    const price = campusId || psych.campusCovered ? 0 : plus ? Math.round(psych.price * 0.85) : psych.price;

    // Sesi berbayar: buat transaksi dulu. Jadwal baru dibuat setelah pembayaran berhasil (lib/payments.ts).
    if (price > 0) {
      const payment = await createCheckout({
        user,
        type: 'konsultasi',
        amount: price,
        psychologistId: psych.id,
        details: {
          title: `Konsultasi ${body.mode === 'video' ? 'video' : 'chat'} · ${psych.name}`,
          booking: { psychologistId: body.psychologistId, date: body.date, timeSlot: body.timeSlot, period: body.period, mode: body.mode },
        },
      });
      res.status(202).json({ payment });
      return;
    }

    // Gratis (kuota kampus / psikolog yang ditanggung): langsung dibuat.
    const booking = await db.transaction((tx) => insertBooking(tx, user, body, campusId));

    res.status(201).json({ booking: toBooking(booking), inbox: await getInbox(userId), campus: await getCampusInfo(user) });
  }),
);

const updateSchema = z
  .object({
    date: z.string().regex(ISO_DATE_RE),
    timeSlot: z.string().regex(TIME_RE),
    status: z.enum(['akan_datang', 'selesai', 'dibatalkan']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Tidak ada perubahan yang dikirim.');

/** Ubah jadwal (reschedule), tandai selesai, atau batalkan. */
bookingsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const id = z.string().uuid().safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, 'Jadwal tidak ditemukan.');
    const [row] = await db
      .update(bookings)
      .set(body)
      .where(and(eq(bookings.id, id.data), eq(bookings.userId, uid(req))))
      .returning();
    if (!row) throw new HttpError(404, 'Jadwal tidak ditemukan.');
    res.json(toBooking(row));
  }),
);
