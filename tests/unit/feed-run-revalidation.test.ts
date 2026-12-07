import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FEED_RUN_REVALIDATIONS, revalidateAfterFeedRun } from '@/lib/threats/revalidate';

// Next tags a route handler's cache entry `_N_T_<path>/` when trailingSlash is true, and
// revalidatePath(path) strips the slash, so it never matches. Each route handler entry also carries
// `_N_T_<path>/layout`, which revalidatePath(path, 'layout') does match (checked in .next/*.meta).
const ROUTE_HANDLERS = ['/sitemap.xml', '/threats/feed.xml', '/threats/[category]/feed.xml'];

describe('pages refreshed after a feed run that stored reports', () => {
  it('covers the feed pages, the hubs, the RSS feeds, the sitemap and the home page', () => {
    const paths = FEED_RUN_REVALIDATIONS.map(([p]) => p);
    for (const p of ['/', '/threats', '/threats/[category]', ...ROUTE_HANDLERS]) assert.ok(paths.includes(p), p);
  });

  it('revalidates route handlers (sitemap, RSS) with type "layout", the tag their cache entries carry', () => {
    for (const p of ROUTE_HANDLERS) {
      assert.deepEqual(FEED_RUN_REVALIDATIONS.find(([q]) => q === p), [p, 'layout'], p);
    }
  });

  it('gives every dynamic path a type, or revalidatePath ignores it', () => {
    for (const [p, type] of FEED_RUN_REVALIDATIONS) if (p.includes('[')) assert.ok(type, p);
  });

  it('revalidateAfterFeedRun calls revalidatePath once per entry', () => {
    const calls: unknown[][] = [];
    revalidateAfterFeedRun((...args: unknown[]) => void calls.push(args));
    assert.equal(calls.length, FEED_RUN_REVALIDATIONS.length);
    assert.deepEqual(calls[0], [...FEED_RUN_REVALIDATIONS[0]]);
  });
});
