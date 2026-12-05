import { NextResponse } from 'next/server';

/** GET /sandbox/ — describes the sandbox: the production API with every request in test mode. */
export function GET() {
  return NextResponse.json(
    {
      name: 'InspectAgents API sandbox',
      baseUrl: 'https://inspectagents.com/sandbox',
      description:
        'The InspectAgents REST API with every request forced into test mode. Write requests (feedback, consultation, exposure report, subscribe, contact) are validated and answered normally with "test": true, but nothing is recorded and no email is sent. Read endpoints return the same public data as production.',
      example: {
        method: 'POST',
        url: 'https://inspectagents.com/sandbox/api/v1/feedback/',
        headers: { 'Content-Type': 'application/json' },
        body: { type: 'suggestion', message: 'Sandbox test submission' },
      },
      equivalent:
        'Send X-Test-Mode: true (or ?test=1) to the production paths; MCP clients pass test: true to submit_feedback or request_consultation.',
      openapi: 'https://inspectagents.com/api/openapi.json',
      documentation: 'https://inspectagents.com/docs/#test-mode',
    },
    { headers: { 'X-Test-Mode': 'true', 'X-Sandbox': 'true', 'Cache-Control': 'public, max-age=3600' } },
  );
}
