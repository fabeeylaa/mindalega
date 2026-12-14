import crypto from 'node:crypto';
import { and, desc, eq, lt, sql } from 'drizzle-orm';
import { db, type Tx } from '../db/client.js';
import {
  bookings,
  conversationMessages,
  conversations,
  payments,
  psychologists,
  subscriptions,
  users,
  type PaymentDetails,
} from '../db/schema.js';
import { env } from '../env.js';
import { isoDate } from './dates.js';
import { HttpError } from './http.js';
import { publish } from './realtime.js';

/**
 * Payment gateway Midtrans Snap.
 *
 * Alur: server membuat transaksi (status "menunggu") -> browser membuka popup Snap ->
 * Midtrans mengirim notifikasi (webhook) ke /api/payments/midtrans/notification ->
 * signature dicek -> status diperbarui -> kalau berhasil, langganan Plus diaktifkan
 * atau jadwal konsultasi dibuat. Pemenuhan pesanan hanya terjadi sekali (idempotent).
 *
 * Tanpa MIDTRANS_SERVER_KEY, transaksi memakai mode "simulasi" untuk demo.
 */

export type PaymentStatus = 'menunggu' | 'berhasil' | 'gagal' | 'kedaluwarsa' | 'refund';
type PaymentRow = typeof payments.$inferSelect;

const EXPIRY_HOURS = 24;

export const midtransEnabled = () => Boolean(env.midtrans.serverKey);
export const simulationEnabled = () => !midtransEnabled() && env.paymentSimulation;

const snapBase = () => (env.midtrans.isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');
const apiBase = () => (env.midtrans.isProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');
const authHeader = () => `Basic ${Buffer.from(`${env.midtrans.serverKey}:`).toString('base64')}`;

/** Nomor pesanan unik, mis. ML-20261214-8F3K2Q9A (maks. 50 karakter sesuai aturan Midtrans). */
export function newOrderId() {
  const day = isoDate(0).replace(/-/g, '');
  return `ML-${day}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

/** Metode pilihan di aplikasi -> daftar enabled_payments Midtrans. Tidak dikenal = semua metode. */
const METHOD_MAP: Record<string, string[]> = {
  QRIS: ['other_qris'],
  GoPay: ['gopay'],
  ShopeePay: ['shopeepay'],
  'BCA Virtual Account': ['bca_va'],
};

export interface CheckoutDto {
  orderId: string;
  amount: number;
  title: string;
  status: PaymentStatus;
  mode: 'midtrans' | 'simulasi';
  snapToken: string | null;
  redirectUrl: string | null;
  clientKey: string | null;
  snapJsUrl: string | null;
  expiresAt: string | null;
}

export function toCheckout(p: PaymentRow): CheckoutDto {
  const isMidtrans = p.provider === 'midtrans';
  return {
    orderId: p.orderId!,
    amount: p.amount,
    title: p.details?.title ?? (p.type === 'langganan' ? 'MindaLega Plus 1 bulan' : 'Sesi konsultasi'),
    status: p.status as PaymentStatus,
    mode: isMidtrans ? 'midtrans' : 'simulasi',
    snapToken: isMidtrans ? p.snapToken : null,
    redirectUrl: isMidtrans ? p.redirectUrl : null,
    clientKey: isMidtrans ? env.midtrans.clientKey || null : null,
    snapJsUrl: isMidtrans ? `${snapBase()}/snap/snap.js` : null,
    expiresAt: p.expiresAt?.toISOString() ?? null,
  };
}

/** Buat transaksi baru berstatus "menunggu" dan (kalau aktif) minta token Snap ke Midtrans. */
export async function createCheckout(input: {
  user: typeof users.$inferSelect;
  type: 'langganan' | 'konsultasi';
  amount: number;
  details: PaymentDetails;
  psychologistId?: string | null;
  preferredMethod?: string | null;
}): Promise<CheckoutDto> {
  if (!midtransEnabled() && !simulationEnabled()) {
    throw new HttpError(503, 'Pembayaran belum dikonfigurasi. Hubungi admin MindaLega.');
  }
  if (input.amount <= 0) throw new HttpError(400, 'Nominal pembayaran tidak valid.');
  const orderId = newOrderId();
  const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000);
  const provider = midtransEnabled() ? 'midtrans' : 'simulasi';

  const [row] = await db
    .insert(payments)
    .values({
      userId: input.user.id,
      type: input.type,
      amount: input.amount,
      status: 'menunggu',
      method: provider === 'simulasi' ? 'simulasi' : null,
      psychologistId: input.psychologistId ?? null,
      orderId,
      provider,
      details: input.details,
      expiresAt,
      updatedAt: new Date(),
    })
    .returning();

  if (provider === 'simulasi') return toCheckout(row);

  const body: Record<string, unknown> = {
    transaction_details: { order_id: orderId, gross_amount: input.amount },
    item_details: [{ id: input.type, price: input.amount, quantity: 1, name: input.details.title.slice(0, 50) }],
    customer_details: {
      first_name: input.user.name.slice(0, 50),
      ...(input.user.email ? { email: input.user.email } : {}),
    },
    credit_card: { secure: true },
    expiry: { unit: 'hour', duration: EXPIRY_HOURS },
  };
  const enabled = input.preferredMethod ? METHOD_MAP[input.preferredMethod] : undefined;
  if (enabled) body.enabled_payments = enabled;

  let res: Response;
  try {
    res = await fetch(`${snapBase()}/snap/v1/transactions`, {
      method: 'POST',
      headers: { Authorization: authHeader(), Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    await db.update(payments).set({ status: 'gagal', updatedAt: new Date() }).where(eq(payments.id, row.id));
    console.error('[midtrans] gagal terhubung', err instanceof Error ? err.message : err);
    throw new HttpError(502, 'Gagal terhubung ke Midtrans. Coba lagi sebentar ya.');
  }
  const data = (await res.json().catch(() => null)) as { token?: string; redirect_url?: string; error_messages?: string[] } | null;
  if (!res.ok || !data?.token) {
    await db.update(payments).set({ status: 'gagal', updatedAt: new Date() }).where(eq(payments.id, row.id));
    console.error('[midtrans] gagal membuat transaksi', res.status, data?.error_messages);
    throw new HttpError(502, 'Midtrans menolak pembuatan transaksi. Cek MIDTRANS_SERVER_KEY dan mode sandbox/production.');
  }
  const [saved] = await db
    .update(payments)
    .set({ snapToken: data.token, redirectUrl: data.redirect_url ?? null, updatedAt: new Date() })
    .where(eq(payments.id, row.id))
    .returning();
  return toCheckout(saved);
}

/** Cek keaslian notifikasi Midtrans: SHA512(order_id + status_code + gross_amount + server key). */
export function verifyMidtransSignature(n: { order_id?: string; status_code?: string; gross_amount?: string; signature_key?: string }) {
  if (!env.midtrans.serverKey || !n.order_id || !n.status_code || !n.gross_amount || !n.signature_key) return false;
  const expected = crypto
    .createHash('sha512')
    .update(`${n.order_id}${n.status_code}${n.gross_amount}${env.midtrans.serverKey}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(n.signature_key));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Status Midtrans -> status MindaLega. */
export function mapMidtransStatus(transactionStatus?: string, fraudStatus?: string): PaymentStatus | null {
  switch (transactionStatus) {
    case 'settlement':
      return 'berhasil';
    case 'capture':
      return !fraudStatus || fraudStatus === 'accept' ? 'berhasil' : fraudStatus === 'challenge' ? 'menunggu' : 'gagal';
    case 'pending':
    case 'authorize':
      return 'menunggu';
    case 'deny':
    case 'cancel':
    case 'failure':
      return 'gagal';
    case 'expire':
      return 'kedaluwarsa';
    case 'refund':
    case 'partial_refund':
      return 'refund';
    default:
      return null;
  }
}

export interface MidtransNotification {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  transaction_id?: string;
  payment_type?: string;
}

/** Terapkan data status dari Midtrans (webhook atau cek status) ke transaksi kita. */
export async function applyMidtransNotification(n: MidtransNotification) {
  const status = mapMidtransStatus(n.transaction_status, n.fraud_status);
  if (!n.order_id || !status) return null;
  const [p] = await db.select().from(payments).where(eq(payments.orderId, n.order_id));
  if (!p) return null;
  // Nominal harus sama persis dengan yang kita minta.
  if (n.gross_amount && Math.round(Number(n.gross_amount)) !== p.amount) {
    console.error('[midtrans] nominal tidak cocok', n.order_id, n.gross_amount, p.amount);
    return p;
  }
  return applyStatus(p.orderId!, status, { method: n.payment_type, providerTransactionId: n.transaction_id });
}

/**
 * Ubah status transaksi. Idempotent:
 * - dari "menunggu" boleh ke status apa pun; pesanan dipenuhi tepat sekali saat menjadi "berhasil"
 * - dari "berhasil" hanya boleh ke "refund"
 * - status akhir lain tidak berubah lagi (notifikasi ganda diabaikan)
 */
export async function applyStatus(
  orderId: string,
  status: PaymentStatus,
  meta: { method?: string; providerTransactionId?: string } = {},
) {
  const result = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(payments).where(eq(payments.orderId, orderId)).for('update');
    if (!current) return null;
    const allowed =
      (current.status === 'menunggu' && status !== 'menunggu') || (current.status === 'berhasil' && status === 'refund');
    if (!allowed) {
      if (meta.providerTransactionId && !current.providerTransactionId) {
        await tx.update(payments).set({ providerTransactionId: meta.providerTransactionId }).where(eq(payments.id, current.id));
      }
      return { payment: current, changed: false };
    }
    const now = new Date();
    const [updated] = await tx
      .update(payments)
      .set({
        status,
        updatedAt: now,
        ...(status === 'berhasil' ? { paidAt: now } : {}),
        ...(meta.method ? { method: meta.method } : {}),
        ...(meta.providerTransactionId ? { providerTransactionId: meta.providerTransactionId } : {}),
      })
      .where(eq(payments.id, current.id))
      .returning();
    if (status === 'berhasil') await fulfil(tx, updated);
    return { payment: updated, changed: true };
  });
  if (result?.changed) {
    await publish(result.payment.userId, 'pembayaran', { orderId, status: result.payment.status });
  }
  return result?.payment ?? null;
}

/** Penuhi pesanan yang sudah dibayar: aktifkan Plus atau buat jadwal konsultasi. */
async function fulfil(tx: Tx, p: PaymentRow) {
  if (p.type === 'langganan') {
    const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.userId, p.userId));
    // Kalau Plus masih aktif, masa berlaku diperpanjang 30 hari dari tanggal berakhir.
    const today = isoDate(0);
    const base = sub?.plan === 'plus' && sub.endsAt && sub.endsAt > today ? sub.endsAt : today;
    const [y, m, d] = base.split('-').map(Number);
    const ends = new Date(Date.UTC(y, m - 1, d + 30)).toISOString().slice(0, 10);
    const values = {
      plan: 'plus' as const,
      trialUsed: sub?.trialUsed ?? false,
      startedAt: sub?.plan === 'plus' && sub.startedAt ? sub.startedAt : today,
      endsAt: ends,
      paymentMethod: p.method ?? 'Midtrans',
      canceledAt: null,
    };
    await tx
      .insert(subscriptions)
      .values({ userId: p.userId, ...values })
      .onConflictDoUpdate({ target: subscriptions.userId, set: { ...values, updatedAt: new Date() } });
    return;
  }

  const b = p.details?.booking;
  if (!b || p.bookingId) return;
  const [user] = await tx.select().from(users).where(eq(users.id, p.userId));
  if (!user) return;
  const booking = await insertBooking(tx, user, b, null);
  await tx.update(payments).set({ bookingId: booking.id }).where(eq(payments.id, p.id));
}

/** Simpan jadwal + pesan konfirmasi dari psikolog di kotak masuk (dipakai booking gratis maupun berbayar). */
export async function insertBooking(
  tx: Tx,
  user: typeof users.$inferSelect,
  b: NonNullable<PaymentDetails['booking']>,
  campusId: string | null,
) {
  const [created] = await tx
    .insert(bookings)
    .values({ userId: user.id, ...b, shareSummary: user.shareSummaryToPsychologist, campusId })
    .returning();
  const [conv] = await tx
    .insert(conversations)
    .values({ userId: user.id, psychologistId: b.psychologistId, unreadCount: 1 })
    .onConflictDoUpdate({
      target: [conversations.userId, conversations.psychologistId],
      set: { unreadCount: sql`${conversations.unreadCount} + 1`, updatedAt: new Date() },
    })
    .returning();
  await tx.insert(conversationMessages).values({
    conversationId: conv.id,
    sender: 'psychologist',
    text: `Halo ${user.name}! Jadwal konsultasi ${b.mode === 'video' ? 'Video Call' : 'Chat'} kita pada jam ${b.timeSlot} WIB sudah terkonfirmasi ya.`,
    time: 'Baru saja',
  });
  return created;
}

/** Ambil status terbaru langsung dari Midtrans (dipakai kalau webhook belum sampai, mis. saat di laptop). */
export async function refreshFromMidtrans(p: PaymentRow) {
  if (p.provider !== 'midtrans' || p.status !== 'menunggu' || !midtransEnabled() || !p.orderId) return p;
  try {
    const res = await fetch(`${apiBase()}/v2/${encodeURIComponent(p.orderId)}/status`, {
      headers: { Authorization: authHeader(), Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return p; // belum memilih metode bayar di popup
    const data = (await res.json().catch(() => null)) as MidtransNotification | null;
    // Data dari API status sudah diautentikasi dengan server key kita, jadi boleh diterapkan langsung.
    if (data?.order_id === p.orderId) return (await applyMidtransNotification(data)) ?? p;
  } catch (err) {
    console.error('[midtrans] cek status gagal', err instanceof Error ? err.message : err);
  }
  return p;
}

/** Transaksi "menunggu" yang sudah lewat batas waktu ditandai kedaluwarsa (cadangan kalau webhook tidak datang). */
export async function expireStale(userId?: string) {
  const conds = [eq(payments.status, 'menunggu'), lt(payments.expiresAt, new Date())];
  if (userId) conds.push(eq(payments.userId, userId));
  await db.update(payments).set({ status: 'kedaluwarsa', updatedAt: new Date() }).where(and(...conds));
}

/** Riwayat pembayaran user, terbaru dulu. */
export async function listPayments(userId: string) {
  await expireStale(userId);
  const rows = await db
    .select({ p: payments, psychName: psychologists.name })
    .from(payments)
    .leftJoin(psychologists, eq(psychologists.id, payments.psychologistId))
    .where(eq(payments.userId, userId))
    .orderBy(desc(payments.createdAt))
    .limit(50);
  return rows.map(({ p, psychName }) => ({
    id: p.id,
    orderId: p.orderId,
    type: p.type,
    title:
      p.details?.title ??
      (p.type === 'langganan' ? 'MindaLega Plus 1 bulan' : `Sesi konsultasi${psychName ? ` · ${psychName}` : ''}`),
    amount: p.amount,
    status: p.status as PaymentStatus,
    method: p.method,
    createdAt: p.createdAt.toISOString(),
    paidAt: p.paidAt?.toISOString() ?? null,
    checkout: p.status === 'menunggu' && p.orderId ? toCheckout(p) : null,
  }));
}
