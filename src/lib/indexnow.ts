/**
 * IndexNow: tells Bing and the other IndexNow search engines (Yandex, Seznam, Naver) that pages
 * changed, so they recrawl them soon instead of on their own schedule. Google does not use IndexNow;
 * it reads the sitemap's lastModified.
 *
 * The key is public by design: search engines verify it by fetching /<key>.txt from this site
 * (public/507bf831cd57180c21bd44a2f78439b1.txt). It is not a credential.
 * https://www.indexnow.org/documentation
 */

export const INDEXNOW_KEY = '507bf831cd57180c21bd44a2f78439b1';
const HOST = 'inspectagents.com';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

export interface IndexNowResult {
  sent: boolean;
  status?: number;
  urls: string[];
  error?: string;
}

/** Keep only https URLs on this site, once each. */
function siteUrls(urls: string[]): string[] {
  const out = new Set<string>();
  for (const raw of urls) {
    try {
      const u = new URL(raw);
      if (u.protocol === 'https:' && u.hostname === HOST) out.add(u.toString());
    } catch {
      // not a URL: skip
    }
  }
  return [...out];
}

/**
 * Submit changed URLs. Production only (previews and local runs never ping), 5 second timeout,
 * never throws: a failed ping must not fail the feed run.
 */
export async function pingIndexNow(
  urls: string[],
  { fetchImpl = fetch, env = process.env, timeoutMs = 5000 }: { fetchImpl?: typeof fetch; env?: Record<string, string | undefined>; timeoutMs?: number } = {},
): Promise<IndexNowResult> {
  const urlList = siteUrls(urls);
  if (env.VERCEL_ENV !== 'production' || urlList.length === 0) return { sent: false, urls: urlList };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key: INDEXNOW_KEY, keyLocation: `https://${HOST}/${INDEXNOW_KEY}.txt`, urlList }),
      signal: controller.signal,
    });
    return { sent: res.ok, status: res.status, urls: urlList };
  } catch (err) {
    return { sent: false, urls: urlList, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}
