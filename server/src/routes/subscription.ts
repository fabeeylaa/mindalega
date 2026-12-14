import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { subscriptions } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { isoDate } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getSubscription, getUserOrThrow } from '../lib/state.js';
import { createCheckout } from '../lib/payments.js';

export const subscriptionRouter = Router();

/** Harga MindaLega Plus per bulan (Rupiah). */
export const PLUS_PRICE = 29000;

async function save(userId: string, values: Omit<typeof subscriptions.$inferInsert, 'userId'>) {
  await db
    .insert(subscriptions)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: subscriptions.userId, set: { ...values, updatedAt: new Date() } });
  return getSubscription(userId);
}

subscriptionRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await getSubscription(uid(req)));
  }),
);

/** Uji coba gratis 7 hari (hanya sekali per akun). */
subscriptionRouter.post(
  '/trial',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    const current = await getSubscription(userId);
    if (current.trialUsed) throw new HttpError(409, 'Uji coba gratis sudah pernah dipakai.');
    res.json(
      await save(userId, { plan: 'trial', trialUsed: true, startedAt: isoDate(0), endsAt: isoDate(7), paymentMethod: null }),
    );
  }),
);

const subscribeSchema = z.object({ paymentMethod: z.string().trim().max(40).optional() });

/**
 * Berlangganan Plus 30 hari lewat payment gateway (Midtrans Snap, atau simulasi kalau kunci kosong).
 * Mengembalikan data checkout; Plus aktif otomatis setelah pembayaran berhasil (lib/payments.ts).
 */
subscriptionRouter.post(
  '/subscribe',
  asyncHandler(async (req, res) => {
    const { paymentMethod } = subscribeSchema.parse(req.body ?? {});
    const user = await getUserOrThrow(uid(req));
    const payment = await createCheckout({
      user,
      type: 'langganan',
      amount: PLUS_PRICE,
      preferredMethod: paymentMethod ?? null,
      details: { title: 'MindaLega Plus 1 bulan' },
    });
    res.status(202).json({ payment });
  }),
);

subscriptionRouter.post(
  '/downgrade',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    const current = await getSubscription(userId);
    res.json(
      await save(userId, {
        plan: 'free',
        trialUsed: current.trialUsed,
        startedAt: current.startedAt,
        endsAt: null,
        paymentMethod: current.paymentMethod ?? null,
        canceledAt: current.plan === 'plus' ? new Date() : null,
      }),
    );
  }),
);
