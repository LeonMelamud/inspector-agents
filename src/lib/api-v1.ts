/**
 * Shared helpers for the versioned REST API under /api/v1/.
 *
 * Versioning: the major version is in the URL path. Every v1 response carries
 * `API-Version: 1`. Changes inside v1 are additive (new fields, new optional
 * parameters); a breaking change would ship under /api/v2/.
 *
 * Pagination: list endpoints take `limit` and an opaque `cursor`, and return
 * `{ data, pagination: { limit, total, has_more, next_cursor } }` plus a
 * `Link: <...>; rel="next"` header when there is a next page.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter, getClientIp, type RateLimitResult } from '@/lib/ratelimit';

export const API_VERSION = '1';

/** Read endpoints: 60 requests per minute per IP */
export const V1_READ_RATE_LIMIT = { limit: 60, windowSeconds: 60 };
const readLimiter = createRateLimiter({ ...V1_READ_RATE_LIMIT, prefix: 'v1-read' });

export const V1_HEADERS: Record<string, string> = {
  'API-Version': API_VERSION,
  'Access-Control-Allow-Origin': '*',
};

export function v1Json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): NextResponse {
  return NextResponse.json(body, { status, headers: { ...V1_HEADERS, ...headers } });
}

export function v1Error(
  status: number,
  code: string,
  message: string,
  headers: Record<string, string> = {},
  extra: Record<string, unknown> = {},
): NextResponse {
  return v1Json(
    {
      error: message,
      code,
      status,
      documentation: 'https://inspectagents.com/api/openapi.json',
      ...extra,
    },
    status,
    headers,
  );
}

/**
 * Apply the read rate limit. Returns the headers to send, or a 429 response.
 */
export function limitRead(
  request: NextRequest,
): { headers: Record<string, string>; rejected?: NextResponse; result: RateLimitResult } {
  const result = readLimiter.limit(getClientIp(request));
  const headers = readLimiter.headers(result);
  if (!result.success) {
    return {
      headers,
      result,
      rejected: v1Error(
        429,
        'RATE_LIMITED',
        `Limit is ${V1_READ_RATE_LIMIT.limit} requests per ${V1_READ_RATE_LIMIT.windowSeconds} seconds. Retry after ${result.retryAfter} seconds.`,
        headers,
      ),
    };
  }
  return { headers, result };
}

// ── Pagination ──────────────────────────────────────────────────────────────

export function encodeCursor(offset: number): string {
  return Buffer.from(`o:${offset}`, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): number | null {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const match = /^o:(\d{1,6})$/.exec(raw);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

export interface PageParams {
  limit: number;
  offset: number;
}

/** Parse `limit` and `cursor`. Returns an error message for invalid input. */
export function parsePageParams(
  searchParams: URLSearchParams,
  defaults: { limit: number; max: number },
): PageParams | { error: string } {
  const limitRaw = searchParams.get('limit');
  let limit = defaults.limit;
  if (limitRaw !== null) {
    if (!/^\d+$/.test(limitRaw)) return { error: `limit must be an integer from 1 to ${defaults.max}` };
    limit = Number(limitRaw);
    if (limit < 1 || limit > defaults.max) {
      return { error: `limit must be an integer from 1 to ${defaults.max}` };
    }
  }
  const cursor = searchParams.get('cursor');
  let offset = 0;
  if (cursor) {
    const decoded = decodeCursor(cursor);
    if (decoded === null) return { error: 'cursor is invalid; use the next_cursor value from the previous page' };
    offset = decoded;
  }
  return { limit, offset };
}

export interface Page<T> {
  data: T[];
  pagination: {
    limit: number;
    total: number;
    has_more: boolean;
    next_cursor: string | null;
  };
}

export function paginate<T>(items: T[], { limit, offset }: PageParams): Page<T> {
  const data = items.slice(offset, offset + limit);
  const nextOffset = offset + data.length;
  const hasMore = nextOffset < items.length;
  return {
    data,
    pagination: {
      limit,
      total: items.length,
      has_more: hasMore,
      next_cursor: hasMore ? encodeCursor(nextOffset) : null,
    },
  };
}

/** RFC 8288 Link header for the next page, keeping the caller's other query params. */
export function nextLinkHeader(request: NextRequest, nextCursor: string | null): Record<string, string> {
  if (!nextCursor) return {};
  const url = new URL(request.nextUrl.toString());
  url.searchParams.set('cursor', nextCursor);
  return { Link: `<${url.toString()}>; rel="next"` };
}
