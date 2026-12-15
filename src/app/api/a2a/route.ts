/**
 * A2A (Agent2Agent) endpoint for InspectAgents: the `url` in /.well-known/agent-card.json.
 *
 * POST /api/a2a/  JSON-RPC 2.0: SendMessage (A2A 1.0) or message/send (A2A 0.3). See src/lib/a2a/.
 * GET  /api/a2a/  Self-description (JSON), so a plain fetch of the endpoint gets something useful.
 *
 * Same conventions as the MCP endpoint: CORS, 30 requests per minute per IP with RateLimit headers.
 */

import { NextRequest, NextResponse } from 'next/server';
import { handleA2A, SUPPORTED_METHODS } from '@/lib/a2a/protocol';
import { SKILL_IDS } from '@/lib/a2a/skills';
import { createRateLimiter, getClientIp } from '@/lib/ratelimit';
import { isTestModeRequest, TEST_MODE_RESPONSE_HEADERS } from '@/lib/test-mode';
import { logger } from '@/lib/logger';

export const maxDuration = 60;

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, A2A-Version, A2A-Extensions, X-Test-Mode',
  'Access-Control-Max-Age': '86400',
};

const limiter = createRateLimiter({ limit: 30, windowSeconds: 60, prefix: 'a2a' });

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = limiter.limit(ip);
  const rateLimitHeaders = limiter.headers(rl);
  if (!rl.success) {
    logger.security('a2a_rate_limit', { ip, remaining: rl.remaining });
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Rate limit exceeded. Try again later.' } },
      { status: 429, headers: { ...CORS, ...rateLimitHeaders } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }

  const test = isTestModeRequest(request);
  const headers = { ...CORS, ...rateLimitHeaders, ...(test ? TEST_MODE_RESPONSE_HEADERS : {}) };
  try {
    const result = await handleA2A(body, {
      version: request.headers.get('a2a-version') ?? request.nextUrl.searchParams.get('A2A-Version'),
      test,
    });
    logger.info('a2a request', { ...result.log, ip });
    if (!result.body) return new NextResponse(null, { status: result.status, headers });
    return NextResponse.json(result.body, { status: result.status, headers });
  } catch (error) {
    logger.error('A2A request failed', error instanceof Error ? error : undefined, { ip });
    const id = body && typeof body === 'object' && 'id' in body ? (body as { id: unknown }).id : null;
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: typeof id === 'string' || typeof id === 'number' ? id : null,
        error: { code: -32603, message: 'Internal error' },
      },
      { status: 500, headers },
    );
  }
}

export async function GET() {
  return NextResponse.json(
    {
      name: 'InspectAgents A2A endpoint',
      protocol: 'A2A (Agent2Agent)',
      binding: 'JSONRPC',
      protocolVersions: ['1.0', '0.3'],
      usage:
        'POST a JSON-RPC 2.0 request here: method "SendMessage" (A2A 1.0, send the A2A-Version: 1.0 header) or "message/send" (A2A 0.3). ' +
        'Every task completes inside the response; no streaming or push notifications.',
      skills: SKILL_IDS,
      methods: SUPPORTED_METHODS,
      agentCard: 'https://inspectagents.com/.well-known/agent-card.json',
      example: {
        jsonrpc: '2.0',
        id: 1,
        method: 'SendMessage',
        params: { message: { messageId: 'msg-1', role: 'ROLE_USER', parts: [{ text: 'Find prompt injection incidents' }] } },
      },
      testMode: 'Send X-Test-Mode: true to validate a submit-incident request without recording it',
      mcp: 'https://inspectagents.com/api/mcp/',
      documentation: 'https://inspectagents.com/docs/',
    },
    { headers: { ...CORS, 'Cache-Control': 'public, max-age=3600' } },
  );
}
