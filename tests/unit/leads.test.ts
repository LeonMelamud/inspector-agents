import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  attachReply,
  generateRef,
  insertLead,
  listLeads,
  listUnforwarded,
  markForwarded,
  markForwardFailed,
} from '@/lib/leads';
import { captureLead } from '@/lib/lead-capture';
import { query } from '@/lib/db';
import { TEST_DATABASE_URL, useTestDb, type TestDb } from './helpers/db';

const ok = async () => ({ ok: true as const });
const down = async () => ({ ok: false as const, error: 'n8n answered 503' });

describe('generateRef', () => {
  it('has the INS-XXXXXX-XXX shape', () => {
    assert.match(generateRef(), /^INS-[0-9A-Z]{6}-[0-9A-Z]{3}$/);
  });
});

describe('captureLead without a database', () => {
  it('forwards through the gateway when only the gateway is available (Review Focus 2)', async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const sent: unknown[] = [];
      const result = await captureLead(
        { source: 'contact', email: 'a@example.com', message: 'hello there friend' },
        { send: async (e) => (sent.push(e), { ok: true }), gatewayConfigured: () => true },
      );
      assert.equal(result.ok, true);
      assert.deepEqual(
        { stored: (result as { stored: boolean }).stored, forwarded: (result as { forwarded: boolean }).forwarded },
        { stored: false, forwarded: true },
      );
      assert.equal(sent.length, 1);
      assert.equal((sent[0] as { type: string }).type, 'lead');
    } finally {
      if (saved !== undefined) process.env.DATABASE_URL = saved;
    }
  });

  it('returns 503 when neither the database nor the gateway is available', async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const result = await captureLead(
        { source: 'contact', email: 'a@example.com' },
        { send: down, gatewayConfigured: () => false },
      );
      assert.deepEqual(result.ok, false);
      assert.equal((result as { status: number }).status, 503);
    } finally {
      if (saved !== undefined) process.env.DATABASE_URL = saved;
    }
  });
});

describe('leads store', { skip: !TEST_DATABASE_URL && 'TEST_DATABASE_URL not set' }, () => {
  let db: TestDb;
  before(async () => {
    db = await useTestDb();
  });
  after(async () => {
    await db?.close();
  });

  it('stores the lead and records the gateway failure (Review Focus 1)', async () => {
    const result = await captureLead(
      { source: 'contact', name: 'Ada', email: 'ada@example.com', message: 'Our agent leaks data' },
      { send: down, gatewayConfigured: () => true },
    );
    assert.equal(result.ok, true);
    const r = result as { ref: string; stored: boolean; forwarded: boolean };
    assert.equal(r.stored, true);
    assert.equal(r.forwarded, false);
    const [row] = await query<{ forward_error: string; forward_attempts: number; forwarded_at: Date | null }>(
      'select forward_error, forward_attempts, forwarded_at from leads where ref = $1',
      [r.ref],
    );
    assert.equal(row.forward_error, 'n8n answered 503');
    assert.equal(row.forward_attempts, 1);
    assert.equal(row.forwarded_at, null);
  });

  it('marks a forwarded lead and lists only unforwarded ones', async () => {
    const a = await insertLead({ source: 'waitlist', email: 'b@example.com' });
    const b = await insertLead({ source: 'waitlist', email: 'c@example.com' });
    await markForwarded(a.id);
    await markForwardFailed(b.id, 'timeout');
    const pending = await listUnforwarded(50);
    const ids = pending.map((l) => l.id);
    assert.ok(ids.includes(b.id));
    assert.ok(!ids.includes(a.id));
  });

  it('keeps retrying a lead however often it failed, until it is older than maxAgeDays', async () => {
    const c = await insertLead({ source: 'waitlist', email: 'd@example.com' });
    for (let i = 0; i < 25; i++) await markForwardFailed(c.id, 'down');
    assert.ok((await listUnforwarded(50)).some((l) => l.id === c.id));
    const later = new Date(Date.now() + 15 * 86_400_000);
    assert.ok(!(await listUnforwarded(50, { maxAgeDays: 14, now: later })).some((l) => l.id === c.id));
  });

  it('lists the leads with the fewest attempts first, so a stuck one cannot starve new ones', async () => {
    const stuck = await insertLead({ source: 'contact', email: 'stuck@example.com' });
    await query("update leads set created_at = now() - interval '2 days' where id = $1", [stuck.id]);
    for (let i = 0; i < 5; i++) await markForwardFailed(stuck.id, 'down');
    const fresh = await insertLead({ source: 'contact', email: 'fresh@example.com' });
    const ids = (await listUnforwarded(50)).map((l) => l.id);
    assert.ok(ids.indexOf(fresh.id) < ids.indexOf(stuck.id));
  });

  it('attaches a reply to the newest lead for that address, case-insensitively', async () => {
    const older = await insertLead({ source: 'contact', email: 'Reply@Example.com', message: 'first' });
    await query("update leads set created_at = now() - interval '1 day' where id = $1", [older.id]);
    const newer = await insertLead({ source: 'contact', email: 'reply@example.com', message: 'second' });
    assert.equal(await attachReply('REPLY@example.com', 'Thanks, let us talk'), 1);
    const rows = await listLeads(100);
    assert.equal(rows.find((l) => l.id === newer.id)?.replySnippet, 'Thanks, let us talk');
    assert.equal(rows.find((l) => l.id === older.id)?.replySnippet, null);
  });

  it('attachReply returns 0 for an unknown address', async () => {
    assert.equal(await attachReply('nobody@example.com', 'x'), 0);
  });
});
