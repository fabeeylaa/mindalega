import nodemailer from 'nodemailer';
import { env } from '../env.js';

// Transporter dibuat sekali saja. Kalau SMTP belum diatur, nilainya null.
const transporter = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465, // 465 = SSL, 587 = STARTTLS
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null;

export const mailerConfigured = Boolean(transporter);

/** Kirim email berisi link verifikasi. Tanpa SMTP, link dicetak di console server. */
export async function sendVerificationEmail(to: string, name: string, link: string) {
  if (!transporter) {
    console.log(`\n✉  [SMTP belum diatur] Link verifikasi untuk ${to}:\n   ${link}\n`);
    return;
  }

  await transporter.sendMail({
    from: env.mailFrom,
    to,
    subject: 'Verifikasi email akun MindaLega kamu',
    text: `Hai ${name},\n\nMakasih sudah daftar di MindaLega. Klik link ini untuk verifikasi email kamu (berlaku 24 jam):\n${link}\n\nKalau kamu nggak merasa daftar, abaikan saja email ini.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1F2A27">
        <h2 style="color:#2E7D6E;margin-bottom:4px">MindaLega</h2>
        <p>Hai ${escapeHtml(name)},</p>
        <p>Makasih sudah daftar. Klik tombol di bawah untuk verifikasi email kamu. Link ini berlaku 24 jam.</p>
        <p style="margin:24px 0">
          <a href="${link}" style="background:#2E7D6E;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">
            Verifikasi email
          </a>
        </p>
        <p style="font-size:12px;color:#6F7F7A">Kalau tombolnya nggak bisa diklik, salin link ini ke browser:<br>${link}</p>
        <p style="font-size:12px;color:#6F7F7A">Kalau kamu nggak merasa daftar, abaikan saja email ini.</p>
      </div>`,
  });
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
/**
 * Pemberitahuan bahwa hasil konsultasi sudah keluar.
 * Isi hasilnya sengaja TIDAK ditulis di email (data kesehatan mental bersifat
 * rahasia). Pasien harus masuk ke aplikasi untuk membacanya.
 */
export async function sendResultReadyEmail(to: string, name: string, psychologistName: string, isUpdate: boolean) {
  const link = env.appUrl;
  const subject = isUpdate
    ? `${psychologistName} memperbarui hasil konsultasimu`
    : `Hasil konsultasi dari ${psychologistName} sudah keluar`;
  if (!transporter) {
    console.log(`\n✉  [SMTP belum diatur] Notifikasi untuk ${to}: ${subject}\n`);
    return;
  }
  await transporter.sendMail({
    from: env.mailFrom,
    to,
    subject,
    text: `Hai ${name},\n\n${subject}. Demi privasimu, isinya hanya bisa dibaca di aplikasi MindaLega:\n${link}\n\nBuka menu Hasil Konsultasi setelah masuk.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#16213A">
        <h2 style="color:#2F6BE0;margin-bottom:4px">MindaLega</h2>
        <p>Hai ${escapeHtml(name)},</p>
        <p>${escapeHtml(subject)}. Demi privasimu, isinya hanya bisa dibaca di aplikasi.</p>
        <p style="margin:24px 0">
          <a href="${link}" style="background:#2F6BE0;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">
            Buka Hasil Konsultasi
          </a>
        </p>
      </div>`,
  });
}
