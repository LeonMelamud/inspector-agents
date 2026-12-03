/**
 * Small HTML → Markdown converter for the site's own server-rendered pages.
 *
 * It only has to handle markup this codebase produces (headings, paragraphs,
 * lists, links, emphasis, code, simple tables), so it is a few regex passes
 * rather than a DOM parser dependency. Chrome (nav, footer, scripts, svg,
 * forms, buttons) is dropped.
 */

const SITE = 'https://inspectagents.com';

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  middot: '·',
  copy: '©',
  rarr: '→',
  larr: '←',
  times: '×',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return m ? decodeEntities(m[2] ?? m[3] ?? '') : undefined;
}

function absoluteUrl(href: string): string {
  if (/^(https?:|mailto:|tel:)/i.test(href)) return href;
  if (href.startsWith('#')) return href;
  if (href.startsWith('/')) return `${SITE}${href}`;
  return href;
}

/** Apply a replacement until the string stops changing, so removed text cannot rejoin into a new match. */
function replaceUntilStable(input: string, pattern: RegExp, replacement: string): string {
  let previous: string;
  let current = input;
  do {
    previous = current;
    current = current.replace(pattern, replacement);
  } while (current !== previous);
  return current;
}

/** Remove every tag, repeatedly, so nested fragments like `<scr<b>ipt>` cannot survive. */
function stripTags(html: string): string {
  return replaceUntilStable(html, /<[^>]*>/g, '');
}

/** Collapse inline whitespace and strip any tags left inside a fragment. */
function inlineText(html: string): string {
  return decodeEntities(stripTags(html)).replace(/\s+/g, ' ').trim();
}

export interface PageMeta {
  title?: string;
  description?: string;
  canonical?: string;
}

export function extractMeta(html: string): PageMeta {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const descTag = /<meta[^>]+name=["']description["'][^>]*>/i.exec(html)?.[0];
  const canonicalTag = /<link[^>]+rel=["']canonical["'][^>]*>/i.exec(html)?.[0];
  return {
    title: title ? inlineText(title) : undefined,
    description: descTag ? attr(descTag, 'content') : undefined,
    canonical: canonicalTag ? attr(canonicalTag, 'href') : undefined,
  };
}

/** Convert the main content of a rendered page to Markdown. */
export function htmlToMarkdown(html: string): string {
  let body =
    /<main\b[^>]*>([\s\S]*)<\/main>/i.exec(html)?.[1] ??
    /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ??
    html;

  // Drop chrome and non-content elements
  body = replaceUntilStable(body, /<!--[\s\S]*?-->/g, '');
  body = replaceUntilStable(
    body,
    /<(script|style|noscript|template|svg|iframe|nav|footer|form|button|select|textarea)\b[\s\S]*?<\/\1>/gi,
    '',
  );
  // Any unpaired opening or closing tag of those elements (e.g. an unclosed <iframe) goes too
  body = replaceUntilStable(
    body,
    /<\/?(script|style|noscript|template|svg|iframe|nav|footer|form|button|select|textarea)\b[^>]*>?/gi,
    '',
  );
  body = replaceUntilStable(body, /<(input|img|link|meta|source)\b[^>]*>/gi, '');

  // Preserve <pre> blocks verbatim behind placeholders
  const pres: string[] = [];
  body = body.replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, inner: string) => {
    pres.push('\n\n```\n' + decodeEntities(stripTags(inner)).replace(/\n+$/, '') + '\n```\n\n');
    return `\u0000PRE${pres.length - 1}\u0000`;
  });

  // Adjacent inline badges/chips render as separate words
  body = body.replace(/<\/span>\s*<span\b/gi, '</span> <span');

  // Removed fragments become a space, never '', so text on either side cannot join into a new tag
  body = body
    // Headings
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level: string, inner: string) => {
      const text = inlineText(inner);
      return text ? `\n\n${'#'.repeat(Number(level))} ${text}\n\n` : ' ';
    })
    // Links
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_, attrs: string, inner: string) => {
      const text = inlineText(inner);
      const href = attr(`<a ${attrs}>`, 'href');
      if (!text) return ' ';
      return href ? `[${text}](${absoluteUrl(href)})` : text;
    })
    // Inline formatting
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner: string) => {
      const t = inlineText(inner);
      return t ? `**${t}**` : ' ';
    })
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner: string) => {
      const t = inlineText(inner);
      return t ? `_${t}_` : ' ';
    })
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, inner: string) => {
      const t = decodeEntities(stripTags(inner)).trim();
      return t ? `\`${t}\`` : ' ';
    })
    .replace(/<br\s*\/?>/gi, '\n')
    // Lists and tables
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, ' ')
    .replace(/<tr\b[^>]*>/gi, '\n| ')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<\/tr>/gi, '\n')
    // Blocks
    .replace(/<\/?(p|div|section|article|aside|header|ul|ol|table|thead|tbody|tfoot|blockquote|figure|figcaption|dl|dt|dd|details|summary)\b[^>]*>/gi, '\n\n')
    ;
  // Anything left
  body = stripTags(body);

  body = decodeEntities(body);

  // Normalise whitespace line by line
  const lines = body.split('\n').map((line) => line.replace(/[ \t ]+/g, ' ').trim());
  let md = lines.join('\n');
  md = md.replace(/\n{3,}/g, '\n\n').trim();
  // Drop list markers that ended up empty
  md = md.replace(/^- *$/gm, '').replace(/\n{3,}/g, '\n\n');
  // Visual bullet characters inside list items
  md = md.replace(/^- [•·▪◦✓✔]\s*/gm, '- ');

  md = md.replace(/\u0000PRE(\d+)\u0000/g, (_, i: string) => pres[Number(i)]);
  return md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** YAML frontmatter block; values are JSON-quoted strings, which YAML accepts. */
export function frontmatter(fields: Record<string, string | undefined>): string {
  const lines = Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  return `---\n${lines.join('\n')}\n---\n\n`;
}
