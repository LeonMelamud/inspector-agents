/**
 * What a topic hub shows, from its reports: the one rule shared by the hub page, the sitemap and
 * the IndexNow ping, so they agree on which hubs are indexable. Pure: no database, no React.
 */
import type { AIFailure } from '@/app/failures/types';
import { matchesCategoryRule } from '@/lib/threats/classify';
import { isTopicIndexable, matchingFailures, type ThreatTopic } from '@/lib/threats/topics';
import type { ThreatView } from '@/lib/threats/view';

/** Reports listed on a hub (the count covers all of them). */
export const HUB_REPORT_LIMIT = 30;

export interface TopicSummary {
  topic: ThreatTopic;
  /** Newest reports that match the topic's own rule, at most HUB_REPORT_LIMIT. */
  reports: ThreatView[];
  /** Every matching report given, not capped by the display limit. */
  reportCount: number;
  incidents: AIFailure[];
  indexable: boolean;
  /** Newest matching report's date, or null with none. */
  updatedAt: string | null;
}

/** `reports` are the topic's reports, newest first. Items that reached the topic only as the classifier's fallback are dropped. */
export function summarizeTopic(topic: ThreatTopic, reports: ThreatView[]): TopicSummary {
  const matching = reports.filter((r) => matchesCategoryRule(topic.id, `${r.title} ${r.summary}`));
  const incidents = matchingFailures(topic.id);
  return {
    topic,
    reports: matching.slice(0, HUB_REPORT_LIMIT),
    reportCount: matching.length,
    incidents,
    indexable: isTopicIndexable(matching.length, incidents.length),
    updatedAt: matching[0]?.publishedAt ?? null,
  };
}
