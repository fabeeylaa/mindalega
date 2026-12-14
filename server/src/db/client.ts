import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { env } from '../env.js';
import * as schema from './schema.js';

// Di serverless (Vercel) tiap instance cukup memegang sedikit koneksi supaya database hosted
// (Neon/Supabase) tidak kehabisan slot. Pakai connection string "pooled" dari penyedia database.
export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
  max: env.isServerless ? 3 : 10,
  idleTimeoutMillis: env.isServerless ? 5_000 : 30_000,
});
export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
