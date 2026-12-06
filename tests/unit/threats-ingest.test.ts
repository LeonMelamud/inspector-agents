import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ingestFeeds } from '@/lib/threats/ingest';
import { cleanupStale, countThreatsSince, latestThreats, threatTopicStats } from '@/lib/threats/store';
import { changedTopics } from '@/lib/threats/topics';
import { query } from '@/lib/db';
import type { FeedSource } from '@/lib/threats/sources';
import { TEST_DATABASE_URL, useTestDb, type TestDb } from './helpers/db';

const NEWS = readFileSync(new URL('../fixtures/feeds/news.xml', import.meta.url), 'utf8');
const RESEARCH = readFileSync(new URL('../fixtures/feeds/research.atom', import.meta.url), 'utf8');

const SOURCES: FeedSource[] = [
  { id: 'news', name: 'Security News', url: 'https://feeds.example.test/news.xml', kind: 'broad' },
  { id: 'research', name: 'AI Research', url: 'https://feeds.example.test/research.atom', kind: 'focused' },
  { id: 'gone', name: 'Gone', url: 'https://feeds.example.test/404.xml', kind: 'broad' },
  { id: 'broken', name: 'Broken', url: 'https://feeds.example.test/broken.xml', kind: 'broad' },
  { id: 'hangs', name: 'Hangs', url: 'https://feeds.example.test/hangs.xml', kind: 'broad' },
];

const fakeFetch = (async (url: string, init?: RequestInit) => {
  if (url.endsWith('news.xml')) return new Response(NEWS, { status: 200 });
  if (url.endsWith('research.atom')) return new Response(RESEARCH, { status: 200 });
  if (url.endsWith('404.xml')) return new Response('nope', { status: 404 });
  if (url.endsWith('broken.xml')) return new Response('<rss><channel><item><title>x</ti', { status: 200 });
  return new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
}) as unknown as typeof fetch;

const NOW = new Date('2026-12-04T12:00:00Z');

describe('threat ingest', { skip: !TEST_DATABASE_URL && 'TEST_DATABASE_URL not set' }, () => {
  let db: TestDb;
  before(async () => {
    db = await useTestDb();
  });
  after(async () => {
    await db?.close();
  });

  it('stores relevant items, keeps rejected ones, survives bad feeds (Review Focus 3)', async () => {
    const summary = await ingestFeeds({ sources: SOURCES, fetchImpl: fakeFetch, now: () => NOW, perFeedTimeoutMs: 50 });
    assert.equal(summary.sourcesProcessed, 5);
    assert.equal(summary.stored, 3); // copilot, mcp-npm, agent-db
    assert.equal(summary.rejected, 1); // hospital (no AI term in a broad title)
    assert.equal(summary.duplicates, 1); // same story, same title+summary, other URL
    assert.deepEqual(summary.errors.map((e) => e.source).sort(), ['Broken', 'Gone', 'Hangs']);

    const items = await latestThreats({ limit: 10, now: NOW });
    assert.deepEqual(items.map((i) => i.title), [
      'Coding agent deleted a production database',
      'Hackers exploit prompt injection in Copilot to leak emails',
      'Malicious MCP server on npm steals SSH keys',
    ]);
    const copilot = items[1];
    // Two sources carry the same story; feeds run in parallel, so either copy may win.
    assert.ok(['https://news.example.test/copilot-leak', 'https://other.example.test/same-story'].includes(copilot.url));
    assert.equal(copilot.category, 'prompt-injection');
    assert.ok(['Security News', 'AI Research'].includes(copilot.sourceName));
    assert.equal(copilot.summary, 'Attackers abused an AI assistant.');
    assert.equal(items[2].category, 'supply-chain');

    const [rejected] = await query<{ rejection_reason: string }>(
      "select rejection_reason from feed_items where status = 'REJECTED'",
    );
    assert.match(rejected.rejection_reason, /no AI term/);

    const [gone] = await query<{ last_status: string; consecutive_failures: number }>(
      "select last_status, consecutive_failures from feed_sources where id = 'gone'",
    );
    assert.deepEqual(gone, { last_status: 'error', consecutive_failures: 1 });
  });

  it('a second run stores nothing new', async () => {
    const summary = await ingestFeeds({ sources: SOURCES.slice(0, 2), fetchImpl: fakeFetch, now: () => NOW });
    assert.equal(summary.stored, 0);
    assert.equal(summary.rejected, 0);
    assert.ok(summary.duplicates >= 4);
  });

  it('filters by category and counts the last 7 days', async () => {
    assert.deepEqual(
      (await latestThreats({ limit: 10, category: 'supply-chain', now: NOW })).map((i) => i.title),
      ['Malicious MCP server on npm steals SSH keys'],
    );
    assert.equal(await countThreatsSince(7, NOW), 3);
    assert.equal(await countThreatsSince(1, NOW), 1);
  });

  it('threatTopicStats counts published reports per topic, and changedTopics finds the ones a run stored', async () => {
    const stats = await threatTopicStats({ now: NOW });
    const byCat = Object.fromEntries(stats.map((s) => [s.category, s.count]));
    assert.deepEqual(byCat, { 'agent-rogue': 1, 'prompt-injection': 1, 'supply-chain': 1 });
    assert.ok(stats.every((s) => s.latestPublishedAt instanceof Date && s.latestFetchedAt instanceof Date));
    assert.equal(changedTopics(stats, new Date(Date.now() + 60_000)).length, 0, 'nothing stored after a future run start');
    assert.equal(changedTopics(stats, new Date(0)).length, 3);
    assert.deepEqual(await threatTopicStats({ now: NOW, sinceDays: 1 }).then((s) => s.reduce((n, x) => n + x.count, 0)), 1);
  });

  it('leaves feeds for the next run when the time budget is spent', async () => {
    let t = 0;
    const summary = await ingestFeeds({
      sources: SOURCES.slice(0, 2),
      fetchImpl: fakeFetch,
      now: () => NOW,
      batchSize: 1,
      budgetMs: 1000,
      clock: () => (t += 2000),
    });
    assert.equal(summary.sourcesProcessed, 1);
    assert.equal(summary.sourcesSkipped, 1);
  });

  it('starts with the feed fetched longest ago, so a budget cut does not skip the same feeds every run', async () => {
    await query("update feed_sources set last_fetched_at = $1 where id = 'news'", [NOW]);
    await query("update feed_sources set last_fetched_at = $1 where id = 'research'", [new Date(NOW.getTime() - 86_400_000)]);
    const later = new Date(NOW.getTime() + 3_600_000);
    let t = 0;
    await ingestFeeds({
      sources: SOURCES.slice(0, 2),
      fetchImpl: fakeFetch,
      now: () => later,
      batchSize: 1,
      budgetMs: 1000,
      clock: () => (t += 2000),
    });
    const rows = await query<{ id: string; last_fetched_at: Date }>(
      "select id, last_fetched_at from feed_sources where id in ('news', 'research')",
    );
    const at = Object.fromEntries(rows.map((r) => [r.id, r.last_fetched_at.getTime()]));
    assert.equal(at.research, later.getTime());
    assert.equal(at.news, NOW.getTime());
  });

  it('cleanupStale drops old rejected items and expired rate events, keeps published items', async () => {
    const old = new Date(NOW.getTime() - 60 * 86_400_000);
    await query("update feed_items set fetched_at = $1", [old]);
    await query("insert into rate_events (key, at) values ('k', $1), ('k', $2)", [old, NOW]);
    const removed = await cleanupStale(NOW);
    assert.equal(removed.rejectedItems, 1);
    assert.equal(removed.rateEvents, 1);
    const [{ n }] = await query<{ n: string }>("select count(*) as n from feed_items where status = 'PUBLISHED'");
    assert.equal(Number(n), 3);
  });

  it('cleanupStale drops every item published more than 90 days ago (retention)', async () => {
    const old = new Date(NOW.getTime() - 91 * 86_400_000);
    const recent = new Date(NOW.getTime() - 89 * 86_400_000);
    const [{ id: oldId }] = await query<{ id: string }>(
      "select id from feed_items where status = 'PUBLISHED' order by id limit 1",
    );
    await query('update feed_items set published_at = $1 where id = $2', [old, oldId]);
    await query("update feed_items set published_at = $1 where id <> $2 and status = 'PUBLISHED'", [recent, oldId]);
    const removed = await cleanupStale(NOW);
    assert.equal(removed.expiredItems, 1);
    const [{ n }] = await query<{ n: string }>("select count(*) as n from feed_items where status = 'PUBLISHED'");
    assert.equal(Number(n), 2);
  });
});

describe('threat feed without a database', () => {
  it('latestThreats and countThreatsSince return empty values', async () => {
    const saved = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      assert.deepEqual(await latestThreats({ limit: 3 }), []);
      assert.equal(await countThreatsSince(7), 0);
      assert.deepEqual(await threatTopicStats(), []);
    } finally {
      if (saved !== undefined) process.env.DATABASE_URL = saved;
    }
  });
});
