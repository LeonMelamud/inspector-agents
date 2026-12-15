/**
 * A2A (Agent2Agent) JSON-RPC binding for the InspectAgents agent, endpoint POST /api/a2a/.
 *
 * Speaks both protocol versions the card declares (public/.well-known/agent-card.json):
 *   - 1.0: PascalCase methods (SendMessage, GetTask, ...), parts without `kind`,
 *          TASK_STATE_* / ROLE_* enums, SendMessage result wrapped as { task }.
 *   - 0.3: slash methods (message/send, tasks/get, ...), `kind` discriminators,
 *          lowercase states and roles, SendMessage result is the Task itself.
 * The method name picks the wire shape; an A2A-Version header outside 0.x/1.x gets
 * VersionNotSupportedError (-32009).
 *
 * Every task finishes inside the request (no streaming, no push notifications) and is not
 * stored, so GetTask / CancelTask / SubscribeToTask answer TaskNotFoundError.
 * Spec: https://a2a-protocol.org/latest/specification/
 */

import { randomUUID } from 'node:crypto';
import { runSkill, type SkillOutcome, type TaskOutcomeState } from '@/lib/a2a/skills';

export type Dialect = '0.3' | '1.0';

type JsonRpcId = string | number | null;

export interface A2AContext {
  /** A2A-Version header or query parameter, raw */
  version?: string | null;
  /** X-Test-Mode on the request */
  test: boolean;
}

export interface A2AResult {
  status: number;
  /** undefined for a JSON-RPC notification (no reply body) */
  body?: Record<string, unknown>;
  /** For logs: method and skill, never message content */
  log: { method?: string; dialect?: Dialect; skill?: string; state?: string; error?: number };
}

type Op =
  | 'send'
  | 'stream'
  | 'get'
  | 'list'
  | 'cancel'
  | 'subscribe'
  | 'push'
  | 'extendedCard';

const METHODS: Record<string, { op: Op; dialect: Dialect }> = {
  // 1.0
  SendMessage: { op: 'send', dialect: '1.0' },
  SendStreamingMessage: { op: 'stream', dialect: '1.0' },
  GetTask: { op: 'get', dialect: '1.0' },
  ListTasks: { op: 'list', dialect: '1.0' },
  CancelTask: { op: 'cancel', dialect: '1.0' },
  SubscribeToTask: { op: 'subscribe', dialect: '1.0' },
  CreateTaskPushNotificationConfig: { op: 'push', dialect: '1.0' },
  GetTaskPushNotificationConfig: { op: 'push', dialect: '1.0' },
  ListTaskPushNotificationConfigs: { op: 'push', dialect: '1.0' },
  DeleteTaskPushNotificationConfig: { op: 'push', dialect: '1.0' },
  GetExtendedAgentCard: { op: 'extendedCard', dialect: '1.0' },
  // 0.3 (and tasks/send from 0.1/0.2)
  'message/send': { op: 'send', dialect: '0.3' },
  'tasks/send': { op: 'send', dialect: '0.3' },
  'message/stream': { op: 'stream', dialect: '0.3' },
  'tasks/sendSubscribe': { op: 'stream', dialect: '0.3' },
  'tasks/get': { op: 'get', dialect: '0.3' },
  'tasks/list': { op: 'list', dialect: '0.3' },
  'tasks/cancel': { op: 'cancel', dialect: '0.3' },
  'tasks/resubscribe': { op: 'subscribe', dialect: '0.3' },
  'tasks/pushNotificationConfig/set': { op: 'push', dialect: '0.3' },
  'tasks/pushNotificationConfig/get': { op: 'push', dialect: '0.3' },
  'tasks/pushNotificationConfig/list': { op: 'push', dialect: '0.3' },
  'tasks/pushNotificationConfig/delete': { op: 'push', dialect: '0.3' },
  'agent/getAuthenticatedExtendedCard': { op: 'extendedCard', dialect: '0.3' },
};

export const SUPPORTED_METHODS = Object.keys(METHODS);

const ERROR_INFO = 'type.googleapis.com/google.rpc.ErrorInfo';
const BAD_REQUEST = 'type.googleapis.com/google.rpc.BadRequest';

function rpcError(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: unknown[],
): Record<string, unknown> {
  return { jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } };
}

function errorInfo(reason: string, metadata: Record<string, string> = {}) {
  return [{ '@type': ERROR_INFO, reason, domain: 'a2a-protocol.org', metadata }];
}

function badRequest(field: string, description: string) {
  return [{ '@type': BAD_REQUEST, fieldViolations: [{ field, description }] }];
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** A2A-Version → '0.3' | '1.0'; null when unsupported. Empty means 0.3 (spec 3.6.2). */
export function negotiateVersion(raw: string | null | undefined): Dialect | null {
  const v = (raw ?? '').trim();
  if (!v) return '0.3';
  const m = v.match(/^(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  if (m[1] === '1') return '1.0';
  if (m[1] === '0') return '0.3';
  return null;
}

// ── Message parsing ─────────────────────────────────────────────────────────

interface ParsedMessage {
  text: string;
  data?: Record<string, unknown>;
  contextId?: string;
  skillHint?: string;
}

function parseMessage(
  params: Record<string, unknown>,
): { ok: true; message: ParsedMessage; acceptedOutputModes?: string[] } | { ok: false; field: string; problem: string; contentType?: boolean } {
  const message = params.message;
  if (!isObject(message)) return { ok: false, field: 'message', problem: 'params.message (a Message object) is required' };
  const parts = message.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    return { ok: false, field: 'message.parts', problem: 'At least one part is required' };
  }

  const texts: string[] = [];
  let data: Record<string, unknown> | undefined;
  for (const part of parts) {
    if (!isObject(part)) continue;
    if (typeof part.text === 'string') texts.push(part.text);
    else if (isObject(part.data) && !data) data = part.data;
  }
  if (texts.length === 0 && !data) {
    return {
      ok: false,
      field: 'message.parts',
      problem: 'Send a text part or a JSON data part; file parts are not supported',
      contentType: true,
    };
  }

  const config = isObject(params.configuration) ? params.configuration : {};
  const modes = Array.isArray(config.acceptedOutputModes)
    ? config.acceptedOutputModes.filter((m): m is string => typeof m === 'string')
    : undefined;

  const meta = isObject(message.metadata) ? message.metadata : {};
  const reqMeta = isObject(params.metadata) ? params.metadata : {};
  const hint = meta.skillId ?? meta.skill ?? reqMeta.skillId ?? reqMeta.skill;

  return {
    ok: true,
    message: {
      text: texts.join('\n').slice(0, 4000),
      data,
      contextId: typeof message.contextId === 'string' && message.contextId ? message.contextId.slice(0, 200) : undefined,
      skillHint: typeof hint === 'string' ? hint : undefined,
    },
    acceptedOutputModes: modes?.length ? modes : undefined,
  };
}

// ── Task building ───────────────────────────────────────────────────────────

const V1_STATES: Record<TaskOutcomeState, string> = {
  completed: 'TASK_STATE_COMPLETED',
  'input-required': 'TASK_STATE_INPUT_REQUIRED',
  rejected: 'TASK_STATE_REJECTED',
};

function outputParts(outcome: SkillOutcome, dialect: Dialect, modes?: string[]): Record<string, unknown>[] {
  let wantText = true;
  let wantData = Boolean(outcome.data);
  if (modes) {
    const text = modes.some((m) => /^text(\/|$)|\*/.test(m));
    const json = modes.some((m) => /json|^data$|\*/.test(m));
    if (text || json) {
      wantText = text || !wantData;
      wantData = wantData && json;
    }
  }
  const parts: Record<string, unknown>[] = [];
  if (wantText) {
    parts.push(dialect === '1.0' ? { text: outcome.text, mediaType: 'text/plain' } : { kind: 'text', text: outcome.text });
  }
  if (wantData && outcome.data) {
    parts.push(dialect === '1.0' ? { data: outcome.data, mediaType: 'application/json' } : { kind: 'data', data: outcome.data });
  }
  return parts;
}

export function buildTask(
  outcome: SkillOutcome,
  dialect: Dialect,
  opts: { contextId?: string; acceptedOutputModes?: string[]; now?: Date } = {},
): Record<string, unknown> {
  const taskId = randomUUID();
  const contextId = opts.contextId ?? randomUUID();
  const timestamp = (opts.now ?? new Date()).toISOString();
  const parts = outputParts(outcome, dialect, opts.acceptedOutputModes);
  const finished = outcome.state === 'completed';

  // A completed task carries its result as an artifact (spec 3.7); an interrupted or rejected
  // one explains itself in the status message.
  const statusText = finished ? outcome.text.split('\n')[0] : outcome.text;
  const agentMessage =
    dialect === '1.0'
      ? { messageId: randomUUID(), role: 'ROLE_AGENT', taskId, contextId, parts: [{ text: statusText }] }
      : { kind: 'message', messageId: randomUUID(), role: 'agent', taskId, contextId, parts: [{ kind: 'text', text: statusText }] };

  const artifacts = finished
    ? [{ artifactId: randomUUID(), name: outcome.artifactName, parts }]
    : undefined;

  const task: Record<string, unknown> = {
    id: taskId,
    contextId,
    status: { state: dialect === '1.0' ? V1_STATES[outcome.state] : outcome.state, message: agentMessage, timestamp },
    ...(artifacts ? { artifacts } : {}),
    metadata: { skill: outcome.skill },
  };
  if (!finished && outcome.data) {
    // Interrupted tasks have no artifact: the structured detail rides on the status message
    const dataPart = dialect === '1.0' ? { data: outcome.data, mediaType: 'application/json' } : { kind: 'data', data: outcome.data };
    (agentMessage.parts as Record<string, unknown>[]).push(dataPart);
  }
  if (dialect === '0.3') task.kind = 'task';
  return task;
}

// ── Dispatch ────────────────────────────────────────────────────────────────

export async function handleA2A(body: unknown, ctx: A2AContext): Promise<A2AResult> {
  if (body === undefined) {
    return { status: 200, body: rpcError(null, -32700, 'Invalid JSON payload'), log: { error: -32700 } };
  }
  if (Array.isArray(body)) {
    return {
      status: 200,
      body: rpcError(null, -32600, 'Batch requests are not supported; send one JSON-RPC request per POST'),
      log: { error: -32600 },
    };
  }
  if (!isObject(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
    const id = isObject(body) && (typeof body.id === 'string' || typeof body.id === 'number') ? body.id : null;
    return {
      status: 200,
      body: rpcError(id, -32600, 'Request payload validation error: expected {"jsonrpc": "2.0", "id", "method", "params"}'),
      log: { error: -32600 },
    };
  }

  const isNotification = !('id' in body);
  const id: JsonRpcId = typeof body.id === 'string' || typeof body.id === 'number' ? body.id : null;
  const method = body.method;
  const reply = (payload: Record<string, unknown>, log: A2AResult['log']): A2AResult =>
    isNotification ? { status: 204, log } : { status: 200, body: payload, log };

  const route = METHODS[method];
  if (!route) {
    return reply(
      rpcError(id, -32601, `Method not found: "${method}". Supported: SendMessage (A2A 1.0) or message/send (A2A 0.3).`, [
        { '@type': ERROR_INFO, reason: 'METHOD_NOT_FOUND', domain: 'a2a-protocol.org', metadata: { supported: SUPPORTED_METHODS.join(',') } },
      ]),
      { method, error: -32601 },
    );
  }

  const dialect = route.dialect;
  if (negotiateVersion(ctx.version) === null) {
    return reply(
      rpcError(id, -32009, `A2A version "${ctx.version}" is not supported. Supported versions: 1.0, 0.3.`, errorInfo('VERSION_NOT_SUPPORTED', {
        supportedVersions: '1.0,0.3',
      })),
      { method, dialect, error: -32009 },
    );
  }

  const params = isObject(body.params) ? body.params : {};
  const taskIdParam = typeof params.id === 'string' ? params.id : typeof params.taskId === 'string' ? params.taskId : '';

  switch (route.op) {
    case 'send': {
      const parsed = parseMessage(params);
      if (!parsed.ok) {
        const code = parsed.contentType ? -32005 : -32602;
        return reply(
          rpcError(id, code, parsed.contentType ? `Content type not supported: ${parsed.problem}` : `Invalid parameters: ${parsed.problem}`,
            badRequest(parsed.field, parsed.problem)),
          { method, dialect, error: code },
        );
      }
      const outcome = await runSkill({
        text: parsed.message.text,
        data: parsed.message.data,
        skillHint: parsed.message.skillHint,
        test: ctx.test,
      });
      const task = buildTask(outcome, dialect, {
        contextId: parsed.message.contextId,
        acceptedOutputModes: parsed.acceptedOutputModes,
      });
      return reply(
        { jsonrpc: '2.0', id, result: dialect === '1.0' ? { task } : task },
        { method, dialect, skill: outcome.skill, state: outcome.state },
      );
    }
    case 'stream':
      return reply(
        rpcError(id, -32004, 'Streaming is not supported (capabilities.streaming is false). Use SendMessage or message/send: every task completes in the response.',
          errorInfo('UNSUPPORTED_OPERATION')),
        { method, dialect, error: -32004 },
      );
    case 'get':
    case 'cancel':
    case 'subscribe':
      return reply(
        rpcError(id, -32001, 'Task not found. Tasks complete inside the SendMessage response and are not stored.',
          errorInfo('TASK_NOT_FOUND', taskIdParam ? { taskId: taskIdParam.slice(0, 200) } : {})),
        { method, dialect, error: -32001 },
      );
    case 'list':
      return reply(
        rpcError(id, -32004, 'Listing tasks is not supported: tasks complete inside the SendMessage response and are not stored.',
          errorInfo('UNSUPPORTED_OPERATION')),
        { method, dialect, error: -32004 },
      );
    case 'push':
      return reply(
        rpcError(id, -32003, 'Push notifications are not supported (capabilities.pushNotifications is false).',
          errorInfo('PUSH_NOTIFICATION_NOT_SUPPORTED')),
        { method, dialect, error: -32003 },
      );
    case 'extendedCard':
      return reply(
        rpcError(id, -32007, 'There is no extended agent card: the public card at /.well-known/agent-card.json is complete.',
          errorInfo('EXTENDED_AGENT_CARD_NOT_CONFIGURED')),
        { method, dialect, error: -32007 },
      );
  }
}
