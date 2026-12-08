import { Router } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { consultationResults, notifications } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getRecaps, getResultsForUser } from '../lib/results.js';

/**
 * Hasil konsultasi dari sisi PASIEN.
 * Privasi: setiap query selalu memakai `userId = user yang login`, jadi pasien
 * tidak akan pernah bisa membaca hasil milik orang lain (hasilnya 404).
 */
export const resultsRouter = Router();

/** Semua hasil per sesi + rekap 7 hari + ringkasan 30 hari. */
resultsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    const [results, recaps] = await Promise.all([getResultsForUser(userId), getRecaps(userId)]);
    res.json({ results, recaps });
  }),
);

async function getOwnResult(userId: string, id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, 'Hasil konsultasi tidak ditemukan.');
  const [row] = await db
    .select()
    .from(consultationResults)
    .where(and(eq(consultationResults.id, id), eq(consultationResults.userId, userId)));
  if (!row) throw new HttpError(404, 'Hasil konsultasi tidak ditemukan.');
  return row;
}

/** Tandai hasil sudah dibaca (sekaligus notifikasinya). */
resultsRouter.post(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    const row = await getOwnResult(userId, req.params.id);
    const now = new Date();
    if (!row.readAt) {
      await db.update(consultationResults).set({ readAt: now }).where(eq(consultationResults.id, row.id));
    }
    await db
      .update(notifications)
      .set({ readAt: now })
      .where(and(eq(notifications.userId, userId), eq(notifications.resultId, row.id), isNull(notifications.readAt)));
    res.status(204).end();
  }),
);

const taskSchema = z.object({ done: z.boolean() });

/** Pasien mencentang tugas/latihan yang sudah dikerjakan. Psikolog bisa melihat progresnya. */
resultsRouter.patch(
  '/:id/tasks/:index',
  asyncHandler(async (req, res) => {
    const { done } = taskSchema.parse(req.body);
    const row = await getOwnResult(uid(req), req.params.id);
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0 || index >= row.tasks.length) {
      throw new HttpError(404, 'Tugas tidak ditemukan.');
    }
    const tasks = row.tasks.map((t, i) => (i === index ? { ...t, done } : t));
    await db.update(consultationResults).set({ tasks }).where(eq(consultationResults.id, row.id));
    res.json({ tasks });
  }),
);
