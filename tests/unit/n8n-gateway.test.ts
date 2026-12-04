import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { isGatewayConfigured, sendToGateway, GATEWAY_SECRET_HEADER } from '@/lib/n8n-gateway';

type Call = { url: string; init: RequestInit };

function fakeFetch(responses: Array<number | 'hang' | 'throw'>) {
  const calls: Call[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    if (next === 'throw') throw new TypeError('fetch failed');
    if (next === 'hang') {
      return new Promise((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
      });
    }
    return new Response('{}', { status: next });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const EVENT = { type: 'email' as const, to: 'visitor@example.com', subject: 'Hi', html: '<p>Hi</p>' };

describe('n8n gateway', () => {
  beforeEach(() => {
    process.env.N8N_WEBHOOK_URL = 'https://n8n.example.test/webhook/x';
    process.env.N8N_WEBHOOK_SECRET = 'test-secret';
  });
  afterEach(() => {
    delete process.env.N8N_WEBHOOK_URL;
    delete process.env.N8N_WEBHOOK_SECRET;
  });

  it('posts JSON with the secret header and a timestamp', async () => {
    const { impl, calls } = fakeFetch([200]);
    const result = await sendToGateway(EVENT, { fetchImpl: impl });
    assert.deepEqual(result, { ok: true });
    assert.equal(calls.length, 1);
    const headers = new Headers(calls[0].init.headers);
    assert.equal(headers.get(GATEWAY_SECRET_HEADER), 'test-secret');
    assert.equal(headers.get('content-type'), 'application/json');
    const body = JSON.parse(String(calls[0].init.body));
    assert.equal(body.type, 'email');
    assert.equal(body.to, 'visitor@example.com');
    assert.match(body.at, /^\d{4}-\d{2}-\d{2}T/);
  });

  it('retries once on a 5xx and succeeds', async () => {
    const { impl, calls } = fakeFetch([502, 200]);
    assert.deepEqual(await sendToGateway(EVENT, { fetchImpl: impl }), { ok: true });
    assert.equal(calls.length, 2);
  });

  it('retries once on a network error', async () => {
    const { impl, calls } = fakeFetch(['throw', 200]);
    assert.deepEqual(await sendToGateway(EVENT, { fetchImpl: impl }), { ok: true });
    assert.equal(calls.length, 2);
  });

  it('does not retry a 4xx (wrong secret) and reports it', async () => {
    const { impl, calls } = fakeFetch([401]);
    const result = await sendToGateway(EVENT, { fetchImpl: impl });
    assert.equal(result.ok, false);
    assert.match((result as { error: string }).error, /401/);
    assert.equal(calls.length, 1);
  });

  it('gives up after one retry when the webhook hangs on a lead', async () => {
    const { impl, calls } = fakeFetch(['hang']);
    const lead = { type: 'lead' as const, lead: { ref: 'INS-AAAAAA-AAA', source: 'contact', email: 'a@example.com', createdAt: '2026-12-04T00:00:00Z' } };
    const result = await sendToGateway(lead, { fetchImpl: impl, timeoutMs: 20 });
    assert.equal(result.ok, false);
    assert.match((result as { error: string }).error, /timeout/);
    assert.equal(calls.length, 2);
  });

  it('never retries a visitor email after a timeout: n8n may still be sending it', async () => {
    const { impl, calls } = fakeFetch(['hang']);
    const email = { type: 'email' as const, to: 'v@example.com', subject: 's', html: '<p>h</p>' };
    const result = await sendToGateway(email, { fetchImpl: impl, timeoutMs: 20 });
    assert.equal(result.ok, false);
    assert.equal(calls.length, 1);
  });

  it('still retries a visitor email after a 5xx (Gmail did not send)', async () => {
    const { impl, calls } = fakeFetch([503, 200]);
    const email = { type: 'email' as const, to: 'v@example.com', subject: 's', html: '<p>h</p>' };
    assert.equal((await sendToGateway(email, { fetchImpl: impl })).ok, true);
    assert.equal(calls.length, 2);
  });

  it('never calls fetch when unconfigured', async () => {
    delete process.env.N8N_WEBHOOK_SECRET;
    assert.equal(isGatewayConfigured(), false);
    const { impl, calls } = fakeFetch([200]);
    assert.deepEqual(await sendToGateway(EVENT, { fetchImpl: impl }), { ok: false, error: 'not configured' });
    assert.equal(calls.length, 0);
  });
});
