/**
 * Everything a topic hub page (and its metadata, RSS and sitemap entry) shows, read safely:
 * a missing database gives a hub with no reports, never an error.
 */
import { cache } from 'react';
import type { AIFailure } from '@/app/failures/types';
import { FEED_RETENTION_DAYS } from '@/lib/threats/store';
import { getThreatFeed } from '@/lib/threats/feed-view';
import { getThreatTopic, isTopicIndexable, matchingFailures, type ThreatTopic } from '@/lib/threats/topics';
import type { ThreatView } from '@/lib/threats/view';

export const HUB_REPORT_LIMIT = 30;

export interface TopicPageData {
  topic: ThreatTopic;
  reports: ThreatView[];
  incidents: AIFailure[];
  indexable: boolean;
  /** Newest report's date, or null with no reports. */
  updatedAt: string | null;
}

export const loadTopicPage = cache(async (id: string): Promise<TopicPageData | null> => {
  const topic = getThreatTopic(id);
  if (!topic) return null;
  const reports = await getThreatFeed({ category: topic.id, limit: HUB_REPORT_LIMIT, sinceDays: FEED_RETENTION_DAYS });
  const incidents = matchingFailures(topic.id);
  return {
    topic,
    reports,
    incidents,
    indexable: isTopicIndexable(reports.length, incidents.length),
    updatedAt: reports[0]?.publishedAt ?? null,
  };
});
