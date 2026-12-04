import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { checkDurableLimit } from '@/lib/durable-ratelimit';
import { TEST_DATABASE_URL, useTestDb, type TestDb } from './helpers/db';

describe('durable rate limit', { skip: !TEST_DATABASE_URL && 'TEST_DATABASE_URL not set' }, () => {
  let db: TestDb;
  before(async () => {
    db = await useTestDb();
  });
  after(async () => {
    await db?.close();
  });

  it('allows the limit, then blocks with a retryAfter', async () => {
    const now = new Date('2026-12-04T10:00:00Z');
    for (let i = 0; i < 3; i++) {
      assert.equal((await checkDurableLimit('lead:email:x@example.com', 3, 86_400, now)).success, true);
    }
    const blocked = await checkDurableLimit('lead:email:x@example.com', 3, 86_400, now);
    assert.equal(blocked.success, false);
    assert.ok(blocked.retryAfter > 0 && blocked.retryAfter <= 86_400);
  });

  it('keeps keys separate', async () => {
    const now = new Date('2026-12-04T10:00:00Z');
    assert.equal((await checkDurableLimit('lead:email:other@example.com', 3, 86_400, now)).success, true);
  });

  it('ignores events older than the window', async () => {
    const day1 = new Date('2026-12-01T10:00:00Z');
    for (let i = 0; i < 2; i++) await checkDurableLimit('lead:ip:1.2.3.4', 2, 3_600, day1);
    assert.equal((await checkDurableLimit('lead:ip:1.2.3.4', 2, 3_600, day1)).success, false);
    const later = new Date('2026-12-01T11:00:01Z');
    assert.equal((await checkDurableLimit('lead:ip:1.2.3.4', 2, 3_600, later)).success, true);
  });
});

describe('durable rate limit without a database', () => {
  it('falls back to the in-memory limiter', async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      assert.equal((await checkDurableLimit('mem:key', 1, 60)).success, true);
      assert.equal((await checkDurableLimit('mem:key', 1, 60)).success, false);
    } finally {
      if (saved !== undefined) process.env.DATABASE_URL = saved;
    }
  });
});
