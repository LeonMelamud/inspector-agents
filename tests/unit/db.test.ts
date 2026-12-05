import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DbNotConfiguredError, ensureSchema, isDbConfigured, query } from '@/lib/db';
import { TEST_DATABASE_URL, useTestDb, type TestDb } from './helpers/db';

describe('db without configuration', () => {
  it('query throws DbNotConfiguredError when DATABASE_URL is unset', async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      assert.equal(isDbConfigured(), false);
      await assert.rejects(() => query('select 1'), DbNotConfiguredError);
    } finally {
      if (saved !== undefined) process.env.DATABASE_URL = saved;
    }
  });
});

describe('db schema', { skip: !TEST_DATABASE_URL && 'TEST_DATABASE_URL not set' }, () => {
  let db: TestDb;
  before(async () => {
    db = await useTestDb();
  });
  after(async () => {
    await db?.close();
  });

  it('ensureSchema is idempotent and creates every table', async () => {
    await ensureSchema();
    await ensureSchema();
    const rows = await query<{ table_name: string }>(
      `select table_name from information_schema.tables where table_schema = $1 order by table_name`,
      [db.schema],
    );
    assert.deepEqual(
      rows.map((r) => r.table_name),
      ['feed_items', 'feed_sources', 'leads', 'rate_events'],
    );
  });
});
