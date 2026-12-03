function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Environment variable ${name} belum diatur. Lihat .env.example.`);
  }
  return value;
}

const isProduction = process.env.NODE_ENV === 'production';

export const env = {
  isProduction,
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required('DATABASE_URL', 'postgres://sehatjiwa:sehatjiwa@localhost:5432/sehatjiwa'),
  // Di production JWT_SECRET wajib diisi; di development ada nilai default agar gampang dicoba.
  jwtSecret: required('JWT_SECRET', isProduction ? undefined : 'dev-only-ganti-di-production'),
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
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
  mailFrom: process.env.MAIL_FROM || process.env.SMTP_USER || 'SehatJiwa <no-reply@sehatjiwa.local>',
};
