import type { Request, Response } from 'express';

/**
 * Notifikasi realtime lewat Server-Sent Events (SSE).
 * Setiap tab browser yang sedang membuka MindaLega membuka satu koneksi ke
 * GET /api/notifications/stream. Saat psikolog menyimpan hasil konsultasi,
 * server langsung "mendorong" event ke koneksi milik pasien tersebut, jadi
 * hasilnya muncul tanpa perlu refresh.
 *
 * Catatan: daftar koneksi disimpan di memori proses ini. Untuk satu server
 * (seperti di laptop atau satu VPS) ini sudah cukup.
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
export function publish(userId: string, event: string, data: unknown) {
  const set = clients.get(userId);
  if (!set) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) res.write(payload);
}
