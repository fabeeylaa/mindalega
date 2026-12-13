# Seed aman MindaLega (tanpa menghapus data)

## Jawaban singkat
`npm run db:seed` TIDAK menghapus akun yang kamu daftarkan sendiri atau data mereka.
Yang di-reset oleh `db:seed` hanya:
- akun demo **Dina** (dina@sehatjiwa.id): jurnal, mood, jadwal, skrining, dll dikembalikan ke data contoh
- **6 profil psikolog bawaan** dan password login mereka (kembali ke `psikolog123`)
- pasien contoh ber-email `@demo.mindalega.id`

`npm run db:migrate` tidak menghapus apa pun, hanya menambah tabel/kolom baru.

Mulai sekarang pakai **`npm run db:seed:admin`**. Perintah ini tidak menyentuh akun lama,
data Dina, maupun password psikolog.

## Langkah pasang
1. Extract Here zip ini di dalam folder `D:\mindalega` (timpa file lama).
2. Pastikan container Docker `sehatjiwa-db` jalan, lalu **backup dulu**:
   ```
   npm run db:backup
   ```
   Hasilnya file `backup_mindalega.sql` di folder `D:\mindalega`.
3. Migrasi (kalau belum):
   ```
   npm run db:migrate
   ```
4. Isi data admin + contoh dengan aman:
   ```
   npm run db:seed:admin
   ```
   Pilihan:
   - `npm run db:seed:admin -- --tanpa-contoh` : hanya akun admin, paket kampus, psikolog menunggu verifikasi (tanpa 60 pasien contoh)
   - `npm run db:seed:admin -- --hapus-contoh` : hapus lagi pasien contoh `@demo.mindalega.id`
5. `npm run dev`, lalu buka http://localhost:3000/admin
   Login admin: `admin@mindalega.id` / `admin12345`

Di akhir, skrip menampilkan jumlah akun sebelum dan sesudah supaya kamu bisa cek tidak ada yang hilang.

## Kalau mau mengembalikan backup
```
docker cp backup_mindalega.sql sehatjiwa-db:/tmp/backup_mindalega.sql
docker exec sehatjiwa-db psql -U sehatjiwa -d sehatjiwa -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
docker exec sehatjiwa-db psql -U sehatjiwa -d sehatjiwa -f /tmp/backup_mindalega.sql
```
(Perintah kedua mengosongkan database dulu supaya restore bersih. Jalankan hanya kalau memang mau kembali ke backup.)
