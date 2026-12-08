# MindaLega

Aplikasi telemedicine konsultasi psikolog untuk kecemasan (mahasiswa & pekerja muda).
Hasil export Google AI Studio yang sudah dipisah menjadi:

| Bagian    | Teknologi                                              | Folder     |
| --------- | ------------------------------------------------------ | ---------- |
| Frontend  | React 19 + TypeScript + Vite + Tailwind + Three.js     | `src/`     |
| Backend   | Express + TypeScript, REST API, auth JWT                | `server/`  |
| Database  | PostgreSQL 16 + Drizzle ORM (migrasi + seed)            | `server/src/db`, `server/drizzle` |
| AI        | Gemini (Jurnal Mood), dipanggil **hanya dari backend** | `server/src/services/gemini.ts` |

Tampilan tidak berubah dari versi AI Studio. Bedanya, data yang dulu disimpan di
`localStorage` (mood, taman, jadwal, jurnal, skrining, pesan, langganan) sekarang
disimpan di PostgreSQL lewat API.

## Catatan ganti nama ke MindaLega

Nama aplikasi yang tampil sudah diganti dari SehatJiwa menjadi MindaLega. Database,
user database, dan akun demo sengaja tetap memakai nama lama (`sehatjiwa`), jadi
`.env` dan database yang sudah ada tidak perlu diubah.

Foto psikolog hasil AI sudah dihapus. Psikolog tampil dengan avatar inisial dan nama fiktif.
Kalau nanti mau pakai foto, isi kolom `photo` dengan foto berlisensi bebas atau foto psikolog
yang sudah memberi izin.

## Prasyarat

- Node.js **22.9 atau lebih baru**
- PostgreSQL 16, pilih salah satu:
  - **Docker Desktop** (paling gampang, pakai `docker-compose.yml`), atau
  - PostgreSQL yang di-install langsung di laptop.

## Cara menjalankan (development)

```bash
# 1. Install dependency (frontend + backend sekaligus)
npm install

# 2. Buat file .env dari contoh, lalu isi GEMINI_API_KEY (opsional) dan JWT_SECRET
cp .env.example .env        # Windows: copy .env.example .env

# 3. Nyalakan PostgreSQL lewat Docker
npm run db:up               # = docker compose up -d db

# 4. Buat tabel + isi data contoh (6 psikolog + akun demo)
npm run db:setup

# 5. Jalankan frontend + backend bersamaan
npm run dev
```

Buka **http://localhost:3000**. Frontend (Vite, port 3000) meneruskan semua
request `/api/...` ke backend (Express, port 4000).

> Tidak pakai Docker? Buat database dan user sendiri di PostgreSQL, lalu sesuaikan
> `DATABASE_URL` di `.env`. Contoh di psql:
> `CREATE USER sehatjiwa WITH PASSWORD 'sehatjiwa';`
> `CREATE DATABASE sehatjiwa OWNER sehatjiwa;`

### Login

Saat pertama dibuka, aplikasi otomatis membuat **akun tamu** (berisi data contoh
yang sama dengan versi AI Studio) dan menyimpan token JWT di browser, jadi alurnya
sama seperti sebelumnya. Untuk akun tetap ada endpoint `register` dan `login`,
plus akun demo dari seed:

- Email: `dina@sehatjiwa.id`
- Password: `sehatjiwa123`

### Jurnal AI (Gemini)

Isi `GEMINI_API_KEY` di `.env` (ambil di https://aistudio.google.com/apikey).
API key hanya dibaca backend dan tidak pernah sampai ke browser. Kalau model
default di `GEMINI_MODEL` tidak tersedia untuk key kamu, ganti dengan nama model
Gemini lain yang ada di AI Studio. Tanpa API key, aplikasi tetap jalan; hanya
balasan jurnal yang menampilkan pesan "belum terhubung" (catatan user tetap tersimpan).

## Script penting

| Perintah            | Fungsi                                                         |
| ------------------- | -------------------------------------------------------------- |
| `npm run dev`       | Jalankan frontend + backend (hot reload)                       |
| `npm run db:up`     | Nyalakan PostgreSQL di Docker                                  |
| `npm run db:setup`  | Migrasi tabel + seed data contoh (aman dijalankan ulang)       |
| `npm run db:seed`   | Isi ulang psikolog + reset data akun demo                      |
| `npm run build`     | Build frontend (`dist/`) dan backend (`server/dist/`)          |
| `npm start`         | Jalankan hasil build: API + frontend dari satu port (4000)     |
| `npm run lint`      | Cek TypeScript frontend + backend                              |
| `npm test`          | Unit test logika frontend                                      |

Kalau mengubah `server/src/db/schema.ts`, buat file migrasi baru dengan
`npm --prefix server run db:generate`, lalu `npm run db:migrate`.

## Struktur database

`users`, `subscriptions`, `psychologists`, `bookings`, `mood_checkins`,
`garden_elements`, `journal_messages`, `screening_results`, `conversations`,
`conversation_messages`. Definisi lengkap ada di `server/src/db/schema.ts`,
SQL-nya di `server/drizzle/0000_init.sql`.

## Daftar endpoint API

Semua endpoint selain `auth` dan `psychologists` butuh header
`Authorization: Bearer <token>`.

| Method | Endpoint                          | Keterangan                                   |
| ------ | --------------------------------- | -------------------------------------------- |
| GET    | `/api/health`                     | Cek server + koneksi database                |
| POST   | `/api/auth/register`              | Daftar `{ name, email, password }`           |
| POST   | `/api/auth/login`                 | Masuk `{ email, password }`                  |
| POST   | `/api/auth/guest`                 | Buat akun tamu berisi data contoh            |
| GET    | `/api/auth/me`                    | Data user yang sedang login                  |
| GET    | `/api/psychologists`              | Daftar psikolog                              |
| GET    | `/api/psychologists/:id`          | Detail psikolog                              |
| GET    | `/api/me/state`                   | Seluruh state aplikasi user                  |
| PATCH  | `/api/me/settings`                | Onboarding, mode anonim, animasi, pengingat  |
| POST   | `/api/me/reset`                   | Kembalikan data contoh                       |
| GET/POST | `/api/moods`                    | Riwayat / check-in mood harian               |
| GET/POST | `/api/garden`                   | Elemen Taman Tenang                          |
| GET/POST | `/api/bookings`                 | Jadwal / pesan sesi (kirim pesan konfirmasi) |
| PATCH  | `/api/bookings/:id`               | Ubah jadwal, selesai, atau batalkan          |
| GET    | `/api/journal/messages`           | Riwayat jurnal                               |
| POST   | `/api/journal/chat`               | Kirim jurnal → Gemini (kuota gratis 3/hari)  |
| GET/POST | `/api/screening`                | Riwayat / kirim jawaban skrining (7 angka)   |
| GET    | `/api/inbox`                      | Daftar percakapan dengan psikolog            |
| POST   | `/api/inbox/:id/messages`         | Kirim pesan                                  |
| POST   | `/api/inbox/:id/read`             | Tandai sudah dibaca                          |
| POST   | `/api/subscription/trial`         | Mulai uji coba Plus 7 hari                   |
| POST   | `/api/subscription/subscribe`     | Langganan Plus (pembayaran masih simulasi)   |
| POST   | `/api/subscription/downgrade`     | Kembali ke paket gratis                      |

## Hasil konsultasi dari psikolog

Setelah sesi selesai, psikolog mengisi **hasil konsultasi** dan pasien bisa melihatnya.

**Kapan hasil keluar?**
- **Per sesi (realtime):** begitu psikolog menekan "Simpan & kirim ke pasien", hasilnya langsung muncul di aplikasi pasien tanpa refresh (Server-Sent Events), plus notifikasi di lonceng, pesan dari psikolog di menu Pesan, dan email pemberitahuan (kalau SMTP diatur).
- **Rekap 7 hari (mingguan):** dibuat otomatis dari semua hasil di 7 hari terakhir: jumlah sesi, persen latihan yang sudah dikerjakan, tren kemajuan, mood, dan jadwal sesi lanjutan. Setiap 7 hari pasien juga mendapat notifikasi "Rekap mingguan".
- **Ringkasan 30 hari:** sama seperti rekap mingguan, untuk 30 hari terakhir.

**Isi hasil konsultasi:** ringkasan sesi, saran, tugas/latihan (bisa dicentang pasien), tindak lanjut (tidak perlu / 1 minggu / 2 minggu / 1 bulan + catatan), dan skala kemajuan 1-5 (opsional).

**Privasi:** hasil hanya bisa dibaca oleh pasien pemilik sesi dan psikolog yang menangani sesi itu. Server selalu memfilter data berdasarkan akun yang login, jadi akun lain mendapat 404. Email tidak memuat isi hasil, hanya pemberitahuan. Kalau pasien memakai mode anonim, psikolog hanya melihat nama samarannya. Mood 7 hari hanya terlihat oleh psikolog kalau pasien menyalakan "Bagikan ringkasan ke psikolog".

**Akun psikolog demo** (dibuat oleh `npm run db:seed`):

| Email | Password |
| --- | --- |
| raka@psikolog.mindalega.id | psikolog123 |
| nadia@psikolog.mindalega.id | psikolog123 |
| (juga sinta, bagas, tania, dimas) | psikolog123 |

Masuk dengan akun psikolog akan membuka **Portal Psikolog** (bukan aplikasi pasien). Di halaman Masuk ada link "Masuk sebagai psikolog" untuk mengisi akun Raka otomatis.

**Cara mencoba realtime:** buka dua jendela browser (satu jendela biasa, satu jendela Incognito). Jendela 1 masuk sebagai Dina (`dina@sehatjiwa.id` / `sehatjiwa123`), jendela 2 masuk sebagai `nadia@psikolog.mindalega.id`. Di jendela 2 buka tab "Akan datang", klik "Tandai selesai & isi hasil", isi form, lalu kirim. Di jendela 1 notifikasi langsung muncul.

Endpoint baru:

| Method | Endpoint | Untuk |
| --- | --- | --- |
| GET | /api/results | Pasien: semua hasil + rekap 7 & 30 hari |
| POST | /api/results/:id/read | Pasien: tandai sudah dibaca |
| PATCH | /api/results/:id/tasks/:index | Pasien: centang latihan |
| GET | /api/notifications | Daftar notifikasi (sekalian membuat rekap otomatis) |
| GET | /api/notifications/stream | Koneksi realtime (SSE) |
| POST | /api/notifications/read-all | Tandai semua dibaca |
| GET | /api/psikolog/sessions | Psikolog: daftar sesi miliknya |
| PATCH | /api/psikolog/sessions/:bookingId/status | Psikolog: tandai sesi selesai |
| PUT | /api/psikolog/sessions/:bookingId/result | Psikolog: simpan/ubah hasil konsultasi |

## Masalah umum

**Klik link verifikasi email muncul `"API endpoint does not exist."` atau halaman app lain.**
Port 3000 sedang dipakai aplikasi lain, jadi link itu dijawab aplikasi tersebut, bukan MindaLega.
Sekarang link verifikasi langsung menuju backend (`http://localhost:4000/api/auth/verify?...`), jadi
cukup daftar ulang atau klik "Kirim ulang link". Supaya setelah verifikasi kamu kembali ke halaman
MindaLega, tutup aplikasi yang memakai port 3000 sebelum `npm run dev`. Vite sekarang memakai
`strictPort`, jadi kalau port 3000 masih terpakai akan muncul pesan jelas, bukan pindah diam-diam ke 3001.
Kalau memang mau pakai port lain, samakan `APP_URL` dan `CLIENT_ORIGIN` di `.env` dengan alamat frontend.

## Catatan / batasan

- Pembayaran MindaLega Plus masih simulasi (belum ada payment gateway).
- Ruang konsultasi video/chat masih tampilan simulasi, belum ada WebRTC/realtime.
- Konten statis UI (pilihan mood, topik perasaan, pertanyaan skrining, daftar
  rumah sakit darurat) masih di `src/data/seedData.ts`.
- Cek bentrok jadwal dilakukan per user; ketersediaan slot psikolog lintas user
  belum dimodelkan.
