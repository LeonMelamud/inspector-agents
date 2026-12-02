/**
 * Content negotiation rules for Markdown, shared by src/middleware.ts and the
 * Markdown twin route. No Node APIs here: the middleware imports it.
 */

/** Header on the twin route's internal HTML fetch, so the middleware leaves it alone */
export const MARKDOWN_RENDER_HEADER = 'x-inspectagents-markdown-render';

/** AI agents that fetch a page on a person's behalf */
const AGENT_UA = /\b(ChatGPT-User|Claude-User|Perplexity-User)\b/i;

/** q-value of the best Accept entry matching `type` (exact or wildcard), 0 when absent */
function qualityFor(accept: string, type: string): number {
  const [major] = type.split('/');
  let best = 0;
  for (const part of accept.split(',')) {
    const [rawType, ...params] = part.trim().toLowerCase().split(';');
    const mediaType = rawType.trim();
    if (mediaType !== type && mediaType !== `${major}/*` && mediaType !== '*/*') continue;
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    // An exact match outranks a wildcard at the same q
    const score = (Number.isFinite(q) ? q : 0) + (mediaType === type ? 0.0001 : 0);
    if (score > best) best = score;
  }
  return best;
}

/** True when the client explicitly asks for text/markdown at least as much as HTML */
export function prefersMarkdown(accept: string): boolean {
  if (!/text\/markdown/i.test(accept)) return false;
  return qualityFor(accept, 'text/markdown') >= qualityFor(accept, 'text/html');
}

/**
 * True for a known AI user agent that did not ask for HTML
 * (Accept missing, or only wildcards such as * / *).
 */
export function isAgentWantingAnyFormat(userAgent: string, accept: string): boolean {
  if (!AGENT_UA.test(userAgent)) return false;
  return !/text\/html|application\/xhtml\+xml/i.test(accept);
}
