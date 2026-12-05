import { NextResponse } from 'next/server';
import { isAuthorizedCron } from '@/lib/cron-auth';
import { isDbConfigured } from '@/lib/db';
import { listUnforwarded, markForwarded, markForwardFailed, toLeadPayload } from '@/lib/leads';
import { isGatewayConfigured, sendToGateway } from '@/lib/n8n-gateway';

/**
 * GET /api/cron/retry-leads/ — re-send leads that n8n has not accepted yet.
 * Called by the n8n schedule (every 2 hours) and a daily Vercel cron, with
 * `Authorization: Bearer <CRON_SECRET>`. Fails closed: 401 when the secret is unset or wrong.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDbConfigured() || !isGatewayConfigured()) {
    return NextResponse.json({ retried: 0, forwarded: 0, failed: 0, skipped: 'database or gateway not configured' });
  }
  const pending = await listUnforwarded(25);
  let forwarded = 0;
  let failed = 0;
  for (const lead of pending) {
    const result = await sendToGateway({ type: 'lead', lead: toLeadPayload(lead) });
    if (result.ok) {
      await markForwarded(lead.id);
      forwarded++;
    } else {
      await markForwardFailed(lead.id, result.error);
      failed++;
    }
  }
  return NextResponse.json({ retried: pending.length, forwarded, failed });
}

export const GET = handle;
export const POST = handle;
