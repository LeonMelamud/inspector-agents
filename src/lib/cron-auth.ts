/**
 * Authorization for machine-only routes. Both checks fail closed: with the secret unset or
 * empty, every request is refused (the Robots site's cron route was open in that case).
 */
import { timingSafeEqual } from 'node:crypto';
import { GATEWAY_SECRET_HEADER } from '@/lib/n8n-gateway';

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/** Vercel Cron and the n8n schedule send `Authorization: Bearer <CRON_SECRET>`. */
export function isAuthorizedCron(request: Request, secret: string | undefined = process.env.CRON_SECRET): boolean {
  if (!secret) return false;
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return false;
  const token = header.slice('Bearer '.length);
  return token.length > 0 && safeEqual(token, secret);
}

/** n8n calls back into the site with the same secret the site sends it. */
export function isAuthorizedGatewayCall(
  request: Request,
  secret: string | undefined = process.env.N8N_WEBHOOK_SECRET,
): boolean {
  if (!secret) return false;
  const token = request.headers.get(GATEWAY_SECRET_HEADER) ?? '';
  return token.length > 0 && safeEqual(token, secret);
}
