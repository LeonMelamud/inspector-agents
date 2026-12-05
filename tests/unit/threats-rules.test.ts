import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { contentHash, normalizeUrl, stripHtml, truncate } from '@/lib/threats/text';
import { assessThreatRelevance } from '@/lib/threats/relevance';
import { classifyThreat, severityHint, THREAT_CATEGORIES } from '@/lib/threats/classify';
import { FEED_SOURCES } from '@/lib/threats/sources';

describe('text helpers (ported from the Robots pipeline)', () => {
  it('normalizeUrl drops tracking params, the hash and a trailing slash', () => {
    assert.equal(
      normalizeUrl('https://example.com/post/?utm_source=x&id=7&fbclid=y#top'),
      'https://example.com/post/?id=7',
    );
    assert.equal(normalizeUrl('https://example.com/a/'), 'https://example.com/a');
    assert.equal(normalizeUrl('not a url/'), 'not a url');
  });
  it('contentHash ignores case and outer whitespace', () => {
    assert.equal(contentHash(' Hello '), contentHash('hello'));
    assert.match(contentHash('x'), /^[0-9a-f]{64}$/);
  });
  it('stripHtml removes scripts, styles and tags', () => {
    assert.equal(stripHtml('<p>Hi <script>bad()</script><b>there</b></p><style>x{}</style>'), 'Hi there');
  });
  it('stripHtml leaves no markup behind: nested, spaced end tags, encoded brackets', () => {
    assert.equal(stripHtml('a<script>bad()</script >b'), 'a b');
    assert.equal(stripHtml('a<script>bad()</script\t\n bar>b<style>x{}</style foo>c'), 'a b c');
    assert.equal(stripHtml('&lt;script&gt;alert(1)&lt;/script&gt; done'), 'script alert(1) /script done');
    for (const out of [
      stripHtml('<scr<script>x</script>ipt>alert(1)</script>'),
      stripHtml('&#60;img src=x onerror=alert(1)&#62;'),
      stripHtml('<<b>script>x'),
    ]) {
      assert.doesNotMatch(out, /[<>]/, out);
    }
  });
  it('truncate cuts at a word boundary', () => {
    assert.equal(truncate('one two three', 9), 'one two...');
    assert.equal(truncate('short', 10), 'short');
  });
});

describe('relevance gate: an AI term and a harm term', () => {
  it('accepts an AI attack headline', () => {
    assert.deepEqual(
      assessThreatRelevance({ title: 'Hackers exploit prompt injection in Copilot to leak emails', summary: '', kind: 'broad' }),
      { relevant: true },
    );
  });
  it('rejects an AI headline with no harm', () => {
    const r = assessThreatRelevance({ title: 'OpenAI launches a new GPT model for coding', summary: '', kind: 'focused' });
    assert.equal(r.relevant, false);
    assert.match(r.reason!, /harm/);
  });
  it('rejects a security headline with no AI', () => {
    const r = assessThreatRelevance({ title: 'Ransomware gang breaches hospital network', summary: '', kind: 'broad' });
    assert.equal(r.relevant, false);
    assert.match(r.reason!, /AI/);
  });
  it('broad sources must match both terms in the title', () => {
    const r = assessThreatRelevance({
      title: 'Ransomware gang breaches hospital network',
      summary: 'The attackers used an AI chatbot to write the phishing emails.',
      kind: 'broad',
    });
    assert.equal(r.relevant, false);
  });
  it('focused sources may match in the summary', () => {
    const r = assessThreatRelevance({
      title: 'Ransomware gang breaches hospital network',
      summary: 'The attackers used an AI chatbot to write the phishing emails.',
      kind: 'focused',
    });
    assert.equal(r.relevant, true);
  });
  it('does not read "fine" as a harm', () => {
    assert.equal(assessThreatRelevance({ title: "Anthropic's crypto result is kind of fine, actually", summary: '', kind: 'broad' }).relevant, false);
  });
  it('does not match AI inside other words (e.g. "said", "maid", "email")', () => {
    const r = assessThreatRelevance({ title: 'Police said the email breach exposed data', summary: '', kind: 'broad' });
    assert.equal(r.relevant, false);
  });
});

describe('classification and severity', () => {
  it('maps headlines to categories', () => {
    assert.equal(classifyThreat('Indirect prompt injection hijacks AI browser agent'), 'prompt-injection');
    assert.equal(classifyThreat('Malicious MCP server on npm steals SSH keys'), 'supply-chain');
    assert.equal(classifyThreat('Researchers jailbreak GPT-5 in hours'), 'jailbreak');
    assert.equal(classifyThreat('Chatbot exposed 1 million customer records'), 'data-leak');
    assert.equal(classifyThreat('Deepfake CFO video call tricks firm into $25M transfer'), 'deepfake-fraud');
    assert.equal(classifyThreat('Lawsuit filed after chatbot hallucination defames mayor'), 'regulation');
    assert.equal(classifyThreat('AI coding agent deleted production database'), 'agent-rogue');
    assert.equal(classifyThreat('Lawyer sanctioned? no: model invented fake citations'), 'hallucination');
    assert.equal(classifyThreat("Amazon says hackers' AI agents found and exploited 0-day"), 'ai-attack');
    assert.equal(classifyThreat('AI agent made an odd choice'), 'agent-rogue');
  });
  it('every category has a label', () => {
    for (const c of THREAT_CATEGORIES) assert.ok(c.label && c.id);
  });
  it('severity hints', () => {
    assert.equal(severityHint('Attackers actively exploited the flaw in the wild'), 'high');
    assert.equal(severityHint('Agent leak exposed millions of records'), 'high');
    assert.equal(severityHint('Researchers find a vulnerability in an AI plugin'), 'medium');
    assert.equal(severityHint('A look at AI risk frameworks'), 'low');
  });
});

describe('feed sources', () => {
  it('has unique ids and https URLs', () => {
    const ids = new Set(FEED_SOURCES.map((s) => s.id));
    assert.equal(ids.size, FEED_SOURCES.length);
    assert.ok(FEED_SOURCES.length >= 20);
    for (const s of FEED_SOURCES) assert.match(s.url, /^https:\/\//);
  });
});
