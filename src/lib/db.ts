/**
 * Postgres access (Neon in production, local Postgres in tests) through node-postgres.
 *
 * - The site builds and serves pages without DATABASE_URL: isDbConfigured() is false and
 *   query() throws DbNotConfiguredError, which callers treat as "no store".
 * - The schema is applied lazily (SCHEMA_SQL, idempotent) before the first query of a process.
 * - On Vercel Fluid compute, attachDatabasePool closes idle clients before an instance suspends.
 */
import { Pool, type QueryResultRow } from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import { SCHEMA_SQL } from '@/lib/db-schema';

export class DbNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL is not set');
    this.name = 'DbNotConfiguredError';
  }
}

let pool: Pool | null = null;
let testPool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function isDbConfigured(): boolean {
  return testPool !== null || Boolean(process.env.DATABASE_URL);
}

export function getPool(): Pool {
  if (testPool) return testPool;
  const url = process.env.DATABASE_URL;
  if (!url) throw new DbNotConfiguredError();
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    // A dropped idle connection must not crash the process.
    pool.on('error', (err) => console.error('[db] idle client error:', err.message));
    attachDatabasePool(pool);
  }
  return pool;
}

/** Point the module at a test pool (null restores the normal pool). Tests only. */
export function setPoolForTesting(p: Pool | null): void {
  testPool = p;
  schemaReady = null;
}

/** Apply SCHEMA_SQL once per process; a failure is retried on the next call. */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    const p = getPool();
    schemaReady = p
      .query(SCHEMA_SQL)
      .then(() => undefined)
      .catch((err) => {
        schemaReady = null;
        throw err;
      });
  }
  return schemaReady;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (!isDbConfigured()) throw new DbNotConfiguredError();
  await ensureSchema();
  const result = await getPool().query<T>(sql, params);
  return result.rows;
}
