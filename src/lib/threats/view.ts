/** Pure view types and helpers for the threat feed: safe to import from client components. */
import type { ThreatCategory } from '@/lib/threats/classify';

export const FEED_CADENCE = 'every 2 hours';

export interface ThreatView {
  id: number;
  url: string;
  title: string;
  summary: string;
  source: string;
  publishedAt: string;
  category: ThreatCategory;
  categoryLabel: string;
  severity: 'high' | 'medium' | 'low';
}

/** "3h ago", "2d ago" — computed against `now` so server and tests agree. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const s = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86_400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86_400)}d ago`;
}
