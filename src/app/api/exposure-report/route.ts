import { NextRequest, NextResponse } from 'next/server';
import { sanitizeEmail, sanitizeName } from '@/lib/sanitize';
import { getClientIp, rateLimiters } from '@/lib/ratelimit';
import { parseExposureAnswers, scoreExposure } from '@/lib/exposure';
import { matchRealIncidents } from '@/lib/exposure-data';
import { captureLead } from '@/lib/lead-capture';
import { checkLeadLimits } from '@/lib/durable-ratelimit';
import { requestPage, sendVisitorEmail } from '@/lib/lead-routes';
import { renderExposureReport } from '@/lib/visitor-emails';
import { TEST_MODE_RESPONSE_HEADERS, isTestModeRequest } from '@/lib/test-mode';

/**
 * POST /api/exposure-report/ — "Email me this report" on the Exposure Check result.
 * Body: { email, name?, answers: { actions, data, oversight, context, learning } }.
 * The result is recomputed here from the answers (never trusted from the client), stored as a
 * lead (source 'exposure-report'), forwarded to the owner, and emailed to the visitor.
 * Test mode (X-Test-Mode: true or ?test=1): validated, nothing stored or sent.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const burst = rateLimiters.strict.limit(ip);
  if (!burst.success) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.', retryAfter: burst.retryAfter },
      { status: 429, headers: rateLimiters.strict.headers(burst) },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Request body must be JSON.' }, { status: 400 });
  }
  const email = sanitizeEmail(typeof body.email === "string" ? body.email : null);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'A valid email address is required.' }, { status: 400 });
  }
  const name = sanitizeName(typeof body.name === "string" ? body.name : null);
  const parsed = parseExposureAnswers(body.answers);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const result = scoreExposure(parsed.answers);
  const incidents = matchRealIncidents(parsed.answers);

  if (isTestModeRequest(request)) {
    return NextResponse.json(
      { success: true, level: result.level, message: 'Test mode: valid. Nothing was recorded and no email was sent.', test: true },
      { headers: TEST_MODE_RESPONSE_HEADERS },
    );
  }

  const limit = await checkLeadLimits(ip, email);
  if (!limit.success) {
    return NextResponse.json(
      { error: 'Too many requests today.', retryAfter: limit.retryAfter },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
    );
  }

  const captured = await captureLead({
    source: 'exposure-report',
    name: name || null,
    email,
    page: requestPage(request),
    payload: { answers: parsed.answers, level: result.level, score: result.score, drivers: result.drivers, incidents: incidents.map((i) => i.id) },
  });
  if (!captured.ok) {
    return NextResponse.json({ error: captured.error }, { status: 503 });
  }

  const sent = await sendVisitorEmail(email, renderExposureReport({ name, ...result, incidents }));
  return NextResponse.json({
    success: true,
    ref: captured.ref,
    level: result.level,
    message: sent ? 'Sent. Check your inbox in a minute.' : 'Got it. We will email your report shortly.',
  });
}
