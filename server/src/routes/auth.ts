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

export const authRouter = Router();

const publicUser = (u: typeof users.$inferSelect) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  isGuest: u.isGuest,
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
 * 4. Simpan user + data awal kosong  5. Kirim token JWT supaya langsung masuk.
 */
authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = parseBody(registerSchema, req.body);
    const [existing] = await db.select().from(users).where(eq(users.email, body.email));
    if (existing) throw new HttpError(409, 'Email ini sudah terdaftar. Coba masuk saja.');

    const user = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          name: body.name,
          email: body.email,
          passwordHash: await bcrypt.hash(body.password, 10),
        })
        .returning();
      await seedStarterDataForUser(tx, created.id, created.name);
      return created;
    });

    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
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
