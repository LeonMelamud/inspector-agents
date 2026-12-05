/** Small helpers shared by the routes that take leads. */
import { NextResponse } from 'next/server';
import { sendToGateway } from '@/lib/n8n-gateway';
import { checkLeadIpLimit, checkVisitorEmailLimit } from '@/lib/durable-ratelimit';
import { REPLY_TO, type RenderedEmail } from '@/lib/visitor-emails';

/**
 * Send an email to a visitor through n8n. Only human forms call this (never agent-submitted
 * leads), so a submitted address cannot be used to make the site mail a third party.
 * At most LEAD_LIMITS.visitorEmailsPerAddressPerDay per address; past that nothing is sent.
 * A failure is logged, never thrown: the lead itself is already captured.
 */
export async function sendVisitorEmail(to: string, email: RenderedEmail): Promise<boolean> {
  if (!(await checkVisitorEmailLimit(to)).success) return false;
  const result = await sendToGateway({ type: 'email', to, subject: email.subject, html: email.html, replyTo: REPLY_TO });
  if (!result.ok && result.error !== 'not configured') {
    console.error(`[leads] visitor email failed: ${result.error}`);
  }
  return result.ok;
}

/** The site path the form was sent from (Referer), or null. */
export function requestPage(request: Request): string | null {
  const referer = request.headers.get('referer');
  if (!referer) return null;
  try {
    const url = new URL(referer);
    const host = url.hostname;
    const own = host === 'inspectagents.com' || host.endsWith('.inspectagents.com') || host === 'localhost';
    return own ? url.pathname : null;
  } catch {
    return null;
  }
}

/** A 429 response when this IP has sent too many leads today, else null. */
export async function leadIpLimitResponse(ip: string): Promise<NextResponse | null> {
  const limit = await checkLeadIpLimit(ip);
  if (limit.success) return null;
  return NextResponse.json(
    { error: 'Too many requests today. Please try again tomorrow.', retryAfter: limit.retryAfter },
    { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
  );
}
