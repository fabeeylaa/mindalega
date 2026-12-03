import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { seedDemoDataForUser } from '../db/demoData.js';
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

const registerSchema = z.object({
  name: z.string().trim().min(1).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'Password minimal 8 karakter').max(100),
});

/** Daftar akun baru. Akun baru langsung diisi data contoh supaya tampilan tidak kosong. */
authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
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
      await seedDemoDataForUser(tx, created.id, created.name);
      return created;
    });

    res.status(201).json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const [user] = await db.select().from(users).where(eq(users.email, body.email));
    if (!user?.passwordHash || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new HttpError(401, 'Email atau password salah.');
    }
    res.json({ token: signToken(user.id), user: publicUser(user) });
  }),
);

/**
 * Masuk sebagai tamu (tanpa email). Dipakai frontend secara otomatis saat
 * pertama kali dibuka, supaya alur aplikasi sama seperti versi AI Studio.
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
