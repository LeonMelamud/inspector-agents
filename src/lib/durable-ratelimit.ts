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

/**
 * Lead forms. The per-IP cap stops a flood and is the only limit that refuses a lead. The
 * per-address cap only stops the site from mailing one address over and over: the lead is
 * still stored and forwarded, so a visitor who uses several forms is never turned away.
 */
export const LEAD_LIMITS = {
  perIpPerDay: 20,
  visitorEmailsPerAddressPerDay: 3,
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

/**
 * True when key already has limit events inside the window. Records nothing. Without a
 * database it answers false (the in-memory limiter cannot be read without counting).
 */
export async function isOverLimit(key: string, limit: number, windowSeconds: number, now: Date = new Date()): Promise<boolean> {
  if (!isDbConfigured()) return false;
  try {
    const since = new Date(now.getTime() - windowSeconds * 1000);
    const [row] = await query<{ n: string }>('select count(*) as n from rate_events where key = $1 and at > $2', [key, since]);
    return Number(row.n) >= limit;
  } catch {
    return false;
  }
}

/** May this IP submit another lead today? */
export function checkLeadIpLimit(ip: string, now: Date = new Date()): Promise<DurableLimitResult> {
  return checkDurableLimit(`lead:ip:${ip}`, LEAD_LIMITS.perIpPerDay, LEAD_LIMITS.windowSeconds, now);
}

/** May the site send this address another visitor email today? */
export function checkVisitorEmailLimit(email: string, now: Date = new Date()): Promise<DurableLimitResult> {
  return checkDurableLimit(
    `visitor-email:${email.trim().toLowerCase()}`,
    LEAD_LIMITS.visitorEmailsPerAddressPerDay,
    LEAD_LIMITS.windowSeconds,
    now,
  );
}
