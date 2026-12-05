import type { Service } from '@/lib/services';

const PATHS: Record<Service['icon'], string> = {
  shield: 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3zm-3 9l2 2 4-4',
  agent: 'M8 9h8a3 3 0 013 3v4a3 3 0 01-3 3H8a3 3 0 01-3-3v-4a3 3 0 013-3zm4-3v3m0-3a1 1 0 100-2 1 1 0 000 2zM9.5 13.5h.01m4.99 0h.01M2 13v2m20-2v2',
  brain: 'M9 4a3 3 0 00-3 3v.5A3 3 0 004 10.5V12a3 3 0 002 2.8V16a3 3 0 003 3h1V4H9zm6 0a3 3 0 013 3v.5a3 3 0 012 3V12a3 3 0 01-2 2.8V16a3 3 0 01-3 3h-1V4h1z',
  factory: 'M3 20V10l5 3V10l5 3V6h3l1-3h2l1 3v14H3zm4-3h2m3 0h2m3 0h1',
  loop: 'M4 12a8 8 0 0114-5.3L20 9m0-5v5h-5M20 12a8 8 0 01-14 5.3L4 15m0 5v-5h5',
};

export function ServiceIcon({ icon, className = 'h-6 w-6' }: { icon: Service['icon']; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[icon]} />
    </svg>
  );
}
