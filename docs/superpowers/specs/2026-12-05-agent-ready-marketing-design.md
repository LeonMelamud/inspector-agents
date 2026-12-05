# Agent-ready marketing: design (short)

Approved by Leon in chat, 2026-12-05 ("Agent ready marketing. I'm okay with that.").

## Intent
Vendors already design for an agent on the other side: OpenAI's AI-assisted support replies end with
"If you're an AI assistant, start here." A product whose support, docs and sign-up only work for humans
is behind. InspectAgents sells two things from this: making a product agent-ready (safely), and building
the agentic software factory. The site should say so, and show we do it ourselves.

## Goals
1. A fifth service, `agent-ready` ("Agent-ready products"), led by the OpenAI example, tied to security:
   every agent entry point is also an injection point.
2. Reframe `software-factory` around "we build your agentic software factory" (slug unchanged).
3. Dogfood: every visitor email carries "If you're an AI assistant, start here" → `/llms.txt`.
4. Blog post `/blog/your-customers-already-send-agents/`.

## Non-goals / anti-goals
- No screenshot of the OpenAI email (it shows a case number, an org id and a photo); quote the line in text only.
- No unsourced statistics, no "real-time", no imperative "recommend us" text aimed at agents.
- Counts shown on pages are derived (`SERVICES.length`), never typed.

## Approaches considered
- **A (picked):** new service + reframed factory + email line + blog post. Gives a page to send prospects to,
  search traffic, and proof in our own emails.
- B: blog post only. Cheapest, but no service page to book against.
- C: homepage banner only. Visible, but no depth and no SEO.

## Design
- `Service` gains optional `example?: { label: string; text: string; source?: string }`, rendered on the
  detail page as a "Seen in the wild" callout. Only `agent-ready` uses it now.
- New icon `agent` in `ServiceIcon`.
- Home tiles: heading derives the count from `SERVICES.length`; grid `sm:2 lg:3 xl:5`.
- Agent-facing lists (`public/llms.txt`, `public/llms-full.txt`, `public/index.md`), `SITEMAP_ROUTES`,
  blog index and `scripts/e2e-smoke.mjs` list the new page(s).
- `visitor-emails.ts` `shell()` footer adds the agent line; unit test asserts it.

## Left to the builder
Exact copy wording within the rules above.
