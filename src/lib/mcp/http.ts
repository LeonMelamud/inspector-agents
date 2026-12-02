/**
 * Streamable HTTP route handlers shared by the two MCP servers:
 *   - /api/mcp/       product server (src/lib/mcp/server.ts)
 *   - /api/mcp/docs/  documentation server (src/lib/mcp/docs-server.ts)
 *
 * Stateless mode (no sessions, no SSE streams, JSON responses), so it runs on
 * Vercel serverless functions. Both servers follow the same conventions:
 * CORS, per-IP rate limit with RateLimit headers, JSON-RPC -32602 for an
 * unknown tool name (with data.availableTools), 405 for GET and DELETE.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { createRateLimiter, getClientIp } from '@/lib/ratelimit';
import { logger } from '@/lib/logger';

/** CORS headers for cross-origin MCP clients */
export const MCP_CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

export interface McpRouteOptions {
  /** Builds a fresh server per request; gets the request for its origin */
  createServer: (request: NextRequest) => McpServer;
  /** Every registered tool name; tools/call with any other name gets -32602 */
  toolNames: readonly string[];
  /** Rate limiter key prefix (each server has its own budget) */
  limiterPrefix: string;
  /** Requests per minute per IP */
  limitPerMinute: number;
}

/**
 * The SDK answers a tools/call for an unknown tool with an isError tool result.
 * Agents need a JSON-RPC error instead (-32602 Invalid params), so check the
 * name before the transport sees the request. Wrong arguments for a known tool
 * still come back as an isError result that says what to fix.
 */
function unknownToolError(
  message: unknown,
  known: ReadonlySet<string>,
  toolNames: readonly string[]
): Record<string, unknown> | null {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return null;
  const msg = message as { method?: unknown; id?: unknown; params?: { name?: unknown } };
  if (msg.method !== 'tools/call') return null;
  const name = msg.params?.name;
  if (typeof name === 'string' && known.has(name)) return null;
  return {
    jsonrpc: '2.0',
    id: typeof msg.id === 'string' || typeof msg.id === 'number' ? msg.id : null,
    error: {
      code: -32602,
      message:
        typeof name === 'string'
          ? `Unknown tool: "${name}". Call tools/list for the available tools.`
          : 'Invalid params: tools/call requires params.name (string).',
      data: { availableTools: toolNames },
    },
  };
}

/** Copy a response with CORS (and any extra) headers merged in */
function withCors(response: Response, extra: Record<string, string> = {}): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries({ ...MCP_CORS_HEADERS, ...extra })) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function methodNotAllowed(message: string) {
  return NextResponse.json(
    { jsonrpc: '2.0', error: { code: -32000, message }, id: null },
    { status: 405, headers: { ...MCP_CORS_HEADERS, Allow: 'POST, OPTIONS' } }
  );
}

export function createMcpRoute(options: McpRouteOptions) {
  const limiter = createRateLimiter({
    limit: options.limitPerMinute,
    windowSeconds: 60,
    prefix: options.limiterPrefix,
  });
  const known: ReadonlySet<string> = new Set(options.toolNames);

  /** OPTIONS — CORS preflight */
  async function OPTIONS() {
    return new NextResponse(null, { status: 204, headers: MCP_CORS_HEADERS });
  }

  /** POST — JSON-RPC messages (initialize, tools/list, tools/call, ...) */
  async function POST(request: NextRequest) {
    const ip = getClientIp(request);

    const rl = limiter.limit(ip);
    const rateLimitHeaders = limiter.headers(rl);
    if (!rl.success) {
      logger.security('mcp_rate_limit', { ip, remaining: rl.remaining, server: options.limiterPrefix });
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          error: { code: -32000, message: 'Rate limit exceeded. Try again later.' },
          id: null,
        },
        { status: 429, headers: { ...MCP_CORS_HEADERS, ...rateLimitHeaders } }
      );
    }

    // Parse once here; the transport gets the parsed body (the stream is consumed).
    // Unparseable bodies go to the transport untouched so it answers -32700.
    let parsedBody: unknown;
    try {
      parsedBody = await request.clone().json();
    } catch {
      parsedBody = undefined;
    }

    const toolError = unknownToolError(parsedBody, known, options.toolNames);
    if (toolError) {
      return NextResponse.json(toolError, {
        status: 200,
        headers: { ...MCP_CORS_HEADERS, ...rateLimitHeaders },
      });
    }

    try {
      const server = options.createServer(request);
      const transport = new WebStandardStreamableHTTPServerTransport({
        sessionIdGenerator: undefined, // stateless — Vercel serverless compatible
        enableJsonResponse: true, // JSON responses, no SSE streaming
      });

      await server.connect(transport);

      const response = await transport.handleRequest(
        request,
        parsedBody !== undefined ? { parsedBody } : undefined
      );

      // Clean up after the response is sent
      response.clone().body?.cancel().catch(() => {});

      return withCors(response, rateLimitHeaders);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal server error';
      logger.error('MCP request failed', error instanceof Error ? error : undefined, {
        ip,
        server: options.limiterPrefix,
      });
      return NextResponse.json(
        { jsonrpc: '2.0', error: { code: -32603, message }, id: null },
        { status: 500, headers: { ...MCP_CORS_HEADERS, ...rateLimitHeaders } }
      );
    }
  }

  /** GET — not supported in stateless mode (no SSE streams) */
  async function GET() {
    return methodNotAllowed(
      'Method not allowed. This MCP server runs in stateless mode — use POST for JSON-RPC requests.'
    );
  }

  /** DELETE — not supported in stateless mode (no sessions to terminate) */
  async function DELETE() {
    return methodNotAllowed(
      'Method not allowed. This MCP server runs in stateless mode — no sessions to terminate.'
    );
  }

  return { OPTIONS, POST, GET, DELETE };
}
