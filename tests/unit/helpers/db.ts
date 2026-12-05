/**
 * Test database helper. Each test file gets its own Postgres schema, so files can run in
 * parallel against one database. Without TEST_DATABASE_URL the DB tests skip.
 *
 *   createdb inspectagents_test
 *   TEST_DATABASE_URL=postgres://localhost:5432/inspectagents_test npm run test:unit
 */
import { randomBytes } from 'node:crypto';
import { Pool } from 'pg';
import { setPoolForTesting } from '@/lib/db';

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || '';

export interface TestDb {
  pool: Pool;
  schema: string;
  close: () => Promise<void>;
}

/** Create a fresh schema, point the app's pool at it, and return a closer that drops it. */
export async function useTestDb(): Promise<TestDb> {
  const schema = `t_${randomBytes(5).toString('hex')}`;
  const admin = new Pool({ connectionString: TEST_DATABASE_URL, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  await admin.end();
  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 4, options: `-c search_path=${schema}` });
  setPoolForTesting(pool);
  return {
    pool,
    schema,
    close: async () => {
      setPoolForTesting(null);
      await pool.end();
      const cleanup = new Pool({ connectionString: TEST_DATABASE_URL, max: 1 });
      await cleanup.query(`DROP SCHEMA ${schema} CASCADE`);
      await cleanup.end();
    },
  };
}
