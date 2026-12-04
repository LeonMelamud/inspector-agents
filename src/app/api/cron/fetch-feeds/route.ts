import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthorizedCron } from '@/lib/cron-auth';
import { isDbConfigured } from '@/lib/db';
import { ingestFeeds } from '@/lib/threats/ingest';

/**
 * GET /api/cron/fetch-feeds/ — read every threat feed and store new items, then refresh the
 * pages that show them. Called every 2 hours by the Vercel schedule (vercel.json) with
 * `Authorization: Bearer <CRON_SECRET>`. Fails closed: 401 when the secret is unset or wrong.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'DATABASE_URL is not set' }, { status: 503 });
  }
  const started = Date.now();
  const summary = await ingestFeeds();
  if (summary.stored > 0) {
    revalidatePath('/threats');
    revalidatePath('/threats/feed.xml');
    revalidatePath('/');
  }
  console.log(
    `[threats] ${summary.sourcesProcessed} feeds, ${summary.stored} stored, ${summary.rejected} rejected, ` +
      `${summary.duplicates} duplicates, ${summary.errors.length} errors, ${summary.sourcesSkipped} skipped, ${Date.now() - started} ms`,
  );
  return NextResponse.json({ ...summary, ms: Date.now() - started });
}

export const GET = handle;
export const POST = handle;
