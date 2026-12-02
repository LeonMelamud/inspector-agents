import { NextRequest } from 'next/server';
import {
  limitRead,
  nextLinkHeader,
  paginate,
  parsePageParams,
  v1Error,
  v1Json,
} from '@/lib/api-v1';
import { filterChecklist, type Severity } from '@/lib/mcp/data/checklist';

const SEVERITIES: Severity[] = ['critical', 'high', 'medium'];

/**
 * GET /api/v1/checklist/
 * Items of the AI Agent Risk Checklist, with cursor pagination.
 * Query: severity, section, q, limit (1-100, default 25), cursor
 */
export async function GET(request: NextRequest) {
  const rl = limitRead(request);
  if (rl.rejected) return rl.rejected;

  const params = request.nextUrl.searchParams;
  const page = parsePageParams(params, { limit: 25, max: 100 });
  if ('error' in page) return v1Error(400, 'VALIDATION_ERROR', page.error, rl.headers);

  const severity = params.get('severity') ?? undefined;
  if (severity && !SEVERITIES.includes(severity as Severity)) {
    return v1Error(400, 'VALIDATION_ERROR', `severity must be one of: ${SEVERITIES.join(', ')}`, rl.headers);
  }

  const items = filterChecklist({
    severity: severity as Severity | undefined,
    section: params.get('section') ?? undefined,
    query: params.get('q') ?? undefined,
  });

  const body = paginate(items, page);
  return v1Json(body, 200, { ...rl.headers, ...nextLinkHeader(request, body.pagination.next_cursor) });
}
