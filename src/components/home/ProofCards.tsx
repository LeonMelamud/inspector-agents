import Image from 'next/image';
import Link from 'next/link';
import { failures } from '@/app/failures/data';
import { toCandidate } from '@/lib/exposure-data';
import { INCIDENT_COUNT } from '@/lib/site-stats';
import { SectionBackdrop } from '@/components/home/SectionBackdrop';
import { HOME_BACKDROPS } from '@/lib/home-backdrops';

const FAMOUS = ['chevrolet-car-sale', 'replit-agent-deletes-prod-db', 'postmark-mcp-email-exfiltration'];

export function ProofCards() {
  const cards = FAMOUS.map((id) => failures.find((f) => f.id === id)).filter((f) => f !== undefined).map(toCandidate);
  return (
    <section aria-labelledby="proof" className="relative overflow-hidden bg-console-900 py-16 md:py-20">
      <SectionBackdrop backdrop={HOME_BACKDROPS.proof} />
      <div className="relative container mx-auto max-w-6xl px-4">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-signal-400">The record</p>
            <h2 id="proof" className="text-3xl font-bold tracking-tight text-console-50 md:text-4xl">
              {INCIDENT_COUNT} documented AI failures. Every one sourced.
            </h2>
          </div>
          <Link href="/failures/" className="shrink-0 text-sm font-medium text-warn-400 hover:text-warn-500">
            Browse the database →
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {cards.map((c) => (
            <Link key={c.id} href={`/failures/${c.id}/`} className="group rounded-xl border border-console-700 bg-console-950 p-5 hover:border-console-600">
              <span className="font-mono text-[11px] uppercase tracking-wider text-console-400">
                {c.company} · {c.year} · {c.severity}
              </span>
              <p className="mt-2 line-clamp-4 text-console-200 group-hover:text-console-50">{c.tldr}</p>
            </Link>
          ))}
        </div>

        <div className="mt-10 flex items-center gap-4 rounded-xl border border-console-700 bg-console-950 p-5">
          <Image
            src="/images/linkedin_profile.jpeg"
            alt="Leon Melamud"
            width={56}
            height={56}
            className="h-14 w-14 rounded-full object-cover"
          />
          <p className="text-console-200">
            <span className="font-semibold text-console-50">Built by Leon Melamud</span>, GenAI lead and AWS expert who has built
            AI products for finance and cybersecurity enterprises.{' '}
            <Link href="/about/" className="text-safe-400 hover:text-safe-300">About →</Link>
          </p>
        </div>
      </div>
    </section>
  );
}
