import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { clearUserData, seedDemoDataForUser } from '../db/demoData.js';
import { uid } from '../lib/auth.js';
import { asyncHandler } from '../lib/http.js';
import { buildAppState, getUserOrThrow } from '../lib/state.js';
import { getCampusInfo } from '../lib/campus.js';

export const meRouter = Router();

/** Seluruh state aplikasi user (pengganti loadAppState() dari localStorage). */
meRouter.get(
  '/state',
  asyncHandler(async (req, res) => {
    res.json(await buildAppState(uid(req)));
  }),
);

/** Paket kampus + sisa kuota bulan ini (dipanggil ulang setelah memesan/membatalkan sesi). */
meRouter.get(
  '/campus',
  asyncHandler(async (req, res) => {
    res.json({ campus: await getCampusInfo(await getUserOrThrow(uid(req))) });
  }),
);

const settingsSchema = z
  .object({
    onboardingDone: z.boolean(),
    anonymousMode: z.boolean(),
    reduceMotionPref: z.boolean(),
    reminderEnabled: z.boolean(),
    shareSummaryToPsychologist: z.boolean(),
    aliasName: z.string().trim().min(1).max(40),
  })
  .partial();

/** Ubah preferensi: onboarding, mode anonim, kurangi animasi, pengingat, bagikan ringkasan. */
meRouter.patch(
  '/settings',
  asyncHandler(async (req, res) => {
    const body = settingsSchema.parse(req.body);
    if (Object.keys(body).length > 0) {
      await db.update(users).set(body).where(eq(users.id, uid(req)));
    }
    const user = await getUserOrThrow(uid(req));
    res.json({
      onboardingDone: user.onboardingDone,
      anonymousMode: user.anonymousMode,
      reduceMotionPref: user.reduceMotionPref,
      reminderEnabled: user.reminderEnabled,
      shareSummaryToPsychologist: user.shareSummaryToPsychologist,
      aliasName: user.aliasName,
    });
  }),
);

/** Kembalikan data contoh (tombol "Reset demo" di Profil). */
meRouter.post(
  '/reset',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    const user = await getUserOrThrow(userId);
    await db.transaction(async (tx) => {
      await clearUserData(tx, userId);
      await tx
        .update(users)
        .set({
          onboardingDone: true,
          anonymousMode: false,
          reduceMotionPref: false,
          reminderEnabled: true,
          shareSummaryToPsychologist: true,
          aliasName: 'Senja #402',
        })
        .where(eq(users.id, userId));
      await seedDemoDataForUser(tx, userId, user.name);
    });
    res.json(await buildAppState(userId));
  }),
);
