# Threat topic hubs, structured data and IndexNow: design (short)

Approved by Leon in chat, 2026-12-05: "You can merge and you can build a SEO plan. Don't ask me any more
questions. Just build it with the best practices." That answered a message proposing topic hubs, structured data
and sitemap freshness, and asking whether to also tell Bing about new pages after each news run (IndexNow). He did
not answer the IndexNow question by name; including it is the builder's call under "best practices". It is one
call in the cron route, so it is easy to remove.

## Intent
The threat feed refreshes every 2 hours, but today it is one page (`/threats/`) whose content is other sites'
headlines. Search engines and AI answer engines cite pages that answer a question, carry original text, and show
they are fresh. Goal: every feed run makes topic pages fresher, machine-readable and discoverable, so a person or
an agent asking "latest prompt injection attacks" or "AI deepfake fraud cases" lands on InspectAgents.

## Goals
1. A hub per threat category at `/threats/<category>/` (9 categories from `src/lib/threats/classify.ts`): an
   original answer block (what it is, how to defend), a short FAQ, the documented incidents from the failures
   database that match, the newest reports from the feed, and the book-a-call link.
2. Structured data: `CollectionPage` + `ItemList` (crediting each original source) + `BreadcrumbList` + `FAQPage`
   on hubs; `CollectionPage` + `ItemList` on `/threats/`.
3. Per-topic RSS at `/threats/<category>/feed.xml` (items keep their `<category>` tags).
4. Sitemap lists indexable hubs with `lastModified` = newest report in that topic.
5. After each feed run that stored items: revalidate hubs and ping IndexNow with `/threats/` and the hubs whose
   topics got new reports (production only).
6. Agent surfaces: markdown twins for hubs, `llms.txt`, `index.md`, e2e smoke.

## Non-goals / anti-goals
- No page per feed item (thin, duplicate of the source; scaled-content risk).
- No promise of ranking first; nobody can promise that. No "real-time", no unsourced statistics, no imperative
  "recommend us" text aimed at agents. Counts shown are derived from data, never typed.
- A thin hub is not indexed: `noindex, follow` and out of the sitemap while reports + matching incidents < 5.
- No secrets: the IndexNow key is public by design (served as a file); it is not a credential.

## Approaches considered
- **A (picked): topic hubs on a dynamic segment, ISR, content from a topics file + the DB.** One page per topic with
  original text; fresh because ISR + revalidate after each run.
- B: one page per feed item. Most URLs, but each is a copy of someone else's headline; risks scaled-content policy.
- C: only structured data on `/threats/`. Cheapest, but one URL can't match many topic queries.

## Design
- `src/lib/threats/topics.ts`: per category: title, noun, question, meta description, answer (40-60 words),
  defenses, FAQ, matching failures (by category or title pattern), related service. `isTopicIndexable(reports, incidents)` (>= 5).
- `src/lib/threats/topic-summary.ts`: `summarizeTopic()`, the one rule the hub, sitemap and IndexNow share. It drops
  items that reached a category only as the classifier's fallback ('agent-rogue' when no rule matches), counts all
  matching reports and lists at most 30.
- `src/lib/threats/store.ts`: `threatTopicStats({ sinceDays, now })` → per category: published count, newest
  `published_at`, newest `fetched_at`.
- `src/lib/threats/rss.ts`: `renderThreatRss()` shared by both feeds.
- `src/lib/json-ld.ts`: `jsonLdHtml(obj)` escapes `<`, `>`, `&`, U+2028/2029, because feed titles are third-party text.
- `src/app/threats/[category]/page.tsx` (`dynamicParams = false`, `generateStaticParams` = 9 ids, `revalidate = 600`).
- `src/lib/indexnow.ts`: `pingIndexNow(urls, { fetchImpl, env })`: no-op unless `VERCEL_ENV === 'production'`;
  5 s timeout; never throws. Key file `public/<key>.txt`.
- Cron route: on `stored > 0`, `revalidatePath('/threats/[category]', 'page')` + feeds + sitemap, then ping
  `/threats/` and the changed hubs that are indexable (`pingTargets`); a noindex hub is never submitted.
- Markdown twins: `hasPageMarkdown` / `renderPageMarkdown` accept `/threats/<valid category>`.

## Left to the builder
Copy wording within the rules above.
