import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SERVICES, getService } from '@/lib/services';
import { ServiceIcon } from '@/components/home/ServiceIcon';
import { BookCallButton } from '@/components/BookCallButton';

export const dynamicParams = false;

export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = getService((await params).slug);
  if (!s) return {};
  return {
    title: `${s.title}: free 20-minute call`,
    description: s.tldr,
    alternates: { canonical: `https://inspectagents.com/services/${s.slug}/` },
  };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = getService((await params).slug);
  if (!s) notFound();

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: s.title,
      description: s.tldr,
      provider: { '@type': 'Organization', name: 'InspectAgents', url: 'https://inspectagents.com' },
      areaServed: 'Worldwide',
      url: `https://inspectagents.com/services/${s.slug}/`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: s.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];

  return (
    <main className="min-h-screen bg-console-950 text-console-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="container mx-auto max-w-4xl px-4 py-14 md:py-20">
        <Link href="/services/" className="text-sm text-console-400 hover:text-console-50">← All services</Link>
        <span className="mt-6 mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-safe-500/10 text-safe-400">
          <ServiceIcon icon={s.icon} className="h-7 w-7" />
        </span>
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">{s.title}</h1>
        <p className="mt-4 text-xl text-console-200">{s.oneLiner}</p>

        <div className="mt-8 rounded-xl border border-console-700 bg-console-900 p-6">
          <p className="mb-1 font-mono text-xs uppercase tracking-[0.2em] text-warn-400">TL;DR</p>
          <p className="text-console-200">{s.tldr}</p>
        </div>

        {s.example && (
          <figure className="mt-8 rounded-xl border border-warn-500/30 bg-warn-500/5 p-6">
            <figcaption className="mb-1 font-mono text-xs uppercase tracking-[0.2em] text-warn-400">{s.example.label}</figcaption>
            <p className="text-console-200">{s.example.text}</p>
          </figure>
        )}

        <ul className="mt-8 space-y-3">
          {s.bullets.map((b) => (
            <li key={b} className="flex gap-3 text-console-200">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-safe-400" aria-hidden="true" />
              {b}
            </li>
          ))}
        </ul>

        <div className="mt-10 rounded-xl border border-safe-500/30 bg-safe-500/5 p-6">
          <h2 className="text-lg font-semibold">What you get in the call</h2>
          <ul className="mt-3 space-y-2">
            {s.inTheCall.map((x) => (
              <li key={x} className="flex gap-2 text-console-200">
                <span className="text-safe-400" aria-hidden="true">✓</span>
                {x}
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <BookCallButton location={`service-${s.slug}`} />
          </div>
        </div>

        <div className="mt-12">
          <h2 className="mb-4 text-lg font-semibold">Questions</h2>
          <dl className="space-y-5">
            {s.faq.map((f) => (
              <div key={f.q}>
                <dt className="font-medium text-console-50">{f.q}</dt>
                <dd className="mt-1 text-console-400">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="mt-12 text-sm text-console-400">
          Not sure where you stand? <Link href="/#check" className="text-warn-400 underline underline-offset-4">Run the 20-second exposure check</Link>.
        </p>
      </section>
    </main>
  );
}
