import { revalidatePath } from 'next/cache';

type RevalidateType = 'page' | 'layout';

/**
 * What a feed run that stored reports refreshes. Route handlers (the sitemap and the RSS feeds) use
 * type 'layout': with trailingSlash on, Next tags their cache entry `_N_T_<path>/`, and
 * revalidatePath(path) strips the trailing slash, so a plain call never matches. Their entry also
 * carries `_N_T_<path>/layout`, which revalidatePath(path, 'layout') does match. Pages are tagged
 * without the slash, so they take a plain path, or 'page' for a dynamic segment.
 */
export const FEED_RUN_REVALIDATIONS: ReadonlyArray<readonly [path: string, type?: RevalidateType]> = [
  ['/'],
  ['/threats'],
  ['/threats/[category]', 'page'],
  ['/threats/feed.xml', 'layout'],
  ['/threats/[category]/feed.xml', 'layout'],
  ['/sitemap.xml', 'layout'],
];

export function revalidateAfterFeedRun(revalidate: (path: string, type?: RevalidateType) => void = revalidatePath): void {
  for (const [path, type] of FEED_RUN_REVALIDATIONS) {
    if (type) revalidate(path, type);
    else revalidate(path);
  }
}
