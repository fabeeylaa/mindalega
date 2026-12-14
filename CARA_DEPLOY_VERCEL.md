# Cara deploy MindaLega: frontend di Vercel, backend di Render

Pembagiannya:
- **Vercel** menyajikan tampilan web (folder `client`).
- **Render** menjalankan API Express (folder `server`).
- **Neon** jadi database PostgreSQL online.

Browser hanya bicara ke alamat Vercel. Semua permintaan `/api/...` diteruskan Vercel ke Render
(diatur di `vercel.json`), jadi cookie login tetap aman (httpOnly, Secure, SameSite=Lax) dan tidak
perlu setting CORS yang ribet.

> Render paket gratis "tidur" kalau 15 menit tidak ada yang buka. Akses pertama setelah tidur
> bisa butuh sekitar 1 menit. Kalau halaman sempat error, tunggu sebentar lalu refresh.
> Sebelum presentasi, buka dulu `https://NAMA-BACKEND.onrender.com/api/health` supaya server bangun.

## 1. Siapkan database online (Neon)
**Neon (disarankan, gratis):** buat project di https://neon.tech, region Singapore.
Salin dua connection string:
- **Pooled** (host ada `-pooler`) untuk Render
- **Direct** (tanpa `-pooler`) untuk migrate/seed dari laptop

**Supabase:** Project Settings > Database > Connection string. Pakai *Transaction pooler* (port 6543)
untuk Render dan *Direct/Session* (port 5432) untuk migrate.

## 2. Isi data awal ke database online (dari laptop, PowerShell)
```powershell
cd D:\mindalega
$env:DATABASE_URL="postgresql://USER:PASS@HOST/neondb?sslmode=require"   # connection string DIRECT
$env:SEED_ADMIN_PASSWORD="ganti-password-admin-yang-kuat-123"
$env:SEED_PSYCHOLOGIST_PASSWORD="ganti-password-psikolog-yang-kuat-123"
npm run db:migrate
npm run db:seed          # HANYA untuk database baru yang masih kosong
Remove-Item Env:DATABASE_URL, Env:SEED_ADMIN_PASSWORD, Env:SEED_PSYCHOLOGIST_PASSWORD
```
`db:seed` membuat 6 psikolog + akunnya, akun admin, akun demo Dina, dan data contoh dashboard.
Kalau database online sudah berisi pengguna asli, jangan pakai `db:seed`; cukup `npm run db:migrate`
lalu `npm run db:seed:admin -- --tanpa-contoh`.

Mau tanpa 60 pasien contoh di dashboard admin? Setelah seed jalankan `npm run db:seed:admin -- --hapus-contoh`.

## 3. Push ke GitHub
Push folder `D:\mindalega` ke repo GitHub (file `.env` sudah diabaikan `.gitignore`, jangan di-upload).

## 4. Deploy backend di Render
1. Daftar/masuk di https://render.com pakai akun GitHub.
2. **New > Blueprint**, pilih repo MindaLega. Render membaca `render.yaml` dan menyiapkan
   service `mindalega-api` (Node, region Singapore, paket Free). Klik **Apply**.
   (Kalau mau manual: **New > Web Service**, Root Directory `server`,
   Build Command `npm install --include=dev && npm run build`,
   Start Command `node dist/db/migrate.js && node dist/index.js`, Health Check Path `/api/health`.)
3. Render akan minta isi Environment Variables yang kosong:

| Nama | Isi |
|---|---|
| `DATABASE_URL` | connection string **pooled** dari Neon |
| `CLIENT_ORIGIN` | alamat Vercel nanti, mis. `https://mindalega.vercel.app` (bisa diisi setelah langkah 5) |
| `GEMINI_API_KEY` | API key Gemini (untuk Jurnal AI) |

   `JWT_SECRET` dibuat acak otomatis oleh Render. `NODE_ENV=production`, `REALTIME_MODE=poll`,
   dan `APP_TIMEZONE=Asia/Jakarta` sudah terisi dari `render.yaml`.
   Kalau bikin manual (bukan Blueprint), tambahkan sendiri semuanya.
4. Tunggu sampai status **Live**. Catat alamatnya, mis. `https://mindalega-api.onrender.com`.
   Buka `https://mindalega-api.onrender.com/api/health`, harus muncul `"database":"connected"`.
   Migrasi database jalan otomatis tiap kali Render deploy.

## 5. Deploy frontend di Vercel
1. Buka `vercel.json`, ganti `GANTI-NAMA-BACKEND` dengan nama service Render-mu
   (mis. `https://mindalega-api.onrender.com/api/:path*`). Commit dan push.
2. Di https://vercel.com: **Add New > Project**, pilih repo yang sama. Framework Preset: **Other**.
   Build/Install/Output sudah diatur `vercel.json`, jangan diubah. Folder `server` dan `api` diabaikan
   lewat `.vercelignore`, jadi Vercel cuma build tampilan.
3. Environment Variables di Vercel cukup satu (opsional):
   `VITE_DEMO_MODE` = `true` kalau mau tombol "Pakai akun demo" muncul (enak untuk presentasi).
4. Klik **Deploy**. Setelah jadi, buka `https://nama-project.vercel.app/api/health`.
   Kalau muncul JSON yang sama seperti di Render, berarti Vercel sudah tersambung ke backend.
5. Kembali ke Render, isi `CLIENT_ORIGIN` dengan alamat Vercel tadi (tanpa `/` di belakang).
6. Admin: `https://nama-project.vercel.app/admin`, login `admin@mindalega.id` dengan `SEED_ADMIN_PASSWORD`.

Pembayaran otomatis memakai **mode simulasi** (pilih metode, QR/VA contoh, tombol "Saya sudah bayar"),
tidak ada uang yang ditarik. Itu sudah cukup untuk demo tugas.

## 6. (Opsional) Midtrans sungguhan
Pembayaran dipakai untuk **sesi konsultasi berbayar** dan **langganan Plus Rp29.000/bulan**.
Mahasiswa kampus mitra tetap memakai kuota sesi gratis dulu; baru setelah kuota habis sesi jadi berbayar.
Jadwal konsultasi baru dibuat (dan Plus baru aktif) **setelah pembayaran berhasil**.

Tanpa kunci Midtrans, aplikasi memakai **mode simulasi**: muncul tombol "Bayar (simulasi)" untuk demo.

**Daftar akun sandbox (gratis, uang tidak sungguhan):**
1. Daftar di https://dashboard.midtrans.com (pilih Sign up), verifikasi email, lalu masuk.
2. Di pojok kiri atas pilih environment **Sandbox**.
3. Buka **Settings > Access Keys**, salin **Server Key** (awalan `SB-Mid-server-`) dan **Client Key** (`SB-Mid-client-`).
4. Isi Environment Variables di **Render**:

| Nama | Isi |
|---|---|
| `MIDTRANS_SERVER_KEY` | Server Key. **Rahasia**, jangan pernah dibagikan atau ditaruh di kode |
| `MIDTRANS_CLIENT_KEY` | Client Key |
| `MIDTRANS_IS_PRODUCTION` | `false` (sandbox) |

5. Pasang webhook: **Settings > Payment > Notification URL** isi
   `https://NAMA-BACKEND.onrender.com/api/payments/midtrans/notification`, lalu Save.
   Notifikasi dicek signature-nya (SHA512 + Server Key), jadi permintaan palsu ditolak.
6. Render otomatis redeploy setelah env diubah. Coba bayar sesi, pilih QRIS atau Virtual Account, lalu "bayar" lewat simulator sandbox:
   https://simulator.sandbox.midtrans.com

Status transaksi: **Menunggu** (belum dibayar, maks. 24 jam), **Berhasil**, **Gagal**, **Kedaluwarsa**, **Refund**.
Riwayat ada di Profil > Riwayat pembayaran (transaksi menunggu bisa dilanjutkan dari sana),
dan semua transaksi tampil di Portal Admin > Pendapatan & Plus.

Saat dicoba di laptop (`npm run dev`), webhook tidak bisa menjangkau localhost. Tidak masalah:
setelah popup ditutup, aplikasi menanyakan status langsung ke Midtrans.

**Pindah ke production (uang sungguhan):** ajukan aktivasi di dashboard Midtrans (perlu data usaha),
setelah disetujui ganti kunci ke versi production, set `MIDTRANS_IS_PRODUCTION=true`,
`PAYMENT_SIMULATION=false`, dan pasang Notification URL yang sama di environment Production.

## Kalau ada masalah
- **Halaman lama sekali / error saat pertama dibuka**: Render sedang bangun dari tidur. Tunggu 1 menit, refresh.
- **`/api/health` di Vercel 404**: alamat Render di `vercel.json` belum diganti atau salah ketik. Perbaiki, push lagi.
- **`/api/health` di Render error**: cek `DATABASE_URL` (ada `sslmode=require`), lalu **Manual Deploy** di Render.
- **Deploy Render gagal "JWT_SECRET belum diatur"**: tambahkan `JWT_SECRET` (string acak panjang) di Environment.
- **Login terus balik ke halaman masuk**: buka lewat alamat Vercel `https://...` (jangan lewat alamat Render langsung).
- **Ganti env var di Vercel tidak berpengaruh**: klik Redeploy. Di Render, perubahan env otomatis redeploy.
