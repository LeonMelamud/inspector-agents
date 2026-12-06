import type { MetadataRoute } from 'next';
import { failures } from './failures/data';
import { SITEMAP_ROUTES } from '@/lib/site-routes';
import { loadAllTopicSummaries } from '@/lib/threats/topic-view';

const BASE_URL = 'https://inspectagents.com';

// Rebuilt at most hourly, and right after each feed run that stores reports (revalidatePath).
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Hubs that are indexable, by the same rule the hub pages use for noindex (topic-summary.ts).
  // An unreachable database gives hubs without reports, never a failed sitemap.
  const topics = await loadAllTopicSummaries();
  const newest = topics.reduce<string | null>((d, t) => (t.updatedAt && (!d || t.updatedAt > d) ? t.updatedAt : d), null);
  const hubs = topics
    .filter((t) => t.indexable)
    .map((t) => ({
      url: `${BASE_URL}/threats/${t.topic.id}/`,
      ...(t.updatedAt ? { lastModified: t.updatedAt } : {}),
      changeFrequency: 'daily' as const,
      priority: 0.7,
    }));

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
