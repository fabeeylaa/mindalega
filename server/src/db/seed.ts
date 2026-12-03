import bcrypt from 'bcryptjs';
import { eq, sql } from 'drizzle-orm';
import { db, pool } from './client.js';
import { psychologists, users } from './schema.js';
import { PSYCHOLOGIST_SEED } from './psychologistSeed.js';
import { clearUserData, seedDemoDataForUser } from './demoData.js';

export const DEMO_EMAIL = 'dina@sehatjiwa.id';
export const DEMO_PASSWORD = 'sehatjiwa123';

await db.transaction(async (tx) => {
  // 1. Psikolog (upsert supaya aman dijalankan berulang kali)
  for (const [index, p] of PSYCHOLOGIST_SEED.entries()) {
    const row = { ...p, sortOrder: index };
    await tx
      .insert(psychologists)
      .values(row)
      .onConflictDoUpdate({ target: psychologists.id, set: row });
  }

  // 2. Akun demo "Dina" + data contohnya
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
});

const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(psychologists);
console.log(`✔ Seed selesai: ${count} psikolog, akun demo ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
await pool.end();
