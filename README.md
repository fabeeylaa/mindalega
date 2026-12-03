# SehatJiwa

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

## Catatan / batasan

- Pembayaran SehatJiwa Plus masih simulasi (belum ada payment gateway).
- Ruang konsultasi video/chat masih tampilan simulasi, belum ada WebRTC/realtime.
- Konten statis UI (pilihan mood, topik perasaan, pertanyaan skrining, daftar
  rumah sakit darurat) masih di `src/data/seedData.ts`.
- Cek bentrok jadwal dilakukan per user; ketersediaan slot psikolog lintas user
  belum dimodelkan.
