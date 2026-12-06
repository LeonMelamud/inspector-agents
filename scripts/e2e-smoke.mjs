/**
 * End-to-end smoke test of the lead pipeline and the new pages, against a running local site,
 * a local Postgres and scripts/fake-n8n.mjs. Sends nothing outside this machine except, with
 * LIVE_FEEDS=1, the feed fetches of /api/cron/fetch-feeds/.
 *
 *   SITE=http://localhost:3100 FAKE=http://localhost:3199 DATABASE_URL=postgres://... \
 *   CRON_SECRET=... N8N_WEBHOOK_SECRET=... ADMIN_PASSWORD=... node scripts/e2e-smoke.mjs
 *
 * The site must run with N8N_WEBHOOK_URL=$FAKE/hook and the same secrets and DATABASE_URL.
 */
import assert from 'node:assert/strict';
import pg from 'pg';

const SITE = process.env.SITE || 'http://localhost:3100';
const FAKE = process.env.FAKE || 'http://localhost:3199';
const { DATABASE_URL, CRON_SECRET, N8N_WEBHOOK_SECRET, ADMIN_PASSWORD } = process.env;
for (const [k, v] of Object.entries({ DATABASE_URL, CRON_SECRET, N8N_WEBHOOK_SECRET, ADMIN_PASSWORD })) {
  if (!v) throw new Error(`${k} is required`);
}

const db = new pg.Client({ connectionString: DATABASE_URL });
await db.connect();
const run = Date.now().toString(36);
let ipCounter = 0;
const ip = () => `10.77.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`;
const results = [];

async function step(name, fn) {
  try {
    await fn();
    results.push(['ok', name]);
    console.log(`ok   ${name}`);
  } catch (err) {
    results.push(['FAIL', name]);
    console.log(`FAIL ${name}\n     ${err.message}`);
  }
}

async function post(path, body, headers = {}) {
  const res = await fetch(new URL(path, SITE), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip(), Referer: `${SITE}/contact/`, ...headers },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { _raw: text };
  }
  return { res, body: json };
}
const fake = (p, method = 'POST') => fetch(new URL(p, FAKE), { method }).then((r) => r.json());
const events = () => fake('/__events', 'GET');
const leadRow = async (ref) => (await db.query('select * from leads where ref = $1', [ref])).rows[0];

await fake('/__reset');

await step('contact: stored, forwarded with the secret, visitor confirmation sent', async () => {
  const email = `e2e-contact-${run}@example.com`;
  const { res, body } = await post('/api/contact/', { name: 'E2E <b>Tester</b>', email, subject: 'Hello & welcome', message: 'Our agent reads email. =cmd|calc' });
  assert.equal(res.status, 200, JSON.stringify(body));
  const row = await leadRow(body.refNumber);
  assert.ok(row, 'row in leads');
  assert.ok(row.forwarded_at, 'forwarded_at set');
  assert.equal(row.message, 'Our agent reads email. =cmd|calc', 'message stored as typed');
  const ev = await events();
  const lead = ev.find((e) => e.type === 'lead' && e.lead.ref === body.refNumber);
  assert.ok(lead, 'fake n8n got the lead');
  const mail = ev.find((e) => e.type === 'email' && e.to === email);
  assert.ok(mail, 'fake n8n got the visitor email');
  assert.ok(!mail.html.includes('<b>Tester</b>'), 'visitor email escapes the name');
});

let downRef;
await step('contact with n8n down: stored with forward_error, still 200', async () => {
  await fake('/__down');
  const { res, body } = await post('/api/contact/', { email: `e2e-down-${run}@example.com`, message: 'n8n is down for this one' });
  assert.equal(res.status, 200, JSON.stringify(body));
  downRef = body.refNumber;
  const row = await leadRow(downRef);
  assert.equal(row.forwarded_at, null);
  assert.ok(row.forward_error, 'forward_error recorded');
  await fake('/__up');
});

await step('retry-leads: 401 without the secret, forwards the stuck lead with it', async () => {
  const anon = await fetch(new URL('/api/cron/retry-leads/', SITE));
  assert.equal(anon.status, 401);
  const res = await fetch(new URL('/api/cron/retry-leads/', SITE), { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  assert.equal(res.status, 200, await res.clone().text());
  const row = await leadRow(downRef);
  assert.ok(row.forwarded_at, 'forwarded after retry');
  assert.ok((await events()).some((e) => e.type === 'lead' && e.lead.ref === downRef));
});

await step('exposure report: scored on the server, stored, emailed', async () => {
  const email = `e2e-report-${run}@example.com`;
  const { res, body } = await post('/api/exposure-report/', {
    email,
    answers: { actions: 'write', data: 'personal', oversight: 'spot', context: 'web', learning: 'no' },
  });
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.equal(body.level, 'critical');
  const row = await leadRow(body.ref);
  assert.equal(row.source, 'exposure-report');
  const ev = await events();
  assert.ok(ev.some((e) => e.type === 'email' && e.to === email && /critical/i.test(e.subject)));
});

let consultationEmail;
await step('consultation (REST): stored as an agent lead, nothing emailed to the address', async () => {
  consultationEmail = `e2e-agent-${run}@example.com`;
  const { res, body } = await post('/api/v1/consultation/', {
    name: 'Agent User',
    email: consultationEmail,
    problem: 'Support agent can refund orders and reads customer email.',
    agentName: 'e2e-smoke',
    userConsent: true,
  });
  assert.equal(res.status, 200, JSON.stringify(body));
  const row = await leadRow(body.ref);
  assert.equal(row.source, 'agent');
  assert.equal(row.agent_name, 'e2e-smoke');
  const ev = await events();
  assert.ok(ev.some((e) => e.type === 'lead' && e.lead.ref === body.ref));
  assert.ok(!ev.some((e) => e.type === 'email' && e.to === consultationEmail), 'no email to the submitted address');
  const bad = await post('/api/v1/consultation/', { name: 'x', email: consultationEmail, problem: 'long enough problem', agentName: 'a', userConsent: 'true' });
  assert.equal(bad.res.status, 400);
});

await step('consultation (MCP): request_consultation stores an agent lead', async () => {
  const res = await fetch(new URL('/api/mcp/', SITE), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'X-Forwarded-For': ip() },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'request_consultation',
        arguments: { name: 'MCP User', email: `e2e-mcp-${run}@example.com`, problem: 'Coding agent has prod database credentials.', agentName: 'e2e-mcp', userConsent: true },
      },
    }),
  });
  const text = await res.text();
  const json = JSON.parse(text.startsWith('event:') ? text.split('data: ')[1] : text);
  assert.equal(json.result.isError ?? false, false, text);
  const ref = json.result.structuredContent.ref;
  assert.equal((await leadRow(ref)).source, 'agent');
});

await step('reply webhook attaches the reply; admin page is protected and lists leads', async () => {
  const noSecret = await post('/api/leads/reply/', { from: consultationEmail, snippet: 'x' });
  assert.equal(noSecret.res.status, 401);
  const ok = await post('/api/leads/reply/', { from: `Agent User <${consultationEmail}>`, snippet: 'Sounds good, Tuesday?' }, { 'X-InspectAgents-Secret': N8N_WEBHOOK_SECRET });
  assert.equal(ok.body.matched, 1);
  const anon = await fetch(new URL('/admin/leads/', SITE));
  assert.equal(anon.status, 401);
  const auth = 'Basic ' + Buffer.from(`admin:${ADMIN_PASSWORD}`).toString('base64');
  const page = await fetch(new URL('/admin/leads/', SITE), { headers: { Authorization: auth } });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('Sounds good, Tuesday?'));
  assert.ok(!html.includes('<b>Tester</b>'), 'admin page escapes lead text');
});

if (process.env.LIVE_FEEDS === '1') {
  await step('fetch-feeds (live network): reads feeds and fills the threat feed', async () => {
    const res = await fetch(new URL('/api/cron/fetch-feeds/', SITE), { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
    const body = await res.json();
    assert.equal(res.status, 200, JSON.stringify(body));
    assert.ok(body.sourcesProcessed > 0);
    console.log(`     ${body.sourcesProcessed} feeds, ${body.stored} stored, ${body.errors.length} errors`);
  });
}

await step('pages: home, threats, RSS, services, quiz, markdown for agents', async () => {
  const get = (p, headers = {}) => fetch(new URL(p, SITE), { headers });
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /how exposed it is/i);
  assert.equal((await get('/threats/')).status, 200);
  const rss = await get('/threats/feed.xml');
  assert.equal(rss.status, 200);
  assert.match(await rss.text(), /<rss/);
  const hub = await get('/threats/prompt-injection/');
  assert.equal(hub.status, 200, '/threats/prompt-injection/');
  assert.match(await hub.text(), /"@type":"CollectionPage"/);
  const hubRss = await get('/threats/prompt-injection/feed.xml');
  assert.equal(hubRss.status, 200);
  assert.match(await hubRss.text(), /<rss/);
  assert.equal((await get('/threats/nope/')).status, 404);
  assert.equal((await get('/threats/data-leak/', { Accept: 'text/markdown' })).status, 200, 'markdown for a topic hub');
  for (const p of ['/services/', '/services/agent-security/', '/services/agent-ready/', '/services/company-brain/', '/services/software-factory/', '/services/autonomous-agents/', '/quiz/']) {
    assert.equal((await get(p)).status, 200, p);
  }
  const md = await get('/services/agent-security/', { Accept: 'text/markdown' });
  assert.equal(md.status, 200, 'markdown for /services/agent-security/');
  assert.equal((await get('/services/nope/')).status, 404);
});

await db.end();
const failed = results.filter(([s]) => s === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
