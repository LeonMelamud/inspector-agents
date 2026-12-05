import { NextResponse } from 'next/server';
import { isAuthorizedGatewayCall } from '@/lib/cron-auth';
import { isDbConfigured } from '@/lib/db';
import { attachReply } from '@/lib/leads';

/**
 * POST /api/leads/reply/ — n8n reports a reply that arrived at an @inspectagents.com address.
 * Body: { from: string (sender address), snippet: string }. Auth: the X-InspectAgents-Secret
 * header must equal N8N_WEBHOOK_SECRET (fails closed). The reply is attached to the newest
 * lead from that sender.
 */
export const dynamic = 'force-dynamic';

const ADDRESS = /<?([^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)>?\s*$/;

export async function POST(request: Request) {
  if (!isAuthorizedGatewayCall(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { from?: unknown; snippet?: unknown } | null;
  const from = typeof body?.from === 'string' ? body.from.trim() : '';
  const snippet = typeof body?.snippet === 'string' ? body.snippet.trim() : '';
  const match = from.match(ADDRESS);
  if (!match || !snippet) {
    return NextResponse.json({ error: 'from (an email address) and snippet are required' }, { status: 400 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ matched: 0, skipped: 'database not configured' });
  }
  const matched = await attachReply(match[1], snippet);
  return NextResponse.json({ matched });
}
