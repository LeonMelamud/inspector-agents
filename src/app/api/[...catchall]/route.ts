import { NextRequest, NextResponse } from 'next/server';

/**
 * Catch-all API route — returns JSON 404 for unknown API paths.
 * This ensures AI agents receive structured JSON errors instead of HTML.
 */

function jsonNotFound(path: string) {
  return NextResponse.json(
    {
      error: 'Not Found',
      message: `The endpoint ${path} does not exist.`,
      status: 404,
      availableEndpoints: {
        'GET /api/v1/failures/': 'List documented AI failures (limit/cursor pagination)',
        'GET /api/v1/failures/{id}/': 'Get one documented AI failure',
        'GET /api/v1/checklist/': 'List AI Agent Risk Checklist items (limit/cursor pagination)',
        'POST /api/v1/feedback/': 'Submit feedback, corrections, or incident reports (Idempotency-Key supported)',
        'POST /api/agent-feedback/': 'Unversioned alias of POST /api/v1/feedback/',
        'POST /api/mcp/': 'MCP JSON-RPC endpoint (trailing slash required)',
        'POST /api/mcp/docs/': 'Documentation MCP server: search_docs, get_doc (read-only)',
        'POST /api/a2a/': 'A2A (Agent2Agent) JSON-RPC endpoint: SendMessage (1.0) or message/send (0.3)',
        'GET /?mode=agent': 'Machine-readable agent view of the site',
      },
      documentation: 'https://inspectagents.com/api/openapi.json',
      testMode: 'Send X-Test-Mode: true (or ?test=1) to a POST endpoint to validate a request without recording anything',
      discovery: {
        mcp: 'https://inspectagents.com/.well-known/mcp.json',
        openapi: 'https://inspectagents.com/api/openapi.json',
        agentCard: 'https://inspectagents.com/.well-known/agent-card.json',
      },
      support: 'hello@inspectagents.com',
    },
    { status: 404 }
  );
}

export async function GET(request: NextRequest) {
  return jsonNotFound(request.nextUrl.pathname);
}

export async function POST(request: NextRequest) {
  return jsonNotFound(request.nextUrl.pathname);
}

export async function PUT(request: NextRequest) {
  return jsonNotFound(request.nextUrl.pathname);
}

export async function DELETE(request: NextRequest) {
  return jsonNotFound(request.nextUrl.pathname);
}

export async function PATCH(request: NextRequest) {
  return jsonNotFound(request.nextUrl.pathname);
}
