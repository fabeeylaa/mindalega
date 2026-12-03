import { Router } from 'express';
import { asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { gardenElements } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { ISO_DATE_RE, isoDate } from '../lib/dates.js';
import { asyncHandler } from '../lib/http.js';
import { toGarden } from '../lib/serializers.js';
import { moodSchema } from './moods.js';

export const gardenRouter = Router();

const MOOD_TO_KIND = {
  tenang: 'bunga_mint',
  biasa: 'daun_teal',
  cemas: 'batu_peach',
  sedih: 'embun_lilac',
  kewalahan: 'kelopak_peach',
} as const;

/** Sama dengan computeGardenPlacement() di frontend (spiral golden-angle). */
function computeGardenPlacement(existingCount: number) {
  const goldenAngle = 2.399963229728653;
  const angle = existingCount * goldenAngle;
  const ringRatio = ((existingCount % 7) + 1) / 8;
  const radius = 0.68 + ringRatio * 0.85;
  return {
    x: Number((Math.cos(angle) * radius).toFixed(3)),
    z: Number((Math.sin(angle) * radius).toFixed(3)),
    rotation: Number(((existingCount * 1.15) % (Math.PI * 2)).toFixed(3)),
    scale: Number((0.88 + (existingCount % 4) * 0.06).toFixed(2)),
  };
}

gardenRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await db
      .select()
      .from(gardenElements)
      .where(eq(gardenElements.userId, uid(req)))
      .orderBy(asc(gardenElements.createdAt));
    res.json(rows.map(toGarden));
  }),
);

const growSchema = z.object({
  id: z.string().uuid().optional(),
  mood: moodSchema,
  date: z.string().regex(ISO_DATE_RE).optional(),
  // Posisi boleh dikirim dari frontend (agar animasi 3D langsung tampil),
  // kalau tidak ada, server yang menghitung.
  x: z.number().min(-3).max(3).optional(),
  z: z.number().min(-3).max(3).optional(),
  rotation: z.number().min(-10).max(10).optional(),
  scale: z.number().min(0.1).max(3).optional(),
});

/** Menumbuhkan satu elemen taman setelah sesi napas di Taman Tenang. */
gardenRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = growSchema.parse(req.body);
    const userId = uid(req);
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(gardenElements)
      .where(eq(gardenElements.userId, userId));
    const auto = computeGardenPlacement(count);
    const [row] = await db
      .insert(gardenElements)
      .values({
        ...(body.id ? { id: body.id } : {}),
        userId,
        date: body.date ?? isoDate(0),
        mood: body.mood,
        kind: MOOD_TO_KIND[body.mood],
        x: body.x ?? auto.x,
        z: body.z ?? auto.z,
        rotation: body.rotation ?? auto.rotation,
        scale: body.scale ?? auto.scale,
      })
      .onConflictDoNothing()
      .returning();
    res.status(201).json(row ? toGarden(row) : null);
  }),
);
