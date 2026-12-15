/**
 * A2A endpoint integration test: reads the live agent card, then sends every card example to
 * the endpoint it names, the way directory checkers do.
 *
 *   node --test tests/a2a.test.mjs                                      # production
 *   SITE_URL=http://localhost:3100 node --test tests/a2a.test.mjs       # local (next start -p 3100)
 *
 * Read-only: submit-incident is only exercised in test mode, so nothing is recorded.
 */

import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const SITE_URL = process.env.SITE_URL || 'https://inspectagents.com';

let card;
let endpoint;

async function rpc(method, params, version = '1.0', extraHeaders = {}) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(version ? { 'A2A-Version': version } : {}), ...extraHeaders },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  assert.match(res.headers.get('content-type') || '', /application\/json/);
  return { status: res.status, body: await res.json() };
}

describe('A2A endpoint', () => {
  before(async () => {
    card = await (await fetch(new URL('/.well-known/agent-card.json', SITE_URL))).json();
    // Against a local server, call the local endpoint at the card's path
    endpoint = new URL(new URL(card.url).pathname, SITE_URL).toString();
  });

  it('the card points at /api/a2a/ and declares 1.0 and 0.3', () => {
    assert.equal(new URL(card.url).pathname, '/api/a2a/');
    assert.deepEqual(card.supportedInterfaces.map((i) => i.protocolVersion), ['1.0', '0.3']);
  });

  it('every card example completes (A2A 1.0 SendMessage)', async () => {
    for (const skill of card.skills) {
      for (const text of skill.examples ?? []) {
        const { status, body } = await rpc('SendMessage', { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ text }] } });
        assert.equal(status, 200);
        assert.equal(body.result?.task?.status?.state, 'TASK_STATE_COMPLETED', `${skill.id}: ${text}`);
        assert.ok(body.result.task.artifacts[0].parts[0].text.length > 0);
      }
    }
  });

  it('"What can you do?" completes (A2A 0.3 message/send, no version header)', async () => {
    const { body } = await rpc(
      'message/send',
      { message: { kind: 'message', messageId: 'm', role: 'user', parts: [{ kind: 'text', text: 'What can you do?' }] } },
      null,
    );
    assert.equal(body.result.kind, 'task');
    assert.equal(body.result.status.state, 'completed');
  });

  it('submit-incident in test mode records nothing', async () => {
    const { body } = await rpc(
      'SendMessage',
      { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ data: { skill: 'submit-incident', type: 'feedback', message: 'a2a integration test, please ignore' } }] } },
      '1.0',
      { 'X-Test-Mode': 'true' },
    );
    const data = body.result.task.artifacts[0].parts.find((p) => p.data).data;
    assert.equal(data.test, true);
  });

  it('GetTask answers TaskNotFoundError', async () => {
    const { body } = await rpc('GetTask', { id: 'nope' });
    assert.equal(body.error.code, -32001);
  });
});
