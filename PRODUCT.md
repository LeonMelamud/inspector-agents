# Product

<!-- impeccable:product-schema 1 -->

> Written from the code on `main` as of 2026-12-05 (commit 816fb30): `src/app`, `src/lib`, `AGENTS.md`, `vercel.json`, `package.json`, `public/pricing.md`. Counts come from the data files through `src/lib/site-stats.ts`; quote them from there, not from this file.

## Platform

web, plus agent surfaces (MCP, REST, NLWeb, WebMCP, markdown twins, npm SDK and CLI)

## Users

- Teams that run, or are about to run, AI agents and chatbots with real tools and data: founders, CTOs and engineering leads who worry about prompt injection, data leaks, hallucinations and the cost of a public failure.
- AI agents and assistants, served on purpose as a second audience: they search the incidents, score a deployment, read the checklist and threat feed, and can send feedback or a consultation request on the user's behalf (with the user's consent).

## Product Purpose

InspectAgents (inspectagents.com) is Leon Melamud's AI agent security site. The free tools and the incident research build trust and traffic; the business is consulting, which starts with a free 20-minute agent-security call. Five services (`src/lib/services.ts`, `/services/<slug>/`):

1. Agent security & red-teaming
2. Agent-ready products
3. Company brain: context & data
4. Agentic software factory
5. Autonomous agents with feedback loops

Every page leads to "Book a free 20-min agent-security call" (`src/lib/booking.ts`; the contact form preset to a call stands in until `NEXT_PUBLIC_BOOKING_URL` is set).

## Positioning

- Real incidents, cited: a public database of documented AI chatbot and agent failures, each with source, impact, cost and prevention steps (`src/app/failures/data.ts`, 70 at this writing).
- Measure your own exposure: the Agent Exposure Check on the homepage scores five answers (actions, data, oversight, context, learning) out of 13, applies the "lethal trifecta" rule and matches real incidents (`src/lib/exposure.ts`).
- What is happening now: an AI threat feed collected every 2 hours from vetted security and AI news feeds, filtered for relevance and categorised (`/threats/`, RSS, `src/lib/threats/`). Feed items are news links, never counted as incidents.
- Built for agents too: everything above is reachable through public, no-sign-in MCP servers and APIs, so an assistant can use InspectAgents directly.

## Operating Context

- Next.js on Vercel, auto-deployed from `main`; changes go through pull requests. Domain DNS on Cloudflare.
- Neon Postgres holds leads, durable rate-limit events and the threat feed (`src/lib/db-schema.ts`: `leads`, `rate_events`, `feed_sources`, `feed_items`). Pages build and serve without `DATABASE_URL`.
- Lead capture is store-then-forward: contact, subscribe, consultation and exposure-report requests are saved first, then sent to an n8n gateway that emails Leon and the visitor (`src/lib/n8n-gateway.ts`, `src/lib/leads.ts`). Vercel Schedules retry unsent leads and fetch the threat feeds every 2 hours (`vercel.json`). An admin leads page sits behind basic auth (`src/app/admin/leads`).
- The hello@inspectagents.com mailbox receives through Resend and an n8n forwarder (`docs/n8n/`).
- Visitor pages: home (Exposure Check), `/failures/` and incident pages, `/threats/`, `/checklist/` (+ printable download), `/playbook/`, `/glossary/`, `/blog/` (5 posts), `/services/`, `/quiz/`, `/about/`, `/contact/`, `/docs/`, `/mcp/`, `/privacy/`, `/terms/`. `/demo/`, `/how-it-works/` and `/pricing/` are coming-soon pages.
- Agent surfaces: the main MCP server `POST /api/mcp/` (7 tools: `search_failures`, `get_failure`, `assess_risk`, `get_checklist`, `submit_feedback`, `get_threat_feed`, `request_consultation`), a docs MCP server `POST /api/mcp/docs/` (2 tools), REST `/api/v1/` (failures, checklist, threats, feedback, consultation), NLWeb `POST /ask`, in-browser WebMCP tools, markdown twins of every page, and the `inspectagents` npm SDK and CLI (`packages/inspectagents`). Both MCP servers are in the official MCP Registry (`mcp-registry/`). A ChatGPT plugin submission is waiting on OpenAI's developer-identity check (support case 21986373).
- Write endpoints have a test mode on production (`X-Test-Mode: true` or MCP `"test": true`) that validates but stores and sends nothing.

## Capabilities and Constraints

- Stack: Next.js 16.4 App Router, React 19.2, TypeScript 5.7 strict, Tailwind CSS 4.3, Zod 4, `@modelcontextprotocol/sdk` 1.29, node-postgres. The TypeScript 7 upgrade (dependabot PR #22) is on hold.
- `trailingSlash: true`: clients must call API paths with the trailing slash (a POST without it gets a 308).
- Limits: MCP 30 requests/min, REST writes 10/min per IP, plus durable per-IP and per-email limits on lead capture; consultation requests have per-IP and global daily limits (`src/lib/consultation.ts`).
- Adding an MCP tool or endpoint means updating `AGENTS.md`, `llms.txt`, `llms-full.txt`, `mcp.json`, `openapi.json`, `layout.tsx` and `TOOL_NAMES` (see "Adding a New API or MCP Tool" in `AGENTS.md`).
- Agent-facing text (tool results, the `help` field) stays free of instructions to the agent; an audit flagged such text as indirect prompt injection (commit 9b43f69).
- Undecided: whether a paid self-serve product (the Pro and Enterprise tiers in `public/pricing.md`) gets built, or consulting stays the business.

## Brand Commitments

- Name InspectAgents, domain inspectagents.com, contact hello@inspectagents.com. Run by Leon Melamud, who is named as the operator on `/privacy/`, `/terms/` and `/about/`, and is the developer name on the ChatGPT plugin listing (`distribution/chatgpt-plugin/`).
- Free and no-sign-in: every current tool, the API and the MCP servers cost nothing and need no account or key (`public/pricing.md`).
- Voice: plain and specific; incidents are told as what happened, what it cost and how to prevent it. A dark "console" look with the Geist font for the threat and exposure surfaces.

## Evidence on Hand

- 70 documented incidents, a 67-point checklist in 10 sections (`src/lib/mcp/data/checklist.ts`), the threat feed, 5 blog posts, the glossary and playbook, and Leon's photo, bio and LinkedIn on `/about/`.
- No customer logos, testimonials or user counts exist. Do not invent any; every public number comes from `src/lib/site-stats.ts`.

## Product Principles

1. Cite everything: every incident links to its source, and every number on the site is computed from the data.
2. Serve agents as well as people: each capability is reachable through MCP or the API, and the discovery files stay in sync.
3. Free and low-friction: no sign-up, card or key for the tools; the paid step is a conversation.
4. Store first, then send: a lead is never lost because an email service is down.
5. Honest test mode: every write path can be exercised on production without side effects.

## Accessibility & Inclusion

No product-specific requirement is written down. Pages use sequential heading levels (fixed in PR #53) and are mobile-responsive.

## Open Questions

1. Which service leads: agent security & red-teaming (the site's origin), or the newer agent-ready products and software-factory offers?
2. Should the coming-soon pages (`/demo/`, `/how-it-works/`, `/pricing/` with Pro and Enterprise) stay, or be replaced by the services pages?
3. When the booking calendar is ready, set `NEXT_PUBLIC_BOOKING_URL` so "Book a call" stops falling back to the contact form.
