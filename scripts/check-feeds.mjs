/**
 * Check feed URLs: node scripts/check-feeds.mjs [url ...]
 * Without arguments it reads the candidates from stdin (one "id|name|url|kind" per line).
 * Prints status, item count and newest item date for each.
 */
import Parser from 'rss-parser';

const parser = new Parser();
const UA = 'InspectAgents threat feed/1.0 (+https://inspectagents.com/threats/)';

async function check(url) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' }, signal: controller.signal, redirect: 'follow' });
    if (!res.ok) return `HTTP ${res.status}`;
    const feed = await parser.parseString(await res.text());
    const items = feed.items ?? [];
    const newest = items.map((i) => i.isoDate).filter(Boolean).sort().pop() ?? '-';
    return `OK ${items.length} items, newest ${newest.slice(0, 10)}`;
  } catch (e) {
    return `ERR ${e.name === 'AbortError' ? 'timeout' : e.message.slice(0, 80)}`;
  } finally {
    clearTimeout(t);
  }
}

let lines = process.argv.slice(2);
if (!lines.length) {
  const input = await new Promise((r) => { let d = ''; process.stdin.on('data', (c) => (d += c)); process.stdin.on('end', () => r(d)); });
  lines = input.split('\n').filter((l) => l.trim());
}
const results = await Promise.all(lines.map(async (l) => [l, await check(l.includes('|') ? l.split('|')[2] : l)]));
for (const [l, r] of results) console.log(`${r.padEnd(40)} ${l}`);
