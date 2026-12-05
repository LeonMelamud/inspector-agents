import dynamic from 'next/dynamic';
import type { Metadata } from 'next';
import Link from 'next/link';
import { HomePageClient } from '@/components/HomePageClient';
import { HomeStructuredData } from '@/components/HomeStructuredData';
import { ExposureCheck } from '@/components/exposure/ExposureCheck';
import { LiveStrip } from '@/components/home/LiveStrip';
import { ServiceTiles } from '@/components/home/ServiceTiles';
import { ProofCards } from '@/components/home/ProofCards';
import { BookCallButton } from '@/components/BookCallButton';
import { SectionBackdrop } from '@/components/home/SectionBackdrop';
import { HOME_BACKDROPS } from '@/lib/home-backdrops';
import { INCIDENT_POOL } from '@/lib/exposure-data';

const Footer = dynamic(() => import('@/components/sections/Footer').then((m) => ({ default: m.Footer })));

// The live strip reads the threat feed: rebuilt at most every 10 minutes and after each feed run.
export const revalidate = 600;

const TITLE = 'Is your AI agent the next headline? Free Agent Exposure Check';
const DESCRIPTION =
  'Five questions, twenty seconds: see how exposed your AI agent is to prompt injection, data leaks and rogue actions, matched to real incidents. Then book a free 20-minute agent-security call.';

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | InspectAgents` },
  description: DESCRIPTION,
  alternates: { canonical: 'https://inspectagents.com/' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    url: 'https://inspectagents.com',
    images: [{ url: 'https://inspectagents.com/images/og-image.png', width: 1200, height: 630, alt: 'InspectAgents' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['https://inspectagents.com/images/og-image.png'],
    creator: '@inspectagents',
  },
};

export default function Home() {
  return (
    <HomePageClient>
      <main className="min-h-screen bg-console-950 text-console-50">
        {/* 1. Hero: the Exposure Check starts right here */}
        <section className="relative overflow-hidden">
          <SectionBackdrop backdrop={HOME_BACKDROPS.hero} eager />
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(255,77,79,0.16),transparent_55%),radial-gradient(ellipse_at_90%_100%,rgba(20,184,166,0.10),transparent_50%)]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:44px_44px]"
            aria-hidden="true"
          />
          <div className="relative container mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:py-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-signal-500/40 bg-signal-500/10 px-3 py-1 font-mono text-xs uppercase tracking-[0.16em] text-signal-400">
                <span className="h-1.5 w-1.5 rounded-full bg-signal-500 animate-pulse-dot" aria-hidden="true" />
                AI agents are being hacked right now
              </p>
              <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-balance md:text-6xl">
                Your AI agent is the next headline.{' '}
                <span className="text-warn-400">Find out how exposed it is.</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg text-console-200">
                Five taps. Twenty seconds. A result on screen, matched to real incidents. No email.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-console-400">
                <span>✓ prompt injection</span>
                <span>✓ data leaks</span>
                <span>✓ rogue actions</span>
                <span>✓ self-changing agents</span>
              </div>
            </div>
            <div id="check" className="scroll-mt-24">
              <ExposureCheck pool={INCIDENT_POOL} location="home" />
            </div>
          </div>
        </section>

        {/* 2. Live strip */}
        <LiveStrip />

        {/* 3. We handle this */}
        <ServiceTiles />

        {/* 4. Proof */}
        <ProofCards />

        {/* 5. One booking CTA */}
        <section className="relative overflow-hidden bg-console-950 py-20">
          <SectionBackdrop backdrop={HOME_BACKDROPS.cta} />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(20,184,166,0.14),transparent_60%)]" aria-hidden="true" />
          <div className="relative container mx-auto max-w-3xl px-4 text-center">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl">Bring your agent. Leave with the gaps.</h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-console-200">
              A free 20-minute call about your agent: what it can touch, who can steer it, and what to fix first.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3">
              <BookCallButton location="home-final" />
              <Link href="/threats/" className="text-sm text-console-400 hover:text-console-50">
                Not yet? Watch the live threat feed →
              </Link>
            </div>
          </div>
        </section>

        <Footer />
        <HomeStructuredData />
      </main>
    </HomePageClient>
  );
}
