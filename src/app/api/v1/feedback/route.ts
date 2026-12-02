import { NextRequest } from 'next/server';
import { V1_HEADERS } from '@/lib/api-v1';
import { handleFeedbackPost } from '@/lib/feedback';

/**
 * POST /api/v1/feedback/
 * Submit feedback, a correction, or a new AI incident report.
 * Rate limited; honours the Idempotency-Key header (see src/lib/idempotency.ts).
 */
export async function POST(request: NextRequest) {
  return handleFeedbackPost(request, V1_HEADERS);
}
