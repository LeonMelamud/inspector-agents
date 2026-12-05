# Home page section backgrounds: design (short)

Asked by Leon in chat, 2026-12-05: background images that change as you scroll, for a more professional look.
He picked "a different image behind each home page section" and "create it with Magnific".

## Design
- Four images made with Magnific (dark, abstract, no people, text or logos), one per section:
  hero = threat network, services = agent factory, proof = incident archive, final CTA = shield ring.
- Stored as 1920px WebP under `public/images/bg/` (each well under 300 KB; a unit test enforces it).
- `src/lib/home-backdrops.ts` maps section → image, opacity, object-position.
- `SectionBackdrop` (client) renders it with `next/image` behind the section, masked to fade at the top and
  bottom edges. Below-the-fold images fade and settle in when the section scrolls into view; the hero
  shows at once with `priority` (it is the LCP area). `motion-reduce` turns the transition off.

## Approaches considered
- **A (picked by Leon):** a different image per section, fading in on scroll.
- B: one hero image with parallax. Less change as you move down the page.
