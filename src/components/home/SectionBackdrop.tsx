'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { Backdrop } from '@/lib/home-backdrops';

/**
 * A decorative image behind a home page section. It fades and settles in when the section scrolls
 * into view, so the background changes as the visitor moves down the page. The hero passes `eager`:
 * it is on screen at load, so it shows at once and loads first.
 */
export function SectionBackdrop({ backdrop, eager = false }: { backdrop: Backdrop; eager?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(eager);

  useEffect(() => {
    if (eager || !ref.current) return;
    const node = ref.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -15% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [eager]);

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]"
      aria-hidden="true"
    >
      <Image
        src={backdrop.src}
        alt=""
        fill
        sizes="100vw"
        priority={eager}
        className={`object-cover transition-[opacity,transform] duration-[1400ms] ease-out motion-reduce:transition-none ${
          shown ? 'scale-100' : 'scale-105'
        }`}
        style={{ opacity: shown ? backdrop.opacity : 0, objectPosition: backdrop.position }}
      />
      {/* The mask fades the image into the section colour at the top and bottom; this keeps text readable. */}
      <div className="absolute inset-0 bg-console-950/25" />
    </div>
  );
}
