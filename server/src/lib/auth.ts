import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { users } from '../db/schema.js';
import { env } from '../env.js';
import { HttpError } from './http.js';

interface TokenPayload {
  sub: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId } satisfies TokenPayload, env.jwtSecret, { expiresIn: '30d' });
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization') ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new HttpError(401, 'Kamu perlu masuk dulu.'));
  }
  try {
    const payload = jwt.verify(token, env.jwtSecret) as TokenPayload;
    req.userId = payload.sub;
    next();
  } catch {
    next(new HttpError(401, 'Sesi kamu sudah berakhir. Silakan masuk lagi.'));
  }
}

/** Ambil userId dari request yang sudah lewat requireAuth. */
export function uid(req: Request): string {
  if (!req.userId) throw new HttpError(401, 'Kamu perlu masuk dulu.');
  return req.userId;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      psychologistId?: string;
    }
  }
}

/**
 * Hanya untuk akun psikolog. Dipasang SETELAH requireAuth.
 * Mengisi req.psychologistId = id psikolog milik akun ini, supaya setiap query
 * di portal psikolog bisa dibatasi ke sesi miliknya sendiri.
 */
export function requirePsychologist(req: Request, _res: Response, next: NextFunction) {
  const userId = req.userId;
  if (!userId) return next(new HttpError(401, 'Kamu perlu masuk dulu.'));
  db
    .select({ role: users.role, psychologistId: users.psychologistId })
    .from(users)
    .where(eq(users.id, userId))
    .then(([user]) => {
      if (!user || user.role !== 'psikolog' || !user.psychologistId) {
        return next(new HttpError(403, 'Halaman ini khusus untuk akun psikolog.'));
      }
      req.psychologistId = user.psychologistId;
      next();
    }, next);
}

/** Ambil id psikolog dari request yang sudah lewat requirePsychologist. */
export function psychId(req: Request): string {
  if (!req.psychologistId) throw new HttpError(403, 'Halaman ini khusus untuk akun psikolog.');
  return req.psychologistId;
}

/**
 * Hanya untuk akun admin (pemilik/pengembang). Dipasang SETELAH requireAuth.
 * Peran dicek ulang ke database di setiap request, jadi mencabut peran admin langsung berlaku.
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const userId = req.userId;
  if (!userId) return next(new HttpError(401, 'Kamu perlu masuk dulu.'));
  db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .then(([user]) => {
      if (!user || user.role !== 'admin') return next(new HttpError(403, 'Halaman ini khusus untuk admin MindaLega.'));
      next();
    }, next);
}
