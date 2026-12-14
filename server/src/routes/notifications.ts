import { Router } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { notifications } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { openStream, pollEvents } from '../lib/realtime.js';
import { env } from '../env.js';
import { ensurePeriodicRecaps, getNotificationsForUser } from '../lib/results.js';

export const notificationsRouter = Router();

/** Daftar notifikasi. Sekalian membuat rekap mingguan/30 hari kalau sudah waktunya. */
notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    await ensurePeriodicRecaps(userId);
    res.json(await getNotificationsForUser(userId));
  }),
);

/** Koneksi realtime (Server-Sent Events). Lihat lib/realtime.ts. */
// Di Vercel (mode poll) dijawab 204 supaya browser beralih ke GET /events.
notificationsRouter.get('/stream', (req, res) => {
  if (env.realtimeMode === 'poll') {
    res.status(204).end();
    return;
  }
  openStream(req, res, uid(req));
});

/** Mode poll: event realtime baru setelah `after` (lihat lib/realtime.ts). */
notificationsRouter.get(
  '/events',
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.after === 'string' ? Number(req.query.after) : NaN;
    const after = Number.isSafeInteger(raw) && raw >= 0 ? raw : null;
    res.set('Cache-Control', 'no-store');
    res.json(await pollEvents(uid(req), after));
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, uid(req)), isNull(notifications.readAt)));
    res.status(204).end();
  }),
);

notificationsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new HttpError(404, 'Notifikasi tidak ditemukan.');
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, req.params.id), eq(notifications.userId, uid(req))));
    res.status(204).end();
  }),
);
