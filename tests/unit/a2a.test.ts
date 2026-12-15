/**
 * A2A endpoint logic (src/lib/a2a): skill routing, both wire versions, JSON-RPC errors.
 *   node --import tsx --test tests/unit/a2a.test.ts
 */
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handleA2A, negotiateVersion } from '@/lib/a2a/protocol';
import { detectSkill, parseSearchText, SKILL_IDS } from '@/lib/a2a/skills';

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const CARD = JSON.parse(readFileSync(new URL('../../public/.well-known/agent-card.json', import.meta.url), 'utf8'));

function send(text: string | null, opts: { dialect?: '1.0' | '0.3'; data?: Obj; version?: string; test?: boolean; config?: Obj } = {}) {
  const dialect = opts.dialect ?? '1.0';
  const parts: Obj[] = [];
  if (text !== null) parts.push(dialect === '1.0' ? { text } : { kind: 'text', text });
  if (opts.data) parts.push(dialect === '1.0' ? { data: opts.data } : { kind: 'data', data: opts.data });
  const message =
    dialect === '1.0'
      ? { messageId: 'm1', role: 'ROLE_USER', parts }
      : { kind: 'message', messageId: 'm1', role: 'user', parts };
  return handleA2A(
    {
      jsonrpc: '2.0',
      id: 7,
      method: dialect === '1.0' ? 'SendMessage' : 'message/send',
      params: { message, ...(opts.config ? { configuration: opts.config } : {}) },
    },
    { version: opts.version ?? (dialect === '1.0' ? '1.0' : null), test: opts.test ?? false },
  );
}

async function task(text: string | null, opts: Parameters<typeof send>[1] = {}): Promise<Obj> {
  const res = await send(text, opts);
  assert.equal(res.status, 200);
  const body = res.body as Obj;
  assert.equal(body.error, undefined, JSON.stringify(body.error));
  return (opts.dialect ?? '1.0') === '1.0' ? body.result.task : body.result;
}

function dataPart(t: Obj): Obj {
  return t.artifacts[0].parts.find((p: Obj) => p.data !== undefined).data;
}

describe('agent card', () => {
  it('lists exactly the skills the endpoint serves, at /api/a2a/', () => {
    assert.deepEqual(CARD.skills.map((s: Obj) => s.id).sort(), [...SKILL_IDS].sort());
    assert.equal(CARD.url, 'https://inspectagents.com/api/a2a/');
    for (const i of CARD.supportedInterfaces) assert.equal(i.url, 'https://inspectagents.com/api/a2a/');
    assert.deepEqual(CARD.supportedInterfaces.map((i: Obj) => i.protocolVersion), ['1.0', '0.3']);
    assert.equal(CARD.capabilities.streaming, false);
  });

  it('every card example completes with a non-empty answer, in both versions', async () => {
    const examples = CARD.skills.flatMap((s: Obj) => (s.examples ?? []).map((e: string) => [s.id, e]));
    assert.ok(examples.length >= 5);
    for (const [skill, example] of examples) {
      for (const dialect of ['1.0', '0.3'] as const) {
        const t = await task(example, { dialect });
        assert.equal(t.metadata.skill, skill, `${example} → ${t.metadata.skill}`);
        assert.equal(t.status.state, dialect === '1.0' ? 'TASK_STATE_COMPLETED' : 'completed', example);
        const textPart = t.artifacts[0].parts[0];
        assert.ok(textPart.text.length > 40, example);
      }
    }
  });

  it('a skill without examples gets "What can you do?" (the directory default) and completes', async () => {
    const t = await task('What can you do?');
    assert.equal(t.status.state, 'TASK_STATE_COMPLETED');
    assert.equal(t.metadata.skill, 'capabilities');
    assert.match(t.artifacts[0].parts[0].text, /Search AI failures/);
  });
});

describe('search-ai-failures', () => {
  it('parses category, severity and year out of free text', () => {
    assert.deepEqual(parseSearchText('Search for hallucination failures in 2024'), { category: 'Hallucination', year: 2024, keywords: [] });
    assert.deepEqual(parseSearchText('Show critical severity AI failures'), { severity: 'Critical', keywords: [] });
    assert.equal(parseSearchText('Find prompt injection incidents').category, 'Prompt Injection');
  });

  it('returns only matching incidents', async () => {
    const d = dataPart(await task('Find prompt injection incidents'));
    assert.ok(d.total > 0);
    assert.ok(d.failures.every((f: Obj) => f.category === 'Prompt Injection'));
    const crit = dataPart(await task('Show critical severity AI failures'));
    assert.ok(crit.failures.every((f: Obj) => f.severity === 'Critical'));
  });

  it('finds a company by name', async () => {
    const d = dataPart(await task('What happened with the Air Canada chatbot?'));
    assert.ok(d.failures.some((f: Obj) => /Air Canada/.test(f.company)));
  });

  it('takes structured arguments in a data part', async () => {
    const d = dataPart(await task(null, { data: { skill: 'search-ai-failures', severity: 'Critical', limit: 2 } }));
    assert.equal(d.returned, 2);
  });

  it('asks for valid arguments instead of failing', async () => {
    const t = await task(null, { data: { skill: 'search-ai-failures', severity: 'Extreme' } });
    assert.equal(t.status.state, 'TASK_STATE_INPUT_REQUIRED');
    assert.equal(t.artifacts, undefined);
    assert.match(t.status.message.parts[0].text, /severity/);
  });
});

describe('other skills', () => {
  it('assess-ai-risk reads stage and concerns from text', async () => {
    const d = dataPart(await task('Assess the risk: our bot is live in production and we worry about hallucinations and security'));
    assert.deepEqual(d.inputs, { currentlyUsing: 'yes', biggestFears: ['hallucinations', 'security'] });
    assert.equal(d.riskLevel, 'high');
  });

  it('get-testing-checklist filters by section and severity', async () => {
    const d = dataPart(await task('Show the critical prompt injection checks'));
    assert.ok(d.items.length > 0);
    assert.ok(d.items.every((i: Obj) => i.severity === 'critical' && /Prompt Injection/.test(i.section)));
    const all = dataPart(await task('Give me the checklist'));
    assert.equal(all.total, 67);
  });

  it('routes threat questions to the threat feed', () => {
    assert.equal(detectSkill('What are the latest AI security threats?'), 'get-threat-feed');
  });
});

describe('submit-incident', () => {
  it('never records free text', async () => {
    const log = mock.method(console, 'log', () => {});
    try {
      const t = await task('Please submit an incident: a chatbot sold a car for $1');
      assert.equal(t.status.state, 'TASK_STATE_INPUT_REQUIRED');
      assert.ok(!log.mock.calls.some((c) => String(c.arguments[0]).includes('Agent feedback received')));
    } finally {
      log.mock.restore();
    }
  });

  it('validates a structured submission in test mode without recording it', async () => {
    const log = mock.method(console, 'log', () => {});
    try {
      const data = { skill: 'submit-incident', type: 'incident', message: 'a2a unit test, please ignore', test: true };
      const d = dataPart(await task(null, { data }));
      assert.equal(d.test, true);
      assert.match(d.id, /^fb_test_/);
      const viaHeader = dataPart(await task(null, { data: { ...data, test: undefined }, test: true }));
      assert.equal(viaHeader.test, true);
      assert.ok(!log.mock.calls.some((c) => String(c.arguments[0]).includes('Agent feedback received')));
    } finally {
      log.mock.restore();
    }
  });
});

describe('wire format', () => {
  it('1.0: result.task, enum states, parts without kind', async () => {
    const res = await send('Find prompt injection incidents');
    const body = res.body as Obj;
    assert.equal(body.jsonrpc, '2.0');
    assert.equal(body.id, 7);
    const t = body.result.task;
    assert.equal(t.kind, undefined);
    assert.equal(t.status.message.role, 'ROLE_AGENT');
    assert.deepEqual(Object.keys(t.artifacts[0].parts[0]).sort(), ['mediaType', 'text']);
    assert.equal(t.artifacts[0].parts[1].mediaType, 'application/json');
  });

  it('0.3: result is the Task with kind discriminators', async () => {
    const t = await task('Find prompt injection incidents', { dialect: '0.3' });
    assert.equal(t.kind, 'task');
    assert.equal(t.status.message.kind, 'message');
    assert.equal(t.status.message.role, 'agent');
    assert.deepEqual(t.artifacts[0].parts.map((p: Obj) => p.kind), ['text', 'data']);
  });

  it('keeps the client contextId and honours acceptedOutputModes', async () => {
    const res = await handleA2A(
      {
        jsonrpc: '2.0',
        id: 'x',
        method: 'SendMessage',
        params: {
          message: { messageId: 'm', role: 'ROLE_USER', contextId: 'ctx-1', parts: [{ text: 'Show critical severity AI failures' }] },
          configuration: { acceptedOutputModes: ['text/plain'] },
        },
      },
      { version: '1.0', test: false },
    );
    const t = (res.body as Obj).result.task;
    assert.equal(t.contextId, 'ctx-1');
    assert.equal(t.artifacts[0].parts.length, 1);
    assert.ok(t.artifacts[0].parts[0].text);
  });
});

describe('JSON-RPC errors', () => {
  const call = (body: unknown, version: string | null = '1.0') => handleA2A(body, { version, test: false });
  const code = async (body: unknown, version?: string | null) => ((await call(body, version)).body as Obj).error.code;

  it('maps each failure to its A2A code', async () => {
    assert.equal(await code(undefined), -32700);
    assert.equal(await code([]), -32600);
    assert.equal(await code({ id: 1, method: 'SendMessage' }), -32600);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'nope' }), -32601);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'SendMessage', params: {} }), -32602);
    assert.equal(
      await code({ jsonrpc: '2.0', id: 1, method: 'SendMessage', params: { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ url: 'https://x/y.png' }] } } }),
      -32005,
    );
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'GetTask', params: { id: 't' } }), -32001);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'tasks/cancel', params: { id: 't' } }, null), -32001);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'SendStreamingMessage', params: {} }), -32004);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'CreateTaskPushNotificationConfig', params: {} }), -32003);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'GetExtendedAgentCard' }), -32007);
    assert.equal(await code({ jsonrpc: '2.0', id: 1, method: 'SendMessage', params: {} }, '2.0'), -32009);
  });

  it('answers a notification with no body', async () => {
    const res = await call({ jsonrpc: '2.0', method: 'SendMessage', params: { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ text: 'hi' }] } } });
    assert.equal(res.status, 204);
    assert.equal(res.body, undefined);
  });

  it('reads an empty A2A-Version as 0.3', () => {
    assert.equal(negotiateVersion(''), '0.3');
    assert.equal(negotiateVersion(null), '0.3');
    assert.equal(negotiateVersion('1.0'), '1.0');
    assert.equal(negotiateVersion('9.9'), null);
  });
});
