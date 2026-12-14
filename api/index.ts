/**
 * Pintu masuk API untuk Vercel (fungsi serverless).
 * Semua permintaan /api/... diarahkan ke sini oleh vercel.json, lalu ditangani aplikasi Express
 * yang sama dengan yang dipakai saat `npm run dev`.
 */
import { createApp } from '../server/src/app.js';

export default createApp();
