/**
 * Server side of the Exposure Check: the pool of real incidents it can match, built from the
 * curated database (the worst and newest few per category), so the browser gets ~30 small
 * cards instead of the whole dataset.
 */
import { failures } from '@/app/failures/data';
import type { AIFailure } from '@/app/failures/types';
import {
  bySeverityThenNewest,
  matchIncidents,
  type ExposureAnswers,
  type IncidentCandidate,
  type MatchedIncident,
} from '@/lib/exposure';

function shortCompany(company: string): string {
  return company.split(' (')[0].trim();
}

function tldr(f: AIFailure): string {
  const first = f.impact.split(/(?<=[.!?])\s+/)[0] ?? f.impact;
  return first.length <= 180 ? first : `${first.slice(0, first.lastIndexOf(' ', 176))}…`;
}

export function toCandidate(f: AIFailure): IncidentCandidate {
  return {
    id: f.id,
    title: f.title,
    company: shortCompany(f.company),
    year: f.date.slice(0, 4),
    date: f.date,
    category: f.category,
    severity: f.severity,
    tldr: tldr(f),
    cost: f.cost ?? null,
  };
}

export function buildIncidentPool(source: AIFailure[] = failures, perCategory = 4): IncidentCandidate[] {
  const byCategory = new Map<string, IncidentCandidate[]>();
  for (const c of source.map(toCandidate)) {
    byCategory.set(c.category, [...(byCategory.get(c.category) ?? []), c]);
  }
  return [...byCategory.values()].flatMap((list) => list.sort(bySeverityThenNewest).slice(0, perCategory));
}

export const INCIDENT_POOL: IncidentCandidate[] = buildIncidentPool();

export function matchRealIncidents(answers: ExposureAnswers, n = 3): MatchedIncident[] {
  return matchIncidents(answers, INCIDENT_POOL, n);
}
