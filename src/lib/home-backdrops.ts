/**
 * Background images behind the home page sections, made with Magnific for InspectAgents.
 * Decorative only: they carry no information, so screen readers skip them.
 */
export interface Backdrop {
  src: string;
  /** Opacity of the image itself; the backdrop also darkens it slightly so text stays readable. */
  opacity: number;
  /** CSS object-position, so the busy part of the image sits away from the text. */
  position: string;
}

export const HOME_BACKDROPS = {
  hero: { src: '/images/bg/threat-network.webp', opacity: 0.6, position: 'center top' },
  services: { src: '/images/bg/agent-factory.webp', opacity: 0.8, position: 'right center' },
  proof: { src: '/images/bg/incident-archive.webp', opacity: 0.85, position: 'left center' },
  cta: { src: '/images/bg/shield-ring.webp', opacity: 0.55, position: 'center' },
} satisfies Record<string, Backdrop>;
