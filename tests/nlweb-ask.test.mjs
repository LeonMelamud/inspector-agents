// NLWeb v0.55 /ask: SITE_URL=http://localhost:3102 node --test tests/nlweb-ask.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

const SITE = process.env.SITE_URL || 'https://inspectagents.com';

async function ask(body, headers = {}) {
  return fetch(`${SITE}/ask`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

test('POST /ask answers at the bare path with ranked schema.org results', async () => {
  const res = await ask({ query: { text: 'Air Canada chatbot bereavement fare' } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body._meta.response_type, 'answer');
  assert.equal(body._meta.version, '0.55');
  assert.ok(body.results.length > 0);
  assert.match(body.results[0].name, /Air Canada/);
  assert.match(body.results[0].url, /^https:\/\/inspectagents\.com\/failures\/.+\/$/);
});

test('no match is a NO_RESULTS failure with HTTP 200', async () => {
  const res = await ask({ query: { text: 'recipes from planet mars' } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body._meta.response_type, 'failure');
  assert.equal(body.error.code, 'NO_RESULTS');
});

test('summarize-only mode is refused, since nothing here summarizes', async () => {
  const body = await (await ask({ query: { text: 'prompt injection' }, prefer: { mode: 'summarize' } })).json();
  assert.equal(body.error.code, 'UNSUPPORTED_MODE');
});

test('prefer.streaming returns SSE start, result and complete events', async () => {
  const res = await ask({ query: { text: 'Chevrolet chatbot' }, prefer: { streaming: true } });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const text = await res.text();
  const events = [...text.matchAll(/^event: (\w+)$/gm)].map((m) => m[1]);
  assert.equal(events[0], 'start');
  assert.ok(events.includes('result'));
  assert.equal(events.at(-1), 'complete');
});

test('malformed JSON is a 400 INVALID_QUERY', async () => {
  const res = await fetch(`${SITE}/ask`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'nope' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'INVALID_QUERY');
});

test('page paths keep their trailing-slash redirects', async () => {
  const res = await fetch(`${SITE}/failures?x=1`, { redirect: 'manual' });
  assert.equal(res.status, 308);
  assert.match(res.headers.get('location'), /\/failures\/\?x=1$/);
});
