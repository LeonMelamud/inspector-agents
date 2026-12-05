import { NextRequest } from 'next/server';
import { limitRead, v1Error, v1Json } from '@/lib/api-v1';
import { getClientIp } from '@/lib/ratelimit';
import { submitConsultation, validateConsultation } from '@/lib/consultation';
import { TEST_MODE_RESPONSE_HEADERS, isTestModeRequest } from '@/lib/test-mode';

/**
 * POST /api/v1/consultation/ — the REST twin of the MCP request_consultation tool.
 * Body: { name, email, company?, problem (10-2000 chars), agentName, userConsent: true }.
 * Stored as an 'agent' lead and forwarded to the owner; nothing is emailed to the address given.
 * Test mode (X-Test-Mode: true or ?test=1): validated, nothing stored or sent.
 * Limits: the v1 burst limit, plus per IP and across all callers per day (src/lib/consultation.ts).
 */
export async function POST(request: NextRequest) {
  const rl = limitRead(request);
  if (rl.rejected) return rl.rejected;

  const body = await request.json().catch(() => null);
  const checked = validateConsultation(body);
  if (!checked.ok) {
    return v1Error(400, 'VALIDATION_ERROR', checked.error, rl.headers, { field: checked.field });
  }
  const test = isTestModeRequest(request);
  const result = await submitConsultation(checked.value, { ip: getClientIp(request), test });
  if (!result.ok) {
    const headers = result.retryAfter ? { ...rl.headers, 'Retry-After': String(result.retryAfter) } : rl.headers;
    return v1Error(result.status, result.status === 429 ? 'RATE_LIMITED' : 'UNAVAILABLE', result.error, headers);
  }
  return v1Json(
    { success: true, ref: result.ref, bookingUrl: result.bookingUrl, message: result.message, ...(test ? { test: true } : {}) },
    200,
    test ? { ...rl.headers, ...TEST_MODE_RESPONSE_HEADERS } : rl.headers,
  );
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Test-Mode',
    },
  });
}
