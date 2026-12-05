/**
 * Test mode (sandbox) for the REST write endpoints.
 *
 *   node --test tests/test-mode.test.mjs                     # production
 *   MCP_URL=http://localhost:3100/api/mcp/ node --test tests/test-mode.test.mjs
 *
 * The site origin comes from MCP_URL (or SITE_URL). Every request here runs in
 * test mode, so nothing is recorded and no email is sent. Support is probed
 * first with a read-only GET (the feedback self-doc lists testMode); against a
 * server without test mode every case is skipped, so an older deployment never
 * receives a real submission or signup from this file.
 */

import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const SITE_URL = process.env.SITE_URL || new URL('/', process.env.MCP_URL || 'https://inspectagents.com/api/mcp/').origin;

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const TEST = { 'X-Test-Mode': 'true' };

async function post(path, body, headers = {}) {
  const send = () =>
    fetch(new URL(path, SITE_URL), {
      method: 'POST',
      headers: { ...JSON_HEADERS, ...headers },
      body: JSON.stringify(body),
    });
  let res = await send();
  // The form endpoints share a 2-per-minute limit per IP: wait out a 429 once.
  if (res.status === 429) {
    const wait = Math.min(Number(res.headers.get('retry-after')) || 60, 65);
    await new Promise((r) => setTimeout(r, wait * 1000 + 250));
    res = await send();
  }
  return { res, body: await res.json() };
}

describe('Test mode (sandbox)', () => {
  let supported = false;

  before(async () => {
    const res = await fetch(new URL('/api/agent-feedback/', SITE_URL));
    const doc = res.ok ? await res.json() : {};
    supported = typeof doc.testMode === 'string';
  });

  it('the server documents test mode (otherwise the write cases are skipped)', (t) => {
    if (!supported) t.skip('server has no test mode yet; not sending real submissions');
  });

  it('POST /api/v1/feedback/ with X-Test-Mode returns the normal shape plus test: true', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const { res, body } = await post(
      '/api/v1/feedback/',
      { type: 'incident', message: 'test-mode check, please ignore', source: 'test-mode-test' },
      TEST
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-test-mode'), 'true');
    assert.equal(res.headers.get('api-version'), '1');
    assert.equal(body.success, true);
    assert.equal(body.test, true);
    assert.match(body.id, /^fb_test_/);
    assert.ok(body.message && body.note);
  });

  it('?test=1 on /api/agent-feedback/ turns on test mode too', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const { res, body } = await post('/api/agent-feedback/?test=1', {
      type: 'feedback',
      message: 'test-mode query check, please ignore',
      source: 'test-mode-test',
    });
    assert.equal(res.status, 200);
    assert.equal(body.test, true);
  });

  it('test mode still validates input', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const { res, body } = await post('/api/v1/feedback/', { type: 'nonsense', message: 'x' }, TEST);
    assert.equal(res.status, 400);
    assert.equal(body.code, 'VALIDATION_ERROR');
  });

  it('test mode stores no idempotency entry (same key twice is never a replay)', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const key = `test-mode-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const payload = { type: 'feedback', message: 'test-mode idempotency check', source: 'test-mode-test' };
    const a = await post('/api/v1/feedback/', payload, { ...TEST, 'Idempotency-Key': key });
    const b = await post('/api/v1/feedback/', { ...payload, message: 'a different body' }, { ...TEST, 'Idempotency-Key': key });
    assert.equal(a.res.status, 200);
    // A stored key reused with a different body would answer 422
    assert.equal(b.res.status, 200);
    assert.equal(a.body.id, b.body.id, 'The test id is derived from the key');
    assert.match(a.body.id, /^fb_test_/);
    assert.equal(a.res.headers.get('idempotent-replayed'), 'false');
    assert.equal(b.res.headers.get('idempotent-replayed'), 'false');
  });

  it('POST /api/subscribe/ in test mode creates no contact', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const { res, body } = await post(
      '/api/subscribe/',
      { email: 'agent-test@example.com', source: 'test-mode-test' },
      TEST
    );
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.test, true);
    assert.equal(body.contactId, undefined);
  });

  it('POST /api/contact/ in test mode validates and sends nothing', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const ok = await post(
      '/api/contact/',
      { name: 'Agent Test', email: 'agent-test@example.com', message: 'Test-mode contact check, please ignore.' },
      TEST
    );
    assert.equal(ok.res.status, 200);
    assert.equal(ok.body.test, true);
    assert.equal(ok.body.refNumber, undefined);
    const bad = await post('/api/contact/', { email: 'not-an-email', message: 'Test-mode contact check.' }, TEST);
    assert.equal(bad.res.status, 400);
  });

  it('POST /api/exposure-report/ in test mode scores on the server and sends nothing', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const { res, body } = await post(
      '/api/exposure-report/',
      {
        email: 'agent-test@example.com',
        answers: { actions: 'spend', data: 'secrets', oversight: 'none', context: 'web', learning: 'auto' },
      },
      TEST
    );
    if (res.status === 404) return t.skip('server has no exposure report yet');
    assert.equal(res.status, 200);
    assert.equal(body.test, true);
    assert.equal(body.level, 'critical');
    assert.equal(body.ref, undefined);
    const bad = await post('/api/exposure-report/', { email: 'agent-test@example.com', answers: { actions: 'x' } }, TEST);
    assert.equal(bad.res.status, 400);
  });

  it('POST /api/v1/consultation/ in test mode validates and sends nothing', async (t) => {
    if (!supported) return t.skip('server has no test mode');
    const request = {
      name: 'Agent Test',
      email: 'agent-test@example.com',
      problem: 'Test-mode consultation check, please ignore.',
      agentName: 'test-mode-test',
      userConsent: true,
    };
    const ok = await post('/api/v1/consultation/', request, TEST);
    if (ok.res.status === 404) return t.skip('server has no consultation endpoint yet');
    assert.equal(ok.res.status, 200);
    assert.equal(ok.res.headers.get('x-test-mode'), 'true');
    assert.equal(ok.body.test, true);
    assert.match(ok.body.bookingUrl, /^https:\/\//);
    const noConsent = await post('/api/v1/consultation/', { ...request, userConsent: 'true' }, TEST);
    assert.equal(noConsent.res.status, 400);
    assert.equal(noConsent.body.field, 'userConsent');
  });
});
