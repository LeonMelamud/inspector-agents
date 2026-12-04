/**
 * Read every feed, keep AI-security items, store them. The batching under a time budget and
 * the two duplicate checks (normalized URL, content hash) follow the Robots site pipeline;
 * the relevance and category rules are this site's own (relevance.ts, classify.ts).
 *
 * - Feeds run in parallel batches. No new batch starts after budgetMs; the rest wait for the
 *   next run (sourcesSkipped). The first batch always runs.
 * - One bad feed (HTTP error, malformed XML, timeout) records its error and the run goes on.
 * - Off-topic items are stored as REJECTED with a reason, so they are not re-checked.
 * - Items older than maxAgeDays are ignored; a date in the future is clamped to now.
 */
import Parser from 'rss-parser';
import { FEED_SOURCES, type FeedSource } from '@/lib/threats/sources';
import { assessThreatRelevance } from '@/lib/threats/relevance';
import { classifyThreat, severityHint } from '@/lib/threats/classify';
import { contentHash, normalizeUrl, stripHtml, truncate } from '@/lib/threats/text';
import { enabledSourcesByStaleness, insertItem, recordSourceResult, syncSources } from '@/lib/threats/store';

const USER_AGENT = 'InspectAgents threat feed/1.0 (+https://inspectagents.com/threats/)';
const parser = new Parser();

export interface IngestOptions {
  sources?: FeedSource[];
  fetchImpl?: typeof fetch;
  /** Milliseconds clock for the time budget. */
  clock?: () => number;
  /** Wall-clock date for item ages and timestamps. */
  now?: () => Date;
  batchSize?: number;
  budgetMs?: number;
  perFeedTimeoutMs?: number;
  maxAgeDays?: number;
}

export interface IngestSummary {
  sourcesProcessed: number;
  sourcesSkipped: number;
  stored: number;
  rejected: number;
  duplicates: number;
  errors: Array<{ source: string; error: string }>;
}

interface SourceResult {
  stored: number;
  rejected: number;
  duplicates: number;
  error?: string;
}

async function fetchFeed(url: string, fetchImpl: typeof fetch, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    return await parser.parseString(xml);
  } catch (err) {
    if (controller.signal.aborted) throw new Error(`timeout after ${timeoutMs} ms`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function ingestSource(source: FeedSource, opts: Required<Pick<IngestOptions, 'fetchImpl' | 'perFeedTimeoutMs' | 'maxAgeDays'>> & { now: Date }): Promise<SourceResult> {
  const result: SourceResult = { stored: 0, rejected: 0, duplicates: 0 };
  try {
    const feed = await fetchFeed(source.url, opts.fetchImpl, opts.perFeedTimeoutMs);
    const oldest = opts.now.getTime() - opts.maxAgeDays * 864e5;
    for (const item of feed.items ?? []) {
      const title = stripHtml(item.title ?? '').trim();
      const link = (item.link ?? '').trim();
      if (!title || !/^https?:\/\//i.test(link)) continue;

      const parsed = item.isoDate ? new Date(item.isoDate) : opts.now;
      const time = Number.isNaN(parsed.getTime()) ? opts.now.getTime() : parsed.getTime();
      if (time < oldest) continue;
      const publishedAt = new Date(Math.min(time, opts.now.getTime()));

      const summary = truncate(stripHtml(item.contentSnippet ?? item.summary ?? item.content ?? ''), 400);
      const text = `${title} ${summary}`;
      const relevance = assessThreatRelevance({ title, summary, kind: source.kind });
      const inserted = await insertItem({
        url: normalizeUrl(link),
        contentHash: contentHash(text),
        title: truncate(title, 300),
        summary,
        sourceId: source.id,
        sourceName: source.name,
        publishedAt,
        category: classifyThreat(text),
        severity: severityHint(text),
        status: relevance.relevant ? 'PUBLISHED' : 'REJECTED',
        rejectionReason: relevance.relevant ? null : relevance.reason ?? 'not relevant',
      });
      if (!inserted) result.duplicates++;
      else if (relevance.relevant) result.stored++;
      else result.rejected++;
    }
    await recordSourceResult(source.id, null, opts.now);
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    await recordSourceResult(source.id, result.error, opts.now).catch(() => undefined);
  }
  return result;
}

export async function ingestFeeds({
  sources = FEED_SOURCES,
  fetchImpl = fetch,
  clock = Date.now,
  now = () => new Date(),
  batchSize = 8,
  budgetMs = 35_000,
  perFeedTimeoutMs = 10_000,
  maxAgeDays = 30,
}: IngestOptions = {}): Promise<IngestSummary> {
  const started = clock();
  await syncSources(sources);
  const byId = new Map(sources.map((s) => [s.id, s]));
  const active = (await enabledSourcesByStaleness([...byId.keys()])).map((id) => byId.get(id)!);

  const summary: IngestSummary = { sourcesProcessed: 0, sourcesSkipped: 0, stored: 0, rejected: 0, duplicates: 0, errors: [] };
  for (let i = 0; i < active.length; i += batchSize) {
    if (i > 0 && clock() - started > budgetMs) {
      summary.sourcesSkipped = active.length - i;
      break;
    }
    const batch = active.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map((s) => ingestSource(s, { fetchImpl, perFeedTimeoutMs, maxAgeDays, now: now() })),
    );
    results.forEach((r, j) => {
      summary.sourcesProcessed++;
      summary.stored += r.stored;
      summary.rejected += r.rejected;
      summary.duplicates += r.duplicates;
      if (r.error) summary.errors.push({ source: batch[j].name, error: r.error });
    });
  }
  return summary;
}
