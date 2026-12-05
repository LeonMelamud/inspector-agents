import { FEED_CADENCE, getThreatFeed } from '@/lib/threats/feed-view';
import { escapeHtml } from '@/lib/visitor-emails';

/** GET /threats/feed.xml — RSS 2.0 of the newest 20 threat reports. */
export const revalidate = 600;

export async function GET() {
  const items = await getThreatFeed({ limit: 20 });
  const xmlItems = items
    .map(
      (i) => `    <item>
      <title>${escapeHtml(i.title)}</title>
      <link>${escapeHtml(i.url)}</link>
      <guid isPermaLink="false">inspectagents-threat-${i.id}</guid>
      <pubDate>${new Date(i.publishedAt).toUTCString()}</pubDate>
      <category>${escapeHtml(i.categoryLabel)}</category>
      <source url="https://inspectagents.com/threats/feed.xml">${escapeHtml(i.source)}</source>
      <description>${escapeHtml(i.summary)}</description>
    </item>`,
    )
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>InspectAgents: live AI threat feed</title>
    <link>https://inspectagents.com/threats/</link>
    <atom:link href="https://inspectagents.com/threats/feed.xml" rel="self" type="application/rss+xml" />
    <description>AI security reports: attacks on and by AI agents, LLMs and chatbots. Updated ${FEED_CADENCE}.</description>
    <language>en</language>
${xmlItems}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=600, s-maxage=600' },
  });
}
