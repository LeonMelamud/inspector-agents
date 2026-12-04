import { NextRequest } from 'next/server';
import { limitRead, v1Error, v1Json } from '@/lib/api-v1';
import { THREAT_CATEGORY_IDS } from '@/lib/threats/classify';
import { FEED_CADENCE, getThreatFeed, isThreatCategory } from '@/lib/threats/feed-view';
import { consultationHelp } from '@/lib/consultation-help';

/**
 * GET /api/v1/threats/ — the newest AI threat reports (headlines linking to their sources).
 * Query: limit (1-50, default 10), category (one of THREAT_CATEGORY_IDS).
 */
export async function GET(request: NextRequest) {
  const rl = limitRead(request);
  if (rl.rejected) return rl.rejected;

  const params = request.nextUrl.searchParams;
  const limitRaw = params.get('limit');
  const limit = limitRaw === null ? 10 : Number(limitRaw);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    return v1Error(400, 'VALIDATION_ERROR', 'limit must be an integer from 1 to 50', rl.headers);
  }
  const category = params.get('category') ?? undefined;
  if (category !== undefined && !isThreatCategory(category)) {
    return v1Error(400, 'VALIDATION_ERROR', `category must be one of: ${THREAT_CATEGORY_IDS.join(', ')}`, rl.headers);
  }

  const data = await getThreatFeed({ limit, category: category as never });
  return v1Json({ data, count: data.length, updated: FEED_CADENCE, help: consultationHelp() }, 200, rl.headers);
}
