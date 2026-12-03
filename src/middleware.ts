import { NextRequest, NextResponse } from 'next/server';
import { TEST_MODE_HEADER } from '@/lib/test-mode';
import {
  MARKDOWN_RENDER_HEADER,
  isAgentWantingAnyFormat,
  prefersMarkdown,
} from '@/lib/markdown/negotiation';

/** Markdown files served as-is from /public */
const STATIC_MARKDOWN = new Set(['/index.md', '/pricing.md']);

/** Response varies by these request headers on every page */
const PAGE_VARY = 'Accept, User-Agent';

const LINKS = [
  '<https://inspectagents.com/sitemap.xml>; rel="sitemap"',
  '<https://inspectagents.com/api/openapi.json>; rel="service-desc"',
  '<https://inspectagents.com/.well-known/api-catalog>; rel="api-catalog"',
  '<https://inspectagents.com/llms.txt>; rel="alternate"; type="text/plain"',
  '<https://inspectagents.com/index.md>; rel="alternate"; type="text/markdown"',
  '<https://inspectagents.com/.well-known/mcp.json>; rel="describedby"; type="application/json"',
  '<https://inspectagents.com/.well-known/ard.json>; rel="ard"; type="application/json"',
].join(', ');

function markdownTwin(request: NextRequest, pagePath: string): NextResponse {
  // Path-based (a rewrite drops the destination's query string here)
  const trimmed = pagePath.replace(/^\/+|\/+$/g, '');
  const url = new URL(`/api/markdown/${trimmed ? `${trimmed}/` : ''}`, request.url);
  url.search = '';
  const response = NextResponse.rewrite(url);
  response.headers.set('Vary', PAGE_VARY);
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const accept = request.headers.get('accept') || '';
  const userAgent = request.headers.get('user-agent') || '';

  // NLWeb /ask answers at the bare path: POST clients do not follow redirects reliably
  if (pathname === '/ask' || pathname === '/ask/') {
    return NextResponse.rewrite(new URL(`/api/nlweb/ask/${request.nextUrl.search}`, request.url));
  }

  // Trailing-slash redirects, as Next does with trailingSlash: true (its own is switched off
  // by skipTrailingSlashRedirect so /ask above can skip it): a path whose last segment has no
  // dot gains a slash, a file path loses one; /.well-known/ is left alone.
  if (pathname !== '/' && !pathname.startsWith('/.well-known/')) {
    const segments = pathname.split('/');
    const last = pathname.endsWith('/') ? segments[segments.length - 2] : segments[segments.length - 1];
    const isFile = last.includes('.');
    if (!isFile && !pathname.endsWith('/')) {
      // A plain URL: NextURL would re-apply its own trailing-slash formatting
      return NextResponse.redirect(new URL(`${pathname}/${request.nextUrl.search}`, request.url), 308);
    }
    if (isFile && pathname.endsWith('/')) {
      return NextResponse.redirect(new URL(`${pathname.replace(/\/+$/, '')}${request.nextUrl.search}`, request.url), 308);
    }
  }

  // /sandbox/api/... → the same API in test mode: every request is forced into
  // test mode (validated and answered normally, nothing recorded, no email),
  // whatever X-Test-Mode the client sent. Reads behave exactly as in production.
  if (pathname === '/sandbox' || pathname === '/sandbox/') {
    return NextResponse.rewrite(new URL('/api/sandbox/', request.url));
  }
  // MCP decides test mode from the submit_feedback `test` argument, not the header,
  // so the sandbox prefix does not cover it: refuse rather than claim a sandbox.
  if (pathname.startsWith('/sandbox/api/mcp')) {
    return NextResponse.json(
      {
        error: {
          code: 'NOT_IN_SANDBOX',
          message:
            'The sandbox covers the REST API only. For MCP, call https://inspectagents.com/api/mcp/ and pass test: true to submit_feedback.',
          status: 404,
        },
      },
      { status: 404 },
    );
  }
  if (pathname.startsWith('/sandbox/api/')) {
    const target = new URL(pathname.slice('/sandbox'.length) + request.nextUrl.search, request.url);
    const headers = new Headers(request.headers);
    headers.set(TEST_MODE_HEADER, 'true');
    const response = NextResponse.rewrite(target, { request: { headers } });
    response.headers.set(TEST_MODE_HEADER, 'true');
    response.headers.set('X-Sandbox', 'true');
    return response;
  }

  // ?mode=agent → serve machine-readable agent view
  if (request.nextUrl.searchParams.get('mode') === 'agent') {
    return NextResponse.rewrite(new URL('/api/agent-view', request.url));
  }

  const isApi = pathname.startsWith('/api/') || pathname.startsWith('/_next/');
  const isWellKnown = pathname.startsWith('/.well-known/');

  // <page>.md → Markdown twin of the page (static .md files are served as-is)
  if (!isApi && !isWellKnown && pathname.endsWith('.md') && !STATIC_MARKDOWN.has(pathname)) {
    return markdownTwin(request, pathname.slice(0, -'.md'.length));
  }

  // Extension-less page paths can be negotiated to Markdown
  const lastSegment = pathname.split('/').pop() ?? '';
  const isPagePath = !isApi && !isWellKnown && !lastSegment.includes('.');

  if (isPagePath && !request.headers.get(MARKDOWN_RENDER_HEADER)) {
    const wantsMarkdown =
      prefersMarkdown(accept) || isAgentWantingAnyFormat(userAgent, accept);
    if (wantsMarkdown) {
      if (pathname === '/') {
        const response = NextResponse.rewrite(new URL('/index.md', request.url));
        response.headers.set('Vary', PAGE_VARY);
        response.headers.set('Content-Type', 'text/markdown; charset=utf-8');
        response.headers.set('Link', '<https://inspectagents.com/>; rel="canonical"');
        return response;
      }
      return markdownTwin(request, pathname);
    }
  }

  const response = NextResponse.next();

  // RFC 8288 Link headers on HTML pages; Vary because the same URL can serve Markdown
  if (isPagePath) {
    response.headers.set('Link', LINKS);
    response.headers.set('Vary', PAGE_VARY);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|images/).*)',
  ],
};
