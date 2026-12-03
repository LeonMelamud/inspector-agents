/**
 * Schema Feed (NLWeb Schema Feeds spec v0.1): every documented failure as one schema.org
 * object per line (JSON Lines). Listed in /.well-known/schemamap.xml.
 */
import { failures } from '@/app/failures/data';

export const dynamic = 'force-static';

const SITE = 'https://inspectagents.com';

export function GET() {
  const lines = failures.map((f) => {
    const url = `${SITE}/failures/${f.id}/`;
    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Article',
      '@id': url,
      url,
      headline: f.title,
      description: f.description,
      about: { '@type': 'Organization', name: f.company },
      keywords: [f.category, `${f.severity} severity`],
      isBasedOn: f.sourceUrl,
      publisher: { '@type': 'Organization', name: 'InspectAgents', url: SITE },
    });
  });
  return new Response(lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'application/jsonl; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
