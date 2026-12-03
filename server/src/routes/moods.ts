import { Router } from 'express';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { moodCheckins } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { ISO_DATE_RE, isoDate } from '../lib/dates.js';
import { asyncHandler } from '../lib/http.js';
import { toMood } from '../lib/serializers.js';

export const moodsRouter = Router();
export const moodSchema = z.enum(['tenang', 'biasa', 'cemas', 'sedih', 'kewalahan']);

moodsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await db
      .select()
      .from(moodCheckins)
      .where(eq(moodCheckins.userId, uid(req)))
      .orderBy(asc(moodCheckins.date));
    res.json(rows.map(toMood));
  }),
);

const checkInSchema = z.object({
  mood: moodSchema,
  note: z.string().trim().max(500).optional(),
  date: z.string().regex(ISO_DATE_RE).optional(), // default: hari ini
});

/** Check-in mood harian. Satu user satu mood per tanggal (kalau dikirim lagi, ditimpa). */
moodsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = checkInSchema.parse(req.body);
    const userId = uid(req);
    const date = body.date ?? isoDate(0);
    const [row] = await db
      .insert(moodCheckins)
      .values({ userId, date, mood: body.mood, note: body.note })
      .onConflictDoUpdate({
        target: [moodCheckins.userId, moodCheckins.date],
        set: { mood: body.mood, note: body.note ?? null },
      })
      .returning();
    res.status(201).json(toMood(row));
  }),
);

moodsRouter.delete(
  '/:date',
  asyncHandler(async (req, res) => {
    await db
      .delete(moodCheckins)
      .where(and(eq(moodCheckins.userId, uid(req)), eq(moodCheckins.date, req.params.date)));
    res.status(204).end();
  }),
);
