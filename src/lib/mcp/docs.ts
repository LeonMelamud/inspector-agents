/**
 * Documentation corpus for the InspectAgents docs MCP server (/api/mcp/docs/).
 *
 * The corpus is the site's own published text, never a copy:
 *   - page Markdown from src/lib/markdown/page-markdown.ts (the Markdown twins)
 *   - /index.md, /llms.txt and /llms-full.txt, fetched from the request origin
 *     (static files under public/ are not guaranteed to be readable from a
 *     serverless function's file system)
 * Loaded documents are cached per instance for DOC_CACHE_MS.
 */

import {
  SITE,
  hasPageMarkdown,
  normalizePagePath,
  renderPageMarkdown,
} from '@/lib/markdown/page-markdown';

/**
 * Documents that search_docs covers, by canonical path. Incident records are
 * product data (search them with the product server's search_failures), but
 * get_doc still returns any page that has a Markdown twin, /failures/<id>/ included.
 */
export const DOC_PATHS = [
  '/',
  '/docs/',
  '/mcp/',
  '/llms.txt',
  '/llms-full.txt',
  '/checklist/',
  '/glossary/',
  '/playbook/',
  '/blog/',
  '/blog/how-to-test-ai-agents/',
  '/blog/ai-chatbot-failures-2025-2026/',
  '/blog/chevrolet-ai-failure-breakdown/',
  '/blog/ai-sycophancy-agreement-bias/',
  '/about/',
  '/pricing/',
  '/privacy/',
  '/terms/',
] as const;

/** Static text documents served from public/ */
const TEXT_DOCS: Record<string, string> = {
  '/': '/index.md',
  '/llms.txt': '/llms.txt',
  '/llms-full.txt': '/llms-full.txt',
};

const DOC_CACHE_MS = 10 * 60 * 1000;

export interface Doc {
  path: string;
  url: string;
  title: string;
  description: string;
  markdown: string;
}

const cache = new Map<string, { doc: Doc; expiresAt: number }>();

/**
 * Canonical doc path for user input: a site path ("docs", "/docs/", "/about.md"),
 * a full https://inspectagents.com URL, or a static text file name. Returns null
 * when the input is not a page or file this server can return.
 */
export function resolveDocPath(input: string): string | null {
  let raw = input.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      return null;
    }
    if (url.hostname !== 'inspectagents.com' && url.hostname !== 'www.inspectagents.com') return null;
    raw = url.pathname;
  }
  raw = raw.split(/[?#]/)[0];
  if (!raw.startsWith('/')) raw = `/${raw}`;
  if (raw === '/index.md') return '/';
  if (TEXT_DOCS[raw]) return raw;
  if (raw.endsWith('.md')) raw = raw.slice(0, -'.md'.length);
  const path = normalizePagePath(raw);
  if (path === null) return null;
  if (path === '') return '/';
  return hasPageMarkdown(path) ? `${path}/` : null;
}

function frontmatterField(markdown: string, field: string): string | undefined {
  const fm = /^---\n([\s\S]*?)\n---/.exec(markdown)?.[1];
  if (!fm) return undefined;
  const line = new RegExp(`^${field}:\\s*(.+)$`, 'm').exec(fm)?.[1]?.trim();
  if (!line) return undefined;
  try {
    return line.startsWith('"') ? (JSON.parse(line) as string) : line;
  } catch {
    return line.replace(/^"|"$/g, '');
  }
}

function firstHeading(markdown: string): string | undefined {
  return /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim();
}

function firstParagraph(markdown: string): string {
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, '');
  for (const block of body.split(/\n{2,}/)) {
    const text = block.replace(/^>\s?/gm, '').trim();
    if (text && !text.startsWith('#') && !text.startsWith('```') && !text.startsWith('|')) {
      return text.replace(/\s+/g, ' ').slice(0, 300);
    }
  }
  return '';
}

async function fetchDoc(origin: string, path: string): Promise<Doc | null> {
  const textFile = TEXT_DOCS[path];
  if (textFile) {
    const res = await fetch(new URL(textFile, origin), { cache: 'no-store' });
    if (!res.ok) return null;
    const markdown = await res.text();
    return {
      path,
      url: `${SITE}${path === '/' ? '/' : path}`,
      title: frontmatterField(markdown, 'title') ?? firstHeading(markdown) ?? path,
      description: frontmatterField(markdown, 'description') ?? firstParagraph(markdown),
      markdown,
    };
  }
  const page = await renderPageMarkdown(origin, path.replace(/\/+$/, ''));
  if (page.status !== 200) return null;
  return {
    path,
    url: page.canonical,
    title: page.title ?? firstHeading(page.body) ?? path,
    description: page.description ?? firstParagraph(page.body),
    markdown: page.body,
  };
}

/** One document by canonical path (see resolveDocPath), cached per instance */
export async function loadDoc(origin: string, path: string): Promise<Doc | null> {
  const hit = cache.get(path);
  if (hit && hit.expiresAt > Date.now()) return hit.doc;
  const doc = await fetchDoc(origin, path);
  if (doc) cache.set(path, { doc, expiresAt: Date.now() + DOC_CACHE_MS });
  return doc;
}

/** Every searchable document that loaded; documents that fail to load are skipped */
export async function loadCorpus(origin: string): Promise<Doc[]> {
  const results = await Promise.allSettled(DOC_PATHS.map((p) => loadDoc(origin, p)));
  return results.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
}

// ── Search ───────────────────────────────────────────────────────────────────

interface Section {
  doc: Doc;
  heading: string;
  text: string;
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'do', 'does', 'for', 'from', 'how', 'i', 'in',
  'is', 'it', 'of', 'on', 'or', 'the', 'to', 'what', 'when', 'with', 'can', 'my', 'your', 'you',
]);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9_.-]*/g) ?? [])
    .map((t) => t.replace(/[.-]+$/, ''))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function splitSections(doc: Doc): Section[] {
  const body = doc.markdown.replace(/^---\n[\s\S]*?\n---\n/, '');
  const sections: Section[] = [];
  let heading = doc.title;
  let lines: string[] = [];
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text) sections.push({ doc, heading, text });
    lines = [];
  };
  for (const line of body.split('\n')) {
    const m = /^#{1,3}\s+(.+)$/.exec(line);
    if (m) {
      flush();
      heading = m[1].trim();
    } else {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let i = haystack.indexOf(needle);
  while (i !== -1 && count < 20) {
    count++;
    i = haystack.indexOf(needle, i + needle.length);
  }
  return count;
}

function snippet(text: string, terms: string[]): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const lower = flat.toLowerCase();
  const first = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? 0;
  const start = Math.max(0, first - 80);
  const out = flat.slice(start, start + 280);
  return `${start > 0 ? '…' : ''}${out}${start + 280 < flat.length ? '…' : ''}`;
}

export interface SearchHit {
  path: string;
  url: string;
  title: string;
  section: string;
  snippet: string;
  score: number;
}

/** Rank document sections by how often the query terms appear (headings weigh more). */
export function searchCorpus(corpus: Doc[], query: string, limit: number): { total: number; hits: SearchHit[] } {
  const terms = [...new Set(tokenize(query))];
  if (terms.length === 0) return { total: 0, hits: [] };
  const phrase = query.trim().toLowerCase();

  const scored: SearchHit[] = [];
  for (const doc of corpus) {
    const titleLower = doc.title.toLowerCase();
    for (const section of splitSections(doc)) {
      const headingLower = section.heading.toLowerCase();
      const textLower = section.text.toLowerCase();
      let score = 0;
      let matched = 0;
      for (const term of terms) {
        const inText = countOccurrences(textLower, term);
        const inHeading = countOccurrences(headingLower, term);
        if (inText + inHeading > 0) matched++;
        score += inText + 4 * inHeading + (titleLower.includes(term) ? 1 : 0);
      }
      if (matched === 0) continue;
      // Sections that match every term, or the exact phrase, rank first
      score *= matched / terms.length;
      if (terms.length > 1 && textLower.includes(phrase)) score += 5;
      scored.push({
        path: doc.path,
        url: doc.url,
        title: doc.title,
        section: section.heading,
        snippet: snippet(section.text, terms),
        score: Math.round(score * 100) / 100,
      });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return { total: scored.length, hits: scored.slice(0, limit) };
}
