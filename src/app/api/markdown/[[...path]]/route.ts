/**
 * GET /api/markdown/<page path>/   e.g. /api/markdown/about/
 *
 * Markdown twin of a site page. Not called directly: src/middleware.ts rewrites
 * here for
 *   - <page>.md URLs (e.g. /about.md, /failures/<id>.md, /docs/index.md)
 *   - page requests that prefer text/markdown in Accept
 *   - page requests from AI user agents (ChatGPT-User, Claude-User,
 *     Perplexity-User) that accept any format
 *
 * Failure pages are built from the data file. Other pages are rendered from the
 * site's own HTML for that path, so the twin never drifts from the page.
 * Unknown paths get a Markdown 404 that points agents to llms.txt and the docs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { findFailure } from '@/lib/failures-search';
import { PAGE_ROUTES } from '@/lib/site-routes';
import { extractMeta, frontmatter, htmlToMarkdown } from '@/lib/markdown/html-to-markdown';
import { logger } from '@/lib/logger';
import { MARKDOWN_RENDER_HEADER } from '@/lib/markdown/negotiation';

const SITE = 'https://inspectagents.com';

function markdownResponse(body: string, status: number, canonical?: string): NextResponse {
  const headers: Record<string, string> = {
    'Content-Type': 'text/markdown; charset=utf-8',
    Vary: 'Accept, User-Agent',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': status === 200 ? 'public, max-age=300, s-maxage=3600' : 'public, max-age=60',
    'X-Robots-Tag': 'noindex',
  };
  if (canonical) headers.Link = `<${canonical}>; rel="canonical"`;
  return new NextResponse(body, { status, headers });
}

function notFound(path: string): NextResponse {
  const body =
    frontmatter({ title: 'Page not found', description: `No page exists at ${path} on InspectAgents.` }) +
    `# Page not found (404)\n\n` +
    `There is no page at \`${path}\` on InspectAgents.\n\n` +
    `Where to go instead:\n\n` +
    `- [llms.txt](${SITE}/llms.txt): overview of the site for AI agents\n` +
    `- [Sitemap](${SITE}/sitemap.xml): every page\n` +
    `- [InspectAgents API docs](${SITE}/docs/): REST API and MCP server\n` +
    `- [AI Failures Database](${SITE}/failures/): documented AI incidents\n` +
    `- [Homepage](${SITE}/index.md) in Markdown\n`;
  return markdownResponse(body, 404);
}

function failureMarkdown(id: string): string | null {
  const f = findFailure(id);
  if (!f) return null;
  const canonical = `${SITE}/failures/${f.id}/`;
  const lines = [
    frontmatter({
      title: `${f.title} | InspectAgents`,
      description: f.description.length > 300 ? `${f.description.slice(0, 297)}...` : f.description,
      canonical,
    }).trimEnd(),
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
  return lines.join('\n');
}

function normalizePath(raw: string | null): string | null {
  if (raw === null) return null;
  let path = raw.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/index$/, '').replace(/\/+$/, '');
  // Page paths on this site are lowercase slugs
  if (!/^(\/[a-z0-9-]+)*$/.test(path)) return null;
  return path;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const segments = (await params).path ?? [];
  const raw = `/${segments.join('/')}`;
  const path = normalizePath(raw);
  if (path === null) return notFound(raw);

  // Homepage: the curated static Markdown file
  if (path === '') {
    return NextResponse.redirect(new URL('/index.md', request.nextUrl.origin), 307);
  }

  const failureMatch = /^\/failures\/([a-z0-9-]+)$/.exec(path);
  if (failureMatch) {
    const md = failureMarkdown(failureMatch[1]);
    return md ? markdownResponse(md, 200, `${SITE}${path}/`) : notFound(`${path}/`);
  }

  if (!PAGE_ROUTES.has(path)) return notFound(`${path}/`);

  // Render the page's own HTML and convert it
  const pageUrl = new URL(`${path}/`, request.nextUrl.origin);
  let res: Response;
  try {
    res = await fetch(pageUrl, {
      headers: { Accept: 'text/html', [MARKDOWN_RENDER_HEADER]: '1' },
      redirect: 'follow',
      cache: 'no-store',
    });
  } catch (error) {
    logger.error('Markdown twin fetch failed', error instanceof Error ? error : undefined, { path });
    return markdownResponse(
      `# Temporarily unavailable\n\nThe Markdown version of ${SITE}${path}/ could not be generated. Try the HTML page.\n`,
      503
    );
  }
  if (res.status === 404) return notFound(`${path}/`);
  if (!res.ok) {
    return markdownResponse(
      `# Temporarily unavailable\n\nThe Markdown version of ${SITE}${path}/ could not be generated (status ${res.status}). Try the HTML page.\n`,
      503
    );
  }

  const html = await res.text();
  const meta = extractMeta(html);
  const canonical = meta.canonical
    ? new URL(meta.canonical, SITE).toString()
    : `${SITE}${path}/`;
  let content = htmlToMarkdown(html);
  // Every twin starts with the page's top-level heading
  const h1 = content.search(/^# /m);
  if (h1 > 0) content = content.slice(h1);
  else if (h1 === -1) content = `# ${meta.title ?? 'InspectAgents'}\n\n${content}`;

  const body =
    frontmatter({ title: meta.title, description: meta.description, canonical }) + content;
  return markdownResponse(body, 200, canonical);
}
