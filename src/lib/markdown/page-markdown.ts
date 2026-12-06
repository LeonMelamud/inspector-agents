/**
 * Markdown for one site page, shared by the Markdown twin route
 * (src/app/api/markdown/) and the documentation MCP server (src/lib/mcp/docs.ts).
 *
 * Failure pages are built from the data file. Other pages are rendered from the
 * site's own HTML for that path (fetched from `origin`), so the Markdown never
 * drifts from the page.
 */

import { findFailure } from '@/lib/failures-search';
import { PAGE_ROUTES } from '@/lib/site-routes';
import { getThreatTopic } from '@/lib/threats/topics';
import { extractMeta, frontmatter, htmlToMarkdown } from '@/lib/markdown/html-to-markdown';
import { MARKDOWN_RENDER_HEADER } from '@/lib/markdown/negotiation';
import { logger } from '@/lib/logger';

export const SITE = 'https://inspectagents.com';

export type PageMarkdown =
  | { status: 200; body: string; canonical: string; title?: string; description?: string }
  | { status: 404 | 503; body: string };

export function notFoundMarkdown(path: string): string {
  return (
    frontmatter({ title: 'Page not found', description: `No page exists at ${path} on InspectAgents.` }) +
    `# Page not found (404)\n\n` +
    `There is no page at \`${path}\` on InspectAgents.\n\n` +
    `Where to go instead:\n\n` +
    `- [llms.txt](${SITE}/llms.txt): overview of the site for AI agents\n` +
    `- [Sitemap](${SITE}/sitemap.xml): every page\n` +
    `- [InspectAgents API docs](${SITE}/docs/): REST API and MCP server\n` +
    `- [AI Failures Database](${SITE}/failures/): documented AI incidents\n` +
    `- [Homepage](${SITE}/index.md) in Markdown\n`
  );
}

function unavailable(path: string, detail = ''): PageMarkdown {
  return {
    status: 503,
    body: `# Temporarily unavailable\n\nThe Markdown version of ${SITE}${path}/ could not be generated${detail}. Try the HTML page.\n`,
  };
}

function failureMarkdown(id: string): PageMarkdown | null {
  const f = findFailure(id);
  if (!f) return null;
  const canonical = `${SITE}/failures/${f.id}/`;
  const title = `${f.title} | InspectAgents`;
  const description = f.description.length > 300 ? `${f.description.slice(0, 297)}...` : f.description;
  const lines = [
    frontmatter({ title, description, canonical }).trimEnd(),
    '',
    `# ${f.title}`,
    '',
    `- **Company:** ${f.company}`,
    `- **Date:** ${f.date}`,
    `- **Category:** ${f.category}`,
    `- **Severity:** ${f.severity}`,
    ...(f.cost ? [`- **Cost:** ${f.cost}`] : []),
    '',
    '## What happened',
    '',
    f.description,
    '',
    '## Impact',
    '',
    f.impact,
    '',
    '## How to prevent it',
    '',
    ...f.prevention.map((p) => `- ${p}`),
    '',
    '## Source',
    '',
    `[${f.source}](${f.sourceUrl})`,
    '',
    `More incidents: [AI Failures Database](${SITE}/failures/) · JSON: ${SITE}/api/v1/failures/${f.id}/`,
    '',
  ];
  return { status: 200, body: lines.join('\n'), canonical, title, description };
}

/**
 * Normalize a page path: leading slash, no trailing slash, '' for the homepage.
 * Returns null for anything that is not a lowercase slug path.
 */
export function normalizePagePath(raw: string): string | null {
  let path = raw.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/index$/, '').replace(/\/+$/, '');
  // Page paths on this site are lowercase slugs
  if (!/^(\/[a-z0-9-]+)*$/.test(path)) return null;
  return path;
}

/** True when `path` (normalized, not the homepage) has a Markdown version */
export function hasPageMarkdown(path: string): boolean {
  if (isRenderedPage(path)) return true;
  const m = /^\/failures\/([a-z0-9-]+)$/.exec(path);
  return Boolean(m && findFailure(m[1]));
}

/** Pages whose twin is converted from their own HTML: listed routes and the threat topic hubs. */
function isRenderedPage(path: string): boolean {
  if (PAGE_ROUTES.has(path)) return true;
  const topic = /^\/threats\/([a-z0-9-]+)$/.exec(path);
  return Boolean(topic && getThreatTopic(topic[1]));
}

/**
 * Markdown for a normalized page path other than the homepage (the homepage's
 * curated Markdown is the static /index.md).
 */
export async function renderPageMarkdown(origin: string, path: string): Promise<PageMarkdown> {
  const failureMatch = /^\/failures\/([a-z0-9-]+)$/.exec(path);
  if (failureMatch) {
    return failureMarkdown(failureMatch[1]) ?? { status: 404, body: notFoundMarkdown(`${path}/`) };
  }

  if (!isRenderedPage(path)) return { status: 404, body: notFoundMarkdown(`${path}/`) };

  // Render the page's own HTML and convert it
  const pageUrl = new URL(`${path}/`, origin);
  let res: Response;
  try {
    res = await fetch(pageUrl, {
      headers: { Accept: 'text/html', [MARKDOWN_RENDER_HEADER]: '1' },
      redirect: 'follow',
      cache: 'no-store',
    });
  } catch (error) {
    logger.error('Markdown twin fetch failed', error instanceof Error ? error : undefined, { path });
    return unavailable(path);
  }
  if (res.status === 404) return { status: 404, body: notFoundMarkdown(`${path}/`) };
  if (!res.ok) return unavailable(path, ` (status ${res.status})`);

  const html = await res.text();
  const meta = extractMeta(html);
  const canonical = meta.canonical ? new URL(meta.canonical, SITE).toString() : `${SITE}${path}/`;
  let content = htmlToMarkdown(html);
  // Every twin starts with the page's top-level heading
  const h1 = content.search(/^# /m);
  if (h1 > 0) content = content.slice(h1);
  else if (h1 === -1) content = `# ${meta.title ?? 'InspectAgents'}\n\n${content}`;

  const body = frontmatter({ title: meta.title, description: meta.description, canonical }) + content;
  return { status: 200, body, canonical, title: meta.title, description: meta.description };
}
