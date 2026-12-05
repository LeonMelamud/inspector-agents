import Link from 'next/link';
import { FEED_CADENCE, getThreatFeed, getThreatStats } from '@/lib/threats/feed-view';
import { timeAgo } from "@/lib/threats/view";
import { FEED_SOURCES } from "@/lib/threats/sources";

/** "This week: N new AI security reports" + the 3 newest headlines. Counts stored reports only. */
export async function LiveStrip() {
  const [items, stats] = await Promise.all([getThreatFeed({ limit: 3 }), getThreatStats()]);
  return (
    <section aria-labelledby="live-strip" className="border-y border-console-800 bg-console-900">
      <div className="container mx-auto max-w-6xl px-4 py-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-8">
          <h2 id="live-strip" className="flex shrink-0 items-center gap-2.5 font-mono text-sm text-console-200">
            <span className="h-2 w-2 rounded-full bg-signal-500 animate-pulse-dot" aria-hidden="true" />
            {stats.lastSevenDays > 0 ? (
              <span>
                This week: <strong className="text-lg text-console-50">{stats.lastSevenDays}</strong> new AI security reports
              </span>
            ) : (
              <span>Live AI threat feed · updated {FEED_CADENCE}</span>
            )}
          </h2>
          {items.length > 0 ? (
            <ul className="grid flex-1 gap-2 md:grid-cols-3">
              {items.map((i) => (
                <li key={i.id} className="min-w-0">
                  <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="group block">
                    <span className="block font-mono text-[11px] uppercase tracking-wider text-console-400">
                      {i.categoryLabel} · {timeAgo(i.publishedAt)}
                    </span>
                    <span className="line-clamp-2 text-sm text-console-200 group-hover:text-console-50">{i.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex-1 text-sm text-console-400">Agent hacks, prompt injection and AI data leaks from {FEED_SOURCES.length} sources, as they are reported.</p>
          )}
          <Link href="/threats/" className="shrink-0 text-sm font-medium text-warn-400 hover:text-warn-500">
            Open the feed →
          </Link>
        </div>
      </div>
    </section>
  );
}
