import type { Request, Response } from 'express';
import { and, asc, desc, eq, gt, lt } from 'drizzle-orm';
import { db } from '../db/client.js';
import { realtimeEvents } from '../db/schema.js';
import { env } from '../env.js';

/**
 * Notifikasi realtime lewat Server-Sent Events (SSE).
 * Setiap tab browser yang sedang membuka MindaLega membuka satu koneksi ke
 * GET /api/notifications/stream. Saat psikolog menyimpan hasil konsultasi,
 * server langsung "mendorong" event ke koneksi milik pasien tersebut, jadi
 * hasilnya muncul tanpa perlu refresh.
 *
 * Catatan: daftar koneksi disimpan di memori proses ini. Untuk satu server
 * (seperti di laptop atau satu VPS) ini sudah cukup.
 *
 * Di Vercel (REALTIME_MODE=poll) setiap permintaan bisa ditangani instance berbeda,
 * jadi event juga ditulis ke tabel realtime_events dan browser mengambilnya berkala
 * lewat GET /api/notifications/events.
 */
const clients = new Map<string, Set<Response>>();

export function openStream(req: Request, res: Response, userId: string) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write(`event: ready\ndata: {}\n\n`);

  let set = clients.get(userId);
  if (!set) {
    set = new Set();
    clients.set(userId, set);
  }
  set.add(res);

  // Kirim "detak" tiap 25 detik supaya koneksi tidak diputus proxy/browser.
  const heartbeat = setInterval(() => res.write(`: ping\n\n`), 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    set!.delete(res);
    if (set!.size === 0) clients.delete(userId);
  });
}

/** Kirim event ke semua tab yang sedang dibuka oleh user ini. */
export async function publish(userId: string, event: string, data: unknown) {
  if (env.realtimeMode === 'poll') {
    try {
      await db.insert(realtimeEvents).values({ userId, event, data });
      if (Math.random() < 0.05) {
        await db.delete(realtimeEvents).where(lt(realtimeEvents.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)));
      }
    } catch (err) {
      console.error('[realtime]', err instanceof Error ? err.message : err);
    }
    return;
  }
  const set = clients.get(userId);
  if (!set) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(payload);
}

/**
 * Mode poll: ambil event milik user setelah `after`.
 * Tanpa `after` (pertama kali dibuka), hanya mengembalikan posisi terakhir supaya event lama tidak diputar ulang.
 */
export async function pollEvents(userId: string, after: number | null) {
  if (after === null) {
    const [last] = await db
      .select({ id: realtimeEvents.id })
      .from(realtimeEvents)
      .where(eq(realtimeEvents.userId, userId))
      .orderBy(desc(realtimeEvents.id))
      .limit(1);
    return { cursor: last?.id ?? 0, events: [] };
  }
  const rows = await db
    .select({ id: realtimeEvents.id, event: realtimeEvents.event, data: realtimeEvents.data })
    .from(realtimeEvents)
    .where(and(eq(realtimeEvents.userId, userId), gt(realtimeEvents.id, after)))
    .orderBy(asc(realtimeEvents.id))
    .limit(50);
  return { cursor: rows.length ? rows[rows.length - 1].id : after, events: rows };
}
