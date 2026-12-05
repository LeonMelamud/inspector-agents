import { checkBasicAuth } from '@/lib/basic-auth';
import { isDbConfigured } from '@/lib/db';
import { listLeads, type Lead } from '@/lib/leads';
import { escapeHtml } from '@/lib/visitor-emails';
import { checkDurableLimit, isOverLimit } from '@/lib/durable-ratelimit';
import { getClientIp } from '@/lib/ratelimit';

/**
 * GET /admin/leads/ — every stored lead with its forward status, for when the Gmail channel
 * itself is broken. HTTP basic auth against ADMIN_PASSWORD; 404 when that is unset; noindex.
 * After ADMIN_MAX_FAILURES wrong passwords from one IP in an hour, that IP gets 429 for the rest
 * of the hour, before its password is even checked.
 */
export const dynamic = 'force-dynamic';

const ADMIN_MAX_FAILURES = 10;
const ADMIN_FAILURE_WINDOW_SECONDS = 3_600;

const HEADERS = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' };

function status(l: Lead): string {
  if (l.forwardedAt) return `<span class="ok">sent</span>`;
  return `<span class="bad">not sent (${l.forwardAttempts}×)${l.forwardError ? ': ' + escapeHtml(l.forwardError) : ''}</span>`;
}

function row(l: Lead): string {
  const cells = [
    l.createdAt.toISOString().replace('T', ' ').slice(0, 16),
    escapeHtml(l.ref),
    escapeHtml(l.source),
    escapeHtml(l.name ?? ''),
    `<a href="mailto:${escapeHtml(l.email)}">${escapeHtml(l.email)}</a>`,
    escapeHtml(l.company ?? ''),
    escapeHtml((l.message ?? '').slice(0, 400)),
    escapeHtml(l.agentName ?? ''),
    status(l),
    escapeHtml(l.replySnippet ?? ''),
  ];
  return `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
}

export async function GET(request: Request) {
  const auth = checkBasicAuth(request);
  if (auth === 'disabled') return new Response('Not found', { status: 404, headers: HEADERS });
  const failureKey = `admin:denied:${getClientIp(request)}`;
  if (await isOverLimit(failureKey, ADMIN_MAX_FAILURES, ADMIN_FAILURE_WINDOW_SECONDS)) {
    return new Response('Too many attempts', { status: 429, headers: { ...HEADERS, 'Retry-After': '3600' } });
  }
  if (auth === 'denied') {
    await checkDurableLimit(failureKey, ADMIN_MAX_FAILURES, ADMIN_FAILURE_WINDOW_SECONDS);
    return new Response('Authentication required', {
      status: 401,
      headers: { ...HEADERS, 'WWW-Authenticate': 'Basic realm="admin", charset="UTF-8"' },
    });
  }

  let body: string;
  if (!isDbConfigured()) {
    body = '<p>DATABASE_URL is not set, so no leads are stored. Leads go to n8n only.</p>';
  } else {
    const leads = await listLeads(500);
    const unsent = leads.filter((l) => !l.forwardedAt).length;
    body = `<p>${leads.length} leads (newest first), ${unsent} not yet accepted by n8n.</p>
<table><thead><tr><th>When (UTC)</th><th>Ref</th><th>Source</th><th>Name</th><th>Email</th><th>Company</th><th>Message</th><th>Agent</th><th>n8n</th><th>Reply</th></tr></thead>
<tbody>${leads.map(row).join('')}</tbody></table>`;
  }

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<title>Leads · InspectAgents</title>
<style>body{font:14px system-ui,sans-serif;margin:24px;color:#111}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f5f5f5}.ok{color:#0f766e}.bad{color:#b91c1c}</style>
</head><body><h1>Leads</h1>${body}</body></html>`;
  return new Response(html, { status: 200, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
}
