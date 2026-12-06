import type { MetadataRoute } from 'next';
import { failures } from './failures/data';
import { SITEMAP_ROUTES } from '@/lib/site-routes';
import { threatTopicStats } from '@/lib/threats/store';
import { THREAT_TOPICS, isTopicIndexable, matchingFailures } from '@/lib/threats/topics';

const BASE_URL = 'https://inspectagents.com';

// Rebuilt at most hourly, and right after each feed run that stores reports (revalidatePath).
export const revalidate = 3600;

/** Per-topic report counts; an unreachable database lists no hubs rather than failing the sitemap. */
async function topicStats() {
  try {
    return await threatTopicStats();
  } catch (err) {
    console.error('[sitemap] topic stats failed:', err instanceof Error ? err.message : err);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const stats = await topicStats();
  const byTopic = new Map(stats.map((s) => [s.category, s]));
  const newest = stats.reduce<Date | null>((d, s) => (s.latestPublishedAt && (!d || s.latestPublishedAt > d) ? s.latestPublishedAt : d), null);

  const hubs = THREAT_TOPICS.flatMap((t) => {
    const s = byTopic.get(t.id);
    if (!isTopicIndexable(s?.count ?? 0, matchingFailures(t.id).length)) return [];
    return [
      {
        url: `${BASE_URL}/threats/${t.id}/`,
        ...(s?.latestPublishedAt ? { lastModified: s.latestPublishedAt } : {}),
        changeFrequency: 'daily' as const,
        priority: 0.7,
      },
    ];
  });

  return [
    ...SITEMAP_ROUTES.map((route) => ({
      url: `${BASE_URL}${route}/`,
      ...(route === '/threats' && newest ? { lastModified: newest } : {}),
      changeFrequency: route === '/threats' ? ('hourly' as const) : ('weekly' as const),
      priority: route === '' ? 1 : 0.7,
    })),
    ...hubs,
    ...failures.map((f) => ({
      url: `${BASE_URL}/failures/${f.id}/`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
