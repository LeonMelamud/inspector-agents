import { NextRequest, NextResponse } from 'next/server';
import { plainText, sanitizeEmail, sanitizeName } from '@/lib/sanitize';
import { rateLimiters, getClientIp } from '@/lib/ratelimit';
import { logger } from '@/lib/logger';
import { captureLead } from '@/lib/lead-capture';
import { leadIpLimitResponse, sendVisitorEmail, requestPage } from '@/lib/lead-routes';
import { renderContactConfirmation } from '@/lib/visitor-emails';
import { TEST_MODE_RESPONSE_HEADERS, isTestModeRequest } from '@/lib/test-mode';

/**
 * POST /api/contact/
 * A contact form submission becomes a lead: stored in Postgres, then forwarded to the owner
 * through the n8n gateway (src/lib/lead-capture.ts). The visitor gets a confirmation email
 * through the same gateway.
 *
 * - Rate limits: 2 per minute per IP (memory) plus a durable per-IP daily cap; the per-address
 *   cap only limits visitor emails (src/lib/durable-ratelimit.ts)
 * - Text is stored as typed (plainText) and escaped wherever it is rendered
 * - Test mode (X-Test-Mode: true or ?test=1): validates and answers { success, message, test: true };
 *   nothing is stored, forwarded or sent
 * - 503 only when neither the database nor the gateway is available
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const clientIp = getClientIp(request);
    const rateLimitResult = rateLimiters.strict.limit(clientIp);
    if (!rateLimitResult.success) {
      logger.security('rate_limit_exceeded', { ip: clientIp, endpoint: '/api/contact', retryAfter: rateLimitResult.retryAfter });
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', retryAfter: rateLimitResult.retryAfter },
        { status: 429, headers: rateLimiters.strict.headers(rateLimitResult) },
      );
    }

    const data = await request.json().catch(() => null);
    if (!data || typeof data !== 'object') {
      return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
    }

    const name = sanitizeName(data.name);
    const email = sanitizeEmail(data.email);
    const subject = plainText(data.subject, 200) || 'Contact Form Submission';
    const message = plainText(data.message, 5000);

    if (!email) {
      return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      logger.security('invalid_email_attempt', { ip: clientIp, endpoint: '/api/contact' });
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 });
    }
    if (message.length < 10) {
      return NextResponse.json({ error: 'Message must be at least 10 characters.' }, { status: 400 });
    }

    if (isTestModeRequest(request)) {
      return NextResponse.json(
        {
          success: true,
          message: 'Test mode: the message is valid. Nothing was recorded and no email was sent.',
          test: true,
        },
        { headers: TEST_MODE_RESPONSE_HEADERS },
      );
    }

    const limited = await leadIpLimitResponse(clientIp);
    if (limited) return limited;

    const captured = await captureLead({
      source: 'contact',
      name: name || null,
      email,
      message,
      page: requestPage(request),
      payload: { subject },
    });
    if (!captured.ok) {
      return NextResponse.json({ error: captured.error }, { status: 503 });
    }

    await sendVisitorEmail(email, renderContactConfirmation({ name, subject, ref: captured.ref }));

    logger.apiRequest('/api/contact', 'POST', 200, Date.now() - startTime);
    return NextResponse.json({
      success: true,
      message: `Your message has been sent! Reference: ${captured.ref}. We'll get back to you within one business day.`,
      refNumber: captured.ref,
    });
  } catch (error) {
    logger.error('Contact form error', error instanceof Error ? error : new Error(String(error)));
    logger.apiRequest('/api/contact', 'POST', 500, Date.now() - startTime);
    return NextResponse.json({ error: 'Failed to send your message. Please try again later.' }, { status: 500 });
  }
}
