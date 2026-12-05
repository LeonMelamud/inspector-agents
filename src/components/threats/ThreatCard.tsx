import type { ThreatView } from '@/lib/threats/view';
import { timeAgo } from '@/lib/threats/view';

const SEVERITY_STYLE: Record<ThreatView['severity'], { dot: string; label: string }> = {
  high: { dot: 'bg-signal-500', label: 'High' },
  medium: { dot: 'bg-warn-500', label: 'Medium' },
  low: { dot: 'bg-console-400', label: 'Low' },
};

export function ThreatCard({ item, compact = false }: { item: ThreatView; compact?: boolean }) {
  const sev = SEVERITY_STYLE[item.severity];
  return (
    <article className="group rounded-lg border border-console-700 bg-console-900/80 p-4 transition-colors hover:border-console-600">
      <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-console-400">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-console-800 px-1.5 py-0.5 text-console-200">
          <span className={`h-1.5 w-1.5 rounded-full ${sev.dot}`} aria-hidden="true" />
          {sev.label}
        </span>
        <span>{item.categoryLabel}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={item.publishedAt}>{timeAgo(item.publishedAt)}</time>
      </div>
      <h3 className={`${compact ? 'text-sm' : 'text-base'} font-semibold leading-snug text-console-50`}>
        <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-warn-400 focus-visible:text-warn-400">
          {item.title}
        </a>
      </h3>
      {!compact && item.summary && <p className="mt-1.5 line-clamp-2 text-sm text-console-400">{item.summary}</p>}
      <p className="mt-2 text-xs text-console-400">{item.source}</p>
    </article>
  );
}
