import type { Request, Response } from 'express';
import { env } from '../env.js';

/**
 * Sesi login disimpan di cookie httpOnly (tidak bisa dibaca JavaScript di browser),
 * jadi token tidak bisa dicuri lewat script jahat (XSS) seperti kalau disimpan di localStorage.
 * SameSite=Lax mencegah situs lain mengirim permintaan atas nama pengguna.
 */
export const SESSION_COOKIE = 'ml_session';
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // sama dengan masa berlaku JWT (30 hari)

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_MS,
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: env.cookieSecure, sameSite: 'lax', path: '/' });
}

/** Baca cookie sesi tanpa library tambahan. */
export function readSessionCookie(req: Request): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === SESSION_COOKIE) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim()) || null;
      } catch {
        return null;
      }
    }
  }
  return null;
}
