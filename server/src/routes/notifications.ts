import { Router } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { notifications } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { openStream } from '../lib/realtime.js';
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
notificationsRouter.get('/stream', (req, res) => {
  openStream(req, res, uid(req));
});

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
