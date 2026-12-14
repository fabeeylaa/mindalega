function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Environment variable ${name} belum diatur. Lihat .env.example.`);
  }
  return value;
}

/** Model default: yang cepat & murah dulu (Flash-Lite), lalu Flash. */
export const DEFAULT_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash'];

function parseModelList(): string[] {
  const split = (v?: string) =>
    (v ?? '')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
  const fromList = split(process.env.GEMINI_MODELS);
  const legacy = [...split(process.env.GEMINI_MODEL), ...split(process.env.GEMINI_FALLBACK_MODEL)];
  const list = fromList.length > 0 ? [...legacy, ...fromList] : [...legacy, ...DEFAULT_GEMINI_MODELS];
  return [...new Set(list)];
}

const isProduction = process.env.NODE_ENV === 'production';
/** true saat berjalan di Vercel (fungsi serverless). */
const isServerless = Boolean(process.env.VERCEL);

export const env = {
  isProduction,
  isServerless,
  port: Number(process.env.PORT ?? 4000),
  // Di Vercel/production wajib diisi (mis. connection string Neon atau Supabase).
  databaseUrl: required(
    'DATABASE_URL',
    isProduction || isServerless ? undefined : 'postgres://sehatjiwa:sehatjiwa@localhost:5432/sehatjiwa',
  ),
  // Realtime: 'sse' (satu server, mis. laptop/VPS) atau 'poll' (serverless seperti Vercel).
  realtimeMode: (process.env.REALTIME_MODE === 'poll' || process.env.REALTIME_MODE === 'sse'
    ? process.env.REALTIME_MODE
    : isServerless
      ? 'poll'
      : 'sse') as 'sse' | 'poll',
  // Cookie sesi (httpOnly). Secure otomatis aktif di production/Vercel (HTTPS).
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProduction || isServerless,
  // Di production JWT_SECRET wajib diisi; di development ada nilai default agar gampang dicoba.
  jwtSecret: required('JWT_SECRET', isProduction ? undefined : 'dev-only-ganti-di-production'),
  geminiApiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
  // Daftar model Jurnal Mood, dicoba berurutan. Kalau satu model lambat/penuh (timeout, 429, 503),
  // server otomatis pindah ke model berikutnya dan mengistirahatkan model yang penuh sebentar.
  // Atur lewat GEMINI_MODELS="model1,model2,model3". GEMINI_MODEL lama tetap didukung (jadi yang pertama).
  geminiModels: parseModelList(),
  // Batas tunggu satu model (milidetik) dan batas total semua percobaan.
  geminiTimeoutMs: Math.max(5000, Number(process.env.GEMINI_TIMEOUT_MS) || 20000),
  // Di Vercel default 45 detik supaya masih di bawah batas durasi fungsi (60 detik di vercel.json).
  geminiTotalTimeoutMs: Math.max(10000, Number(process.env.GEMINI_TOTAL_TIMEOUT_MS) || (isServerless ? 45000 : 60000)),
  // Lama model yang sedang penuh dilewati dulu (milidetik).
  geminiCooldownMs: Math.max(0, Number(process.env.GEMINI_COOLDOWN_MS) || 120000),
  // Payment gateway Midtrans (Snap). Kosongkan kunci = mode simulasi untuk demo.
  midtrans: {
    serverKey: (process.env.MIDTRANS_SERVER_KEY ?? '').trim(),
    clientKey: (process.env.MIDTRANS_CLIENT_KEY ?? '').trim(),
    // false = sandbox (uji coba, uang tidak sungguhan). true hanya setelah akun Midtrans production disetujui.
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
  },
  // Tombol "bayar simulasi" hanya aktif kalau kunci Midtrans kosong. Bisa dimatikan paksa dengan PAYMENT_SIMULATION=false.
  paymentSimulation: process.env.PAYMENT_SIMULATION !== 'false',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:3000',
  timezone: process.env.APP_TIMEZONE ?? 'Asia/Jakarta',
  // Alamat frontend, dipakai untuk membuat link verifikasi di email.
  appUrl: (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  // SMTP untuk kirim email verifikasi. Kalau SMTP_HOST kosong, link verifikasi
  // cukup dicetak di console server (praktis untuk tes lokal).
  smtp: {
    host: process.env.SMTP_HOST ?? '',
    port: Number(process.env.SMTP_PORT ?? 465),
    user: process.env.SMTP_USER ?? '',
    pass: process.env.SMTP_PASS ?? '',
  },
  mailFrom: process.env.MAIL_FROM || process.env.SMTP_USER || 'MindaLega <no-reply@mindalega.local>',
};
