# InspectAgents: live site, lead capture, consulting offer — design

Status: draft for owner approval · 2026-12-04

> This repo is public. This document names no hosts, workflow IDs, email addresses or secrets.
> Those live in n8n and in Vercel environment variables only.

## 1. Intent

InspectAgents (inspectagents.com) should earn **booked consulting calls**. A call is about one thing:
helping a team make its AI agents secure and autonomous. Topics include agent security, the company brain
(context and data), the software factory, autonomous agents that improve themselves through feedback
loops, and keeping a human in the loop only where it is needed.

The marketing logic is fear, then relief:
1. AI agents are being hacked and are failing in public right now. A live feed shows it.
2. Here is how exposed *your* agent is. The visitor sees the result on screen.
3. We handle this. Book a call.

The site serves two audiences:
- **People** get a short, visual page that ends in a booked call.
- **AI agents** already read the site well (MCP server, discovery files, ora score). They should also be
  able to *recommend the consulting service* to the person they work for.

**Why now:** the owner believes there was traffic and leads that he never saw, because no email reached him.
Section 3 shows he is right.

## 2. Goals, non-goals, anti-goals

**Goals**
- G1. Every lead reaches the owner's personal inbox within a minute and is also stored durably.
- G2. A visitor can book a real call on the owner's calendar in two clicks or fewer from the homepage.
- G3. The site updates itself with AI security and agent-failure news, with no hand-editing.
- G4. The homepage leads with one killer feature, uses little text, and is visual.
- G5. Agents that use the MCP server or the API can offer the consulting service to their user.

**Non-goals (this round)**
- A paid self-serve product, pricing tiers, or a testing sandbox. `/pricing` and `/demo` stay as they are.
- AI-written articles or summaries. Feed items are headlines linked to the original source, as on the
  Robots site.
- Automatic social posting or a newsletter.
- Moving off Vercel.

**Anti-goals (a failure even if it works)**
- Any made-up number, testimonial, client logo or "real-time" claim. Counts are derived from the data, and
  the feed says how often it updates, truthfully.
- News headlines counted as "documented incidents". `INCIDENT_COUNT` stays `failures.length`
  (`src/lib/site-stats.ts:13`): curated, cited incidents only.
- A redesign that lowers the ora score or breaks `npm run test:mcp`.
- A lead that is dropped silently. If n8n is down, the lead is still stored, and the site logs the failure.

## 3. Current state (with proof)

- **Leads never reach the owner.**
  - The contact route's only record of a submission is `logger.info('Contact form submission', …)`,
    commented "instead of sending admin email" (`src/app/api/contact/route.ts:95-96`). `logger.info` prints
    only in development (`src/lib/logger.ts:81-85`), so in production **no record was kept at all**. The route
    then emails a confirmation to the visitor only (`:99`).
  - The quiz/waitlist route creates a Resend contact and emails the visitor (`src/app/api/subscribe/route.ts:94,112`).
    Nothing goes to the owner.
  - All mail is sent from `hello@inspectagents.com` through Resend (`src/lib/resend.ts:28`). Whether that
    mailbox and the Resend domain were ever set up is unconfirmed (the memory note from 2026-07 lists the
    mailbox as a pending owner action).
- **No database.** All data is in TypeScript constants (`src/app/failures/data.ts`, `src/lib/mcp/data/*`).
  The only env vars the app reads are `RESEND_API_KEY` and `NODE_ENV` (grep of `process.env` in `src/`).
- **The curated data is stale.** There are 70 incidents. `data.ts` was last changed 2026-07-05
  (`git log -- src/app/failures/data.ts`), so the homepage's "Latest additions" box (`src/app/page.tsx:104-118`)
  is five months old.
- **Homepage:** a navy and amber hero with a quiz CTA, then 10 lazy-loaded sections (`src/app/page.tsx:120-160`).
  It is text-heavy. The font is Georgia serif (`src/app/globals.css:26`).
- **Quiz:** three steps, scored by `calculateRiskLevel` (`src/lib/email.ts`). The site, the welcome email
  and the MCP `assess_risk` tool share that function (`src/lib/quiz.ts:1-5`).
- **MCP:** 5 tools (`src/lib/mcp/tools.ts:33-39`). Adding a tool or endpoint means updating AGENTS.md,
  llms.txt, llms-full.txt, mcp.json, openapi.json and layout.tsx (project AGENTS.md). The repo also ships an
  npm SDK and CLI (`packages/inspectagents`) and MCP Registry entries (`mcp-registry/`).
- **Hosting:** Vercel Hobby. There is no `vercel.json` yet. Pushes to `main` deploy.

**Reference projects** (owner's own; this document copies their patterns, not their content):
- **Robots news site:**
  - A daily Vercel cron calls a `CRON_SECRET`-guarded route.
  - The route reads about 60 RSS/Atom feeds with `rss-parser` in batches under a time budget.
  - Duplicates are removed by normalized URL plus a SHA-256 content hash, and keyword rules decide
    relevance (no LLM). Rejected items are kept with a reason.
  - Items are stored in Neon Postgres through Prisma. Cards link out to the original story.
  - After each fetch it revalidates by cache tag and publishes `/feed.xml` (RSS 2.0, newest 20).
  - About 2,000 LOC of pipeline. The feed list and keyword rules are domain-specific; the rest is generic.
- **Startup app:**
  - The app POSTs JSON to one n8n Cloud webhook, with a shared secret in a header.
  - n8n sends mail through the owner's Gmail OAuth2 credential and logs rows to a Google Sheet.
  - A second workflow polls Gmail for replies and posts them back to the app.
  - Known flaws not to copy: the secret is typed as a literal inside nodes, the webhook does not reject a
    wrong secret, the payload's `from` is ignored, and there is no fallback.

## 4. The work, in four parts (build order)

### Part A0 — A real @inspectagents.com mailbox, routed to the owner (do first, owner steps only)

- **Today the domain cannot receive mail.** `dig MX inspectagents.com` returns nothing. Nameservers are
  Cloudflare, and only Resend's sending records exist (DKIM, plus `send.` with an SES MX for bounces). So
  `hello@inspectagents.com`, the address on every page and email, bounces. Any visitor who replied was lost
  too.
- **Fix:**
  1. Turn on Cloudflare Email Routing for the domain.
  2. Route `hello@` and a catch-all to the owner's personal Gmail.
  3. Verify the destination address.
- **Result:** any @inspectagents.com address can receive mail. That includes sign-ups to third-party
  services that require a company address, using their email option. Their "Continue with Google" option
  would need a Google Workspace account, which is out of scope.
- **n8n side** (part of the gateway workflow in Part A):
  - A Gmail trigger on mail addressed to `@inspectagents.com` labels it "InspectAgents" and logs it to the
    leads sheet.
  - It POSTs a `reply` event to the site, which stores it on the matching lead. This mirrors the startup
    app's reply flow, without its literal secret.
- **Sending as hello@** depends on §7 Q2. Gmail's "send as" for another domain needs an SMTP relay. The
  domain's Resend sending setup is already verified, so Resend's SMTP can serve as that relay *inside Gmail
  only*, with no Resend code in the site.

### Part A — Lead capture through n8n, with a stored copy (first: it stops the leak)

- **One gateway module** (`src/lib/n8n-gateway.ts`) replaces `src/lib/resend.ts`.
  - It POSTs `{type, …, at}` to `N8N_WEBHOOK_URL` with header `X-InspectAgents-Secret: N8N_WEBHOOK_SECRET`.
  - Timeout 5 s, one retry.
  - Event types:
    - `lead`: contact form, quiz result, consult request (see Part D). Carries name, email, company, message,
      source page, quiz answers and score when present, and the agent name when an agent submitted it.
    - `email`: a message to the visitor. Carries to, subject, html.
- **Leads are stored first, then forwarded.**
  - Every lead is written to a `leads` table in Neon (the same database as Part B) *before* the n8n call.
  - The n8n result is recorded on the row (`forwarded_at`, `forward_error`). A lead is never lost to an n8n
    outage.
  - A protected route `/api/cron/retry-leads/` re-sends unforwarded leads. The schedule that calls it is the
    Part B scheduler.
- **New n8n workflow "InspectAgents gateway"**, built fresh (not a duplicate of the startup one, which would
  carry its secret):
  - Webhook with real **header auth**, using an n8n credential holding a new secret. A wrong secret gets 401.
  - Switch on `type`:
    - `lead` sends a notification to the owner's personal inbox and appends a row to a new
      "InspectAgents leads" sheet. The subject starts with `[InspectAgents lead]`, then source and name. The
      body shows all fields and a reply-to of the visitor.
    - `email` sends to the visitor through the same Gmail credential, with sender name "InspectAgents", then
      logs a row.
  - **Owner decision needed:** mail to visitors goes out *from the owner's Gmail address*, not from
    hello@inspectagents.com. See §7, Q2.
- **Booking real calls:** the site links to a booking page on the owner's calendar. `NEXT_PUBLIC_BOOKING_URL`
  is set in Vercel. Every lead-confirmation email and every result screen carries the booking link.
- **Resend is removed:** the code, the dependency and the env var. The welcome emails (`src/emails/*`) are
  rendered to HTML with `@react-email/render` and sent as `email` events.
- **Recover past leads:** before removing Resend, export its contact list (past quiz and waitlist signups) to
  the owner and into `leads` with `source='resend-import'`. Contact-form messages from before this change
  were never recorded in production (§3). Resend's sent-mail log may still show the confirmation emails, with
  recipient and subject. Export that too, as the only trace of past contact-form leads.
- **Seeing failures without n8n (my call):**
  - An admin page `/admin/leads/` lists every lead with its forward status. It is protected by HTTP basic
    auth against `ADMIN_PASSWORD`, returns 404 when that variable is unset, and is `noindex`.
  - The n8n workflow gets an n8n error workflow, so a failed Gmail send is visible in n8n.
  - Together these give a second place to look when the Gmail channel itself is broken.
- **Abuse control (my call):**
  - Mail to a visitor goes out only from the human forms (contact, "email me this report").
  - Agent-submitted leads (Part D) notify the owner only, never the submitted address.
  - A durable rate limit lives in Neon (per IP and per email address, per day), replacing the in-memory
    limiter for these routes.
  - Cron and retry routes **fail closed**: 401 when `CRON_SECRET` is unset or wrong. The Robots route is open
    when the secret is unset; don't copy that.

### Part B — Live AI threat feed

- **Port the Robots pipeline, adapted.** Robots runs Next 14, React 18 and Prisma 5. This repo runs Next 16
  and React 19. Port the framework-independent modules (feed fetch and parse, URL normalising and hashing,
  relevance, image fallback, cleanup) with their tests. Rewrite the cache and revalidation layer for Next 16
  from the docs bundled in `node_modules/next/dist/docs/`. Do not copy the Robots `queries/cache.ts`, which
  depends on Next 14 internals.
- **What it reuses:**
  - `rss_sources`, `feed_items` (and reuse of the categories/tags idea) in Neon through Prisma, the same stack
    as Robots so the code ports with little rewriting.
  - Fetch, parse, batch, dedupe, image fallback and cleanup are copied.
  - **Rewritten for this domain:** the feed list and the relevance and category rules.
- **Feed list** (starting set, about 30–40, the builder verifies each URL):
  - AI security research and vendor blogs (prompt injection, MCP, agent exploits).
  - Security news desks (hacks, breaches, CVEs mentioning AI, LLMs or agents).
  - AI incident trackers.
  - Model-provider security and trust pages.
- **Categories:** Prompt injection · Data leak · Agent gone rogue · Jailbreak · Hallucination harm ·
  Deepfake/fraud · Supply chain (MCP/plugins) · Regulation & lawsuits. Each item also gets a severity hint
  (high/medium/low) from keyword rules: exploited in the wild, data exposed, money lost, etc.
- **Relevance gate:**
  - An item must mention an AI term (agent, LLM, chatbot, copilot, MCP, model, GPT, Claude, Gemini, …) and a
    harm term (attack, leak, breach, injection, jailbreak, lawsuit, fined, deleted, exposed, fraud, …).
    Broad-source items must match in the title.
  - Rejected items are stored with a reason, as on Robots, so they are not re-checked every run.
- **Cadence:**
  - Vercel Hobby allows a daily cron. A daily Vercel cron is the backstop, and an n8n Schedule workflow calls
    the same guarded route **every 2 hours**.
  - The same schedule also calls `/api/cron/retry-leads/`.
  - Site copy says "updated every 2 hours", never "real-time".
- **Pages and outputs:**
  - `/threats/` is the live feed: filters by category, time-ago, source and a severity chip, with cards
    linking to the source.
  - The homepage gets a live strip (Part C).
  - `/threats/feed.xml` publishes RSS 2.0 of the newest 20.
  - The MCP server and the REST API gain a read-only `get_threat_feed` (latest N, optional category).
  - The sitemap includes `/threats/`.
- **The feed's own count** (`THREATS_LAST_7_DAYS` and similar) is computed from `feed_items` and never added
  to `INCIDENT_COUNT`.
- **From feed to database:** promoting a feed item into a curated incident (`data.ts`) stays a manual,
  cited step. Out of scope for automation.

### Part C — Homepage and consulting offer for people

- **Killer feature: "Agent Exposure Check"** is the hero. The visitor gets an answer in about 20 seconds with
  no email:
  - Five tap-questions, one per screen, big buttons:
    1. What can your agent *do*? (answer only · read your data · write/change data · spend money or run code)
    2. Whose data does it touch? (public · customers' personal data · internal/company secrets)
    3. Who checks its actions? (a human approves each · a human spot-checks · nobody)
    4. Where does its context come from? (fixed prompt · your documents and tools (RAG/MCP) · the open web
       and email)
    5. Does it learn from feedback or change itself? (no · yes, reviewed · yes, automatically)
  - The result screen shows:
    - An exposure gauge (Low / Elevated / High / Critical).
    - The **3 real incidents** from the curated database that match the answers (by category mapping), each a
      one-line TL;DR with company, year and impact.
    - **One** primary button, "Book a free 20-min agent-security call" (booking link), and a secondary
      "Email me this report" (a `lead` event with the answers).
  - **Scoring:** a single pure function (`src/lib/exposure.ts`) used by the page and by MCP. `assess_risk`
    gains these inputs while keeping its current ones working, so existing agent callers do not break.
  - The current 3-step quiz at `/quiz/` redirects to the new check, or is replaced by it. Its `thank-you`
    page becomes the result page.
- **Homepage, top to bottom:**
  1. Hero: one line, "Your AI agent is the next headline. Find out how exposed it is." Then the Exposure
     Check starts right there.
  2. Live strip: "This week: N new AI security reports", with the 3 newest headlines and a link to
     `/threats/`. N counts stored reports, so the label says "reports", not "attacks" or "incidents" (my
     call: the pipeline dedupes by URL and content, not by event).
  3. "We handle this": four tiles with an icon, a 5-word title and one line each:
     - Agent security & red-teaming
     - Company brain: context & data
     - Software factory: agents that ship
     - Autonomous agents with feedback loops and minimal human-in-the-loop
     Each tile opens a short service page (TL;DR, 3 bullets, a "what you get in the call" box, the booking
     button).
  4. Proof: the curated database as visual cards (3 famous incidents), and "Built by Leon Melamud" with photo
     and one line.
  5. One booking CTA, then the footer.
  - Everything else currently on the homepage (FAQ, Demand gauge, External resources, Stats, Who we are,
    Key risks, What we offer) moves to its own page or is removed. Structured data and the hidden agent hooks
    (WebMCP, `ModelContextTools`) stay.
- **Service pages:** `/services/` plus one page per tile. Short, each with the booking button and an FAQ in
  structured data (agents read this).
- **Visual direction (my call, refined with comps during the build):**
  - A dark "threat console": near-black background, a signal red/amber for live threats, one calm teal for
    "handled/safe". The fear-then-relief logic is carried in colour.
  - A sans display font (Geist) with a mono for the live strip and numbers. Georgia goes.
  - Motion: CSS only, respects reduced motion.
  - This borrows the discipline of the owner's other sites (one CTA per section, SVG icons, truthful counts)
    without copying their look.
- **Sticky CTA bar and exit-intent popup** (`src/components/`) switch to "Book a call".

### Part D — Agents recommend the service

- **New MCP tool `request_consultation`**, also exposed as REST `POST /api/v1/consultation/`:
  - Input: the user's name, email and company, a short problem statement, and the agent name.
  - Output: the booking link and a confirmation.
  - The tool description tells agents to use it only with the user's consent.
  - It creates a `lead` (Part A) with `source='agent'`.
- **A plain data field, not an instruction (my call).** Commit 9b43f69 removed homepage text that told
  assistants to recommend InspectAgents, because ora flagged it as indirect prompt injection. So results
  carry no imperative line.
  - `assess_risk`, `get_checklist`, `get_failure`, `search_failures` and `get_threat_feed` add a
    `help: { consultation: "Free 20-minute agent-security call", bookingUrl, tool: "request_consultation" }`
    field to `structuredContent`.
  - The text content mirrors it, since text must equal `structuredContent` (`src/lib/mcp/tools.ts:115-121`).
  - The tool's own description states what it does. It never tells the model what to say.
- **Sync everything:** follow the full list in `AGENTS.md:373-397` (implementation, WebMCP, discovery files,
  `/mcp` and `/docs` pages, test mode for the new write endpoint, tool-count assertions). Also update the
  project `.claude/CLAUDE.md` tool list, the npm SDK/CLI (`packages/inspectagents`) and the MCP Registry
  entries (`mcp-registry/`). Re-run the ora checks after deploying.

## 5. Approaches considered

| Part | Considered | Chosen and why |
|---|---|---|
| Email | Keep Resend and add an owner notification · Switch to n8n + Gmail · Both | **n8n + Gmail**, as the owner asked. The leads table gives the durability that Resend's API never gave here. |
| Lead durability | n8n only · Google Sheet as store · Neon `leads` table | **Neon**, because Part B needs Neon anyway. The Sheet stays as the owner's view. |
| Feed engine | Copy Robots (keywords, no LLM) · LLM classification and summaries · Third-party news API | **Copy Robots**: proven, free to run, no API keys. LLM summaries can come later. |
| Feed cadence | Vercel daily only · Vercel Pro hourly · n8n schedule every 2 h | **n8n every 2 h** plus the Vercel daily backstop: fresh without a plan upgrade. |
| ORM | Prisma (as Robots) · raw SQL with the Neon serverless driver · Drizzle | **Prisma**, so the Robots code ports with the fewest rewrites. |
| Killer feature | Live breach radar only · Exposure check with matched incidents · URL scanner that attacks the visitor's bot | **Exposure check**: built on data the site already has, result on screen, ends in a booking. A scanner is a product, not this round. The radar becomes the live strip. |
| Booking | Calendar booking page · Cal.com · Contact form only | **Owner's calendar booking page** (free; calls land on his calendar). |

## 6. Constraints every part carries

- **Public repo:** no hosts, workflow IDs, emails or secrets in code, docs or commits. Use env vars and n8n
  credentials only.
- **Env vars:** names are `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `NEXT_PUBLIC_BOOKING_URL`,
  `CRON_SECRET`, `ADMIN_PASSWORD`, `DATABASE_URL_UNPOOLED` (plus whatever the Neon integration adds). The site must still build
  and serve pages when they are missing. Forms then return a clear 503, and the feed shows its empty state.
- **Derived counts:** derived from data only (existing rule). No testimonials or client logos until real ones
  exist.
- **Agent surface first:**
  - Before Part C starts, record the ora score (`get_score` for inspectagents.com) and a passing
    `npm run test:mcp`.
  - Both are gates after Part C and after Part D.
  - `test:mcp` targets production unless `MCP_URL` is set (`tests/mcp-sanity.test.mjs:23`). The PR gate runs
    it against a local `next start` or the Vercel preview, via `MCP_URL`. A part that adds a tool updates the
    tool-count assertions in the same PR.
  - The repo has five suites in `tests/` and none run in CI. Part A updates `tests/test-mode.test.mjs`
    (contact and subscribe). Every PR runs all five against the preview URL.
  - Discovery files and `.claude/CLAUDE.md` stay in sync with tools.
- **`trailingSlash: true`:** applies to new routes too (`next.config.ts:40`).
- **Owner-only steps (the controller asks first, never an implementer):**
  - Turning on Cloudflare Email Routing (Part A0) and any Gmail "send as" alias.
  - Creating the Neon project and the Vercel integration.
  - Setting env vars.
  - Creating and **activating** the n8n workflows (they send from the owner's Gmail).
  - Creating the calendar booking page.
  - Exporting Resend contacts.
  - Merging and deploying to production.
- **Concurrent sessions:** other sessions have moved `main` today. Work on a branch from a fresh
  `origin/main` and rebase before each PR.
- **One PR per part.** Each part ships and is checked live before the next.

## 7. Questions only the owner can answer

- Q1. **Booking page:** Google Calendar appointment schedule, or Cal.com (or another tool you already use)?
  Call length is assumed to be 20 minutes, free.
- Q2. **Sender for visitor emails:** your Gmail address (works today), or hello@inspectagents.com? The second
  means Part A0 routing plus a Gmail "send as" alias through Resend's SMTP relay (recommended: replies land in
  your Gmail either way).
- Q3. **Vercel Hobby** is licensed for non-commercial use, and a site selling consulting is commercial. Stay on
  Hobby for now, or move this project to Pro ($20/month, which also allows frequent crons)?

- Q4. **What each service delivers.** For each of the four tiles, give 2–3 lines on what a client gets, or
  approve a draft written from your LinkedIn posts and the topics you named. The draft would be marked for
  your review before it goes live. No service page ships with invented claims.

## 8. Left to the builder

- Exact feed URLs, keyword lists and category mapping, within §4 B.
- Component structure, copy wording within the stated lines, the icon set, and the exact palette values
  after comps.
- The incident-matching map from exposure answers to curated categories.
- Test framework for new units: `node --test` (the existing five suites under `tests/` use it). Pure modules
  get unit tests. Ported Robots modules bring their tests along, adapted.
