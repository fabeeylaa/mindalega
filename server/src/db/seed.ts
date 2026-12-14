import bcrypt from 'bcryptjs';
import { and, eq, sql } from 'drizzle-orm';
import { db, pool } from './client.js';
import { bookings, psychologists, users } from './schema.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, seedAdminDemo } from './adminDemoSeed.js';
import { PSYCHOLOGIST_SEED } from './psychologistSeed.js';
import { clearUserData, seedDemoDataForUser } from './demoData.js';

export const DEMO_EMAIL = 'dina@sehatjiwa.id';
export const DEMO_PASSWORD = 'sehatjiwa123';
// Akun psikolog demo: <id>@psikolog.mindalega.id, contoh raka@psikolog.mindalega.id
// Untuk deploy publik, isi SEED_PSYCHOLOGIST_PASSWORD di env sebelum seed.
export const PSYCHOLOGIST_PASSWORD = process.env.SEED_PSYCHOLOGIST_PASSWORD || 'psikolog123';

await db.transaction(async (tx) => {
  // 1. Psikolog (upsert supaya aman dijalankan berulang kali)
  for (const [index, p] of PSYCHOLOGIST_SEED.entries()) {
    const row = { ...p, sortOrder: index };
    await tx
      .insert(psychologists)
      .values(row)
      .onConflictDoUpdate({ target: psychologists.id, set: row });
  }

  // 2. Satu akun login untuk tiap psikolog (peran 'psikolog'), dipakai di Portal Psikolog.
  const psychHash = await bcrypt.hash(PSYCHOLOGIST_PASSWORD, 10);
  for (const p of PSYCHOLOGIST_SEED) {
    const email = `${p.id}@psikolog.mindalega.id`;
    const values = {
      email,
      passwordHash: psychHash,
      name: p.name,
      role: 'psikolog' as const,
      psychologistId: p.id,
      onboardingDone: true,
      emailVerifiedAt: new Date(),
    };
    await tx.insert(users).values(values).onConflictDoUpdate({ target: users.email, set: values });
  }

  // 2b. Akun admin, paket kampus, dan data contoh untuk Portal Admin
  const { campusIds } = await seedAdminDemo(tx);

  // 3. Akun demo "Dina" + data contohnya
  let [demo] = await tx.select().from(users).where(eq(users.email, DEMO_EMAIL));
  if (!demo) {
    [demo] = await tx
      .insert(users)
      .values({
        email: DEMO_EMAIL,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
        name: 'Dina',
        onboardingDone: true,
        emailVerifiedAt: new Date(),
      })
      .returning();
  }
  await clearUserData(tx, demo.id);
  await seedDemoDataForUser(tx, demo.id, demo.name);
  // Dina mahasiswa Universitas Indonesia: sesi dengan Sinta memakai kuota kampus.
  await tx.update(users).set({ campusId: campusIds[0] }).where(eq(users.id, demo.id));
  await tx
    .update(bookings)
    .set({ campusId: campusIds[0] })
    .where(and(eq(bookings.userId, demo.id), eq(bookings.psychologistId, 'sinta')));
});

const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(psychologists);
console.log(`✔ Seed selesai: ${count} psikolog, akun demo ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
console.log(`✔ Akun admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD} (buka http://localhost:3000/admin)`);
console.log(`✔ Akun psikolog: raka@psikolog.mindalega.id / ${PSYCHOLOGIST_PASSWORD} (ganti "raka" dengan nadia, sinta, bagas, tania, dimas)`);
await pool.end();
