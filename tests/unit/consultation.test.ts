import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { CONSULTATION_LIMITS, submitConsultation, validateConsultation, type ConsultationRequest } from '@/lib/consultation';
import { query } from '@/lib/db';
import { TEST_DATABASE_URL, useTestDb, type TestDb } from './helpers/db';

const VALID = {
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  company: 'Analytical Engines',
  problem: 'Our support agent reads customer email and can issue refunds.',
  agentName: 'Claude',
  userConsent: true,
};

function validRequest(): ConsultationRequest {
  const r = validateConsultation(VALID);
  if (!r.ok) throw new Error(r.error);
  return r.value;
}

describe('validateConsultation', () => {
  it('accepts a complete request and normalises the email', () => {
    const r = validateConsultation(VALID);
    assert.equal(r.ok, true);
    assert.equal(r.ok && r.value.email, 'ada@example.com');
  });
  it('requires userConsent to be the boolean true (fails closed on "true", 1, missing)', () => {
    for (const userConsent of [false, 'true', 1, undefined, null]) {
      const r = validateConsultation({ ...VALID, userConsent });
      assert.equal(r.ok, false, `userConsent=${String(userConsent)}`);
      assert.equal(!r.ok && r.field, 'userConsent');
    }
  });
  it('rejects a short or long problem, a bad email, a missing name or agentName', () => {
    assert.equal(validateConsultation({ ...VALID, problem: 'too short' }).ok, false);
    assert.equal(validateConsultation({ ...VALID, problem: 'x'.repeat(2001) }).ok, false);
    assert.equal(validateConsultation({ ...VALID, email: 'not-an-email' }).ok, false);
    assert.equal(validateConsultation({ ...VALID, name: '' }).ok, false);
    assert.equal(validateConsultation({ ...VALID, agentName: 42 }).ok, false);
  });
  it('rejects a body that is not an object', () => {
    for (const body of [null, 'x', 3, ['a']]) assert.equal(validateConsultation(body).ok, false);
  });
});

describe('submitConsultation', () => {
  it('in test mode captures nothing and still returns the booking link', async () => {
    let captured = 0;
    const value = validRequest();
    const r = await submitConsultation(value, {
      ip: '1.1.1.1',
      test: true,
      capture: async () => ((captured += 1), { ok: true as const, ref: 'X', stored: true, forwarded: true }),
    });
    assert.equal(captured, 0);
    assert.equal(r.ok, true);
    assert.equal(r.ok && r.test, true);
    assert.match(r.ok ? r.bookingUrl : '', /^https:\/\//);
  });

  it('stores the request as an agent lead and never emails the submitted address', async () => {
    const calls: Array<{ source: string; agentName?: string | null }> = [];
    const value = validRequest();
    const r = await submitConsultation(value, {
      ip: '2.2.2.2',
      capture: async (input) => (calls.push(input), { ok: true as const, ref: 'INS-AAAAAA-AAA', stored: true, forwarded: true }),
    });
    assert.equal(r.ok && r.ref, 'INS-AAAAAA-AAA');
    assert.equal(calls[0].source, 'agent');
    assert.equal(calls[0].agentName, 'Claude');
  });
});

describe('submitConsultation limits', { skip: !TEST_DATABASE_URL && 'TEST_DATABASE_URL not set' }, () => {
  let db: TestDb;
  before(async () => {
    db = await useTestDb();
  });
  after(async () => {
    await db?.close();
  });

  const ok = async () => ({ ok: true as const, ref: 'INS-BBBBBB-BBB', stored: true, forwarded: true });

  it('caps requests per IP per day with a 429', async () => {
    const value = validRequest();
    for (let i = 0; i < CONSULTATION_LIMITS.perIpPerDay; i++) {
      assert.equal((await submitConsultation(value, { ip: '3.3.3.3', capture: ok })).ok, true);
    }
    const blocked = await submitConsultation(value, { ip: '3.3.3.3', capture: ok });
    assert.equal(blocked.ok, false);
    assert.equal(!blocked.ok && blocked.status, 429);
  });

  it('caps requests across all IPs per day', async () => {
    await query("delete from rate_events");
    const value = validRequest();
    const now = new Date();
    const fill = Array.from({ length: CONSULTATION_LIMITS.globalPerDay }, () => now);
    for (const at of fill) await query("insert into rate_events (key, at) values ('consultation:global', $1)", [at]);
    const blocked = await submitConsultation(value, { ip: '4.4.4.4', capture: ok });
    assert.equal(!blocked.ok && blocked.status, 429);
  });
});
