import { NextRequest } from 'next/server';
import { limitRead, v1Error, v1Json } from '@/lib/api-v1';
import { findFailure, toFailureRecord } from '@/lib/failures-search';

/**
 * GET /api/v1/failures/{id}/
 * Full record of one documented AI failure.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const rl = limitRead(request);
  if (rl.rejected) return rl.rejected;

  const { id } = await params;
  const failure = findFailure(id);
  if (!failure) {
    return v1Error(
      404,
      'NOT_FOUND',
      `No failure with id "${id}". List ids with GET /api/v1/failures/.`,
      rl.headers,
    );
  }
  return v1Json(toFailureRecord(failure), 200, rl.headers);
}
