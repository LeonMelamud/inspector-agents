/** Small helpers shared by the routes that take leads. */
import { sendToGateway } from '@/lib/n8n-gateway';
import { REPLY_TO, type RenderedEmail } from '@/lib/visitor-emails';

/**
 * Send an email to a visitor through n8n. Only human forms call this (never agent-submitted
 * leads), so a submitted address cannot be used to make the site mail a third party.
 * A failure is logged, never thrown: the lead itself is already captured.
 */
export async function sendVisitorEmail(to: string, email: RenderedEmail): Promise<boolean> {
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
    return url.hostname.endsWith('inspectagents.com') || url.hostname === 'localhost' ? url.pathname : null;
  } catch {
    return null;
  }
}
