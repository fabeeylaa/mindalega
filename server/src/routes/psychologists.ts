import { Router } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { psychologists } from '../db/schema.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { toPsychologist } from '../lib/serializers.js';

export const psychologistsRouter = Router();

psychologistsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    // Hanya psikolog yang sudah diverifikasi admin dan aktif yang tampil ke pasien.
    const rows = await db
      .select()
      .from(psychologists)
      .where(eq(psychologists.status, 'aktif'))
      .orderBy(asc(psychologists.sortOrder));
    res.json(rows.map(toPsychologist));
  }),
);

psychologistsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const [row] = await db
      .select()
      .from(psychologists)
      .where(and(eq(psychologists.id, req.params.id), eq(psychologists.status, 'aktif')));
    if (!row) throw new HttpError(404, 'Psikolog tidak ditemukan.');
    res.json(toPsychologist(row));
  }),
);
