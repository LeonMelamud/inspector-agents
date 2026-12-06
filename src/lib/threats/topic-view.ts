/**
 * Topic hub data read safely (a missing database gives hubs with no reports, never an error),
 * for the hub pages, the sitemap and the feed run's IndexNow ping.
 */
import { cache } from 'react';
import { FEED_RETENTION_DAYS } from '@/lib/threats/store';
import { getThreatFeed } from '@/lib/threats/feed-view';
import { THREAT_TOPICS, getThreatTopic, type ThreatTopic } from '@/lib/threats/topics';
import { summarizeTopic, type TopicSummary } from '@/lib/threats/topic-summary';

/** Reports read per topic: the store's maximum. A topic at this many shows its count as "100+". */
export const TOPIC_FETCH_LIMIT = 100;

export interface TopicPageData extends TopicSummary {
  /** True when the read hit TOPIC_FETCH_LIMIT, so the real count may be higher. */
  countCapped: boolean;
}

async function load(topic: ThreatTopic): Promise<TopicPageData> {
  const fetched = await getThreatFeed({ category: topic.id, limit: TOPIC_FETCH_LIMIT, sinceDays: FEED_RETENTION_DAYS });
  return { ...summarizeTopic(topic, fetched), countCapped: fetched.length >= TOPIC_FETCH_LIMIT };
}

export const loadTopicPage = cache(async (id: string): Promise<TopicPageData | null> => {
  const topic = getThreatTopic(id);
  return topic ? load(topic) : null;
});

export async function loadAllTopicSummaries(): Promise<TopicPageData[]> {
  return Promise.all(THREAT_TOPICS.map(load));
}
