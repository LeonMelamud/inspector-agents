/**
 * The feeds the threat pipeline reads. Each URL was checked with `node scripts/check-feeds.mjs`
 * on 2026-12-04 (HTTP 200, parses, items newer than two months unless noted).
 *
 * kind: 'focused' = AI security research or AI incident trackers (title + summary may match);
 *       'broad'   = general security or tech news (both terms must be in the title).
 */
import type { SourceKind } from '@/lib/threats/relevance';

export interface FeedSource {
  id: string;
  name: string;
  url: string;
  kind: SourceKind;
}

export const FEED_SOURCES: FeedSource[] = [
  // AI security research and incident trackers
  { id: 'simonw-pi', name: 'Simon Willison: prompt injection', url: 'https://simonwillison.net/tags/prompt-injection.atom', kind: 'focused' },
  { id: 'simonw-sec', name: 'Simon Willison: security', url: 'https://simonwillison.net/tags/security.atom', kind: 'focused' },
  { id: 'embracethered', name: 'Embrace The Red', url: 'https://embracethered.com/blog/index.xml', kind: 'focused' },
  { id: 'aiid', name: 'AI Incident Database', url: 'https://incidentdatabase.ai/rss.xml', kind: 'broad' },
  { id: 'owasp-genai', name: 'OWASP GenAI Security Project', url: 'https://genai.owasp.org/feed/', kind: 'focused' },
  { id: 'cloudflare-ai', name: 'Cloudflare: AI', url: 'https://blog.cloudflare.com/tag/ai/rss/', kind: 'broad' },
  // Security research teams
  { id: 'trailofbits', name: 'Trail of Bits', url: 'https://blog.trailofbits.com/feed/', kind: 'broad' },
  { id: 'snyk', name: 'Snyk', url: 'https://snyk.io/blog/feed/', kind: 'broad' },
  { id: 'googlesec', name: 'Google Security Blog', url: 'https://security.googleblog.com/feeds/posts/default', kind: 'broad' },
  { id: 'wiz', name: 'Wiz', url: 'https://www.wiz.io/feed/rss.xml', kind: 'broad' },
  { id: 'unit42', name: 'Unit 42', url: 'https://unit42.paloaltonetworks.com/feed/', kind: 'broad' },
  { id: 'checkpoint', name: 'Check Point Research', url: 'https://research.checkpoint.com/feed/', kind: 'broad' },
  { id: 'talos', name: 'Cisco Talos', url: 'https://blog.talosintelligence.com/rss/', kind: 'broad' },
  { id: 'socket', name: 'Socket', url: 'https://socket.dev/api/blog/feed.atom', kind: 'broad' },
  { id: 'jfrog', name: 'JFrog', url: 'https://jfrog.com/blog/feed/', kind: 'broad' },
  { id: 'malwarebytes', name: 'Malwarebytes', url: 'https://www.malwarebytes.com/blog/feed/index.xml', kind: 'broad' },
  { id: 'ncsc', name: 'UK NCSC', url: 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml', kind: 'broad' },
  // Security news desks
  { id: 'thehackernews', name: 'The Hacker News', url: 'https://feeds.feedburner.com/TheHackersNews', kind: 'broad' },
  { id: 'bleeping', name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', kind: 'broad' },
  { id: 'darkreading', name: 'Dark Reading', url: 'https://www.darkreading.com/rss.xml', kind: 'broad' },
  { id: 'securityweek', name: 'SecurityWeek', url: 'https://www.securityweek.com/feed/', kind: 'broad' },
  { id: 'register', name: 'The Register: Security', url: 'https://www.theregister.com/security/headlines.atom', kind: 'broad' },
  { id: 'krebs', name: 'Krebs on Security', url: 'https://krebsonsecurity.com/feed/', kind: 'broad' },
  { id: 'therecord', name: 'The Record', url: 'https://therecord.media/feed', kind: 'broad' },
  { id: 'wired', name: 'Wired: Security', url: 'https://www.wired.com/feed/category/security/latest/rss', kind: 'broad' },
  { id: 'ars', name: 'Ars Technica: Security', url: 'https://arstechnica.com/security/feed/', kind: 'broad' },
  { id: 'cyberscoop', name: 'CyberScoop', url: 'https://cyberscoop.com/feed/', kind: 'broad' },
  { id: 'helpnet', name: 'Help Net Security', url: 'https://www.helpnetsecurity.com/feed/', kind: 'broad' },
  { id: 'schneier', name: 'Schneier on Security', url: 'https://www.schneier.com/feed/atom/', kind: 'broad' },
  { id: '404media', name: '404 Media', url: 'https://www.404media.co/rss/', kind: 'broad' },
  { id: 'techcrunch', name: 'TechCrunch: Security', url: 'https://techcrunch.com/category/security/feed/', kind: 'broad' },
  { id: 'infosecmag', name: 'Infosecurity Magazine', url: 'https://www.infosecurity-magazine.com/rss/news/', kind: 'broad' },
  { id: 'csoonline', name: 'CSO Online', url: 'https://www.csoonline.com/feed/', kind: 'broad' },
  // AI and policy desks
  { id: 'verge-ai', name: 'The Verge: AI', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', kind: 'broad' },
  { id: 'mittr-ai', name: 'MIT Technology Review: AI', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed', kind: 'broad' },
  { id: 'guardian-ai', name: 'The Guardian: AI', url: 'https://www.theguardian.com/technology/artificialintelligenceai/rss', kind: 'broad' },
  { id: 'eff', name: 'EFF Deeplinks', url: 'https://www.eff.org/rss/updates.xml', kind: 'broad' },
];
