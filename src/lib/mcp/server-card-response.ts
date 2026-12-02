import { NextResponse } from 'next/server';

/**
 * Serve an MCP server card at <server URL>/server-card (draft MCP server-card
 * extension), from the same JSON as /.well-known/mcp/*.json, adding remotes[]
 * so clients can match the card to the server's exact address.
 */
export function serverCardResponse(card: Record<string, unknown>, serverUrl: string): NextResponse {
  const body = {
    ...card,
    remotes: [{ type: 'streamable-http', url: serverUrl }],
  };
  return NextResponse.json(body, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
