import { NextRequest, NextResponse } from 'next/server';
import { getEmailTags } from '@/lib/email';
import { sanitizeEmail, sanitizeName, sanitizeQuizAnswers, sanitizeArray, validateRiskLevel } from '@/lib/sanitize';
import { logger } from '@/lib/logger';
import { getClientIp, rateLimiters } from '@/lib/ratelimit';
import { captureLead } from '@/lib/lead-capture';
import { checkLeadLimits } from '@/lib/durable-ratelimit';
import { requestPage, sendVisitorEmail } from '@/lib/lead-routes';
import { renderWelcome } from '@/lib/visitor-emails';
import { fingerprint, lookupIdempotent, readIdempotencyKey, rememberIdempotent } from '@/lib/idempotency';
import { TEST_MODE_RESPONSE_HEADERS, isTestModeRequest } from '@/lib/test-mode';

/**
 * POST /api/subscribe/
 * A quiz result or waitlist signup becomes a lead (stored, then forwarded to the owner through
 * n8n). A quiz signup also gets the risk-level welcome email through the same gateway.
 *
 * - Rate limits: 5 per 5 minutes per IP (memory) plus the durable per-day lead limits
 * - Optional Idempotency-Key: a repeat with the same key on the same instance within 24 hours
 *   replays the first response without a second lead or email
 * - Test mode (X-Test-Mode: true or ?test=1): validates and answers with test: true; nothing is
 *   stored, forwarded or sent
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();

  try {
    const idem = readIdempotencyKey(request);
    if (idem.error) {
      return NextResponse.json({ error: idem.error }, { status: 400 });
    }

    const data = await request.json().catch(() => null);
    if (!data || typeof data !== 'object') {
      return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
    }

    const email = sanitizeEmail(data.email);
    const firstName = sanitizeName(data.firstName);
    const source = typeof data.source === 'string' ? data.source.slice(0, 100) : '';
    const quizAnswers = sanitizeQuizAnswers(data.quizAnswers);
    const riskLevel = validateRiskLevel(data.riskLevel);
    const topPainPoints = sanitizeArray(data.topPainPoints);

    if (!email) {
      return NextResponse.json({ error: 'Missing required field: email' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      logger.security('invalid_email_attempt', { endpoint: '/api/subscribe' });
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    const isWaitlistOnly = !riskLevel || Object.keys(quizAnswers).length === 0;

    if (isTestModeRequest(request)) {
      return NextResponse.json(
        {
          success: true,
          message: `Test mode: valid ${isWaitlistOnly ? 'waitlist' : 'quiz'} signup. No contact was created and no email was sent.`,
          source,
          ...(isWaitlistOnly ? {} : { riskLevel }),
          test: true,
        },
        { headers: TEST_MODE_RESPONSE_HEADERS },
      );
    }

    const fp = fingerprint({ email, firstName, source, quizAnswers, riskLevel, topPainPoints });
    if (idem.key) {
      const seen = lookupIdempotent('subscribe', idem.key, fp);
      if (seen.kind === 'replay') {
        return NextResponse.json(seen.body, { status: seen.status, headers: { 'Idempotent-Replayed': 'true' } });
      }
      if (seen.kind === 'conflict') {
        return NextResponse.json({ error: 'Idempotency-Key was already used with a different body.' }, { status: 422 });
      }
    }

    const clientIp = getClientIp(request);
    const burst = rateLimiters.subscribe.limit(clientIp);
    if (!burst.success) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.', retryAfter: burst.retryAfter },
        { status: 429, headers: rateLimiters.subscribe.headers(burst) },
      );
    }
    const limit = await checkLeadLimits(clientIp, email);
    if (!limit.success) {
      return NextResponse.json(
        { error: 'Too many requests today.', retryAfter: limit.retryAfter },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
      );
    }

    const tags = isWaitlistOnly ? [] : getEmailTags(quizAnswers as never, riskLevel);
    const captured = await captureLead({
      source: isWaitlistOnly ? 'waitlist' : 'quiz',
      name: firstName || null,
      email,
      page: requestPage(request),
      payload: isWaitlistOnly ? { source } : { source, quizAnswers, riskLevel, topPainPoints, tags },
    });
    if (!captured.ok) {
      return NextResponse.json({ error: captured.error }, { status: 503 });
    }

    let body: Record<string, unknown>;
    if (isWaitlistOnly) {
      body = { success: true, message: 'Successfully joined the waitlist!', source };
    } else {
      await sendVisitorEmail(email, await renderWelcome({ firstName: firstName || '', riskLevel, topPainPoints }));
      body = { success: true, message: 'Successfully subscribed!', riskLevel, tags };
    }

    if (idem.key) rememberIdempotent('subscribe', idem.key, fp, 200, body);
    logger.apiRequest('/api/subscribe', 'POST', 200, Date.now() - startTime, { riskLevel });
    return NextResponse.json(body);
  } catch (error) {
    logger.error('Subscription error', error instanceof Error ? error : new Error(String(error)));
    logger.apiRequest('/api/subscribe', 'POST', 500, Date.now() - startTime);
    return NextResponse.json({ error: 'Internal server error. Please try again later.' }, { status: 500 });
  }
}
