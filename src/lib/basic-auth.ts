/** HTTP basic auth for the owner-only admin pages. Any user name; the password is ADMIN_PASSWORD. */
import { safeEqual } from '@/lib/cron-auth';

export type BasicAuthResult = 'disabled' | 'ok' | 'denied';

export function checkBasicAuth(request: Request, password: string | undefined = process.env.ADMIN_PASSWORD): BasicAuthResult {
  if (!password) return 'disabled';
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Basic ')) return 'denied';
  let decoded: string;
  try {
    decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8');
  } catch {
    return 'denied';
  }
  const colon = decoded.indexOf(':');
  if (colon < 0) return 'denied';
  return safeEqual(decoded.slice(colon + 1), password) ? 'ok' : 'denied';
}
