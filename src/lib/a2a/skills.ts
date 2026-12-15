/**
 * The A2A agent's skills: what one incoming message asks for and the answer to it.
 *
 * Skills match the agent card (public/.well-known/agent-card.json) and run the same shared
 * functions as the MCP tools (src/lib/mcp/tools.ts), so both protocols give the same data.
 *
 * A message picks its skill in one of two ways:
 *   - Structured: a data part (or message/request metadata) naming `skill` with its arguments,
 *     e.g. { "skill": "search-ai-failures", "category": "Prompt Injection" }.
 *   - Free text: keywords choose the skill and its filters ("Find prompt injection incidents").
 *
 * submit-incident never records free text: directory crawlers send probe prompts to every skill
 * several times a day. A submission needs a data part with `type` and `message`.
 */

import { z } from 'zod';
import { failures } from '@/app/failures/data';
import type { AIFailure } from '@/app/failures/types';
import {
  FAILURE_CATEGORIES,
  FAILURE_SEVERITIES,
  filterFailures,
  toFailureRecord,
  type FailureCategory,
  type FailureSeverity,
} from '@/lib/failures-search';
import { CHECKLIST_ITEM_COUNT, CHECKLIST_SECTIONS, filterChecklist, type Severity } from '@/lib/mcp/data/checklist';
import { assessRisk, CURRENT_USAGE, RISK_FEARS, type CurrentUsage, type RiskFear } from '@/lib/risk-assessment';
import { FEEDBACK_TYPES, recordFeedback } from '@/lib/feedback';
import { validateIdempotencyKey } from '@/lib/idempotency';
import { consultationHelp } from '@/lib/consultation-help';
import { THREAT_CATEGORY_IDS, type ThreatCategory } from '@/lib/threats/classify';
import { FEED_CADENCE, getThreatFeed } from '@/lib/threats/feed-view';

export const SKILL_IDS = [
  'search-ai-failures',
  'assess-ai-risk',
  'get-testing-checklist',
  'get-threat-feed',
  'submit-incident',
] as const;

export type SkillId = (typeof SKILL_IDS)[number];

/** MCP tool names and other spellings accepted as a skill name */
const SKILL_ALIASES: Record<string, SkillId> = {
  search_failures: 'search-ai-failures',
  get_failure: 'search-ai-failures',
  assess_risk: 'assess-ai-risk',
  get_checklist: 'get-testing-checklist',
  get_threat_feed: 'get-threat-feed',
  submit_feedback: 'submit-incident',
};

export type TaskOutcomeState = 'completed' | 'input-required' | 'rejected';

export interface SkillRequest {
  /** All text parts of the message, joined */
  text: string;
  /** The first data part that is a JSON object */
  data?: Record<string, unknown>;
  /** Skill named in message or request metadata */
  skillHint?: string;
  /** X-Test-Mode on the request: submissions are validated, never recorded */
  test: boolean;
}

export interface SkillOutcome {
  skill: SkillId | 'capabilities';
  state: TaskOutcomeState;
  /** Plain-text answer for people and LLM clients */
  text: string;
  /** Structured result (same shape as the matching MCP tool's structuredContent) */
  data?: Record<string, unknown>;
  artifactName: string;
}

const SITE = 'https://inspectagents.com';

// ── Skill selection ─────────────────────────────────────────────────────────

export function resolveSkillName(name: unknown): SkillId | undefined {
  if (typeof name !== 'string') return undefined;
  const key = name.trim();
  if ((SKILL_IDS as readonly string[]).includes(key)) return key as SkillId;
  return SKILL_ALIASES[key];
}

/** Choose a skill from free text; `capabilities` for greetings and "what can you do?" */
export function detectSkill(text: string): SkillId | 'capabilities' {
  const t = text.toLowerCase();
  if (/\b(submit|report)\b/.test(t) && /\b(incident|failure|correction|feedback|issue)s?\b/.test(t)) {
    return 'submit-incident';
  }
  if (/check-?list|\bchecks\b|test plan|pre-?deployment|what should (i|we) test/.test(t)) return 'get-testing-checklist';
  if (/\bthreats?\b|\bnews\b|\bheadlines?\b|this week|right now|happening/.test(t)) return 'get-threat-feed';
  if (/\brisk|\bassess|readiness|how risky|is (it|my|our) .*\bsafe\b/.test(t)) return 'assess-ai-risk';
  if (
    /fail|incident|\bcases?\b|examples?|hallucinat|inject|jailbr|\bbias|privacy|leak|security|misinformation|safety|chatbot|severity|critical|\b20[12]\d\b/.test(
      t,
    )
  ) {
    return 'search-ai-failures';
  }
  if (isCapabilitiesQuestion(t)) return 'capabilities';
  return 'search-ai-failures';
}

/** Greetings and "what can you do?": the default probe directories send to a skill without examples */
export function isCapabilitiesQuestion(text: string): boolean {
  const t = text.toLowerCase().trim();
  return !t || /what (can|do) you|capabilit|^help\b|who are you|^(hello|hi|hey)\b|which skills/.test(t);
}

// ── Free-text parsing ───────────────────────────────────────────────────────

const CATEGORY_PATTERNS: Array<[FailureCategory, RegExp]> = [
  ['Prompt Injection', /prompt[- ]?injections?|\binjections?\b/],
  ['Hallucination', /hallucinat\w*|made[- ]up|fabricat\w*/],
  ['Jailbreak', /jailbr\w*/],
  ['Bias', /\bbias\w*|discriminat\w*|fairness/],
  ['Privacy', /privacy|data leaks?|\bleak\w*|\bpii\b|personal data/],
  ['Misinformation', /misinformation|disinformation|false information/],
  ['Security', /\bsecurity\b|\bhack\w*|exploit\w*|vulnerab\w*/],
  ['Safety', /\bsafety\b|harmful|dangerous/],
];

const STOPWORDS = new Set(
  (
    'a about across after all also an and any are as at be been by can could did do does documented ' +
    'example examples case cases failure failures fail failed find for from get give have i in incident ' +
    'incidents into is it list look me more most my need of on or our please related search severity ' +
    'show some tell than that the their them there these this those to us want was we were what when ' +
    'where which who with would you your ai agent agents chatbot chatbots bot bots llm llms model models ' +
    'real world recent latest known public database happened happen'
  ).split(' '),
);

export interface ParsedSearch {
  category?: FailureCategory;
  severity?: FailureSeverity;
  year?: number;
  keywords: string[];
}

export function parseSearchText(text: string): ParsedSearch {
  let rest = text.toLowerCase();
  const parsed: ParsedSearch = { keywords: [] };

  for (const [category, pattern] of CATEGORY_PATTERNS) {
    if (pattern.test(rest)) {
      parsed.category = category;
      rest = rest.replace(new RegExp(pattern.source, 'g'), ' ');
      break;
    }
  }

  const severity =
    rest.match(/\b(critical)\b/) ??
    rest.match(/\b(high|medium|low)[- ]severity\b/) ??
    rest.match(/\bseverity[:\s]+(critical|high|medium|low)\b/);
  if (severity) {
    parsed.severity = (severity[1][0].toUpperCase() + severity[1].slice(1)) as FailureSeverity;
    rest = rest.replace(severity[0], ' ');
  }

  const year = rest.match(/\b(20[12]\d)\b/);
  if (year) {
    parsed.year = Number(year[1]);
    rest = rest.replace(year[0], ' ');
  }

  parsed.keywords = [
    ...new Set(
      rest
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w)),
    ),
  ];
  return parsed;
}

function mentions(f: AIFailure, word: string): boolean {
  return [f.title, f.company, f.description, f.impact].some((s) => s.toLowerCase().includes(word));
}

function byDateDesc(a: AIFailure, b: AIFailure): number {
  return b.date.localeCompare(a.date);
}

/** Filter by the parsed fields, then rank by how many keywords each incident mentions. */
export function searchFromText(text: string): { parsed: ParsedSearch; matches: AIFailure[]; keywordsUsed: boolean } {
  const parsed = parseSearchText(text);
  const base = filterFailures({ category: parsed.category, severity: parsed.severity, year: parsed.year });
  const hasFilters = Boolean(parsed.category || parsed.severity || parsed.year);

  if (parsed.keywords.length === 0) {
    return { parsed, matches: [...base].sort(byDateDesc), keywordsUsed: false };
  }
  const scored = base
    .map((f) => ({ f, hits: parsed.keywords.filter((w) => mentions(f, w)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || byDateDesc(a.f, b.f));

  // Leftover words that match nothing do not empty a search the filters already answer
  if (scored.length === 0 && hasFilters) return { parsed, matches: [...base].sort(byDateDesc), keywordsUsed: false };
  return { parsed, matches: scored.map((x) => x.f), keywordsUsed: true };
}

const CHECKLIST_SECTION_PATTERNS: Array<[string, RegExp]> = [
  ['Hallucination', /hallucinat/],
  ['Prompt Injection', /inject/],
  ['Security', /security|privacy/],
  ['Jailbreak', /jailbr/],
  ['Output Validation', /output|validat/],
  ['Bias', /\bbias|fairness/],
  ['Content Moderation', /moderat/],
  ['Production Monitoring', /monitor/],
  ['Agentic', /agentic|tool[- ]use|\btools?\b/],
  ['Dark Pattern', /dark pattern/],
];

export function parseChecklistText(text: string): { severity?: Severity; section?: string } {
  const t = text.toLowerCase();
  const severity = t.match(/\b(critical|high|medium)\b/)?.[1] as Severity | undefined;
  const section = CHECKLIST_SECTION_PATTERNS.find(([, p]) => p.test(t))?.[0];
  return { severity, section };
}

const THREAT_PATTERNS: Array<[ThreatCategory, RegExp]> = [
  ['prompt-injection', /inject/],
  ['jailbreak', /jailbr/],
  ['supply-chain', /supply[- ]chain|\bmcp\b|plugin|extension|package/],
  ['deepfake-fraud', /deepfake|fraud|scam|phishing|impersonat/],
  ['regulation', /regulat|lawsuit|\blaw\b|legal|court|\bfine/],
  ['data-leak', /leak|breach|exfiltrat/],
  ['hallucination', /hallucinat/],
  ['agent-rogue', /rogue/],
  ['ai-attack', /attack|malware|cyber/],
];

export function parseThreatText(text: string): { category?: ThreatCategory } {
  const t = text.toLowerCase();
  return { category: THREAT_PATTERNS.find(([, p]) => p.test(t))?.[0] };
}

export function parseRiskText(text: string): { currentlyUsing: CurrentUsage; biggestFears: RiskFear[]; assumed: string[] } {
  const t = text.toLowerCase();
  const assumed: string[] = [];
  let currentlyUsing: CurrentUsage;
  if (/\b(live|in production|production|deployed|launched|already us\w*|we use|in use)\b/.test(t)) currentlyUsing = 'yes';
  else if (/\b(plan\w*|soon|pilot\w*|about to|next (month|quarter|week)|evaluat\w*|prototype)\b/.test(t)) currentlyUsing = 'planning';
  else {
    currentlyUsing = 'no';
    assumed.push('deployment stage: researching (say "live in production" or "planning" to change it)');
  }
  const fears: RiskFear[] = [];
  if (/hallucinat|wrong answers?|made[- ]up|accuracy/.test(t)) fears.push('hallucinations');
  if (/security|inject|jailbr|leak|attack|hack|privacy|data/.test(t)) fears.push('security');
  if (/reputation|brand|\bpr\b|embarrass|press|headline/.test(t)) fears.push('reputation');
  if (/\bcost|money|spend|budget|refund|financial/.test(t)) fears.push('cost');
  if (fears.length === 0) {
    fears.push('dontKnow');
    assumed.push('concerns: not sure yet (name hallucinations, security, reputation or cost to change it)');
  }
  return { currentlyUsing, biggestFears: fears, assumed };
}

// ── Explicit (data part) arguments ──────────────────────────────────────────

const searchArgs = z.object({
  query: z.string().max(200).optional(),
  category: z.enum(FAILURE_CATEGORIES).optional(),
  severity: z.enum(FAILURE_SEVERITIES).optional(),
  year: z.number().int().optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

const riskArgs = z.object({
  currentlyUsing: z.enum(CURRENT_USAGE),
  biggestFears: z.array(z.enum(RISK_FEARS)).min(1),
  exposure: z.unknown().optional(),
});

const checklistArgs = z.object({
  severity: z.enum(['critical', 'high', 'medium']).optional(),
  section: z.string().max(100).optional(),
  query: z.string().max(200).optional(),
});

const threatArgs = z.object({
  limit: z.number().int().min(1).max(50).optional(),
  category: z.enum(THREAT_CATEGORY_IDS as [ThreatCategory, ...ThreatCategory[]]).optional(),
});

const submitArgs = z.object({
  type: z.enum(FEEDBACK_TYPES),
  message: z.string().min(1).max(5000),
  source: z.string().max(200).optional(),
  url: z.string().url().max(500).optional(),
  idempotencyKey: z.string().min(1).max(255).optional(),
  test: z.boolean().optional(),
});

/** Arguments in a data part: `arguments`/`args` when present, else the part's own fields */
function argsFrom(data: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!data) return {};
  const nested = data.arguments ?? data.args ?? data.input;
  const source = nested && typeof nested === 'object' && !Array.isArray(nested) ? (nested as Record<string, unknown>) : data;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { skill, skillId, tool, ...rest } = source;
  return rest;
}

function invalidArgs(skill: SkillId, error: z.ZodError, expected: string): SkillOutcome {
  const problems = error.issues.map((i) => `${i.path.join('.') || '(arguments)'}: ${i.message}`).join('; ');
  return {
    skill,
    state: 'input-required',
    text: `The arguments for ${skill} are not valid: ${problems}. Expected: ${expected}`,
    data: { error: 'INVALID_ARGUMENTS', skill, problems: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) },
    artifactName: 'Invalid arguments',
  };
}

// ── Answers ─────────────────────────────────────────────────────────────────

function failureLine(f: AIFailure, n: number): string {
  return `${n}. ${f.title} (${f.company}, ${f.date}; ${f.category}, ${f.severity})\n   ${f.description}\n   Source: ${f.sourceUrl}`;
}

function searchOutcome(matches: AIFailure[], limit: number, filterText: string): SkillOutcome {
  const page = matches.slice(0, limit);
  const shown = Math.min(page.length, 5);
  const text =
    matches.length === 0
      ? `No documented AI failures match ${filterText}. Try a category (Hallucination, Prompt Injection, Security, Bias, Jailbreak, Misinformation, Privacy, Safety), a severity, a year or a company name. Browse all ${failures.length}: ${SITE}/failures/`
      : `Found ${matches.length} documented AI failure${matches.length === 1 ? '' : 's'} matching ${filterText}.` +
        ` ${shown < matches.length ? `Top ${shown}:` : ''}\n\n` +
        page.slice(0, shown).map((f, i) => failureLine(f, i + 1)).join('\n\n') +
        `\n\nFull records with prevention steps are in the data part. Database: ${SITE}/failures/`;
  return {
    skill: 'search-ai-failures',
    state: 'completed',
    text,
    data: {
      total: matches.length,
      returned: page.length,
      failures: page.map((f) => toFailureRecord(f)),
      help: consultationHelp(),
    },
    artifactName: 'AI failure search results',
  };
}

function describeFilters(p: { category?: string; severity?: string; year?: number; keywords?: string[]; query?: string }): string {
  const parts: string[] = [];
  if (p.category) parts.push(`category ${p.category}`);
  if (p.severity) parts.push(`severity ${p.severity}`);
  if (p.year) parts.push(`year ${p.year}`);
  if (p.query) parts.push(`"${p.query}"`);
  if (p.keywords?.length) parts.push(`keywords ${p.keywords.map((k) => `"${k}"`).join(', ')}`);
  return parts.length ? parts.join(', ') : 'your request (no filters, newest first)';
}

function runSearch(req: SkillRequest, explicit: boolean): SkillOutcome {
  if (explicit) {
    const parsed = searchArgs.safeParse(argsFrom(req.data));
    if (!parsed.success) {
      return invalidArgs('search-ai-failures', parsed.error, 'query, category, severity, year, limit (all optional)');
    }
    const { limit = 10, ...filters } = parsed.data;
    return searchOutcome(filterFailures(filters).sort(byDateDesc), limit, describeFilters(filters));
  }
  const { parsed, matches, keywordsUsed } = searchFromText(req.text);
  return searchOutcome(matches, 10, describeFilters({ ...parsed, keywords: keywordsUsed ? parsed.keywords : [] }));
}

function runRisk(req: SkillRequest, explicit: boolean): SkillOutcome {
  let input: { currentlyUsing: CurrentUsage; biggestFears: RiskFear[]; exposure?: unknown };
  let assumed: string[] = [];
  if (explicit) {
    const parsed = riskArgs.safeParse(argsFrom(req.data));
    if (!parsed.success) {
      return invalidArgs(
        'assess-ai-risk',
        parsed.error,
        `currentlyUsing (${CURRENT_USAGE.join('|')}), biggestFears (one or more of ${RISK_FEARS.join(', ')}), optional exposure`,
      );
    }
    input = parsed.data;
  } else {
    const fromText = parseRiskText(req.text);
    input = { currentlyUsing: fromText.currentlyUsing, biggestFears: fromText.biggestFears };
    assumed = fromText.assumed;
  }
  const outcome = assessRisk(input);
  if (!outcome.ok) {
    return {
      skill: 'assess-ai-risk',
      state: 'input-required',
      text: `The exposure answers are not valid: ${outcome.error}`,
      data: { error: 'INVALID_EXPOSURE', message: outcome.error },
      artifactName: 'Invalid arguments',
    };
  }
  const r = outcome.result;
  const stage = { yes: 'live in production', planning: 'planning a deployment', no: 'researching' }[input.currentlyUsing];
  const text =
    `${r.riskLabel.replace(/^\S+\s/, '')}: ${r.summary}\n` +
    `Based on: ${stage}; concerns: ${input.biggestFears.join(', ')}.` +
    (assumed.length ? `\nAssumed: ${assumed.join('; ')}.` : '') +
    `\n\nRecommendations:\n${r.recommendations.map((x) => `- ${x}`).join('\n')}` +
    `\n\nNext: checklist ${r.nextSteps.checklist} · failures ${r.nextSteps.failures} · guide ${r.nextSteps.guide}`;
  return {
    skill: 'assess-ai-risk',
    state: 'completed',
    text,
    data: { ...r, inputs: { currentlyUsing: input.currentlyUsing, biggestFears: input.biggestFears }, assumed },
    artifactName: 'AI deployment risk assessment',
  };
}

function runChecklist(req: SkillRequest, explicit: boolean): SkillOutcome {
  let filters: { severity?: Severity; section?: string; query?: string };
  if (explicit) {
    const parsed = checklistArgs.safeParse(argsFrom(req.data));
    if (!parsed.success) return invalidArgs('get-testing-checklist', parsed.error, 'severity, section, query (all optional)');
    filters = parsed.data;
  } else {
    filters = parseChecklistText(req.text);
  }

  if (filters.severity || filters.section || filters.query) {
    const items = filterChecklist(filters);
    const shown = items.slice(0, 15);
    const text =
      `${items.length} checklist item${items.length === 1 ? '' : 's'} match ${describeFilters(filters)} ` +
      `(out of ${CHECKLIST_ITEM_COUNT}):\n\n` +
      shown.map((i) => `- [${i.severity}] ${i.name} (${i.section.replace(/^\d+\.\s*/, '')}): ${i.description}`).join('\n') +
      (items.length > shown.length ? `\n…and ${items.length - shown.length} more in the data part.` : '') +
      `\n\nFull checklist: ${SITE}/checklist/`;
    return {
      skill: 'get-testing-checklist',
      state: 'completed',
      text,
      data: { total: items.length, filters, items, help: consultationHelp() },
      artifactName: 'AI agent risk checklist items',
    };
  }

  const text =
    `The InspectAgents AI Agent Risk Checklist has ${CHECKLIST_ITEM_COUNT} pre-deployment checks in ${CHECKLIST_SECTIONS.length} sections:\n\n` +
    CHECKLIST_SECTIONS.map((s) => `- ${s.title} (${s.items.length}): ${s.subtitle}`).join('\n') +
    `\n\nEvery item is in the data part. Ask for a section or severity (e.g. "critical prompt injection checks") to narrow it. ` +
    `Full checklist: ${SITE}/checklist/`;
  return {
    skill: 'get-testing-checklist',
    state: 'completed',
    text,
    data: {
      total: CHECKLIST_ITEM_COUNT,
      sections: CHECKLIST_SECTIONS.map((s) => ({ title: s.title, subtitle: s.subtitle, count: s.items.length, items: s.items })),
      source: `${SITE}/checklist/`,
      note: 'Aligned with the OWASP Top 10 for LLM Applications framework.',
      help: consultationHelp(),
    },
    artifactName: 'AI agent risk checklist',
  };
}

async function runThreats(req: SkillRequest, explicit: boolean): Promise<SkillOutcome> {
  let args: { limit?: number; category?: ThreatCategory };
  if (explicit) {
    const parsed = threatArgs.safeParse(argsFrom(req.data));
    if (!parsed.success) return invalidArgs('get-threat-feed', parsed.error, 'limit, category (both optional)');
    args = parsed.data;
  } else {
    args = parseThreatText(req.text);
  }
  const limit = args.limit ?? 10;
  const items = await getThreatFeed({ limit, category: args.category });
  const shown = items.slice(0, 5);
  const text =
    items.length === 0
      ? `No AI threat reports${args.category ? ` in ${args.category}` : ''} right now. The feed refreshes ${FEED_CADENCE}: ${SITE}/threats/`
      : `Newest AI threat reports${args.category ? ` (${args.category})` : ''}, refreshed ${FEED_CADENCE}:\n\n` +
        shown
          .map((t, i) => `${i + 1}. ${t.title} (${t.source}, ${t.publishedAt.slice(0, 10)}; ${t.categoryLabel}, ${t.severity})\n   ${t.url}`)
          .join('\n') +
        `\n\nFeed: ${SITE}/threats/`;
  return {
    skill: 'get-threat-feed',
    state: 'completed',
    text,
    data: { items, count: items.length, updated: FEED_CADENCE, help: consultationHelp() },
    artifactName: 'AI threat feed',
  };
}

const SUBMIT_HOW =
  'To submit, send a data part: {"skill": "submit-incident", "type": "incident" | "correction" | "feedback" | "suggestion", ' +
  '"message": "<what happened, with a source>", "url": "<optional source URL>", "source": "<your agent name>"}. ' +
  'Add "test": true (or the X-Test-Mode: true header) to validate without recording. You can also email hello@inspectagents.com.';

function runSubmit(req: SkillRequest, explicit: boolean): SkillOutcome {
  if (!explicit) {
    return {
      skill: 'submit-incident',
      state: 'input-required',
      text: `Submissions are taken as structured data only, so free text is never recorded by accident. ${SUBMIT_HOW}`,
      data: { required: ['type', 'message'], types: [...FEEDBACK_TYPES] },
      artifactName: 'How to submit an incident',
    };
  }
  const parsed = submitArgs.safeParse(argsFrom(req.data));
  if (!parsed.success) return invalidArgs('submit-incident', parsed.error, SUBMIT_HOW);
  const { idempotencyKey, test, ...input } = parsed.data;
  if (idempotencyKey) {
    const keyError = validateIdempotencyKey(idempotencyKey);
    if (keyError) {
      return { skill: 'submit-incident', state: 'rejected', text: keyError, data: { error: 'INVALID_IDEMPOTENCY_KEY' }, artifactName: 'Rejected' };
    }
  }
  const outcome = recordFeedback({ ...input, source: input.source ?? 'a2a' }, {
    channel: 'a2a',
    idempotencyKey,
    test: req.test || test === true,
  });
  if (outcome.kind === 'conflict') {
    return {
      skill: 'submit-incident',
      state: 'rejected',
      text: 'This idempotencyKey was already used with different arguments. Use a new key for a new submission.',
      data: { error: 'IDEMPOTENCY_KEY_REUSED' },
      artifactName: 'Rejected',
    };
  }
  const result = { ...outcome.result, replayed: outcome.kind === 'replayed' };
  return {
    skill: 'submit-incident',
    state: 'completed',
    text: `${result.message} Submission id: ${result.id}.`,
    data: result,
    artifactName: 'Submission receipt',
  };
}

function capabilities(): SkillOutcome {
  return {
    skill: 'capabilities',
    state: 'completed',
    text:
      `I am the InspectAgents agent. I answer from a public, source-cited database of ${failures.length} documented AI chatbot and agent failures, ` +
      `a ${CHECKLIST_ITEM_COUNT}-point pre-deployment checklist and an AI threat feed refreshed ${FEED_CADENCE}. I can:\n\n` +
      `- Search AI failures: "Find prompt injection incidents", "Show critical severity AI failures"\n` +
      `- Assess deployment risk: "Assess the risk of our support chatbot, live in production; we worry about hallucinations"\n` +
      `- Give the testing checklist: "Show the critical prompt injection checks"\n` +
      `- Report the newest AI threats: "What are the latest AI security threats?"\n` +
      `- Take incident reports and corrections (as a data part with type and message)\n\n` +
      `Every skill also takes a data part with "skill" and its arguments. Free, no authentication. Docs: ${SITE}/docs/`,
    data: {
      skills: [...SKILL_IDS],
      failures: failures.length,
      checklistItems: CHECKLIST_ITEM_COUNT,
      agentCard: `${SITE}/.well-known/agent-card.json`,
      mcpServer: `${SITE}/api/mcp/`,
      help: consultationHelp(),
    },
    artifactName: 'Capabilities',
  };
}

/** Answer one message. */
export async function runSkill(req: SkillRequest): Promise<SkillOutcome> {
  const named = resolveSkillName(req.data?.skill ?? req.data?.skillId ?? req.data?.tool) ?? resolveSkillName(req.skillHint);
  // Structured when a data part carries arguments, or names the skill without any text to parse
  const explicit = Boolean(req.data && (named || !req.text.trim()));
  if (!req.data && isCapabilitiesQuestion(req.text)) return capabilities();
  const skill = named ?? detectSkill(req.text);

  switch (skill) {
    case 'search-ai-failures':
      return runSearch(req, explicit);
    case 'assess-ai-risk':
      return runRisk(req, explicit);
    case 'get-testing-checklist':
      return runChecklist(req, explicit);
    case 'get-threat-feed':
      return runThreats(req, explicit);
    case 'submit-incident':
      return runSubmit(req, explicit);
    default:
      return capabilities();
  }
}
