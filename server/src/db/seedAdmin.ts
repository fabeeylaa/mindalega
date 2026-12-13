/**
 * Seed AMAN untuk Portal Admin: npm run db:seed:admin
 *
 * Berbeda dengan `npm run db:seed`, skrip ini TIDAK menyentuh akun dan data
 * pengguna yang sudah ada (akun daftar sendiri, jurnal, jadwal, akun demo Dina,
 * dan password psikolog). Yang dilakukan hanya:
 *   1. membuat/memperbarui akun admin,
 *   2. menambah paket kampus contoh dan 2 psikolog yang menunggu verifikasi,
 *   3. menambah 60 pasien contoh ber-email @demo.mindalega.id (bisa dilewati).
 *
 * Lewati pasien contoh:  npm run db:seed:admin -- --tanpa-contoh
 * Hapus pasien contoh:   npm run db:seed:admin -- --hapus-contoh
 */
import { like, sql } from 'drizzle-orm';
import { db, pool } from './client.js';
import { users } from './schema.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, seedAdminDemo } from './adminDemoSeed.js';

const args = process.argv.slice(2);
const removeSamples = args.includes('--hapus-contoh');
const withSamples = !args.includes('--tanpa-contoh') && !removeSamples;

const [{ before }] = await db
  .select({ before: sql<number>`count(*)::int` })
  .from(users)
  .where(sql`${users.email} is null or ${users.email} not like '%@demo.mindalega.id'`);

await db.transaction(async (tx) => {
  await seedAdminDemo(tx, { withSamples });
  if (removeSamples) await tx.delete(users).where(like(users.email, '%@demo.mindalega.id'));
});

const [{ after }] = await db
  .select({ after: sql<number>`count(*)::int` })
  .from(users)
  .where(sql`${users.email} is null or ${users.email} not like '%@demo.mindalega.id'`);

console.log(`✔ Akun admin siap: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD} (buka http://localhost:3000/admin)`);
console.log('✔ Paket kampus contoh dan psikolog yang menunggu verifikasi siap');
console.log(
  removeSamples
    ? '✔ Pasien contoh (@demo.mindalega.id) dihapus'
    : withSamples
      ? '✔ 60 pasien contoh (@demo.mindalega.id) ditambahkan untuk isi dashboard'
      : '✔ Pasien contoh dilewati',
);
console.log(`✔ Akun asli tidak disentuh: ${before} akun sebelum, ${after} akun sesudah (termasuk 1 admin baru kalau belum ada)`);
await pool.end();
