import { Router } from 'express';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.js';
import { payments } from '../db/schema.js';
import { uid } from '../lib/auth.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import {
  applyMidtransNotification,
  applyStatus,
  expireStale,
  listPayments,
  midtransEnabled,
  refreshFromMidtrans,
  simulationEnabled,
  toCheckout,
  verifyMidtransSignature,
  type MidtransNotification,
} from '../lib/payments.js';

/**
 * Webhook Midtrans (PUBLIK, tanpa login). Pasang URL ini di Dashboard Midtrans:
 * Settings > Payment > Notification URL = https://domainmu/api/payments/midtrans/notification
 */
export const paymentWebhookRouter = Router();

paymentWebhookRouter.post(
  '/midtrans/notification',
  asyncHandler(async (req, res) => {
    const n = (req.body ?? {}) as MidtransNotification;
    if (!verifyMidtransSignature(n)) {
      // Bukan dari Midtrans (atau server key salah): tolak tanpa mengubah apa pun.
      throw new HttpError(403, 'Signature tidak valid.');
    }
    const updated = await applyMidtransNotification(n);
    // Selalu 200 untuk notifikasi yang sah supaya Midtrans tidak mengirim ulang terus.
    res.json({ ok: true, status: updated?.status ?? 'diabaikan' });
  }),
);

/** Endpoint pembayaran untuk user yang sudah masuk. */
export const paymentsRouter = Router();

paymentsRouter.get(
  '/config',
  (_req, res) => {
    res.json({ mode: midtransEnabled() ? 'midtrans' : simulationEnabled() ? 'simulasi' : 'mati' });
  },
);

paymentsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await listPayments(uid(req)));
  }),
);

const ORDER_RE = /^ML-\d{8}-[A-F0-9]{10}$/;

async function findOwn(userId: string, orderId: string) {
  if (!ORDER_RE.test(orderId)) throw new HttpError(404, 'Transaksi tidak ditemukan.');
  const [p] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, orderId), eq(payments.userId, userId)));
  if (!p) throw new HttpError(404, 'Transaksi tidak ditemukan.');
  return p;
}

/** Status satu transaksi. ?refresh=1 sekalian menanyakan status terbaru ke Midtrans. */
paymentsRouter.get(
  '/:orderId',
  asyncHandler(async (req, res) => {
    const userId = uid(req);
    await expireStale(userId);
    let p = await findOwn(userId, req.params.orderId);
    if (req.query.refresh) p = await refreshFromMidtrans(p);
    res.json(toCheckout(p));
  }),
);

const simulateSchema = z.object({
  result: z.enum(['berhasil', 'gagal']),
  method: z.string().trim().max(40).optional(),
});

/** Mode demo (tanpa kunci Midtrans): tandai transaksi simulasi berhasil/gagal. */
paymentsRouter.post(
  '/:orderId/simulate',
  asyncHandler(async (req, res) => {
    const { result, method } = simulateSchema.parse(req.body);
    const p = await findOwn(uid(req), req.params.orderId);
    if (p.provider !== 'simulasi' || !simulationEnabled()) {
      throw new HttpError(403, 'Simulasi hanya untuk mode demo tanpa Midtrans.');
    }
    const updated = await applyStatus(p.orderId!, result, { method: method ? `${method} (simulasi)` : 'simulasi' });
    res.json(toCheckout(updated ?? p));
  }),
);
