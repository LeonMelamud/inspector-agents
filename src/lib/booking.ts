/**
 * Where "Book a call" goes. NEXT_PUBLIC_BOOKING_URL is the owner's calendar booking page (any
 * tool); until it is set, the contact form preset to a call request stands in.
 */
export const BOOKING_FALLBACK = '/contact/?topic=call';
export const SITE_ORIGIN = 'https://inspectagents.com';

export function getBookingUrl(): string {
  const url = process.env.NEXT_PUBLIC_BOOKING_URL?.trim();
  if (url && /^https:\/\/[^\s]+$/i.test(url)) return url;
  return BOOKING_FALLBACK;
}

/** The booking URL with an origin, for emails and agent responses. */
export function getAbsoluteBookingUrl(): string {
  const url = getBookingUrl();
  return url.startsWith('/') ? `${SITE_ORIGIN}${url}` : url;
}

export const BOOKING_LABEL = 'Book a free 20-min agent-security call';
