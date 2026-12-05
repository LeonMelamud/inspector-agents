/**
 * The one way the site sends anything out: a JSON POST to the owner's n8n webhook.
 * n8n sends the mail (owner notification, visitor email) through Gmail and logs a sheet row.
 *
 * - URL and secret come from N8N_WEBHOOK_URL and N8N_WEBHOOK_SECRET; neither is ever logged.
 * - The secret travels in the X-InspectAgents-Secret header; the n8n webhook checks it with a
 *   header-auth credential and answers 401 to anything else.
 * - Timeout 10 s (n8n answers only after Gmail has sent), one retry on a network error, a
 *   timeout or a 5xx. A 4xx is not retried, and a visitor email is not retried after a timeout:
 *   n8n may still be sending it, and a retry would mail the visitor twice.
 * - Never throws: callers get { ok: false, error } and decide (leads keep their stored copy).
 */

export const GATEWAY_SECRET_HEADER = 'X-InspectAgents-Secret';

export interface LeadPayload {
  ref: string;
  source: string;
  name?: string | null;
  email: string;
  company?: string | null;
  message?: string | null;
  page?: string | null;
  agentName?: string | null;
  payload?: Record<string, unknown> | null;
  createdAt: string;
}

export type GatewayEvent =
  | { type: 'lead'; lead: LeadPayload }
  | { type: 'email'; to: string; subject: string; html: string; replyTo?: string };

export type GatewayResult = { ok: true } | { ok: false; error: string };

export interface GatewayOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retries?: number;
}

export function isGatewayConfigured(): boolean {
  return Boolean(process.env.N8N_WEBHOOK_URL && process.env.N8N_WEBHOOK_SECRET);
}

async function attempt(
  url: string,
  secret: string,
  body: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<{ ok: true } | { ok: false; error: string; retry: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [GATEWAY_SECRET_HEADER]: secret },
      body,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `n8n answered ${res.status}`, retry: res.status >= 500 };
  } catch (err) {
    if (controller.signal.aborted) return { ok: false, error: `timeout after ${timeoutMs} ms`, retry: true };
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `network error: ${message}`, retry: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendToGateway(
  event: GatewayEvent,
  { fetchImpl = fetch, timeoutMs = 10_000, retries = 1 }: GatewayOptions = {},
): Promise<GatewayResult> {
  const url = process.env.N8N_WEBHOOK_URL;
  const secret = process.env.N8N_WEBHOOK_SECRET;
  if (!url || !secret) return { ok: false, error: 'not configured' };

  const body = JSON.stringify({ ...event, at: new Date().toISOString() });
  let last = 'unknown error';
  for (let i = 0; i <= retries; i++) {
    const result = await attempt(url, secret, body, fetchImpl, timeoutMs);
    if (result.ok) return { ok: true };
    last = result.error;
    if (!result.retry) break;
    if (event.type === 'email' && result.error.startsWith('timeout')) break;
  }
  return { ok: false, error: last };
}
