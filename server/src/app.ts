import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'drizzle-orm';
import { env } from './env.js';
import { db } from './db/client.js';
import { requireAdmin, requireAuth, requirePsychologist } from './lib/auth.js';
import { asyncHandler, errorHandler } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { psychologistsRouter } from './routes/psychologists.js';
import { meRouter } from './routes/me.js';
import { moodsRouter } from './routes/moods.js';
import { gardenRouter } from './routes/garden.js';
import { bookingsRouter } from './routes/bookings.js';
import { journalRouter } from './routes/journal.js';
import { screeningRouter } from './routes/screening.js';
import { inboxRouter } from './routes/inbox.js';
import { subscriptionRouter } from './routes/subscription.js';
import { resultsRouter } from './routes/results.js';
import { notificationsRouter } from './routes/notifications.js';
import { psychologistPortalRouter } from './routes/psychologistPortal.js';
import { adminRouter } from './routes/admin.js';
import { paymentsRouter, paymentWebhookRouter } from './routes/payments.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Di Vercel/proxy, IP asli pengguna dibaca dari x-forwarded-for (dipakai rate limit).
  app.set('trust proxy', true);
  app.use((_req, res, next) => {
    // Header keamanan dasar.
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (env.cookieSecure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
  // credentials: true supaya cookie sesi ikut terkirim kalau frontend beda domain (VITE_API_URL).
  app.use(cors({ origin: env.clientOrigin.split(',').map((s) => s.trim()), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  // Data pribadi tidak boleh disimpan cache browser/CDN.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      await db.execute(sql`select 1`);
      res.json({ ok: true, database: 'connected', gemini: Boolean(env.geminiApiKey), realtime: env.realtimeMode });
    }),
  );

  // Publik
  app.use('/api/auth', authRouter);
  app.use('/api/psychologists', psychologistsRouter);
  app.use('/api/payments', paymentWebhookRouter); // webhook Midtrans (dicek lewat signature)

  // Wajib login (JWT)
  app.use('/api/me', requireAuth, meRouter);
  app.use('/api/moods', requireAuth, moodsRouter);
  app.use('/api/garden', requireAuth, gardenRouter);
  app.use('/api/bookings', requireAuth, bookingsRouter);
  app.use('/api/journal', requireAuth, journalRouter);
  app.use('/api/screening', requireAuth, screeningRouter);
  app.use('/api/inbox', requireAuth, inboxRouter);
  app.use('/api/subscription', requireAuth, subscriptionRouter);
  app.use('/api/results', requireAuth, resultsRouter); // hasil konsultasi (pasien)
  app.use('/api/notifications', requireAuth, notificationsRouter);
  app.use('/api/payments', requireAuth, paymentsRouter);
  app.use('/api/psikolog', requireAuth, requirePsychologist, psychologistPortalRouter); // portal psikolog
  app.use('/api/admin', requireAuth, requireAdmin, adminRouter); // portal admin (pemilik)

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
  });

  // Kalau frontend sudah di-build (npm run build di root), server ini sekaligus
  // menyajikannya, jadi untuk deploy cukup satu proses: npm start.
  const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist');
  // (Di Vercel, frontend disajikan langsung oleh CDN Vercel, bukan oleh Express.)
  if (!env.isServerless && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
