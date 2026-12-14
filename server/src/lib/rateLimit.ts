import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { Request } from 'express';
import { db } from '../db/client.js';
import { rateLimitHits } from '../db/schema.js';
import { HttpError } from './http.js';

/** IP pengirim. Di Vercel/proxy, IP asli ada di header x-forwarded-for (app memakai trust proxy). */
export function clientIp(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
}

const minutesText = (ms: number) => {
  const m = Math.max(1, Math.ceil(ms / 60000));
  return m >= 60 ? `${Math.ceil(m / 60)} jam` : `${m} menit`;
};

/**
 * Tolak (429) kalau `key` sudah tercatat `limit` kali dalam `windowMs` terakhir.
 * Hanya mengecek; pencatatan lewat recordHit supaya login yang berhasil tidak ikut dihitung.
 */
export async function assertNotLimited(key: string, limit: number, windowMs: number, message: string) {
  const since = new Date(Date.now() - windowMs);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int`, oldest: sql<string | null>`min(${rateLimitHits.createdAt})` })
    .from(rateLimitHits)
    .where(and(eq(rateLimitHits.key, key), gt(rateLimitHits.createdAt, since)));
  if ((row?.n ?? 0) >= limit) {
    const oldest = row?.oldest ? new Date(row.oldest).getTime() : Date.now();
    const waitMs = oldest + windowMs - Date.now();
    throw new HttpError(429, `${message} Coba lagi sekitar ${minutesText(waitMs)} lagi.`, 'RATE_LIMITED');
  }
}

/** Catat satu percobaan. Sesekali membersihkan catatan yang sudah lebih dari 1 hari. */
export async function recordHit(...keys: string[]) {
  if (keys.length === 0) return;
  await db.insert(rateLimitHits).values(keys.map((key) => ({ key })));
  if (Math.random() < 0.02) {
    await db.delete(rateLimitHits).where(lt(rateLimitHits.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)));
  }
}

/** Hapus catatan gagal untuk key tertentu (mis. setelah login berhasil). */
export async function clearHits(key: string) {
  await db.delete(rateLimitHits).where(eq(rateLimitHits.key, key));
}

export const MINUTE = 60 * 1000;
