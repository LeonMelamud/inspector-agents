'use client';

import { track } from '@vercel/analytics';
import { BOOKING_LABEL, getBookingUrl } from '@/lib/booking';

/** The one primary action of the site. Opens the booking page (or the call-request form). */
export function BookCallButton({
  location,
  label = BOOKING_LABEL,
  className = '',
  size = 'lg',
}: {
  location: string;
  label?: string;
  className?: string;
  size?: 'md' | 'lg';
}) {
  const href = getBookingUrl();
  const external = href.startsWith('http');
  const sizing = size === 'lg' ? 'px-6 py-3.5 text-base' : 'px-4 py-2.5 text-sm';
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      onClick={() => track('book_call_click', { location })}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-safe-500 font-semibold text-console-950 shadow-[0_0_0_1px_rgba(45,212,191,0.4),0_8px_30px_-8px_rgba(20,184,166,0.6)] transition-colors hover:bg-safe-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-safe-300 ${sizing} ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor">
        <path d="M6 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm10 7H4v7h12V9Z" />
      </svg>
      {label}
    </a>
  );
}
