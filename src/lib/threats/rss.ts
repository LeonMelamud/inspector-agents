import { escapeHtml } from '@/lib/visitor-emails';
import type { ThreatView } from '@/lib/threats/view';

/** RSS 2.0 for threat reports: the main feed and each topic's feed. Every value is escaped. */
export function renderThreatRss({
  items,
  title,
  link,
  selfUrl,
  description,
}: {
  items: ThreatView[];
  title: string;
  link: string;
  selfUrl: string;
  description: string;
}): string {
  const xmlItems = items
    .map(
      (i) => `    <item>
      <title>${escapeHtml(i.title)}</title>
      <link>${escapeHtml(i.url)}</link>
      <guid isPermaLink="false">inspectagents-threat-${i.id}</guid>
      <pubDate>${new Date(i.publishedAt).toUTCString()}</pubDate>
      <category>${escapeHtml(i.categoryLabel)}</category>
      <source url="${escapeHtml(selfUrl)}">${escapeHtml(i.source)}</source>
      <description>${escapeHtml(i.summary)}</description>
    </item>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHtml(title)}</title>
    <link>${escapeHtml(link)}</link>
    <atom:link href="${escapeHtml(selfUrl)}" rel="self" type="application/rss+xml" />
    <description>${escapeHtml(description)}</description>
    <language>en</language>
${xmlItems}
  </channel>
</rss>
`;
}

export const RSS_HEADERS = { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=600, s-maxage=600' };
