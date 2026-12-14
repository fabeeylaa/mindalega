import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { seedDemoDataForUser, seedStarterDataForUser } from '../db/demoData.js';
import { requireAuth, signToken, uid } from '../lib/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getUserOrThrow } from '../lib/state.js';
import { findCampusByEmail } from '../lib/campus.js';
import { passwordProblem } from '../lib/password.js';
import { assertNotLimited, clearHits, clientIp, MINUTE, recordHit } from '../lib/rateLimit.js';
import { clearSessionCookie, readSessionCookie, setSessionCookie } from '../lib/session.js';
import jwt from 'jsonwebtoken';
import { env } from '../env.js';

export const authRouter = Router();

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
  password: z.string({ error: 'Password wajib diisi.' }).max(100, 'Password maksimal 100 karakter.'),
  agreePrivacy: z.literal(true, { error: 'Centang persetujuan Kebijakan Privasi dulu ya.' }),
});

/**
 * Daftar akun baru, langsung aktif (tanpa link verifikasi email).
 * Pengaman: validasi email, password kuat (lib/password.ts), persetujuan privasi,
 * password di-hash bcrypt, rate limit per IP, dan sesi lewat cookie httpOnly.
 */
authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const ipKey = `daftar:ip:${clientIp(req)}`;
    await assertNotLimited(ipKey, 5, 60 * MINUTE, 'Terlalu banyak pendaftaran dari jaringan ini.');
    const body = parseBody(registerSchema, req.body);
    const problem = passwordProblem(body.password, body.email);
    if (problem) throw new HttpError(400, problem);

    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email));
    if (existing) throw new HttpError(409, 'Email ini sudah terdaftar. Coba masuk saja.');

    const now = new Date();
    const user = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          name: body.name,
          email: body.email,
          passwordHash: await bcrypt.hash(body.password, 12),
          // Mahasiswa kampus mitra langsung terhubung ke paket kampusnya lewat domain email.
          campusId: (await findCampusByEmail(body.email))?.id ?? null,
          emailVerifiedAt: now,
          privacyAcceptedAt: now,
        })
        .returning();
      await seedStarterDataForUser(tx, created.id, created.name);
      return created;
    });
    await recordHit(ipKey);

    setSessionCookie(res, signToken(user.id));
    res.status(201).json({ user: publicUser(user) });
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

/**
 * Masuk: cocokkan password dengan hash bcrypt, lalu simpan sesi di cookie httpOnly.
 * Rate limit: 8 kali salah per email dan 30 kali salah per IP dalam 15 menit.
 */
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = parseBody(loginSchema, req.body);
    const emailKey = `masuk:email:${body.email}`;
    const ipKey = `masuk:ip:${clientIp(req)}`;
    const tooMany = 'Terlalu banyak percobaan masuk yang gagal.';
    await assertNotLimited(emailKey, 8, 15 * MINUTE, tooMany);
    await assertNotLimited(ipKey, 30, 15 * MINUTE, tooMany);

    const [user] = await db.select().from(users).where(eq(users.email, body.email));
    if (!user?.passwordHash || !(await bcrypt.compare(body.password, user.passwordHash))) {
      await recordHit(emailKey, ipKey);
      throw new HttpError(401, 'Email atau password salah.');
    }
    await clearHits(emailKey);
    setSessionCookie(res, signToken(user.id));
    res.json({ user: publicUser(user) });
  }),
);

/**
 * Cek sesi tanpa error: { user } kalau sudah masuk, { user: null } kalau belum.
 * Dipakai saat aplikasi dibuka supaya browser tidak mencatat error 401 di console.
 */
authRouter.get(
  '/session',
  asyncHandler(async (req, res) => {
    const token = readSessionCookie(req);
    let userId: string | null = null;
    if (token) {
      try {
        userId = (jwt.verify(token, env.jwtSecret) as { sub: string }).sub;
      } catch {
        clearSessionCookie(res);
      }
    }
    const [user] = userId ? await db.select().from(users).where(eq(users.id, userId)) : [];
    res.json({ user: user ? publicUser(user) : null });
  }),
);

/** Keluar: hapus cookie sesi. */
authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

/**
 * Masuk sebagai tamu (tanpa email). Dipakai link "Coba dulu tanpa akun" di
 * halaman Masuk. Akun tamu langsung diisi data contoh.
 */
authRouter.post(
  '/guest',
  asyncHandler(async (req, res) => {
    const ipKey = `tamu:ip:${clientIp(req)}`;
    await assertNotLimited(ipKey, 10, 60 * MINUTE, 'Terlalu banyak akun tamu dari jaringan ini.');
    const user = await db.transaction(async (tx) => {
      const [created] = await tx.insert(users).values({ name: 'Dina', isGuest: true }).returning();
      await seedDemoDataForUser(tx, created.id, created.name);
      return created;
    });
    await recordHit(ipKey);
    setSessionCookie(res, signToken(user.id));
    res.status(201).json({ user: publicUser(user) });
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