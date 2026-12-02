/**
 * InspectAgents documentation MCP server (Streamable HTTP, stateless).
 *
 * Endpoint: POST /api/mcp/docs/   (trailing slash required)
 * Tools:    search_docs, get_doc  (read-only; see src/lib/mcp/docs-server.ts)
 *
 * Separate from the product server at /api/mcp/, with its own rate limit.
 */

import type { NextRequest } from 'next/server';
import { createDocsMCPServer, DOCS_TOOL_NAMES } from '@/lib/mcp/docs-server';
import { createMcpRoute } from '@/lib/mcp/http';

export const maxDuration = 60; // Vercel function timeout (seconds)

/** Docs MCP endpoint: 30 requests per minute per IP */
const route = createMcpRoute({
  createServer: (request: NextRequest) => createDocsMCPServer(request.nextUrl.origin),
  toolNames: DOCS_TOOL_NAMES,
  limiterPrefix: 'mcp-docs',
  limitPerMinute: 30,
});

export const OPTIONS = route.OPTIONS;
export const POST = route.POST;
export const GET = route.GET;
export const DELETE = route.DELETE;
