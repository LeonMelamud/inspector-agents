/**
 * MCP Streamable HTTP endpoint for InspectAgents (product server).
 *
 * Endpoint: POST /api/mcp/
 *           GET  /api/mcp/  → 405 (no SSE in stateless mode)
 *           DELETE /api/mcp/ → 405 (no sessions to terminate)
 *
 * Handlers, CORS, rate limiting and the -32602 unknown-tool check live in
 * src/lib/mcp/http.ts, shared with the documentation server at /api/mcp/docs/.
 */

import { createMCPServer } from '@/lib/mcp/server';
import { TOOL_NAMES } from '@/lib/mcp/tools';
import { createMcpRoute } from '@/lib/mcp/http';
import { getClientIp } from '@/lib/ratelimit';

export const maxDuration = 60; // Vercel function timeout (seconds)

/** Product MCP endpoint: 30 requests per minute per IP */
const route = createMcpRoute({
  createServer: (request) => createMCPServer({ clientIp: getClientIp(request) }),
  toolNames: TOOL_NAMES,
  limiterPrefix: 'mcp',
  limitPerMinute: 30,
});

export const OPTIONS = route.OPTIONS;
export const POST = route.POST;
export const GET = route.GET;
export const DELETE = route.DELETE;
