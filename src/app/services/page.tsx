import type { Metadata } from 'next';
import Link from 'next/link';
import { SERVICES } from '@/lib/services';
import { ServiceIcon } from '@/components/home/ServiceIcon';
import { BookCallButton } from '@/components/BookCallButton';

export const metadata: Metadata = {
  title: 'Services: agent security, agent-ready products, company brain, agentic software factory, autonomous agents',
  description:
    'Consulting calls for teams putting AI agents into production: agent security and red-teaming, products your customers’ agents can use safely, company context and data, agentic software factories, and self-improving autonomous agents.',
  alternates: { canonical: 'https://inspectagents.com/services/' },
};

export default function ServicesPage() {
  return (
    <main className="min-h-screen bg-console-950 text-console-50">
      <section className="container mx-auto max-w-5xl px-4 py-14 md:py-20">
        <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-safe-400">Services</p>
        <h1 className="max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">One call. Your agent. The gaps that matter.</h1>
        <p className="mt-4 max-w-2xl text-lg text-console-200">
          Every engagement starts with a free 20-minute call about your agent. Pick the topic closest to your problem, or just book.
        </p>
        <div className="mt-8">
          <BookCallButton location="services-top" />
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {SERVICES.map((s) => (
            <Link key={s.slug} href={`/services/${s.slug}/`} className="group rounded-xl border border-console-700 bg-console-900 p-6 hover:border-safe-500/60">
              <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-safe-500/10 text-safe-400">
                <ServiceIcon icon={s.icon} />
              </span>
              <h2 className="text-xl font-semibold">{s.title}</h2>
              <p className="mt-2 text-console-400">{s.tldr}</p>
              <span className="mt-4 inline-block text-sm font-medium text-safe-400 group-hover:text-safe-300">Details →</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
