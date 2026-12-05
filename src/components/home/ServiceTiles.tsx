import Link from 'next/link';
import { SERVICES } from '@/lib/services';
import { ServiceIcon } from '@/components/home/ServiceIcon';
import { SectionBackdrop } from '@/components/home/SectionBackdrop';
import { HOME_BACKDROPS } from '@/lib/home-backdrops';

const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const moves = COUNT_WORDS[SERVICES.length] ?? String(SERVICES.length);

export function ServiceTiles() {
  return (
    <section aria-labelledby="we-handle" className="relative overflow-hidden bg-console-950 py-16 md:py-20">
      <SectionBackdrop backdrop={HOME_BACKDROPS.services} />
      <div className="relative container mx-auto max-w-6xl px-4">
        <p className="mb-2 font-mono text-xs uppercase tracking-[0.2em] text-safe-400">We handle this</p>
        <h2 id="we-handle" className="mb-8 max-w-2xl text-3xl font-bold tracking-tight text-console-50 md:text-4xl">
          From exposed to handled, in {moves} moves.
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {SERVICES.map((s) => (
            <Link
              key={s.slug}
              href={`/services/${s.slug}/`}
              className="group flex flex-col rounded-xl border border-console-700 bg-console-900 p-5 transition-colors hover:border-safe-500/60"
            >
              <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-safe-500/10 text-safe-400">
                <ServiceIcon icon={s.icon} />
              </span>
              <h3 className="mb-1.5 font-semibold leading-snug text-console-50">{s.title}</h3>
              <p className="mb-4 text-sm text-console-400">{s.oneLiner}</p>
              <span className="mt-auto text-sm font-medium text-safe-400 group-hover:text-safe-300">What the call covers →</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
