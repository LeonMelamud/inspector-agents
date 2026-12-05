/**
 * The leads table: every contact form, report request, signup and agent consultation request,
 * stored before it is forwarded to n8n so an n8n outage never loses one.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { query } from '@/lib/db';
import type { LeadPayload } from '@/lib/n8n-gateway';

export const LEAD_SOURCES = [
  'contact',
  'exposure-report',
  'quiz',
  'waitlist',
  'agent',
  'resend-import',
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export interface LeadInput {
  source: LeadSource;
  email: string;
  name?: string | null;
  company?: string | null;
  message?: string | null;
  page?: string | null;
  agentName?: string | null;
  payload?: Record<string, unknown> | null;
}

export interface Lead {
  id: string;
  ref: string;
  createdAt: Date;
  source: string;
  name: string | null;
  email: string;
  company: string | null;
  message: string | null;
  page: string | null;
  agentName: string | null;
  payload: Record<string, unknown> | null;
  forwardedAt: Date | null;
  forwardAttempts: number;
  forwardError: string | null;
  replyAt: Date | null;
  replySnippet: string | null;
}

interface LeadRow {
  id: string;
  ref: string;
  created_at: Date;
  source: string;
  name: string | null;
  email: string;
  company: string | null;
  message: string | null;
  page: string | null;
  agent_name: string | null;
  payload: Record<string, unknown> | null;
  forwarded_at: Date | null;
  forward_attempts: number;
  forward_error: string | null;
  reply_at: Date | null;
  reply_snippet: string | null;
}

const REF_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A short reference the visitor can quote: INS-XXXXXX-XXX. */
export function generateRef(): string {
  const bytes = randomBytes(9);
  const chars = Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join('');
  return `INS-${chars.slice(0, 6)}-${chars.slice(6)}`;
}

function toLead(r: LeadRow): Lead {
  return {
    id: r.id,
    ref: r.ref,
    createdAt: r.created_at,
    source: r.source,
    name: r.name,
    email: r.email,
    company: r.company,
    message: r.message,
    page: r.page,
    agentName: r.agent_name,
    payload: r.payload,
    forwardedAt: r.forwarded_at,
    forwardAttempts: r.forward_attempts,
    forwardError: r.forward_error,
    replyAt: r.reply_at,
    replySnippet: r.reply_snippet,
  };
}

export function toLeadPayload(lead: Pick<Lead, 'ref' | 'source' | 'name' | 'email' | 'company' | 'message' | 'page' | 'agentName' | 'payload' | 'createdAt'>): LeadPayload {
  return {
    ref: lead.ref,
    source: lead.source,
    name: lead.name,
    email: lead.email,
    company: lead.company,
    message: lead.message,
    page: lead.page,
    agentName: lead.agentName,
    payload: lead.payload,
    createdAt: lead.createdAt.toISOString(),
  };
}

export async function insertLead(input: LeadInput, ref = generateRef()): Promise<Lead> {
  const [row] = await query<LeadRow>(
    `insert into leads (id, ref, source, name, email, company, message, page, agent_name, payload)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     returning *`,
    [
      randomUUID(),
      ref,
      input.source,
      input.name ?? null,
      input.email,
      input.company ?? null,
      input.message ?? null,
      input.page ?? null,
      input.agentName ?? null,
      input.payload ? JSON.stringify(input.payload) : null,
    ],
  );
  return toLead(row);
}

export async function markForwarded(id: string): Promise<void> {
  await query(
    `update leads set forwarded_at = now(), forward_attempts = forward_attempts + 1, forward_error = null
     where id = $1`,
    [id],
  );
}

export async function markForwardFailed(id: string, error: string): Promise<void> {
  await query(
    `update leads set forward_attempts = forward_attempts + 1, forward_error = $2 where id = $1`,
    [id, error.slice(0, 500)],
  );
}

/**
 * Leads n8n has not accepted yet, fewest attempts first, then oldest. A lead is retried however
 * often it failed (a wrong secret or an inactive workflow can last days) until it is older than
 * maxAgeDays; the admin page still shows it after that.
 */
export async function listUnforwarded(
  limit = 20,
  { maxAgeDays = 14, now = new Date() }: { maxAgeDays?: number; now?: Date } = {},
): Promise<Lead[]> {
  const since = new Date(now.getTime() - maxAgeDays * 86_400_000);
  const rows = await query<LeadRow>(
    `select * from leads where forwarded_at is null and created_at > $2
     order by forward_attempts asc, created_at asc limit $1`,
    [limit, since],
  );
  return rows.map(toLead);
}

export async function listLeads(limit = 200): Promise<Lead[]> {
  const rows = await query<LeadRow>(`select * from leads order by created_at desc limit $1`, [limit]);
  return rows.map(toLead);
}

/** Record a reply on the newest lead from that address. Returns the number of rows updated. */
export async function attachReply(email: string, snippet: string): Promise<number> {
  const rows = await query<{ id: string }>(
    `update leads set reply_at = now(), reply_snippet = $2
     where id = (select id from leads where lower(email) = lower($1) order by created_at desc limit 1)
     returning id`,
    [email.trim(), snippet.slice(0, 1000)],
  );
  return rows.length;
}
