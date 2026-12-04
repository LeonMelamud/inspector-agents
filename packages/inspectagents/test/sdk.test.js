import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { InspectAgents, InspectAgentsError } from '../index.js';
import { parseArgs, run } from '../cli.js';

function fakeFetch(handler) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const [status, body] = handler(new URL(url), init);
    return { ok: status < 400, status, json: async () => body };
  };
  return { fetch, calls };
}

const failure = {
  id: 'air-canada-chatbot',
  title: 'Airline chatbot invents a refund policy',
  company: 'Air Canada',
  date: '2024-02-14',
  category: 'Hallucination',
  severity: 'High',
  description: 'The chatbot promised a refund the policy did not allow.',
  impact: 'Tribunal ordered the airline to pay.',
  cost: null,
  source: 'BBC',
  sourceUrl: 'https://example.com/story',
  prevention: ['Ground answers in the policy text'],
};

describe('InspectAgents', () => {
  it('builds the query string and skips empty params', async () => {
    const { fetch, calls } = fakeFetch(() => [200, { data: [failure], pagination: { has_more: false } }]);
    const { data } = await new InspectAgents({ fetch }).listFailures({ q: 'refund bot', category: 'Hallucination', year: '' });
    assert.equal(data[0].id, 'air-canada-chatbot');
    assert.equal(calls[0].url, 'https://inspectagents.com/api/v1/failures/?q=refund+bot&category=Hallucination');
    assert.equal(calls[0].init.method, 'GET');
  });

  it('follows next_cursor while iterating', async () => {
    const { fetch, calls } = fakeFetch(url =>
      url.searchParams.get('cursor') === 'c2'
        ? [200, { data: [{ name: 'b' }], pagination: { has_more: false, next_cursor: null } }]
        : [200, { data: [{ name: 'a' }], pagination: { has_more: true, next_cursor: 'c2' } }]
    );
    const names = [];
    for await (const item of new InspectAgents({ fetch }).iterateChecklist({ severity: 'critical' })) names.push(item.name);
    assert.deepEqual(names, ['a', 'b']);
    assert.equal(calls.length, 2);
    assert.equal(new URL(calls[1].url).searchParams.get('severity'), 'critical');
  });

  it('throws InspectAgentsError with the API message, code and status', async () => {
    const { fetch } = fakeFetch(() => [404, { error: 'No failure with id "x".', code: 'NOT_FOUND', status: 404 }]);
    await assert.rejects(new InspectAgents({ fetch }).getFailure('x'), error => {
      assert.ok(error instanceof InspectAgentsError);
      assert.equal(error.status, 404);
      assert.equal(error.code, 'NOT_FOUND');
      assert.equal(error.message, 'No failure with id "x".');
      return true;
    });
  });

  it('posts feedback with idempotency and test-mode headers', async () => {
    const { fetch, calls } = fakeFetch(() => [200, { success: true, id: 'fb_test_1', message: 'Thanks', note: '', test: true }]);
    const result = await new InspectAgents({ fetch }).sendFeedback(
      { type: 'incident', message: 'Bot leaked data' },
      { idempotencyKey: 'k1', test: true }
    );
    assert.equal(result.id, 'fb_test_1');
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.headers['Idempotency-Key'], 'k1');
    assert.equal(calls[0].init.headers['X-Test-Mode'], 'true');
    assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
    assert.deepEqual(JSON.parse(calls[0].init.body), { type: 'incident', message: 'Bot leaked data' });
  });

  it('refuses feedback without type and message', () => {
    assert.throws(() => new InspectAgents({ fetch: async () => {} }).sendFeedback({ type: 'feedback' }), TypeError);
  });
});

describe('cli', () => {
  it('parses flags with values, inline values and booleans', () => {
    assert.deepEqual(parseArgs(['search', 'prompt', 'injection', '--severity=High', '--limit', '3', '--json']), {
      command: 'search',
      args: ['prompt', 'injection'],
      options: { severity: 'High', limit: '3', json: true },
    });
  });

  it('prints a failure with its prevention steps', async () => {
    const lines = [];
    await run(['failure', 'air-canada-chatbot'], { client: { getFailure: async () => failure }, out: line => lines.push(line) });
    assert.match(lines[0], /Airline chatbot invents a refund policy/);
    assert.match(lines[0], /Prevention:\n {2}- Ground answers in the policy text/);
  });

  it('sends CLI feedback in test mode with a fresh idempotency key', async () => {
    let seen;
    const client = {
      sendFeedback: async (feedback, options) => {
        seen = { feedback, options };
        return { id: 'fb_test_2', message: 'Thanks', test: true };
      },
    };
    const lines = [];
    await run(['feedback', 'Bot', 'leaked', '--type', 'incident', '--test'], { client, out: line => lines.push(line) });
    assert.equal(seen.feedback.type, 'incident');
    assert.equal(seen.feedback.message, 'Bot leaked');
    assert.equal(seen.options.test, true);
    assert.match(seen.options.idempotencyKey, /^[0-9a-f-]{36}$/);
    assert.match(lines[0], /test mode/);
  });
});
