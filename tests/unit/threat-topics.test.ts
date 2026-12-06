import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { THREAT_CATEGORY_IDS } from '@/lib/threats/classify';
import {
  THREAT_TOPICS,
  changedTopics,
  getThreatTopic,
  isTopicIndexable,
  matchingFailures,
  TOPIC_INDEX_MIN,
  topicUrl,
  pingTargets,
} from '@/lib/threats/topics';
import { summarizeTopic, HUB_REPORT_LIMIT } from '@/lib/threats/topic-summary';
import { matchesCategoryRule } from '@/lib/threats/classify';
import { jsonLdHtml } from '@/lib/json-ld';
import { renderThreatRss } from '@/lib/threats/rss';
import { pingIndexNow, INDEXNOW_KEY } from '@/lib/indexnow';
import { hasPageMarkdown } from '@/lib/markdown/page-markdown';
import { SERVICES } from '@/lib/services';
import type { ThreatView } from '@/lib/threats/view';

const words = (s: string) => s.trim().split(/\s+/).length;

describe('threat topics', () => {
  it('has one topic per threat category, in category order', () => {
    assert.deepEqual(THREAT_TOPICS.map((t) => t.id), THREAT_CATEGORY_IDS);
  });

  it('every topic carries original text an answer engine can quote', () => {
    for (const t of THREAT_TOPICS) {
      assert.ok(words(t.answer) >= 35 && words(t.answer) <= 70, `${t.id} answer is ${words(t.answer)} words`);
      assert.ok(t.defenses.length >= 3, `${t.id} defenses`);
      assert.ok(t.faq.length >= 2, `${t.id} faq`);
      assert.ok(t.metaDescription.length <= 160, `${t.id} meta description is ${t.metaDescription.length} chars`);
      assert.ok(SERVICES.some((s) => s.slug === t.service), `${t.id} service ${t.service} exists`);
      for (const text of [t.answer, t.metaDescription, ...t.defenses, ...t.faq.flatMap((f) => [f.q, f.a])]) {
        assert.doesNotMatch(text, /real[- ]time/i, `${t.id}: never claim real-time`);
      }
    }
  });

  it('getThreatTopic returns a topic for a known id and undefined otherwise', () => {
    assert.equal(getThreatTopic('prompt-injection')?.id, 'prompt-injection');
    assert.equal(getThreatTopic('nope'), undefined);
    assert.equal(getThreatTopic('__proto__'), undefined);
  });

  it('topicUrl is the absolute, trailing-slash hub URL', () => {
    assert.equal(topicUrl('data-leak'), 'https://inspectagents.com/threats/data-leak/');
  });

  it('a hub is indexed only with at least TOPIC_INDEX_MIN reports plus documented incidents', () => {
    assert.equal(TOPIC_INDEX_MIN, 5);
    assert.equal(isTopicIndexable(0, 0), false);
    assert.equal(isTopicIndexable(2, 2), false);
    assert.equal(isTopicIndexable(1, 4), true);
    assert.equal(isTopicIndexable(5, 0), true);
    assert.equal(isTopicIndexable(Number.NaN, 10), true, 'a NaN count counts as 0');
    assert.equal(isTopicIndexable(Number.NaN, Number.NaN), false);
  });

  it('matchingFailures finds documented incidents for the topics that have them, newest first', () => {
    const pi = matchingFailures('prompt-injection');
    assert.ok(pi.length >= 3);
    assert.ok(pi.every((f) => f.category === 'Prompt Injection'));
    const dates = pi.map((f) => f.date);
    assert.deepEqual(dates, [...dates].sort().reverse());
    assert.ok(matchingFailures('hallucination').length >= 5, 'hallucination hub is backed by the database');
    assert.ok(matchingFailures('hallucination', 3).length <= 3, 'limit applies');
  });

  it('changedTopics lists categories that got a report fetched at or after the run start', () => {
    const since = new Date('2026-12-05T10:00:00Z');
    const changed = changedTopics(
      [
        { category: 'data-leak', count: 3, latestPublishedAt: new Date('2026-12-01'), latestFetchedAt: new Date('2026-12-05T10:00:01Z') },
        { category: 'jailbreak', count: 1, latestPublishedAt: new Date('2026-12-01'), latestFetchedAt: new Date('2026-12-05T09:59:59Z') },
        { category: 'not-a-topic', count: 9, latestPublishedAt: new Date(), latestFetchedAt: new Date('2026-12-05T11:00:00Z') },
      ],
      since,
    );
    assert.deepEqual(changed, ['data-leak']);
  });
});

describe('topic summaries (what a hub, the sitemap and IndexNow agree on)', () => {
  const rogue = (n: number, title: string) => ({ ...item({ id: n, title, category: 'agent-rogue', categoryLabel: 'Agent gone rogue', summary: '' }) });

  it('matchesCategoryRule is false for items that only reached a category as the fallback', () => {
    assert.equal(matchesCategoryRule('agent-rogue', 'Anthropic, OpenAI confirm flaws in cryptography securing the internet'), false);
    assert.equal(matchesCategoryRule('agent-rogue', 'Coding agent deleted a production database'), true);
    assert.equal(matchesCategoryRule('nope', 'anything'), false);
  });

  it('drops fallback items, counts every matching report and shows at most HUB_REPORT_LIMIT', () => {
    const reports = [
      ...Array.from({ length: 35 }, (_, i) => rogue(i + 1, `Agent deleted files ${i}`)),
      rogue(99, 'Anthropic confirms flaws in cryptography'),
    ];
    const s = summarizeTopic(getThreatTopic('agent-rogue')!, reports);
    assert.equal(s.reportCount, 35, 'the count is not capped by the display limit');
    assert.equal(s.reports.length, HUB_REPORT_LIMIT);
    assert.ok(!s.reports.some((r) => r.id === 99), 'fallback item is not listed');
    assert.equal(s.indexable, true);
    assert.equal(s.updatedAt, reports[0].publishedAt);
  });

  it('a hub whose only reports are fallbacks is indexed only on its documented incidents', () => {
    const s = summarizeTopic(getThreatTopic('agent-rogue')!, [rogue(1, 'Anthropic confirms flaws in cryptography')]);
    assert.equal(s.reportCount, 0);
    assert.equal(s.updatedAt, null);
    assert.equal(s.indexable, isTopicIndexable(0, matchingFailures('agent-rogue').length));
  });

  it('pingTargets sends the feed page plus changed hubs that are indexable, never a noindex hub', () => {
    const summaries = [
      { id: 'data-leak' as const, indexable: true },
      { id: 'jailbreak' as const, indexable: false },
    ];
    assert.deepEqual(pingTargets(['data-leak', 'jailbreak'], summaries), [
      'https://inspectagents.com/threats/',
      'https://inspectagents.com/threats/data-leak/',
    ]);
    assert.deepEqual(pingTargets([], summaries), ['https://inspectagents.com/threats/']);
  });

  it('every topic has a plain noun for visible headings (no brackets or ampersands from labels)', () => {
    for (const t of THREAT_TOPICS) assert.match(t.noun, /^[A-Za-z][A-Za-z -]+$/, t.id);
  });

  it('AI-attack incidents are attacks, not every security failure', () => {
    const ids = matchingFailures('ai-attack').map((f) => f.id);
    assert.ok(!ids.includes('replit-agent-deletes-prod-db'));
    assert.ok(ids.length >= 3);
  });
});

describe('jsonLdHtml', () => {
  it('cannot break out of the script element, whatever a feed title contains', () => {
    const html = jsonLdHtml({ name: '</script><script>alert(1)</script> & \u2028' });
    assert.doesNotMatch(html, /</);
    assert.doesNotMatch(html, />/);
    assert.doesNotMatch(html, /&/);
    assert.doesNotMatch(html, /\u2028/);
    assert.deepEqual(JSON.parse(html), { name: '</script><script>alert(1)</script> & \u2028' });
  });
});

const item = (over: Partial<ThreatView> = {}): ThreatView => ({
  id: 7,
  url: 'https://news.example/a?x=1&y=2',
  title: 'Agent <b>leaks</b> data',
  summary: 'Summary & more',
  source: 'Example News',
  publishedAt: '2026-12-04T12:00:00.000Z',
  category: 'data-leak',
  categoryLabel: 'Data leak',
  severity: 'high',
  ...over,
});

describe('renderThreatRss', () => {
  it('renders an escaped RSS 2.0 channel with categories and a self link', () => {
    const xml = renderThreatRss({
      items: [item()],
      title: 'Data leak & AI',
      link: 'https://inspectagents.com/threats/data-leak/',
      selfUrl: 'https://inspectagents.com/threats/data-leak/feed.xml',
      description: 'd',
    });
    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
    assert.match(xml, /<title>Data leak &amp; AI<\/title>/);
    assert.match(xml, /<title>Agent &lt;b&gt;leaks&lt;\/b&gt; data<\/title>/);
    assert.match(xml, /<link>https:\/\/news.example\/a\?x=1&amp;y=2<\/link>/);
    assert.match(xml, /<category>Data leak<\/category>/);
    assert.match(xml, /<atom:link href="https:\/\/inspectagents.com\/threats\/data-leak\/feed.xml" rel="self"/);
    assert.match(xml, /<pubDate>Fri, 04 Dec 2026 12:00:00 GMT<\/pubDate>/);
  });
  it('renders a valid empty channel', () => {
    const xml = renderThreatRss({ items: [], title: 't', link: 'https://inspectagents.com/threats/', selfUrl: 'https://inspectagents.com/threats/feed.xml', description: 'd' });
    assert.doesNotMatch(xml, /<item>/);
    assert.match(xml, /<\/channel>\s*<\/rss>/);
  });
});

describe('pingIndexNow', () => {
  const calls: Array<{ url: string; body: unknown }> = [];
  const fakeFetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init?.body)) });
    return new Response('', { status: 202 });
  }) as unknown as typeof fetch;

  it('does nothing outside production', async () => {
    calls.length = 0;
    const r = await pingIndexNow(['https://inspectagents.com/threats/'], { fetchImpl: fakeFetch, env: { VERCEL_ENV: 'preview' } });
    assert.equal(r.sent, false);
    assert.equal(calls.length, 0);
  });

  it('sends only this site\'s URLs, once each, with the public key, in production', async () => {
    calls.length = 0;
    const r = await pingIndexNow(
      ['https://inspectagents.com/threats/', 'https://inspectagents.com/threats/', 'https://evil.example/x', 'not a url', 'http://inspectagents.com/threats/data-leak/'],
      { fetchImpl: fakeFetch, env: { VERCEL_ENV: 'production' } },
    );
    assert.equal(r.sent, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.indexnow.org/indexnow');
    assert.deepEqual(calls[0].body, {
      host: 'inspectagents.com',
      key: INDEXNOW_KEY,
      keyLocation: `https://inspectagents.com/${INDEXNOW_KEY}.txt`,
      urlList: ['https://inspectagents.com/threats/'],
    });
  });

  it('does nothing for an empty list and never throws on a network error', async () => {
    calls.length = 0;
    assert.equal((await pingIndexNow([], { fetchImpl: fakeFetch, env: { VERCEL_ENV: 'production' } })).sent, false);
    const failing = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    const r = await pingIndexNow(['https://inspectagents.com/threats/'], { fetchImpl: failing, env: { VERCEL_ENV: 'production' } });
    assert.equal(r.sent, false);
    assert.match(r.error ?? '', /offline/);
  });

  it('the key is 32 hex characters (public by design)', () => {
    assert.match(INDEXNOW_KEY, /^[0-9a-f]{32}$/);
  });
});

describe('markdown twins for hubs', () => {
  it('exist for every topic and not for unknown ones', () => {
    for (const t of THREAT_TOPICS) assert.equal(hasPageMarkdown(`/threats/${t.id}`), true);
    assert.equal(hasPageMarkdown('/threats/nope'), false);
    assert.equal(hasPageMarkdown('/threats/prompt-injection/extra'), false);
  });
});
