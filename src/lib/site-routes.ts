/**
 * Every page route of the site (without trailing slash; '' is the homepage).
 * Used by the sitemap and by the markdown twins (/api/markdown/), which answer
 * 404 for any path not listed here or in the failures data.
 *
 * Add new pages here. tests/site-routes.test.mjs fails if a page.tsx exists
 * under src/app that is not listed.
 */

/** Pages listed in the sitemap */
export const SITEMAP_ROUTES = [
  '',
  '/threats',
  '/services',
  '/services/agent-security',
  '/services/agent-ready',
  '/services/company-brain',
  '/services/software-factory',
  '/services/autonomous-agents',
  '/failures',
  '/quiz',
  '/checklist',
  '/checklist/download',
  '/blog',
  '/blog/ai-chatbot-failures-2025-2026',
  '/blog/ai-sycophancy-agreement-bias',
  '/blog/chevrolet-ai-failure-breakdown',
  '/blog/how-to-test-ai-agents',
  '/blog/your-customers-already-send-agents',
  '/glossary',
  '/playbook',
  '/about',
  '/contact',
  '/docs',
  '/mcp',
  '/pricing',
  '/demo',
  '/how-it-works',
  '/privacy',
  '/terms',
] as const;

/** Real pages kept out of the sitemap on purpose */
export const UNLISTED_ROUTES = ['/quiz/thank-you'] as const;

export const PAGE_ROUTES: ReadonlySet<string> = new Set<string>([...SITEMAP_ROUTES, ...UNLISTED_ROUTES]);
