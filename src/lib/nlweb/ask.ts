/**
 * NLWeb v0.55 /ask over the failures database.
 *
 * Retrieval only: the question is split into terms and failures are ranked by where the
 * terms appear (title and company weigh most). There is no language model here, so the
 * "summarize" mode is not offered and no SearchSummary item is ever produced.
 */
import { failures } from '@/app/failures/data';
import type { AIFailure } from '@/app/failures/types';
import { tokenize } from '@/lib/mcp/docs';

export const NLWEB_VERSION = '0.55';
const SITE = 'https://inspectagents.com';
const MAX_RESULTS = 10;
const MAX_QUERY_LENGTH = 1000;

export interface AskRequest {
  query?: { text?: unknown; site?: unknown };
  prefer?: { streaming?: unknown; response_format?: unknown; mode?: unknown };
  meta?: unknown;
}

export type AskOutcome =
  | { kind: 'answer'; results: Record<string, unknown>[] }
  | { kind: 'failure'; code: string; message: string };

function countIn(haystack: string, term: string): number {
  let n = 0;
  let i = haystack.indexOf(term);
  while (i !== -1 && n < 10) {
    n++;
    i = haystack.indexOf(term, i + term.length);
  }
  return n;
}

function score(f: AIFailure, terms: string[]): number {
  const title = f.title.toLowerCase();
  const company = f.company.toLowerCase();
  const category = f.category.toLowerCase();
  const body = `${f.description} ${f.impact}`.toLowerCase();
  let total = 0;
  let matched = 0;
  for (const t of terms) {
    const s = 4 * countIn(title, t) + 3 * countIn(company, t) + 3 * countIn(category, t) + countIn(body, t);
    if (s > 0) matched++;
    total += s;
  }
  // At least half of the question's terms must match; fuller matches rank first
  if (matched === 0 || matched < Math.ceil(terms.length / 2)) return 0;
  return total * (matched / terms.length);
}

function toItem(f: AIFailure, relevance: number): Record<string, unknown> {
  const url = `${SITE}/failures/${f.id}/`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    url,
    name: f.title,
    description: f.description,
    about: { '@type': 'Organization', name: f.company },
    keywords: [f.category, `${f.severity} severity`],
    dateCreated: f.date,
    score: Math.round(relevance * 100) / 100,
    grounding: { source: f.source, sourceUrl: f.sourceUrl },
  };
}

/** Validate an /ask request and run the search. Never throws on bad input. */
export function ask(req: AskRequest): AskOutcome {
  const text = req?.query?.text;
  if (typeof text !== 'string' || text.trim() === '') {
    return { kind: 'failure', code: 'INVALID_QUERY', message: 'query.text must be a non-empty string.' };
  }
  if (text.length > MAX_QUERY_LENGTH) {
    return { kind: 'failure', code: 'INVALID_QUERY', message: `query.text is limited to ${MAX_QUERY_LENGTH} characters.` };
  }
  const format = req.prefer?.response_format;
  if (format !== undefined && format !== 'conversational_search') {
    return { kind: 'failure', code: 'UNSUPPORTED_FORMAT', message: 'Only the conversational_search response format is supported.' };
  }
  const mode = req.prefer?.mode;
  if (mode !== undefined) {
    const modes = String(mode).split(',').map((m) => m.trim()).filter(Boolean);
    if (!modes.includes('list')) {
      return { kind: 'failure', code: 'UNSUPPORTED_MODE', message: 'Only list mode is supported: results are retrieved, not summarized.' };
    }
  }

  const terms = [...new Set(tokenize(text))];
  if (terms.length === 0) {
    return { kind: 'failure', code: 'INVALID_QUERY', message: 'query.text has no searchable words.' };
  }
  const ranked = failures
    .map((f) => ({ f, s: score(f, terms) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, MAX_RESULTS);
  if (ranked.length === 0) {
    return { kind: 'failure', code: 'NO_RESULTS', message: 'No documented AI failure matches the question.' };
  }
  return { kind: 'answer', results: ranked.map(({ f, s }) => toItem(f, s)) };
}

export function jsonBody(outcome: AskOutcome): Record<string, unknown> {
  if (outcome.kind === 'failure') {
    return { _meta: { response_type: 'failure', version: NLWEB_VERSION }, error: { code: outcome.code, message: outcome.message } };
  }
  return {
    _meta: { response_type: 'answer', response_format: 'conversational_search', version: NLWEB_VERSION },
    results: outcome.results,
  };
}

/** Server-Sent Events per NLWeb 6.1: start, one result per item (or error), complete. */
export function sseBody(outcome: AskOutcome): string {
  const ev = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
  const meta = { response_type: outcome.kind, version: NLWEB_VERSION };
  let out = ev('start', { _meta: { ...meta, ...(outcome.kind === 'answer' ? { response_format: 'conversational_search' } : {}), streaming: true } });
  if (outcome.kind === 'failure') {
    out += ev('error', { _meta: meta, error: { code: outcome.code, message: outcome.message } });
  } else {
    outcome.results.forEach((item, index) => {
      out += ev('result', { index, item });
    });
  }
  out += ev('complete', { _meta: meta });
  return out;
}
