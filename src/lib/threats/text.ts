/**
 * Text helpers for the threat feed, ported from the Robots site pipeline
 * (apps/web/src/lib/rss.ts: normalizeUrl, contentHash, truncate, stripHtml).
 */
import { createHash } from 'node:crypto';

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'ref', 'source', 'mc_cid', 'mc_eid',
]);

/** Strip tracking parameters, the fragment and a trailing slash, so one story has one URL. */
export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    for (const key of [...parsed.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) parsed.searchParams.delete(key);
    }
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return url.replace(/\/$/, '');
  }
}

/** SHA-256 of the lowercased, trimmed text: the second duplicate check after the URL. */
export function contentHash(text: string): string {
  return createHash('sha256').update(text.toLowerCase().trim()).digest('hex');
}

export function truncate(text: string, max: number): string {
  if (!text || text.length <= max) return text;
  const cut = text.slice(0, max).lastIndexOf(' ');
  return (cut > 0 ? text.slice(0, cut) : text.slice(0, max)) + '...';
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/**
 * Plain text from feed HTML. Tags are removed until none are left (so nested or broken markup
 * cannot reassemble into a tag), and any `<` or `>` left after decoding entities becomes a space:
 * the result never contains markup, whatever renders it.
 */
export function stripHtml(html: string): string {
  if (!html) return '';
  let text = html;
  let previous: string;
  do {
    previous = text;
    text = text
      .replace(/<script\b[\s\S]*?<\/script[^>]*>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style[^>]*>/gi, ' ')
      .replace(/<[^<>]*>/g, ' ');
  } while (text !== previous);
  return text
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, e: string) => ENTITIES[e] ?? ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
