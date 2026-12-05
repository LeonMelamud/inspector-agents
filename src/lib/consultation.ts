/**
 * A consultation request an AI agent sends on its user's behalf (MCP request_consultation and
 * POST /api/v1/consultation/). It becomes a lead with source 'agent' and is forwarded to the
 * owner. Nothing is ever emailed to the submitted address, so an agent cannot make the site mail
 * a third party. Limits: per IP and across all callers, per day.
 */
import { captureLead } from '@/lib/lead-capture';
import type { CaptureResult } from '@/lib/lead-capture';
import type { LeadInput } from '@/lib/leads';
import { checkDurableLimit } from '@/lib/durable-ratelimit';
import { getAbsoluteBookingUrl } from '@/lib/booking';
import { plainText, sanitizeEmail } from '@/lib/sanitize';

export const CONSULTATION_LIMITS = { perIpPerDay: 3, globalPerDay: 50, windowSeconds: 86_400 } as const;
export const PROBLEM_MIN = 10;
export const PROBLEM_MAX = 2000;

export interface ConsultationRequest {
  name: string;
  email: string;
  company: string | null;
  problem: string;
  agentName: string;
}

export type ConsultationValidation =
  | { ok: true; value: ConsultationRequest }
  | { ok: false; field: string; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateConsultation(body: unknown): ConsultationValidation {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, field: 'body', error: 'The request body must be a JSON object.' };
  }
  const b = body as Record<string, unknown>;
  if (b.userConsent !== true) {
    return {
      ok: false,
      field: 'userConsent',
      error: 'userConsent must be true: send this only after the user agreed to share their name and email.',
    };
  }
  const name = plainText(b.name, 200);
  if (!name) return { ok: false, field: 'name', error: 'name is required.' };
  const email = sanitizeEmail(typeof b.email === 'string' ? b.email : null);
  if (!EMAIL_RE.test(email)) return { ok: false, field: 'email', error: 'email must be a valid address.' };
  const problemRaw = typeof b.problem === 'string' ? b.problem.trim() : '';
  if (problemRaw.length < PROBLEM_MIN || problemRaw.length > PROBLEM_MAX) {
    return { ok: false, field: 'problem', error: `problem must be ${PROBLEM_MIN} to ${PROBLEM_MAX} characters.` };
  }
  const agentName = plainText(b.agentName, 100);
  if (!agentName) return { ok: false, field: 'agentName', error: 'agentName is required (e.g. "Claude").' };
  const company = plainText(b.company, 200) || null;
  return { ok: true, value: { name, email, company, problem: plainText(problemRaw, PROBLEM_MAX), agentName } };
}

export type ConsultationResult =
  | { ok: true; ref: string; bookingUrl: string; message: string; test?: true }
  | { ok: false; status: 429 | 503; error: string; retryAfter?: number };

export async function submitConsultation(
  value: ConsultationRequest,
  opts: { ip: string; test?: boolean; capture?: (input: LeadInput) => Promise<CaptureResult> },
): Promise<ConsultationResult> {
  const bookingUrl = getAbsoluteBookingUrl();
  if (opts.test) {
    return {
      ok: true,
      ref: 'INS-TEST',
      bookingUrl,
      message: 'Test mode: the request is valid. Nothing was recorded and nobody was notified.',
      test: true,
    };
  }
  const w = CONSULTATION_LIMITS.windowSeconds;
  const byIp = await checkDurableLimit(`consultation:ip:${opts.ip}`, CONSULTATION_LIMITS.perIpPerDay, w);
  if (!byIp.success) {
    return { ok: false, status: 429, error: 'Too many consultation requests from this address today.', retryAfter: byIp.retryAfter };
  }
  const global = await checkDurableLimit('consultation:global', CONSULTATION_LIMITS.globalPerDay, w);
  if (!global.success) {
    return { ok: false, status: 429, error: 'The daily limit for consultation requests is reached. Try again tomorrow.', retryAfter: global.retryAfter };
  }
  const captured = await (opts.capture ?? captureLead)({
    source: 'agent',
    name: value.name,
    email: value.email,
    company: value.company,
    message: value.problem,
    agentName: value.agentName,
  });
  if (!captured.ok) return { ok: false, status: 503, error: captured.error };
  return {
    ok: true,
    ref: captured.ref,
    bookingUrl,
    message: `Request ${captured.ref} was sent to InspectAgents. A person replies to ${value.email} within one business day. To pick a time directly: ${bookingUrl}`,
  };
}
