import type { MetadataRoute } from 'next';
import { failures } from './failures/data';
import { SITEMAP_ROUTES } from '@/lib/site-routes';

const BASE_URL = 'https://inspectagents.com';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...SITEMAP_ROUTES.map((route) => ({
      url: `${BASE_URL}${route}/`,
      changeFrequency: 'weekly' as const,
      priority: route === '' ? 1 : 0.7,
    })),
    ...failures.map((f) => ({
      url: `${BASE_URL}/failures/${f.id}/`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
