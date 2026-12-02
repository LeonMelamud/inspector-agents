import { NextRequest } from 'next/server';
import {
  limitRead,
  nextLinkHeader,
  paginate,
  parsePageParams,
  v1Error,
  v1Json,
} from '@/lib/api-v1';
import {
  FAILURE_CATEGORIES,
  FAILURE_SEVERITIES,
  filterFailures,
  toFailureRecord,
  type FailureCategory,
  type FailureSeverity,
} from '@/lib/failures-search';

/**
 * GET /api/v1/failures/
 * List documented AI failures in database order, with cursor pagination.
 * Query: q, category, severity, year, limit (1-50, default 10), cursor
 */
export async function GET(request: NextRequest) {
  const rl = limitRead(request);
  if (rl.rejected) return rl.rejected;

  const params = request.nextUrl.searchParams;
  const page = parsePageParams(params, { limit: 10, max: 50 });
  if ('error' in page) return v1Error(400, 'VALIDATION_ERROR', page.error, rl.headers);

  const category = params.get('category') ?? undefined;
  if (category && !FAILURE_CATEGORIES.includes(category as FailureCategory)) {
    return v1Error(400, 'VALIDATION_ERROR', `category must be one of: ${FAILURE_CATEGORIES.join(', ')}`, rl.headers);
  }
  const severity = params.get('severity') ?? undefined;
  if (severity && !FAILURE_SEVERITIES.includes(severity as FailureSeverity)) {
    return v1Error(400, 'VALIDATION_ERROR', `severity must be one of: ${FAILURE_SEVERITIES.join(', ')}`, rl.headers);
  }
  const yearRaw = params.get('year');
  if (yearRaw !== null && !/^\d{4}$/.test(yearRaw)) {
    return v1Error(400, 'VALIDATION_ERROR', 'year must be a four-digit year, e.g. 2024', rl.headers);
  }

  const results = filterFailures({
    query: params.get('q') ?? undefined,
    category: category as FailureCategory | undefined,
    severity: severity as FailureSeverity | undefined,
    year: yearRaw ? Number(yearRaw) : undefined,
  }).map(toFailureRecord);

  const body = paginate(results, page);
  return v1Json(body, 200, { ...rl.headers, ...nextLinkHeader(request, body.pagination.next_cursor) });
}
