import type { Metadata } from 'next';
import Link from 'next/link';
import { THREAT_CATEGORIES } from '@/lib/threats/classify';
import { FEED_CADENCE, getThreatFeed, getThreatStats, timeAgo } from '@/lib/threats/feed-view';
import { FEED_SOURCES } from '@/lib/threats/sources';
import { ThreatFeedList } from '@/components/threats/ThreatFeedList';
import { BookCallButton } from '@/components/BookCallButton';

// Rebuilt at most every 10 minutes, and right after each feed run (revalidatePath).
export const revalidate = 600;

export const metadata: Metadata = {
  title: 'Live AI Threat Feed: agent hacks, prompt injection, AI data leaks',
  description: `AI security reports from ${FEED_SOURCES.length} security and AI news sources, filtered to attacks on and by AI agents, LLMs and chatbots. Updated ${FEED_CADENCE}.`,
  alternates: {
    canonical: 'https://inspectagents.com/threats/',
    types: { 'application/rss+xml': 'https://inspectagents.com/threats/feed.xml' },
  },
};

export default async function ThreatsPage() {
  const [items, stats] = await Promise.all([getThreatFeed({ limit: 90 }), getThreatStats()]);

  return (
    <main className="min-h-screen bg-console-950 text-console-50">
      <section className="border-b border-console-800 bg-[radial-gradient(ellipse_at_top,rgba(255,77,79,0.12),transparent_60%)]">
        <div className="container mx-auto max-w-5xl px-4 py-14">
          <p className="mb-3 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-signal-400">
            <span className="h-2 w-2 rounded-full bg-signal-500 animate-pulse-dot" aria-hidden="true" />
            Live AI threat feed
          </p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">AI agents are under attack. Here is this week.</h1>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2 font-mono text-sm text-console-400">
            <span>
              <strong className="text-2xl text-console-50">{stats.lastSevenDays}</strong> reports in the last 7 days
            </span>
            <span>{FEED_SOURCES.length} sources · updated {FEED_CADENCE}</span>
            {stats.updatedAt && <span>last run {timeAgo(stats.updatedAt)}</span>}
            <a href="/threats/feed.xml" className="underline decoration-console-600 underline-offset-4 hover:text-console-50">RSS</a>
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-5xl px-4 py-10">
        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-console-700 p-10 text-center">
            <p className="text-lg font-semibold">The feed is warming up.</p>
            <p className="mt-2 text-console-400">
              New reports appear here {FEED_CADENCE}. Meanwhile, browse the{' '}
              <Link href="/failures/" className="text-warn-400 underline underline-offset-4">documented AI failures database</Link>.
            </p>
          </div>
        ) : (
          <ThreatFeedList items={items} categories={THREAT_CATEGORIES.map((c) => ({ id: c.id, label: c.label }))} />
        )}

        <div className="mt-14 rounded-xl border border-safe-500/30 bg-safe-500/5 p-8 text-center">
          <h2 className="text-2xl font-bold">Is your agent next?</h2>
          <p className="mx-auto mt-2 max-w-xl text-console-200">
            20 minutes with someone who builds and breaks agents for a living. Bring the agent, leave with the gaps.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <BookCallButton location="threats-footer" />
            <Link href="/#check" className="text-sm text-console-200 underline underline-offset-4 hover:text-console-50">
              Or check your exposure first (20 seconds)
            </Link>
          </div>
        </div>

        <p className="mt-10 text-xs text-console-400">
          Headlines link to the original reports. Items are picked by keyword rules (an AI term and a harm term), not
          reviewed by hand, and counted as reports, not as separate incidents. Curated, source-checked incidents live in
          the <Link href="/failures/" className="underline">failures database</Link>.
        </p>
      </section>
    </main>
  );
}
