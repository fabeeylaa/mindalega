import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db/client.js';
import { payments, subscriptions } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { isoDate } from '../lib/dates.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { getSubscription } from '../lib/state.js';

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

const subscribeSchema = z.object({ paymentMethod: z.string().trim().min(1).max(40) });

/** Berlangganan Plus 30 hari. Pembayaran masih simulasi (belum ada payment gateway). */
subscriptionRouter.post(
  '/subscribe',
  asyncHandler(async (req, res) => {
    const { paymentMethod } = subscribeSchema.parse(req.body);
    const userId = uid(req);
    const current = await getSubscription(userId);
    // Catat transaksi (untuk laporan pendapatan admin). Pembayaran masih simulasi.
    await db.insert(payments).values({ userId, type: 'langganan', amount: PLUS_PRICE, method: paymentMethod });
    res.json(
      await save(userId, {
        plan: 'plus',
        trialUsed: current.trialUsed,
        startedAt: isoDate(0),
        endsAt: isoDate(30),
        paymentMethod,
        canceledAt: null,
      }),
    );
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
