/**
 * Postgres access for the threat feed (feed_sources, feed_items). Read helpers return empty
 * values without a database, so pages render their empty state.
 */
import { isDbConfigured, query } from '@/lib/db';
import type { FeedSource } from '@/lib/threats/sources';
import type { ThreatCategory, ThreatSeverity } from '@/lib/threats/classify';

export interface NewFeedItem {
  url: string;
  contentHash: string;
  title: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  publishedAt: Date;
  category: ThreatCategory;
  severity: ThreatSeverity;
  status: 'PUBLISHED' | 'REJECTED';
  rejectionReason: string | null;
}

export interface ThreatItem {
  id: number;
  url: string;
  title: string;
  summary: string;
  sourceName: string;
  publishedAt: Date;
  category: ThreatCategory;
  severity: ThreatSeverity;
}

export async function syncSources(sources: FeedSource[]): Promise<void> {
  for (const s of sources) {
    await query(
      `insert into feed_sources (id, name, feed_url, kind) values ($1, $2, $3, $4)
       on conflict (id) do update set name = excluded.name, feed_url = excluded.feed_url, kind = excluded.kind`,
      [s.id, s.name, s.url, s.kind],
    );
  }
}

/** The enabled rows among the given sources (a source disabled in the table is skipped). */
export async function enabledSourceIds(ids: string[]): Promise<Set<string>> {
  const rows = await query<{ id: string }>('select id from feed_sources where enabled and id = any($1)', [ids]);
  return new Set(rows.map((r) => r.id));
}

/** Insert one item; false when its URL or content hash is already stored. */
export async function insertItem(item: NewFeedItem): Promise<boolean> {
  const rows = await query<{ id: string }>(
    `insert into feed_items (url, content_hash, title, summary, source_id, source_name, published_at,
                             category, severity, status, rejection_reason)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     on conflict do nothing
     returning id`,
    [
      item.url,
      item.contentHash,
      item.title,
      item.summary,
      item.sourceId,
      item.sourceName,
      item.publishedAt,
      item.category,
      item.severity,
      item.status,
      item.rejectionReason,
    ],
  );
  return rows.length > 0;
}

export async function recordSourceResult(id: string, error: string | null, now: Date): Promise<void> {
  if (error) {
    await query(
      `update feed_sources set last_fetched_at = $2, last_status = 'error', last_error = $3,
       consecutive_failures = consecutive_failures + 1 where id = $1`,
      [id, now, error.slice(0, 300)],
    );
  } else {
    await query(
      `update feed_sources set last_fetched_at = $2, last_status = 'ok', last_error = null,
       consecutive_failures = 0 where id = $1`,
      [id, now],
    );
  }
}

interface ItemRow {
  id: string;
  url: string;
  title: string;
  summary: string;
  source_name: string;
  published_at: Date;
  category: ThreatCategory;
  severity: ThreatSeverity;
}

export async function latestThreats({
  limit = 20,
  category,
  sinceDays,
  now = new Date(),
}: { limit?: number; category?: string; sinceDays?: number; now?: Date } = {}): Promise<ThreatItem[]> {
  if (!isDbConfigured()) return [];
  const params: unknown[] = [Math.max(1, Math.min(limit, 100))];
  const where = ["status = 'PUBLISHED'"];
  if (category) {
    params.push(category);
    where.push(`category = $${params.length}`);
  }
  if (sinceDays) {
    params.push(new Date(now.getTime() - sinceDays * 864e5));
    where.push(`published_at >= $${params.length}`);
  }
  const rows = await query<ItemRow>(
    `select id, url, title, summary, source_name, published_at, category, severity from feed_items
     where ${where.join(' and ')} order by published_at desc, id desc limit $1`,
    params,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    url: r.url,
    title: r.title,
    summary: r.summary,
    sourceName: r.source_name,
    publishedAt: r.published_at,
    category: r.category,
    severity: r.severity,
  }));
}

export async function countThreatsSince(days: number, now: Date = new Date()): Promise<number> {
  if (!isDbConfigured()) return 0;
  const [row] = await query<{ n: string }>(
    `select count(*) as n from feed_items where status = 'PUBLISHED' and published_at >= $1`,
    [new Date(now.getTime() - days * 864e5)],
  );
  return Number(row.n);
}

/** When the feed last stored anything (for the "updated" label). */
export async function lastFetchedAt(): Promise<Date | null> {
  if (!isDbConfigured()) return null;
  const [row] = await query<{ at: Date | null }>(`select max(last_fetched_at) as at from feed_sources where last_status = 'ok'`);
  return row?.at ?? null;
}
