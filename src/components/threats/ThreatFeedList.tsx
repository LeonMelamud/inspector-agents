'use client';

import { useMemo, useState } from 'react';
import type { ThreatView } from '@/lib/threats/view';
import { ThreatCard } from '@/components/threats/ThreatCard';

export function ThreatFeedList({ items, categories }: { items: ThreatView[]; categories: Array<{ id: string; label: string }> }) {
  const [active, setActive] = useState<string>('all');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.category, (m.get(i.category) ?? 0) + 1);
    return m;
  }, [items]);
  const shown = active === 'all' ? items : items.filter((i) => i.category === active);
  const chips = [{ id: 'all', label: 'All', n: items.length }, ...categories.filter((c) => counts.get(c.id)).map((c) => ({ ...c, n: counts.get(c.id) ?? 0 }))];

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActive(c.id)}
            aria-pressed={active === c.id}
            className={`rounded-full border px-3 py-1 text-sm transition-colors ${
              active === c.id
                ? 'border-warn-500 bg-warn-500/10 text-warn-400'
                : 'border-console-700 text-console-200 hover:border-console-600'
            }`}
          >
            {c.label} <span className="font-mono text-xs text-console-400">{c.n}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((item) => (
          <ThreatCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
