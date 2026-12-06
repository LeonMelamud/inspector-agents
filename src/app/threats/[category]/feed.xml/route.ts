import { THREAT_TOPICS, getThreatTopic, topicUrl } from '@/lib/threats/topics';
import { FEED_CADENCE, getThreatFeed } from '@/lib/threats/feed-view';
import { renderThreatRss, RSS_HEADERS } from '@/lib/threats/rss';

/** GET /threats/<topic>/feed.xml — RSS 2.0 of the newest 20 reports in one topic. */
export const revalidate = 600;
export const dynamicParams = false;

export function generateStaticParams() {
  return THREAT_TOPICS.map((t) => ({ category: t.id }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ category: string }> }) {
  const topic = getThreatTopic((await params).category);
  if (!topic) return new Response('Not found', { status: 404 });
  const items = await getThreatFeed({ category: topic.id, limit: 20 });
  const xml = renderThreatRss({
    items,
    title: `InspectAgents: ${topic.label} reports`,
    link: topicUrl(topic.id),
    selfUrl: `${topicUrl(topic.id)}feed.xml`,
    description: `${topic.label}: AI security reports from security and AI news sources. Updated ${FEED_CADENCE}.`,
  });
  return new Response(xml, { headers: RSS_HEADERS });
}
