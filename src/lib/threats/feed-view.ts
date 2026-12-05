/**
 * Safe reads for pages, the RSS feed, REST and MCP: a missing or failing database gives an
 * empty feed, never an error page.
 */
import { categoryLabel, THREAT_CATEGORY_IDS, type ThreatCategory } from '@/lib/threats/classify';
import { countThreatsSince, lastFetchedAt, latestThreats, type ThreatItem } from '@/lib/threats/store';

export { FEED_CADENCE, timeAgo, type ThreatView } from '@/lib/threats/view';
import { type ThreatView } from '@/lib/threats/view';

export function toThreatView(t: ThreatItem): ThreatView {
  return {
    id: t.id,
    url: t.url,
    title: t.title,
    summary: t.summary,
    source: t.sourceName,
    publishedAt: t.publishedAt.toISOString(),
    category: t.category,
    categoryLabel: categoryLabel(t.category),
    severity: t.severity,
  };
}

export function isThreatCategory(value: string): value is ThreatCategory {
  return (THREAT_CATEGORY_IDS as string[]).includes(value);
}

export async function getThreatFeed(opts: { limit?: number; category?: ThreatCategory; sinceDays?: number } = {}): Promise<ThreatView[]> {
  try {
    return (await latestThreats(opts)).map(toThreatView);
  } catch (err) {
    console.error('[threats] feed read failed:', err instanceof Error ? err.message : err);
    return [];
  }
}

export async function getThreatStats(): Promise<{ lastSevenDays: number; updatedAt: string | null }> {
  try {
    const [lastSevenDays, updated] = await Promise.all([countThreatsSince(7), lastFetchedAt()]);
    return { lastSevenDays, updatedAt: updated ? updated.toISOString() : null };
  } catch (err) {
    console.error('[threats] stats read failed:', err instanceof Error ? err.message : err);
    return { lastSevenDays: 0, updatedAt: null };
  }
}
