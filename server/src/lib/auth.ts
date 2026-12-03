import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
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
