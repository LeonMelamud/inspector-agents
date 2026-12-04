/**
 * A rate limit that survives cold starts and spans instances: one row per allowed request in
 * rate_events. Without a database (or when it errors) it falls back to the in-memory limiter.
 *
 * Counting then inserting is not atomic; two simultaneous requests can both pass at the edge
 * of the limit. That is acceptable for abuse control on lead forms.
 */
import { isDbConfigured, query } from '@/lib/db';
import { checkRateLimit } from '@/lib/ratelimit';

export interface DurableLimitResult {
  success: boolean;
  retryAfter: number;
}

/** Lead forms: per IP and per email address, per day. */
export const LEAD_LIMITS = {
  perIpPerDay: 5,
  perEmailPerDay: 3,
  windowSeconds: 86_400,
} as const;

export async function checkDurableLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  now: Date = new Date(),
): Promise<DurableLimitResult> {
  if (isDbConfigured()) {
    try {
      const since = new Date(now.getTime() - windowSeconds * 1000);
      await query('delete from rate_events where key = $1 and at <= $2', [key, since]);
      const [row] = await query<{ n: string; oldest: Date | null }>(
        'select count(*) as n, min(at) as oldest from rate_events where key = $1 and at > $2',
        [key, since],
      );
      if (Number(row.n) >= limit) {
        const oldest = row.oldest ? row.oldest.getTime() : now.getTime();
        const retryAfter = Math.max(1, Math.ceil((oldest + windowSeconds * 1000 - now.getTime()) / 1000));
        return { success: false, retryAfter };
      }
      await query('insert into rate_events (key, at) values ($1, $2)', [key, now]);
      return { success: true, retryAfter: 0 };
    } catch (err) {
      console.error('[ratelimit] durable check failed, using memory:', err instanceof Error ? err.message : err);
    }
  }
  const mem = checkRateLimit(key, { limit, windowSeconds, prefix: 'durable' });
  return { success: mem.success, retryAfter: mem.retryAfter };
}

/** Both lead limits for one submission; the first that blocks wins. */
export async function checkLeadLimits(ip: string, email: string): Promise<DurableLimitResult> {
  const byIp = await checkDurableLimit(`lead:ip:${ip}`, LEAD_LIMITS.perIpPerDay, LEAD_LIMITS.windowSeconds);
  if (!byIp.success) return byIp;
  return checkDurableLimit(`lead:email:${email.toLowerCase()}`, LEAD_LIMITS.perEmailPerDay, LEAD_LIMITS.windowSeconds);
}
