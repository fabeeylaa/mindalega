import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { seedDemoDataForUser, seedStarterDataForUser } from '../db/demoData.js';
import { requireAuth, signToken, uid } from '../lib/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getUserOrThrow } from '../lib/state.js';
import { env } from '../env.js';
import { sendVerificationEmail } from '../services/mailer.js';
import { findCampusByEmail } from '../lib/campus.js';

export const authRouter = Router();

const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // link verifikasi berlaku 24 jam
const RESEND_COOLDOWN_MS = 60 * 1000; // kirim ulang paling cepat tiap 60 detik

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

/**
 * Buat token verifikasi baru, simpan HASH-nya di database, lalu kirim link ke email.
 * Token asli hanya ada di link email, jadi kalau database bocor token tidak bisa dipakai.
 */
async function issueVerification(user: typeof users.$inferSelect) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  await db
    .update(users)
    .set({
      verifyTokenHash: sha256(token),
      verifyTokenExpiresAt: new Date(now.getTime() + VERIFY_TOKEN_TTL_MS),
      verifyEmailSentAt: now,
    })
    .where(eq(users.id, user.id));
  const link = `${env.appUrl}/api/auth/verify?token=${token}`;
  await sendVerificationEmail(user.email!, user.name, link);
}

const notVerifiedError = () =>
  new HttpError(
    403,
    'Email kamu belum diverifikasi. Cek inbox (atau folder spam) dan klik link verifikasinya dulu ya.',
    'EMAIL_NOT_VERIFIED',
  );

const publicUser = (u: typeof users.$inferSelect) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  isGuest: u.isGuest,
  role: u.role,
  psychologistId: u.psychologistId,
});

/** Validasi body dengan zod. Kalau gagal, kirim pesan error pertama (bahasa Indonesia) ke form. */
function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body ?? {});
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message ?? 'Data yang dikirim belum sesuai.');
  }
  return result.data;
}

const registerSchema = z.object({
  name: z
    .string({ error: 'Nama wajib diisi.' })
    .trim()
    .min(2, 'Nama minimal 2 huruf.')
    .max(60, 'Nama maksimal 60 huruf.'),
  email: z
    .string({ error: 'Email wajib diisi.' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Format email belum benar.')),
  password: z
    .string({ error: 'Password wajib diisi.' })
    .min(8, 'Password minimal 8 karakter.')
    .max(100, 'Password maksimal 100 karakter.'),
});

/**
 * Daftar akun baru.
 * 1. Validasi input (zod)  2. Cek email belum dipakai  3. Hash password (bcrypt)
 * 4. Simpan user (belum terverifikasi) + data awal kosong  5. Kirim link verifikasi ke email.
 */
authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = parseBody(registerSchema, req.body);
    const [existing] = await db.select().from(users).where(eq(users.email, body.email));
    if (existing) {
      if (!existing.emailVerifiedAt) {
        throw new HttpError(409, 'Email ini sudah didaftarkan tapi belum diverifikasi. Cek emailmu atau kirim ulang link-nya.', 'EMAIL_NOT_VERIFIED');
      }
      throw new HttpError(409, 'Email ini sudah terdaftar. Coba masuk saja.');
    }

    const user = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          name: body.name,
          email: body.email,
          passwordHash: await bcrypt.hash(body.password, 10),
          // Mahasiswa kampus mitra langsung terhubung ke paket kampusnya lewat domain email.
          campusId: (await findCampusByEmail(body.email))?.id ?? null,
          // emailVerifiedAt sengaja dikosongkan: akun belum aktif sampai link diklik.
        })
        .returning();
      await seedStarterDataForUser(tx, created.id, created.name);
      return created;
    });

    await issueVerification(user);

    // Tidak ada token JWT di sini: user belum boleh masuk sebelum verifikasi.
    res.status(201).json({ needsVerification: true, email: user.email });
  }),
);

/**
 * Link dari email mengarah ke sini. Kalau token cocok & belum kedaluwarsa,
 * akun ditandai terverifikasi, lalu browser diarahkan kembali ke aplikasi.
 */
authRouter.get(
  '/verify',
  asyncHandler(async (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const [user] = token
      ? await db.select().from(users).where(eq(users.verifyTokenHash, sha256(token)))
      : [];

    if (!user) return res.redirect(`${env.appUrl}/?verify=invalid`);
    if (!user.verifyTokenExpiresAt || user.verifyTokenExpiresAt < new Date()) {
      return res.redirect(`${env.appUrl}/?verify=expired`);
    }

    await db
      .update(users)
      .set({ emailVerifiedAt: new Date(), verifyTokenHash: null, verifyTokenExpiresAt: null })
      .where(eq(users.id, user.id));
    res.redirect(`${env.appUrl}/?verify=success`);
  }),
);

const resendSchema = z.object({
  email: z
    .string({ error: 'Email wajib diisi.' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Format email belum benar.')),
});

/** Kirim ulang link verifikasi. Jawabannya selalu sama supaya orang lain tidak bisa menebak email mana yang terdaftar. */
authRouter.post(
  '/resend-verification',
  asyncHandler(async (req, res) => {
    const { email } = parseBody(resendSchema, req.body);
    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (user && !user.emailVerifiedAt) {
      const last = user.verifyEmailSentAt?.getTime() ?? 0;
      if (Date.now() - last < RESEND_COOLDOWN_MS) {
        throw new HttpError(429, 'Tunggu sebentar ya, coba kirim ulang 1 menit lagi.');
      }
      await issueVerification(user);
    }
    res.json({ ok: true, message: 'Kalau email itu terdaftar dan belum diverifikasi, link baru sudah dikirim.' });
  }),
);

const loginSchema = z.object({
  email: z
    .string({ error: 'Email wajib diisi.' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Format email belum benar.')),
  password: z.string({ error: 'Password wajib diisi.' }).min(1, 'Password wajib diisi.'),
});

/** Masuk: cari user berdasarkan email, cocokkan password dengan hash bcrypt, lalu kirim JWT. */
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = parseBody(loginSchema, req.body);
    const [user] = await db.select().from(users).where(eq(users.email, body.email));
    if (!user?.passwordHash || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new HttpError(401, 'Email atau password salah.');
    }
    // Password benar tapi email belum diverifikasi -> tolak dulu.
    if (user.email && !user.emailVerifiedAt) throw notVerifiedError();
    res.json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

/**
 * Masuk sebagai tamu (tanpa email). Dipakai link "Coba dulu tanpa akun" di
 * halaman Masuk. Akun tamu langsung diisi data contoh.
 */
authRouter.post(
  '/guest',
  asyncHandler(async (_req, res) => {
    const user = await db.transaction(async (tx) => {
      const [created] = await tx.insert(users).values({ name: 'Dina', isGuest: true }).returning();
      await seedDemoDataForUser(tx, created.id, created.name);
      return created;
    });
    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await getUserOrThrow(uid(req));
    res.json({ user: publicUser(user) });
  }),
);