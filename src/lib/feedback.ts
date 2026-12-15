/**
 * Agent feedback: one implementation shared by
 *   - POST /api/v1/feedback/       (versioned REST)
 *   - POST /api/agent-feedback/    (unversioned alias kept for existing clients)
 *   - MCP tool submit_feedback
 *
 * Submissions are written to the runtime log with logger.record, which prints
 * in production (there is no database); the team reviews them from there.
 *
 * Test mode (src/lib/test-mode.ts) validates a submission and answers with the
 * normal shape plus `test: true`, but records nothing: no log line and no
 * idempotency entry, so a later real call with the same key is still recorded.
 */

import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { createRateLimiter, getClientIp } from '@/lib/ratelimit';
import { TEST_MODE_RESPONSE_HEADERS, isTestModeRequest } from '@/lib/test-mode';
import {
  fingerprint,
  idFromKey,
  lookupIdempotent,
  readIdempotencyKey,
  rememberIdempotent,
} from '@/lib/idempotency';

export const FEEDBACK_TYPES = ['feedback', 'correction', 'incident', 'suggestion'] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

/** 10 submissions per minute per IP, shared by the REST routes */
export const FEEDBACK_RATE_LIMIT = { limit: 10, windowSeconds: 60 };
const feedbackLimiter = createRateLimiter({ ...FEEDBACK_RATE_LIMIT, prefix: 'feedback' });

const IDEMPOTENCY_SCOPE = 'feedback';

export interface FeedbackInput {
  type: FeedbackType;
  message: string;
  source?: string;
  url?: string;
}

export interface FeedbackResult {
  success: true;
  id: string;
  message: string;
  note: string;
  /** Present (true) only in test mode */
  test?: true;
}

export type RecordOutcome =
  | { kind: 'recorded'; result: FeedbackResult }
  | { kind: 'replayed'; result: FeedbackResult }
  | { kind: 'test'; result: FeedbackResult }
  | { kind: 'conflict' };

/** Response for a validated test-mode submission; nothing is recorded. */
function testResult(key?: string): FeedbackResult {
  return {
    success: true,
    id: key ? idFromKey('fb_test', IDEMPOTENCY_SCOPE, key) : `fb_test_${Date.now()}_${randomBytes(4).toString('hex')}`,
    message: 'Test mode: the submission is valid. Nothing was recorded and nobody was notified.',
    note: 'Send the same request without test mode to submit it for real.',
    test: true,
  };
}

/**
 * Record a feedback submission. With an idempotency key the id is derived from
 * the key, and a repeat within the replay window returns the first result
 * without logging the submission again.
 */
export function recordFeedback(
  input: FeedbackInput,
  options: { channel: 'rest' | 'mcp' | 'a2a'; idempotencyKey?: string; test?: boolean },
): RecordOutcome {
  // Test mode: validated by the caller, never logged or remembered
  if (options.test) return { kind: 'test', result: testResult(options.idempotencyKey) };

  const normalized = {
    type: input.type,
    message: input.message.slice(0, 5000),
    source: input.source ? input.source.slice(0, 200) : 'unknown',
    url: input.url ? input.url.slice(0, 500) : undefined,
  };
  const key = options.idempotencyKey;
  const fp = fingerprint(normalized);

  if (key) {
    const prior = lookupIdempotent(IDEMPOTENCY_SCOPE, key, fp);
    if (prior.kind === 'conflict') return { kind: 'conflict' };
    if (prior.kind === 'replay') return { kind: 'replayed', result: prior.body as FeedbackResult };
  }

  const id = key
    ? idFromKey('fb', IDEMPOTENCY_SCOPE, key)
    : `fb_${Date.now()}_${randomBytes(4).toString('hex')}`;

  // logger.record prints in production too: the runtime log is where
  // submissions are kept for review (there is no database)
  logger.record('Agent feedback received', {
    id,
    type: normalized.type,
    source: normalized.source,
    url: normalized.url,
    feedbackMessage: normalized.message,
    channel: options.channel,
    idempotent: Boolean(key),
  });

  const result: FeedbackResult = {
    success: true,
    id,
    message: 'Thank you for your submission. InspectAgents reviews all agent feedback.',
    note: 'For urgent corrections or new incident reports, also email hello@inspectagents.com',
  };

  if (key) rememberIdempotent(IDEMPOTENCY_SCOPE, key, fp, 200, result);
  return { kind: 'recorded', result };
}

function errorJson(
  status: number,
  body: Record<string, unknown>,
  headers: Record<string, string>,
): NextResponse {
  return NextResponse.json({ status, ...body }, { status, headers });
}

/** Shared POST handler for the REST feedback routes. */
export async function handleFeedbackPost(
  request: NextRequest,
  extraHeaders: Record<string, string> = {},
): Promise<NextResponse> {
  const rl = feedbackLimiter.limit(getClientIp(request));
  const test = isTestModeRequest(request);
  const headers = {
    ...extraHeaders,
    ...feedbackLimiter.headers(rl),
    ...(test ? TEST_MODE_RESPONSE_HEADERS : {}),
  };

  if (!rl.success) {
    logger.security('rate_limit_exceeded', { endpoint: 'feedback', retryAfter: rl.retryAfter });
    return errorJson(
      429,
      {
        error: 'Too many requests',
        code: 'RATE_LIMITED',
        message: `Limit is ${FEEDBACK_RATE_LIMIT.limit} submissions per ${FEEDBACK_RATE_LIMIT.windowSeconds} seconds. Retry after ${rl.retryAfter} seconds.`,
      },
      headers,
    );
  }

  const idem = readIdempotencyKey(request);
  if (idem.error) {
    return errorJson(400, { error: idem.error, code: 'INVALID_IDEMPOTENCY_KEY' }, headers);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return errorJson(
      400,
      { error: 'Invalid request body. Send JSON with { type, message }.', code: 'INVALID_JSON' },
      headers,
    );
  }

  if (!body.type || !body.message) {
    return errorJson(
      400,
      {
        error: 'Missing required fields',
        code: 'VALIDATION_ERROR',
        required: ['type', 'message'],
        optional: ['source', 'url'],
        types: [...FEEDBACK_TYPES],
      },
      headers,
    );
  }

  if (!FEEDBACK_TYPES.includes(body.type as FeedbackType)) {
    return errorJson(
      400,
      {
        error: `Invalid type. Must be one of: ${FEEDBACK_TYPES.join(', ')}`,
        code: 'VALIDATION_ERROR',
      },
      headers,
    );
  }

  const outcome = recordFeedback(
    {
      type: body.type as FeedbackType,
      message: String(body.message),
      source: body.source ? String(body.source) : undefined,
      url: body.url ? String(body.url) : undefined,
    },
    { channel: 'rest', idempotencyKey: idem.key, test },
  );

  if (outcome.kind === 'conflict') {
    return errorJson(
      422,
      {
        error: 'This Idempotency-Key was already used with a different request body.',
        code: 'IDEMPOTENCY_KEY_REUSED',
      },
      headers,
    );
  }

  const responseHeaders: Record<string, string> = { ...headers };
  if (idem.key) {
    responseHeaders['Idempotency-Key'] = idem.key;
    responseHeaders['Idempotent-Replayed'] = outcome.kind === 'replayed' ? 'true' : 'false';
  }
  return NextResponse.json(outcome.result, { status: 200, headers: responseHeaders });
}
