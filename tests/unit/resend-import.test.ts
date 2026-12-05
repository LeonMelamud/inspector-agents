import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { importResendContacts, parseCsv } from '@/lib/resend-import';
import { listUnforwarded } from '@/lib/leads';
import { query } from '@/lib/db';
import { TEST_DATABASE_URL, useTestDb, type TestDb } from './helpers/db';

const CSV = [
  'id,email,first_name,last_name,created_at,unsubscribed',
  '1,Ada@Example.com,Ada,Lovelace,2026-03-01 10:00:00,false',
  '2,"grace@example.com","Grace, Rear Admiral","Hopper",2026-04-01 10:00:00,true',
  '3,not-an-email,X,Y,2026-04-02,false',
  '',
].join('\n');

describe('parseCsv', () => {
  it('reads quoted fields with commas and maps rows by header', () => {
    const rows = parseCsv(CSV);
    assert.equal(rows.length, 3);
    assert.equal(rows[1].first_name, 'Grace, Rear Admiral');
    assert.equal(rows[0].email, 'Ada@Example.com');
  });
  it('handles escaped quotes and CRLF', () => {
    const rows = parseCsv('email,note\r\n"a@b.co","say ""hi"""\r\n');
    assert.deepEqual(rows, [{ email: 'a@b.co', note: 'say "hi"' }]);
  });
  it('returns no rows without an email column', () => {
    assert.deepEqual(parseCsv('name\nAda\n'), []);
  });
});

describe('importResendContacts', { skip: !TEST_DATABASE_URL && 'TEST_DATABASE_URL not set' }, () => {
  let db: TestDb;
  before(async () => {
    db = await useTestDb();
  });
  after(async () => {
    await db?.close();
  });

  it('imports valid contacts as already-forwarded leads and skips repeats', async () => {
    const first = await importResendContacts(parseCsv(CSV));
    assert.deepEqual(first, { imported: 2, skipped: 0, invalid: 1 });
    const again = await importResendContacts(parseCsv(CSV));
    assert.deepEqual(again, { imported: 0, skipped: 2, invalid: 1 });
    const rows = await query<{ email: string; name: string; source: string; forwarded_at: Date | null; payload: { unsubscribed: boolean } }>(
      "select email, name, source, forwarded_at, payload from leads where source = 'resend-import' order by email",
    );
    assert.deepEqual(rows.map((r) => r.email), ['ada@example.com', 'grace@example.com']);
    assert.equal(rows[0].name, 'Ada Lovelace');
    assert.ok(rows.every((r) => r.forwarded_at !== null));
    assert.equal(rows[1].payload.unsubscribed, true);
    assert.equal((await listUnforwarded(50)).length, 0);
  });
});
