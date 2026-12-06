import { FEED_CADENCE, getThreatFeed } from '@/lib/threats/feed-view';
import { renderThreatRss, RSS_HEADERS } from '@/lib/threats/rss';

/** GET /threats/feed.xml — RSS 2.0 of the newest 20 threat reports. Topic feeds: /threats/<topic>/feed.xml */
export const revalidate = 600;

export async function GET() {
  const items = await getThreatFeed({ limit: 20 });
  const xml = renderThreatRss({
    items,
    title: 'InspectAgents: live AI threat feed',
    link: 'https://inspectagents.com/threats/',
    selfUrl: 'https://inspectagents.com/threats/feed.xml',
    description: `AI security reports: attacks on and by AI agents, LLMs and chatbots. Updated ${FEED_CADENCE}.`,
  });
  return new Response(xml, { headers: RSS_HEADERS });
}
