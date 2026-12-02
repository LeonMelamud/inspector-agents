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
 * The Markdown itself comes from src/lib/markdown/page-markdown.ts (shared with
 * the documentation MCP server): failure pages from the data file, other pages
 * from the site's own HTML for that path, so the twin never drifts from the page.
 * Unknown paths get a Markdown 404 that points agents to llms.txt and the docs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { normalizePagePath, notFoundMarkdown, renderPageMarkdown } from '@/lib/markdown/page-markdown';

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const segments = (await params).path ?? [];
  const raw = `/${segments.join('/')}`;
  const path = normalizePagePath(raw);
  if (path === null) return markdownResponse(notFoundMarkdown(raw), 404);

  // Homepage: the curated static Markdown file
  if (path === '') {
    return NextResponse.redirect(new URL('/index.md', request.nextUrl.origin), 307);
  }

  const page = await renderPageMarkdown(request.nextUrl.origin, path);
  return page.status === 200
    ? markdownResponse(page.body, 200, page.canonical)
    : markdownResponse(page.body, page.status);
}
