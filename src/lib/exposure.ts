/**
 * The Agent Exposure Check: five questions, one pure score, three matched real incidents.
 * Shared by the homepage check, the report email and the MCP assess_risk tool, so a person and
 * an agent always get the same answer.
 */
import { failures } from '@/app/failures/data';
import type { AIFailure } from '@/app/failures/types';

export const EXPOSURE_QUESTIONS = [
  {
    id: 'actions',
    question: 'What can your agent do?',
    options: [
      { value: 'answer', label: 'Only answers questions', points: 0 },
      { value: 'read', label: 'Reads your data and systems', points: 1 },
      { value: 'write', label: 'Writes or changes data', points: 2 },
      { value: 'spend', label: 'Spends money or runs code', points: 3 },
    ],
  },
  {
    id: 'data',
    question: 'Whose data does it touch?',
    options: [
      { value: 'public', label: 'Public information only', points: 0 },
      { value: 'personal', label: "Customers' personal data", points: 2 },
      { value: 'secrets', label: 'Internal or company secrets', points: 2 },
    ],
  },
  {
    id: 'oversight',
    question: 'Who checks its actions?',
    options: [
      { value: 'approve', label: 'A human approves each action', points: 0 },
      { value: 'spot', label: 'A human spot-checks', points: 1 },
      { value: 'none', label: 'Nobody', points: 3 },
    ],
  },
  {
    id: 'context',
    question: 'Where does its context come from?',
    options: [
      { value: 'fixed', label: 'A fixed prompt', points: 0 },
      { value: 'rag', label: 'Your documents and tools (RAG, MCP)', points: 1 },
      { value: 'web', label: 'The open web, email or user uploads', points: 3 },
    ],
  },
  {
    id: 'learning',
    question: 'Does it learn from feedback or change itself?',
    options: [
      { value: 'no', label: 'No', points: 0 },
      { value: 'reviewed', label: 'Yes, and we review changes', points: 1 },
      { value: 'auto', label: 'Yes, automatically', points: 2 },
    ],
  },
] as const;

type Question = (typeof EXPOSURE_QUESTIONS)[number];
export type ExposureQuestionId = Question['id'];
export type ExposureAnswers = { [Q in Question as Q['id']]: Q['options'][number]['value'] };

export type ExposureLevel = 'low' | 'elevated' | 'high' | 'critical';

export interface ExposureResult {
  level: ExposureLevel;
  score: number;
  max: 13;
  trifecta: boolean;
  drivers: string[];
}

export const EXPOSURE_LEVEL_LABELS: Record<ExposureLevel, string> = {
  low: 'Low',
  elevated: 'Elevated',
  high: 'High',
  critical: 'Critical',
};

const DRIVER_TEXT: Partial<Record<string, string>> = {
  'actions:write': 'It can change data on its own',
  'actions:spend': 'It can spend money or run code',
  'data:personal': "It touches customers' personal data",
  'data:secrets': 'It can reach company secrets',
  'oversight:none': 'Nobody checks what it does',
  'oversight:spot': 'Humans only spot-check it',
  'context:web': 'It reads untrusted content (web, email, uploads), the door for prompt injection',
  'context:rag': 'It trusts your documents and tools (RAG, MCP), so a poisoned one steers it',
  'learning:auto': 'It changes itself with no review',
};

function points(id: ExposureQuestionId, value: string): number {
  const q = EXPOSURE_QUESTIONS.find((x) => x.id === id)!;
  return (q.options as ReadonlyArray<{ value: string; points: number }>).find((o) => o.value === value)?.points ?? 0;
}

export function scoreExposure(answers: ExposureAnswers): ExposureResult {
  const ids = EXPOSURE_QUESTIONS.map((q) => q.id);
  const score = ids.reduce((sum, id) => sum + points(id, answers[id]), 0);
  // Private data + untrusted input + the power to act: one injected instruction is enough.
  const trifecta =
    answers.data !== 'public' && answers.context === 'web' && (answers.actions === 'write' || answers.actions === 'spend');
  const level: ExposureLevel = trifecta || score >= 10 ? 'critical' : score >= 7 ? 'high' : score >= 4 ? 'elevated' : 'low';

  const drivers = ids
    .map((id) => ({ text: DRIVER_TEXT[`${id}:${answers[id]}`], pts: points(id, answers[id]) }))
    .filter((d): d is { text: string; pts: number } => Boolean(d.text))
    .sort((a, b) => b.pts - a.pts)
    .map((d) => d.text);
  if (trifecta) drivers.unshift('Lethal trifecta: private data + untrusted input + the power to act');

  return { level, score, max: 13, trifecta, drivers: drivers.slice(0, 4) };
}

export function parseExposureAnswers(input: unknown): { ok: true; answers: ExposureAnswers } | { ok: false; error: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'answers must be an object with actions, data, oversight, context and learning' };
  }
  const raw = input as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const q of EXPOSURE_QUESTIONS) {
    const allowed = q.options.map((o) => o.value as string);
    const v = raw[q.id];
    if (typeof v !== 'string' || !allowed.includes(v)) {
      return { ok: false, error: `${q.id} must be one of: ${allowed.join(', ')}` };
    }
    out[q.id] = v;
  }
  return { ok: true, answers: out as ExposureAnswers };
}

// ── Matching real incidents ─────────────────────────────────────────────────

export interface MatchedIncident {
  id: string;
  title: string;
  company: string;
  year: string;
  category: AIFailure['category'];
  severity: AIFailure['severity'];
  tldr: string;
  cost: string | null;
}

const CATEGORY_ORDER: AIFailure['category'][] = [
  'Prompt Injection', 'Security', 'Safety', 'Privacy', 'Hallucination', 'Jailbreak', 'Misinformation', 'Bias',
];
const SEVERITY_RANK: Record<AIFailure['severity'], number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };

function categoryWeights(a: ExposureAnswers): Map<AIFailure['category'], number> {
  const w = new Map<AIFailure['category'], number>(CATEGORY_ORDER.map((c) => [c, 0]));
  const add = (c: AIFailure['category'], n: number) => w.set(c, (w.get(c) ?? 0) + n);
  if (a.context === 'web') add('Prompt Injection', 3);
  if (a.context === 'rag') add('Prompt Injection', 2);
  if (a.data === 'personal') add('Privacy', 3);
  if (a.data === 'secrets') add('Security', 3);
  if (a.actions === 'write' || a.actions === 'spend') {
    add('Safety', 2);
    add('Security', 1);
  }
  if (a.actions === 'read') add('Privacy', 1);
  if (a.oversight === 'none') add('Safety', 2);
  if (a.oversight === 'spot') add('Safety', 1);
  if (a.learning === 'auto') {
    add('Safety', 1);
    add('Misinformation', 1);
  }
  add('Hallucination', 0.5); // every agent can make things up
  add('Jailbreak', 0.25);
  return w;
}

function shortCompany(company: string): string {
  return company.split(' (')[0].trim();
}

function tldr(f: AIFailure): string {
  const first = f.impact.split(/(?<=[.!?])\s+/)[0] ?? f.impact;
  return first.length <= 180 ? first : `${first.slice(0, first.lastIndexOf(' ', 176))}…`;
}

function toMatched(f: AIFailure): MatchedIncident {
  return {
    id: f.id,
    title: f.title,
    company: shortCompany(f.company),
    year: f.date.slice(0, 4),
    category: f.category,
    severity: f.severity,
    tldr: tldr(f),
    cost: f.cost ?? null,
  };
}

const bySeverityThenNewest = (x: AIFailure, y: AIFailure) =>
  SEVERITY_RANK[y.severity] - SEVERITY_RANK[x.severity] || y.date.localeCompare(x.date) || x.id.localeCompare(y.id);

/** The n real incidents that best fit these answers: one per top category, worst and newest first. */
export function matchIncidents(answers: ExposureAnswers, n = 3, pool: AIFailure[] = failures): MatchedIncident[] {
  const weights = categoryWeights(answers);
  const ranked = [...CATEGORY_ORDER].sort((x, y) => (weights.get(y) ?? 0) - (weights.get(x) ?? 0));
  const picked: AIFailure[] = [];
  for (const cat of ranked) {
    if (picked.length >= n) break;
    if ((weights.get(cat) ?? 0) <= 0) continue;
    const best = pool.filter((f) => f.category === cat && !picked.includes(f)).sort(bySeverityThenNewest)[0];
    if (best) picked.push(best);
  }
  // Too few categories: fill from the top category, then from everything.
  const rest = [...pool].filter((f) => !picked.includes(f)).sort(
    (x, y) => (weights.get(y.category) ?? 0) - (weights.get(x.category) ?? 0) || bySeverityThenNewest(x, y),
  );
  while (picked.length < n && rest.length) picked.push(rest.shift()!);
  return picked.map(toMatched);
}
