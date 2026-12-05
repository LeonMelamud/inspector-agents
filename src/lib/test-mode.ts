/**
 * Test mode (sandbox) for the write endpoints.
 *
 * A request in test mode is validated exactly like a real one and gets the
 * normal response shape plus `"test": true`, but nothing is recorded: no
 * feedback log line, no idempotency entry, no stored lead, no email.
 *
 * Turn it on with the `X-Test-Mode: true` header (or `1`), or the `?test=1`
 * (or `?test=true`) query parameter. MCP clients pass `test: true` as a
 * submit_feedback or request_consultation argument instead.
 */

export const TEST_MODE_HEADER = 'X-Test-Mode';

const TRUE_VALUES = new Set(['1', 'true', 'yes']);

function isTrue(value: string | null): boolean {
  return value !== null && TRUE_VALUES.has(value.trim().toLowerCase());
}

export function isTestModeRequest(request: Request): boolean {
  if (isTrue(request.headers.get(TEST_MODE_HEADER))) return true;
  try {
    return isTrue(new URL(request.url).searchParams.get('test'));
  } catch {
    return false;
  }
}

/** Headers sent on every test-mode response */
export const TEST_MODE_RESPONSE_HEADERS: Record<string, string> = { [TEST_MODE_HEADER]: 'true' };
