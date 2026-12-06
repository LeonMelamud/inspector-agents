/**
 * JSON-LD for a <script type="application/ld+json"> element. Escapes the characters that could
 * end the script element or break a JavaScript parser (<, >, &, U+2028, U+2029), so third-party
 * text such as threat-feed headlines is safe inside it. JSON.parse reads the result unchanged.
 */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
