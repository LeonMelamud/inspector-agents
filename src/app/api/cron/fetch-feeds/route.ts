import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthorizedCron } from '@/lib/cron-auth';
import { isDbConfigured } from '@/lib/db';
import { ingestFeeds } from '@/lib/threats/ingest';
import { cleanupStale, threatTopicStats } from '@/lib/threats/store';
import { changedTopics, pingTargets } from '@/lib/threats/topics';
import { loadAllTopicSummaries } from '@/lib/threats/topic-view';
import { pingIndexNow } from '@/lib/indexnow';

/**
 * GET /api/cron/fetch-feeds/ — read every threat feed and store new items, then refresh the
 * pages that show them. Called every 2 hours by the Vercel schedule (vercel.json) with
 * `Authorization: Bearer <CRON_SECRET>`. Fails closed: 401 when the secret is unset or wrong.
 * Each run also applies retention (cleanupStale): reports older than 90 days, stale rejected items
 * and expired rate-limit rows are deleted.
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
  const runStart = new Date(started - 60_000); // margin for app vs database clock skew (fetched_at defaults to now())
  const summary = await ingestFeeds();
  const cleaned = await cleanupStale().catch((err) => {
    console.error('[threats] cleanup failed:', err instanceof Error ? err.message : err);
    return null;
  });
  let indexNow: Awaited<ReturnType<typeof pingIndexNow>> | null = null;
  if (summary.stored > 0) {
    revalidatePath('/threats');
    revalidatePath('/threats/feed.xml');
    revalidatePath('/threats/[category]', 'page');
    revalidatePath('/threats/[category]/feed.xml', 'page');
    revalidatePath('/sitemap.xml');
    revalidatePath('/');
    const changed = await threatTopicStats()
      .then((stats) => changedTopics(stats, runStart))
      .catch(() => []);
    const summaries = await loadAllTopicSummaries();
    indexNow = await pingIndexNow(pingTargets(changed, summaries.map((t) => ({ id: t.topic.id, indexable: t.indexable }))));
  }
  console.log(
    `[threats] ${summary.sourcesProcessed} feeds, ${summary.stored} stored, ${summary.rejected} rejected, ` +
      `${summary.duplicates} duplicates, ${summary.errors.length} errors, ${summary.sourcesSkipped} skipped, ${Date.now() - started} ms` +
      (indexNow ? `, indexnow ${indexNow.sent ? `sent ${indexNow.urls.length}` : `not sent${indexNow.error ? ` (${indexNow.error})` : ''}`}` : ''),
  );
  return NextResponse.json({ ...summary, cleaned, indexNow, ms: Date.now() - started });
}

export const GET = handle;
export const POST = handle;
