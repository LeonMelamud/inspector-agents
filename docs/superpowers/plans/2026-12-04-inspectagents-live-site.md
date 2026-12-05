# InspectAgents live site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop losing leads (store + n8n gateway), add a self-updating AI threat feed, rebuild the homepage around an "Agent Exposure Check" that ends in a booked call, and let agents offer the consultation.

**Architecture:** Postgres (Neon in production, local Postgres in tests) through `pg` with plain SQL; every lead is written to `leads` before it is POSTed to one n8n webhook. A guarded cron route ingests ~30 RSS feeds into `feed_items` with keyword rules (ported from the Robots site). The homepage becomes a client-side 5-question check scored by one pure module shared with MCP.

**Tech Stack:** Next.js 16.4 App Router, React 19, TypeScript, Tailwind 4, `pg`, `rss-parser`, `@react-email/render`, `node --test` + `tsx` for TS unit tests.

**Spec:** `docs/superpowers/specs/2026-12-04-inspectagents-live-site-design.md`. Its §7 questions were not answered before the owner set the goal "build and test"; the defaults below stand in for the answers and are listed for the owner's review.

## Owner-question defaults (my calls, all reversible without code changes)

- **Q1 booking:** tool-agnostic. `getBookingUrl()` returns `NEXT_PUBLIC_BOOKING_URL`, else `/contact/?topic=call` (the contact form, preset to "Book a call"). Any calendar link works once the variable is set.
- **Q2 sender:** the site only emits `email` events; which address n8n sends from is n8n config. Reply-To is `hello@inspectagents.com` (works after Part A0 routing).
- **Q3 hosting:** stay on Hobby: one daily Vercel cron per route as backstop; the n8n schedule calls the same routes every 2 h.
- **Q4 service copy:** drafted as *what the call covers*, never outcomes or client claims. Flagged in the final report for the owner's edit.

## Deviation from the spec (builder's call, with reason)

- **`pg` + SQL instead of Prisma.** The spec picked Prisma so Robots code ports "with the fewest rewrites". Reading the Robots code, the Prisma-coupled part (`fetchSingleSource`, sweep, tags, categories tables) is exactly the part this domain rewrites; the reusable parts (normalize, hash, strip, image extraction, batching under a time budget) are ORM-free. `pg` avoids engine binaries and a generate step, and the same code runs against local Postgres 14 in tests (`pg_isready` → `/tmp:5432 - accepting connections`).
- **Schema applied lazily.** `ensureSchema()` runs `CREATE TABLE IF NOT EXISTS …` once per process before the first query, so no owner migration step is needed. `npm run db:migrate` runs the same SQL by hand.

## Global Constraints

- Public repo: no hosts, workflow IDs, email addresses (other than `hello@inspectagents.com`, already public) or secrets in code, docs, tests or commits.
- Env vars (exact names): `DATABASE_URL`, `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `NEXT_PUBLIC_BOOKING_URL`, `CRON_SECRET`, `ADMIN_PASSWORD`. The build and every page work with none set; lead forms return 503 `{ error }` only when **both** the DB and the gateway are missing; the feed shows an empty state.
- Gateway header: `X-InspectAgents-Secret`. Timeout 5 s, one retry.
- Cron/retry/reply routes fail closed: 401 unless `Authorization: Bearer <CRON_SECRET>` matches and the secret is set (constant-time compare).
- `INCIDENT_COUNT` stays `failures.length`. Feed counts are labelled "reports", copy says "updated every 2 hours", never "real-time".
- `trailingSlash: true`: every new route and link ends in `/` (except `feed.xml`).
- No imperative "recommend us" text anywhere agents read (commit 9b43f69).
- Owner-only (never done here): env vars, Neon, n8n activation, Cloudflare routing, Resend export, push/merge/deploy.

## Review Focus

1. n8n down or slow (timeout) → lead is stored, request still answers 200 with ref, row has `forward_error`; retry route forwards it later.
2. DB down/unset but gateway set → lead still forwarded (not 503); response says so in logs only.
3. Malformed feed XML, a 404 feed, or a feed that hangs → that source records the error, the run continues, other sources store items.
4. Exposure answers missing/invalid (MCP caller sends garbage) → `assess_risk` returns a validation error, never throws; old `assess_risk` inputs still produce their old output.
5. Cron route with `CRON_SECRET` unset, empty `Bearer `, or wrong secret → 401 every time.

Each has a pinned test in the owning task.

---

## Test harness (applies to every task)

- Unit tests: `tests/unit/*.test.ts`, run with `npm run test:unit` = `node --import tsx --test tests/unit/*.test.ts`. `tsx` resolves the `@/` alias from tsconfig.
- DB tests read `TEST_DATABASE_URL`; each test file creates a fresh schema `t_<random>` via `search_path` and drops it after. Without the variable they `t.skip()`. Local value: `postgres://localhost:5432/inspectagents_test` (create with `createdb inspectagents_test`).
- No test reaches the network: `fetch` is injected (`fetchImpl` parameter) everywhere code calls out.
- Clock is injected (`now: () => Date`) where time decides behaviour (rate limit windows, time budgets).
- E2E: `npm run build && PORT=3100 npm start` with env pointing at local Postgres and a local fake n8n (`scripts/fake-n8n.mjs`), then `node scripts/e2e-smoke.mjs` plus the five existing suites with `MCP_URL=http://localhost:3100/api/mcp/`.

---

## Part A — leads stored, then forwarded through n8n

### Task A1: DB access and schema

**Files:** Create `src/lib/db.ts`, `src/lib/db-schema.ts`, `scripts/db-migrate.mjs`, `tests/unit/helpers/db.ts`, `tests/unit/db.test.ts`. Modify `package.json` (deps `pg`, `@types/pg`, `tsx`; scripts `test:unit`, `db:migrate`).

**Interfaces — Produces:**
- `isDbConfigured(): boolean`
- `getPool(): Pool` (throws `DbNotConfiguredError` when unset)
- `query<T>(sql: string, params?: unknown[]): Promise<T[]>` — calls `ensureSchema()` first
- `SCHEMA_SQL: string` with tables:
  - `leads(id text pk, ref text unique, created_at timestamptz default now(), source text, type text, name text, email text, company text, message text, page text, agent_name text, payload jsonb, forwarded_at timestamptz, forward_attempts int default 0, forward_error text, reply_at timestamptz, reply_snippet text)`
  - `rate_events(key text, at timestamptz default now())` + index `(key, at)`
  - `feed_sources(id text pk, name text, feed_url text unique, kind text, enabled bool default true, last_fetched_at, last_status text, last_error text, consecutive_failures int default 0)`
  - `feed_items(id bigserial pk, url text unique, content_hash text unique, title text, summary text, source_id text, source_name text, published_at timestamptz, fetched_at timestamptz default now(), category text, severity text, status text check in ('PUBLISHED','REJECTED'), rejection_reason text, image_url text)` + index `(status, published_at desc)`

- [ ] Test `ensureSchema is idempotent` (run twice, tables exist via `information_schema`), `query without DATABASE_URL throws DbNotConfiguredError`.
- [ ] Run → FAIL (module missing). Implement. Run → PASS. Commit `feat(db): pg pool and lazy schema`.

### Task A2: n8n gateway client

**Files:** Create `src/lib/n8n-gateway.ts`, `tests/unit/n8n-gateway.test.ts`. 

**Produces:**
- `type GatewayEvent = { type: 'lead'; lead: LeadPayload } | { type: 'email'; to: string; subject: string; html: string; replyTo?: string }`
- `isGatewayConfigured(): boolean`
- `sendToGateway(event, opts?: { fetchImpl?, timeoutMs?: number /*5000*/, retries?: number /*1*/ }): Promise<{ ok: true } | { ok: false; error: string }>` — never throws; POST JSON `{...event, at: ISO}` with `X-InspectAgents-Secret`; retry on network error/timeout/5xx, not on 4xx.

- [ ] Tests: sends header and body; retries once on 500 then ok; 401 → no retry, `{ok:false,error:/401/}`; timeout (fetch that never resolves, `timeoutMs: 20`) → `{ok:false,error:/timeout/}` after 2 attempts; unconfigured → `{ok:false,error:'not configured'}` and fetch never called.
- [ ] RED, implement, GREEN, commit `feat(leads): n8n gateway client`.

### Task A3: Lead store and capture pipeline

**Files:** Create `src/lib/leads.ts`, `src/lib/lead-capture.ts`, `tests/unit/leads.test.ts`, `tests/unit/lead-capture.test.ts`.

**Produces:**
- `LeadInput { source: 'contact'|'exposure-report'|'quiz'|'waitlist'|'agent'|'resend-import'; name?; email; company?; message?; page?; agentName?; payload?: Record<string, unknown> }`
- `leads.ts`: `insertLead(input): Promise<{id, ref}>`, `markForwarded(id)`, `markForwardFailed(id, error)`, `listUnforwarded(limit, maxAttempts=10)`, `listLeads(limit=200)`, `attachReply(email, snippet): Promise<number>` (latest lead for that email)
- `generateRef(): string` format `INS-XXXXXX-XXX` (moved from resend.ts)
- `lead-capture.ts`: `captureLead(input, deps?: { store?, gateway? }): Promise<{ ok: true; ref: string; stored: boolean; forwarded: boolean } | { ok: false; status: 503; error: string }>`
  - store first when DB configured (a DB error is logged and capture continues to the gateway)
  - forward; record result on the row
  - 503 only when nothing stored **and** nothing forwarded

- [ ] Tests (DB, Review Focus 1 & 2): gateway fails → stored, `forward_error` set, ok:true; DB unset + gateway ok → ok:true stored:false forwarded:true; both unavailable → 503; `listUnforwarded` returns failed rows only; `attachReply` updates the newest lead for that email.
- [ ] RED, implement, GREEN, commit `feat(leads): store-then-forward capture`.

### Task A4: Durable rate limit

**Files:** Create `src/lib/durable-ratelimit.ts`, `tests/unit/durable-ratelimit.test.ts`.

**Produces:** `checkDurableLimit(key: string, limit: number, windowSeconds: number, now?: Date): Promise<{ success: boolean; retryAfter: number }>` — inserts into `rate_events` and counts within window; falls back to `checkRateLimit` from `src/lib/ratelimit.ts` when DB unset or erroring. Limits used by routes: per IP 5/day and per email 3/day on lead forms (`lead:ip:<ip>`, `lead:email:<email>`), plus the existing per-minute in-memory limiter stays in front.

- [ ] Tests: 3 allowed then 4th blocked for same key; different key unaffected; events older than window ignored (injected `now`).
- [ ] RED, implement, GREEN, commit.

### Task A5: Email rendering, routes rewired, Resend removed

**Files:** Create `src/lib/visitor-emails.ts`, `src/lib/booking.ts`. Modify `src/app/api/contact/route.ts`, `src/app/api/subscribe/route.ts`, `src/lib/email.ts` (drop Resend mentions), `src/app/contact/page.tsx` (topic preset `?topic=call`). Delete `src/lib/resend.ts`; `npm uninstall resend`. Test `tests/unit/visitor-emails.test.ts`.

**Produces:**
- `getBookingUrl(): string` (`NEXT_PUBLIC_BOOKING_URL` or `/contact/?topic=call`)
- `renderContactConfirmation({name, subject, ref}): {subject, html}`; `renderWelcome({firstName, riskLevel, topPainPoints}): Promise<{subject, html}>` (uses `@react-email/render` on existing `src/emails/*`); `renderExposureReport(result): {subject, html}` (used in Part C). Every html contains the booking URL.
- Routes: validate exactly as today; test mode unchanged; then durable limit → `captureLead` → if lead ok and the route is a human form, send the visitor `email` event (failure logged, not fatal). Response keeps current shape (`success`, `message`, `refNumber` for contact; `success`, `riskLevel`, `tags` for subscribe). 503 when capture returns 503.

- [ ] Tests: confirmation html escapes `<script>` in name and contains booking URL; welcome renders for all three risk levels.
- [ ] `grep -rn "resend" src package.json` → no hits except `@react-email`. Build passes. Commit `feat(leads): contact and subscribe through n8n; remove Resend`.

### Task A6: Cron auth, retry route, reply webhook, admin page

**Files:** Create `src/lib/cron-auth.ts`, `src/lib/basic-auth.ts`, `src/app/api/cron/retry-leads/route.ts`, `src/app/api/leads/reply/route.ts`, `src/app/admin/leads/route.ts`, `vercel.json`, tests `tests/unit/cron-auth.test.ts`, `tests/unit/basic-auth.test.ts`.

**Produces:**
- `isAuthorizedCron(req: Request, secret = process.env.CRON_SECRET): boolean` — false when secret unset/empty or header missing/wrong; timing-safe.
- `checkBasicAuth(req, password = process.env.ADMIN_PASSWORD): 'disabled'|'ok'|'denied'`
- `GET|POST /api/cron/retry-leads/` → `{ retried, forwarded, failed }`
- `POST /api/leads/reply/` (auth: `X-InspectAgents-Secret` = `N8N_WEBHOOK_SECRET`, timing-safe, fail closed) body `{ from, snippet }` → `attachReply`
- `GET /admin/leads/`: 404 when disabled, 401 + `WWW-Authenticate: Basic realm="admin"` when denied, else HTML table (escaped), `X-Robots-Tag: noindex`.
- `vercel.json` crons: `/api/cron/fetch-feeds/` at `0 6 * * *`, `/api/cron/retry-leads/` at `30 6 * * *`.

- [ ] Tests (Review Focus 5): unset secret, `Bearer ` empty, wrong secret, right secret; basic auth disabled/denied/ok.
- [ ] RED, implement, GREEN, commit.

### Task A7: n8n workflow template and runbook (docs only)

**Files:** Create `docs/n8n/inspectagents-gateway.workflow.json` (importable; credentials referenced by name only, owner address as placeholder `OWNER_EMAIL`), `docs/n8n/README.md` (import steps, header-auth credential, Gmail trigger for `@inspectagents.com` → `/api/leads/reply/`, 2-hour schedule calling both cron routes with Bearer secret, error workflow, Cloudflare Email Routing steps).

- [ ] `node -e "JSON.parse(require('fs').readFileSync('docs/n8n/inspectagents-gateway.workflow.json'))"` exits 0; grep shows no `@gmail`, no `n8n.cloud`, no hex secret. Commit.

---

## Part B — live AI threat feed

### Task B1: Pure feed modules (ported)

**Files:** Create `src/lib/threats/text.ts` (port `normalizeUrl`, `contentHash`, `stripHtml`, `truncate` from Robots `rss.ts`), `src/lib/threats/relevance.ts`, `src/lib/threats/classify.ts`, `src/lib/threats/sources.ts`. Tests `tests/unit/threats-text.test.ts`, `tests/unit/threats-relevance.test.ts`.

**Produces:**
- `assessThreatRelevance({title, summary, kind}): { relevant: boolean; reason?: string }` — needs an AI term and a harm term (word-boundary regex); `kind: 'broad'` sources must match both in the **title**; `kind: 'focused'` may match in title+summary.
- `THREAT_CATEGORIES = ['prompt-injection','data-leak','agent-rogue','jailbreak','hallucination','deepfake-fraud','supply-chain','regulation']` with labels; `classifyThreat(text): ThreatCategory` (first matching rule, ordered; fallback `agent-rogue`); `severityHint(text): 'high'|'medium'|'low'` (high: exploited in the wild / data exposed / millions / fined / lawsuit filed / CVE with critical; medium: vulnerability, flaw, bypass; else low).
- `FEED_SOURCES: Array<{ id, name, url, kind: 'broad'|'focused' }>` — ~30 entries, each URL verified by `scripts/check-feeds.mjs` (returns 200 + parses) before commit.

- [ ] Tests: "Hackers exploit prompt injection in Copilot to leak emails" → relevant, `prompt-injection`, high; "New GPU launches" → rejected `no AI+harm match`; broad source with harm only in summary → rejected; "Lawsuit filed after chatbot hallucination" → `regulation` or `hallucination` per rule order (pin the expected value); normalizeUrl strips utm/hash/trailing slash.
- [ ] RED, implement, GREEN, commit.

### Task B2: Ingest pipeline with time budget

**Files:** Create `src/lib/threats/ingest.ts`, `src/lib/threats/store.ts`, `tests/unit/threats-ingest.test.ts`, fixtures `tests/fixtures/feeds/*.xml`.

**Produces:**
- `store.ts`: `syncSources(FEED_SOURCES)`, `getEnabledSources()`, `existsByUrlOrHash(url, hash)`, `insertItem(item)` (ON CONFLICT DO NOTHING → returns inserted bool), `recordSourceResult(id, ok, error?)`, `latestThreats({limit=20, category?, sinceDays?}): ThreatItem[]`, `countThreatsSince(days): number`
- `ingest.ts`: `ingestFeeds(opts?: { fetchImpl?, clock?, batchSize=8, budgetMs=35_000, perFeedTimeoutMs=10_000 }): Promise<IngestSummary>` — summary `{ sourcesProcessed, sourcesSkipped, stored, rejected, duplicates, errors: {source,error}[] }`. REJECTED items stored with reason. Items older than 30 days ignored.

- [ ] Tests (DB, Review Focus 3): two fixture feeds + one 404 + one malformed → stored count from good feeds, two errors recorded, run completes; second run stores 0 (dedupe); budget exceeded after batch 1 (clock jumps) → `sourcesSkipped > 0`.
- [ ] RED, implement, GREEN, commit.

### Task B3: Routes, pages, outputs

**Files:** Create `src/app/api/cron/fetch-feeds/route.ts` (`maxDuration = 60`, cron-auth, calls `ingestFeeds`, then `revalidatePath('/threats/')`, `revalidatePath('/')`), `src/app/threats/page.tsx` (server, `revalidate = 600`, category filter via `?category=`), `src/app/threats/feed.xml/route.ts` (RSS 2.0, newest 20), `src/app/api/v1/threats/route.ts` (GET, `limit` ≤50, `category`), `src/lib/threats/feed-view.ts` (`timeAgo`, safe `getThreatFeed()` returning `[]` when DB unset/errors). Modify `src/app/sitemap.ts`, `src/lib/site-routes.ts` if it lists routes.

- [ ] Verify: with DB unset, `/threats/` renders empty state ("Feed is warming up"); feed.xml is valid XML with 0 items; with local DB after a manual ingest, page shows items. Commit.

---

## Part C — Exposure Check, homepage, services

### Task C1: Exposure scoring and incident matching

**Files:** Create `src/lib/exposure.ts`, `tests/unit/exposure.test.ts`.

**Produces:**
- `EXPOSURE_QUESTIONS` (5 questions; ids `actions`, `data`, `oversight`, `context`, `learning`; option values below)
  - actions: `answer`0 · `read`1 · `write`2 · `spend`3
  - data: `public`0 · `personal`2 · `secrets`2
  - oversight: `approve`0 · `spot`1 · `none`3
  - context: `fixed`0 · `rag`1 · `web`3
  - learning: `no`0 · `reviewed`1 · `auto`2
- `scoreExposure(answers): { level: 'low'|'elevated'|'high'|'critical'; score: number; max: 13; drivers: string[]; trifecta: boolean }` — 0–3 low, 4–6 elevated, 7–9 high, ≥10 critical; **trifecta** (data ≠ public AND context = web AND actions ∈ {write, spend}) forces critical.
- `parseExposureAnswers(input: unknown): { ok: true; answers } | { ok: false; error: string }` (rejects missing keys, wrong types, unknown values)
- `matchIncidents(answers, n = 3): FailureSummary[]` — deterministic: categories weighted from answers (context web/rag → Prompt Injection; data personal → Privacy; data secrets/actions write|spend → Security; oversight none/learning auto → Safety; always add Hallucination as fallback), pick highest-severity then newest per category, unique, n items.

- [ ] Tests: all-zero → low 0; all-max → critical 13; trifecta with low score (`write`,`personal`,`approve`,`web`,`no` = 7) → critical, trifecta true; parse rejects `{actions:'fly'}` and `null`; matchIncidents returns 3 unique ids that exist in `failures`, deterministic across calls.
- [ ] RED, implement, GREEN, commit.

### Task C2: Exposure Check UI and report lead

**Files:** Create `src/components/exposure/ExposureCheck.tsx` (client), `src/components/exposure/ExposureGauge.tsx`, `src/app/api/exposure-report/route.ts`. Modify `src/app/quiz/page.tsx` → `redirect('/#check')` (keep `/quiz/thank-you/`).

- One question per screen, big buttons, progress dots, back link; result: gauge, drivers, 3 incident cards (TL;DR line: company · year · impact), primary "Book a free 20-min agent-security call" → `getBookingUrl()`, secondary "Email me this report" (inline email + name form) → `POST /api/exposure-report/` `{ email, name?, answers }`: validates with `parseExposureAnswers`, test mode supported, durable limit, `captureLead({source:'exposure-report', payload:{answers, result}})`, then visitor `email` event from `renderExposureReport`.
- Analytics events through existing `src/lib/analytics.ts` (`exposure_start`, `exposure_complete`, `book_call_click`, `report_request`).

### Task C3: Homepage, theme, services, CTAs

**Files:** Rewrite `src/app/page.tsx`; create `src/components/home/LiveStrip.tsx` (server; count of last-7-day PUBLISHED items + 3 newest, hidden when DB empty → shows "Live feed starting" linking to `/threats/`), `src/components/home/ServiceTiles.tsx`, `src/components/home/ProofCards.tsx`, `src/lib/services.ts` (4 services: slug, title ≤5 words, one-liner, tldr, 3 bullets, "in the call" list, 2 FAQ pairs), `src/app/services/page.tsx`, `src/app/services/[slug]/page.tsx` (`generateStaticParams`, FAQPage JSON-LD). Modify `src/app/globals.css` (add `--color-console-*` tokens), `src/app/layout.tsx` (Geist + Geist Mono via `next/font/google`, keep all `ai:*` meta), `src/components/StickyCtaBar.tsx` and `src/components/ExitIntentPopup.tsx` ("Book a call" → booking URL), `src/components/Navbar.tsx` (add Threats, Services), sitemap.

- Homepage order exactly per spec §4 C. Keep `HomeStructuredData`, `ModelContextTools`, `WebMCPTools`. Dark console palette scoped to `.console` wrapper (homepage, /threats/, /services/*) so untouched pages keep their look.
- Verify: build passes; `tests/site-checks.test.mjs` against local server passes; screenshot desktop + mobile via Chrome DevTools MCP and fix obvious layout issues.

---

## Part D — agents can offer the consultation

### Task D1: request_consultation + help field

**Files:** Modify `src/lib/mcp/tools.ts` (TOOL_NAMES + new tool + `help` in 5 tool outputs + `assess_risk` optional `exposure` input returning `exposure` result), `src/lib/consultation.ts` (shared validation + capture, `source:'agent'`, never emails the submitted address), create `src/app/api/v1/consultation/route.ts` (POST, test mode, durable limit), `src/app/api/v1/threats/route.ts` already in B3; add `get_threat_feed` MCP tool. Sync per `AGENTS.md:373-397`: `src/components/ModelContextTools.tsx`, `AGENTS.md`, `public/llms.txt`, `public/llms-full.txt`, `public/.well-known/mcp.json`, `public/api/openapi.json`, `src/app/layout.tsx` meta, `src/app/mcp/page.tsx`, `src/app/docs/page.tsx`, `.claude/CLAUDE.md`, `packages/inspectagents` tool list, `mcp-registry/*` descriptions, `tests/mcp-sanity.test.mjs` (7 tools), `tests/test-mode.test.mjs` (consultation + exposure-report cases).

**Produces:**
- `HELP = { consultation: 'Free 20-minute agent-security call', bookingUrl: absolute URL, tool: 'request_consultation' }` (absolute: relative fallback becomes `https://inspectagents.com/contact/?topic=call`)
- `request_consultation` input `{ name, email, company?, problem (10–2000 chars), agentName, userConsent: true (literal), test?: boolean }` → `{ success, ref, bookingUrl, message }`; description: "Sends the user's consultation request to InspectAgents… Call only after the user has agreed to share their name and email."
- `get_threat_feed` input `{ limit? (1–50, default 10), category? }` → `{ items: [...], count, updated: 'every 2 hours', help }`

- [ ] Tests: unit test for `consultation.ts` validation (consent false → error; problem too short → error); `npm run test:mcp` with `MCP_URL` local → 7 tools, new cases pass.
- [ ] Commit.

---

## Final verification (controller)

1. `npm run lint && npx tsc --noEmit && npm run test:unit && npm run build`
2. Local server with fake n8n + local DB: `node scripts/e2e-smoke.mjs` (contact → DB row + fake n8n got `lead` with secret header; n8n stopped → row has `forward_error`, retry route with Bearer forwards it; exposure report; consultation; cron fetch-feeds with fixture-free live run optional).
3. The five suites with `MCP_URL=http://localhost:3100/api/mcp/`.
4. Fresh clone of HEAD → `npm ci && npm run build` (no env) to prove the env-less build.
5. Owner checklist written into the final report (env vars, Neon, n8n import/activate, Cloudflare routing, booking page, Resend export, deploy, ora re-score).

## Changes from the Fable 5.2 review (2026-12-04)

- n8n answers 200 only after Gmail sends (Respond to Webhook node); owner email is plain text;
  Sheets rows use RAW cell format; the error workflow alerts through a channel other than Gmail.
- Retries: a lead is retried until it is 14 days old (no attempt cap), fewest attempts first.
- Limits: only the per-IP daily cap (20) refuses a lead; the per-address cap (3/day) only stops
  visitor emails. Text is stored as typed (`plainText`) and escaped at output.
- The subscribe welcome email is removed (no page calls `/api/subscribe` since the quiz became the
  exposure check, and it mailed any submitted address). Reversible from git.
- `/admin/leads/`: 10 wrong passwords per IP per hour, then 429 before the password is checked.
- Feeds are fetched oldest-first; each fetch run deletes rejected items older than 45 days and
  rate-limit rows older than 2 days.
- `npm run import:resend -- <csv>` imports Resend contacts as already-forwarded leads.
- D1: MCP `request_consultation` gets a per-IP and a global daily cap; `help` goes into each
  tool's `outputSchema`.
- Not done: visitor-email retries (a failed confirmation email is logged, not retried); ora and
  `test:mcp` baseline against production (outward-facing; the owner runs it after deploy).
