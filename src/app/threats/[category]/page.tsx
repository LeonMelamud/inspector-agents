import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookCallButton } from '@/components/BookCallButton';
import { ThreatCard } from '@/components/threats/ThreatCard';
import { jsonLdHtml } from '@/lib/json-ld';
import { getService } from '@/lib/services';
import { FEED_RETENTION_DAYS } from '@/lib/threats/store';
import { FEED_CADENCE } from '@/lib/threats/view';
import { THREAT_TOPICS, topicUrl } from '@/lib/threats/topics';
import { loadTopicPage } from '@/lib/threats/topic-view';

// Rebuilt at most every 10 minutes, and right after each feed run that stores reports (revalidatePath).
export const revalidate = 600;
export const dynamicParams = false;

const SITE = 'https://inspectagents.com';
const INCIDENTS_SHOWN = 8;

export function generateStaticParams() {
  return THREAT_TOPICS.map((t) => ({ category: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const data = await loadTopicPage((await params).category);
  if (!data) return {};
  const { topic, indexable } = data;
  const url = topicUrl(topic.id);
  return {
    title: topic.heading,
    description: topic.metaDescription,
    keywords: [topic.label, 'AI security', 'AI agents', 'LLM security', 'AI threat feed'],
    alternates: { canonical: url, types: { 'application/rss+xml': `${url}feed.xml` } },
    // Thin hubs stay out of search until they have enough behind them; links are still followed.
    robots: indexable ? undefined : { index: false, follow: true },
    openGraph: { title: topic.heading, description: topic.metaDescription, url, type: 'website' },
  };
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export default async function ThreatTopicPage({ params }: { params: Promise<{ category: string }> }) {
  const data = await loadTopicPage((await params).category);
  if (!data) notFound();
  const { topic, reports, reportCount, countCapped, incidents, updatedAt } = data;
  const url = topicUrl(topic.id);
  const service = getService(topic.service);
  const others = THREAT_TOPICS.filter((t) => t.id !== topic.id);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: topic.heading,
      description: topic.metaDescription,
      url,
      ...(updatedAt ? { dateModified: updatedAt } : {}),
      inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', name: 'InspectAgents', url: SITE },
      publisher: { '@type': 'Organization', name: 'InspectAgents', url: SITE },
      about: { '@type': 'Thing', name: topic.label },
      mainEntity: {
        '@type': 'ItemList',
        name: `Newest ${topic.noun} reports`,
        numberOfItems: reports.length,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        itemListElement: reports.map((r, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'NewsArticle',
            headline: r.title,
            url: r.url,
            datePublished: r.publishedAt,
            publisher: { '@type': 'Organization', name: r.source },
          },
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'AI Threat Feed', item: `${SITE}/threats/` },
        { '@type': 'ListItem', position: 3, name: topic.label, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [{ q: topic.question, a: topic.answer }, ...topic.faq].map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];

  return (
    <main className="min-h-screen bg-console-950 text-console-50">
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(j) }} />
      ))}

      <section className="border-b border-console-800 bg-[radial-gradient(ellipse_at_top,rgba(255,77,79,0.10),transparent_60%)]">
        <div className="container mx-auto max-w-5xl px-4 py-12">
          <nav aria-label="Breadcrumb" className="mb-4 font-mono text-xs text-console-400">
            <Link href="/threats/" className="hover:text-console-50">AI threat feed</Link>
            <span aria-hidden="true"> / </span>
            <span className="text-console-200">{topic.label}</span>
          </nav>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{topic.heading}</h1>
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 font-mono text-sm text-console-400">
            <span>
              <strong className="text-xl text-console-50">{reportCount}{countCapped ? '+' : ''}</strong> reports in the last {FEED_RETENTION_DAYS} days
            </span>{' '}
            <span>
              <strong className="text-xl text-console-50">{incidents.length}</strong> documented incidents
            </span>{' '}
            {updatedAt && <span>newest report {formatDate(updatedAt)}</span>}{' '}
            <a href={`/threats/${topic.id}/feed.xml`} className="underline decoration-console-600 underline-offset-4 hover:text-console-50">
              RSS
            </a>
          </div>
        </div>
      </section>

      <div className="container mx-auto max-w-5xl px-4 py-10">
        <section aria-labelledby="answer" className="max-w-3xl">
          <h2 id="answer" className="text-2xl font-bold">{topic.question}</h2>
          <p className="mt-3 text-lg leading-relaxed text-console-200">{topic.answer}</p>

          <h2 className="mt-10 text-2xl font-bold">How to defend</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-6 text-console-200">
            {topic.defenses.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="reports" className="mt-14">
          <h2 id="reports" className="text-2xl font-bold">Newest {topic.noun} reports</h2>
          <p className="mt-1 text-sm text-console-400">
            From security and AI news sources, updated {FEED_CADENCE}. Headlines link to the original reports.
          </p>
          {reports.length === 0 ? (
            <p className="mt-6 rounded-lg border border-dashed border-console-700 p-6 text-console-400">
              No reports in this topic in the last {FEED_RETENTION_DAYS} days. See the{' '}
              <Link href="/threats/" className="text-warn-400 underline underline-offset-4">full threat feed</Link>.
            </p>
          ) : (
            <div className="mt-6 grid gap-3 md:grid-cols-2">
              {reports.map((r) => (
                <ThreatCard key={r.id} item={r} />
              ))}
            </div>
          )}
        </section>

        {incidents.length > 0 && (
          <section aria-labelledby="incidents" className="mt-14">
            <h2 id="incidents" className="text-2xl font-bold">Documented incidents</h2>
            <p className="mt-1 text-sm text-console-400">Curated and source-checked, from the InspectAgents failures database.</p>
            <ul className="mt-5 divide-y divide-console-800 rounded-lg border border-console-700 bg-console-900/60">
              {incidents.slice(0, INCIDENTS_SHOWN).map((f) => (
                <li key={f.id} className="p-4">
                  <Link href={`/failures/${f.id}/`} className="font-semibold text-console-50 hover:text-warn-400">
                    {f.title}
                  </Link>
                  <p className="mt-1 font-mono text-xs text-console-400">
                    {f.company} · {f.date.slice(0, 4)} · {f.severity}
                  </p>
                </li>
              ))}
            </ul>
            {incidents.length > INCIDENTS_SHOWN && (
              <p className="mt-3 text-sm">
                <Link href="/failures/" className="text-warn-400 underline underline-offset-4">
                  All {incidents.length} related incidents in the failures database
                </Link>
              </p>
            )}
          </section>
        )}

        <section aria-labelledby="faq" className="mt-14 max-w-3xl">
          <h2 id="faq" className="text-2xl font-bold">Questions</h2>
          {topic.faq.map((f) => (
            <div key={f.q} className="mt-6">
              <h3 className="text-lg font-semibold">{f.q}</h3>
              <p className="mt-2 leading-relaxed text-console-200">{f.a}</p>
            </div>
          ))}
        </section>

        <div className="mt-14 rounded-xl border border-safe-500/30 bg-safe-500/5 p-8 text-center">
          <h2 className="text-2xl font-bold">Want to know where your agent is exposed?</h2>
          <p className="mx-auto mt-2 max-w-xl text-console-200">
            20 minutes with someone who builds and breaks agents for a living. Bring the agent, leave with the gaps.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <BookCallButton location={`threat-topic-${topic.id}`} />
            {service && (
              <Link href={`/services/${service.slug}/`} className="text-sm text-console-200 underline underline-offset-4 hover:text-console-50">
                {service.title}
              </Link>
            )}
          </div>
        </div>

        <nav aria-label="Other threat topics" className="mt-14">
          <h2 className="text-lg font-semibold">Other threat topics</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {others.map((t) => (
              <li key={t.id}>
                <Link href={`/threats/${t.id}/`} className="inline-block rounded-full border border-console-700 px-3 py-1 text-sm text-console-200 hover:border-console-600 hover:text-console-50">
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="mt-10 text-xs text-console-400">
          Reports are picked and sorted into topics by keyword rules, not reviewed by hand, and counted as reports, not as
          separate incidents. They are kept for {FEED_RETENTION_DAYS} days.
        </p>
      </div>
    </main>
  );
}
