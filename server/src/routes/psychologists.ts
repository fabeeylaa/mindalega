import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { psychologists } from '../db/schema.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { toPsychologist } from '../lib/serializers.js';

export const psychologistsRouter = Router();

psychologistsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const rows = await db.select().from(psychologists).orderBy(asc(psychologists.sortOrder));
    res.json(rows.map(toPsychologist));
  }),
);

psychologistsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const [row] = await db.select().from(psychologists).where(eq(psychologists.id, req.params.id));
    if (!row) throw new HttpError(404, 'Psikolog tidak ditemukan.');
    res.json(toPsychologist(row));
  }),
);
