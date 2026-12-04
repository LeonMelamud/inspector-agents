'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { track } from '@vercel/analytics';
import { getBookingUrl } from '@/lib/booking';

const NAV_LINKS = [
  { href: '/threats', label: 'Live Threats' },
  { href: '/services', label: 'Services' },
  { href: '/failures', label: 'Failures Database' },
  { href: '/checklist', label: 'Checklist' },
  { href: '/blog', label: 'Blog' },
  { href: '/docs', label: 'API Docs' },
  { href: '/about', label: 'About' },
  // The public repo (AGENTS.md at its root): linked first in the page so agents find it
  { href: 'https://github.com/LeonMelamud/inspector-agents', label: 'GitHub' },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  // On the contact form the nav CTA would compete with the form itself.
  const showCta = !pathname?.startsWith('/contact');
  const bookingUrl = getBookingUrl();
  const bookingExternal = bookingUrl.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Top bar */}
      <div className="bg-primary-900 text-white">
        <nav className="container mx-auto flex h-16 items-center justify-between px-4 lg:px-8">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-3 text-white"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-accent-500 text-primary-900 text-sm font-bold">
              IA
            </span>
            <span className="font-display text-xl font-bold tracking-tight">
              InspectAgents
            </span>
          </Link>

          {/* Desktop nav */}
          <ul className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map(({ href, label }) => {
              const isActive = pathname === href || pathname?.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    {...(href.startsWith('http') ? { rel: 'noopener noreferrer' } : {})}
                    className={`px-3 py-2 rounded text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-accent-400 bg-primary-800'
                        : 'text-primary-100 hover:text-white hover:bg-primary-800'
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
            {showCta && <li className="ml-3">
              <a
                href={bookingUrl}
                {...bookingExternal}
                onClick={() => track('book_call_click', { location: 'navbar' })}
                className="inline-flex items-center gap-1 rounded-full bg-safe-500 px-5 py-2 text-sm font-bold text-console-950 hover:bg-safe-400 transition-colors"
              >
                Book a call
              </a>
            </li>}
          </ul>

          {/* Mobile hamburger */}
          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center rounded-sm p-2 text-primary-200 hover:bg-primary-800 hover:text-white transition-colors"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </nav>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="lg:hidden bg-primary-900 border-t border-primary-700">
          <ul className="space-y-1 px-4 py-3">
            {NAV_LINKS.map(({ href, label }) => {
              const isActive = pathname === href || pathname?.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    {...(href.startsWith('http') ? { rel: 'noopener noreferrer' } : {})}
                    onClick={() => setMobileOpen(false)}
                    className={`block rounded px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-accent-400 bg-primary-800'
                        : 'text-primary-100 hover:text-white hover:bg-primary-800'
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
            {showCta && <li className="pt-2">
              <a
                href={bookingUrl}
                {...bookingExternal}
                onClick={() => {
                  track('book_call_click', { location: 'navbar-mobile' });
                  setMobileOpen(false);
                }}
                className="block w-full rounded-sm bg-safe-500 px-4 py-2.5 text-center text-sm font-bold text-console-950 hover:bg-safe-400 transition-colors"
              >
                Book a call
              </a>
            </li>}
          </ul>
        </div>
      )}
    </header>
  );
}
