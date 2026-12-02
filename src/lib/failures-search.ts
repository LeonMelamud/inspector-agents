/**
 * Failure search shared by the MCP tool search_failures and GET /api/v1/failures/.
 */

import { failures } from '@/app/failures/data';
import type { AIFailure } from '@/app/failures/types';

export const FAILURE_CATEGORIES = [
  'Hallucination',
  'Prompt Injection',
  'Security',
  'Bias',
  'Jailbreak',
  'Misinformation',
  'Privacy',
  'Safety',
] as const;

export const FAILURE_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'] as const;

export type FailureCategory = (typeof FAILURE_CATEGORIES)[number];
export type FailureSeverity = (typeof FAILURE_SEVERITIES)[number];

export interface FailureFilters {
  query?: string;
  category?: FailureCategory;
  severity?: FailureSeverity;
  year?: number;
}

/** A failure record with `cost` always present (null when unknown). */
export type FailureRecord = Omit<AIFailure, 'cost'> & { cost: string | null };

export function toFailureRecord(f: AIFailure): FailureRecord {
  return {
    id: f.id,
    title: f.title,
    company: f.company,
    date: f.date,
    category: f.category,
    severity: f.severity,
    description: f.description,
    impact: f.impact,
    cost: f.cost ?? null,
    source: f.source,
    sourceUrl: f.sourceUrl,
    prevention: f.prevention,
  };
}

export function filterFailures(filters: FailureFilters): AIFailure[] {
  let results = [...failures];
  if (filters.query) {
    const q = filters.query.toLowerCase();
    results = results.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.company.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.impact.toLowerCase().includes(q),
    );
  }
  if (filters.category) results = results.filter((f) => f.category === filters.category);
  if (filters.severity) results = results.filter((f) => f.severity === filters.severity);
  if (filters.year) results = results.filter((f) => new Date(f.date).getFullYear() === filters.year);
  return results;
}

export function findFailure(id: string): AIFailure | undefined {
  return failures.find((f) => f.id === id);
}
