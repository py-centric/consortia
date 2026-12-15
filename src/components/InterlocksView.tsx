import { ArrowRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Corporation, InterlockGroup } from '../types/corporate';
import { computeGlobalInterlocks } from '../utils/graphQueries';

interface InterlocksViewProps {
  corporations: Corporation[];
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

const CATEGORY_LABELS: Record<InterlockGroup['category'], string> = {
  institutional: 'Institutional Cross-Ownership',
  governance: 'Board Governance Network',
  consortium: 'Vertical Keiretsu & Consortium',
};

export function InterlocksView({ corporations, onJumpToEntity }: InterlocksViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | InterlockGroup['category']>('all');

  const interlocks = useMemo(() => computeGlobalInterlocks(corporations), [corporations]);

  const visibleGroups = useMemo(() => {
    if (categoryFilter === 'all') return interlocks;
    return interlocks.filter((g) => g.category === categoryFilter);
  }, [interlocks, categoryFilter]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
              Cross-Corporation Interlocks &amp; Common Ownership
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
              Institutional asset managers, independent governance benches, and reciprocal
              consortium holdings spanning multiple global corporations in the atlas.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter interlocks by category"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md"
          >
            {(
              [
                { id: 'all', label: 'All Links' },
                { id: 'institutional', label: 'Institutional' },
                { id: 'governance', label: 'Governance' },
                { id: 'consortium', label: 'Consortium' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === tab.id
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleGroups.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-600">
            No interlock networks match this category.
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {visibleGroups.map((group) => (
              <section
                key={group.key}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-blue-700">
                      {CATEGORY_LABELS[group.category]}
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-slate-950">
                      {group.label}
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {group.appearances.length} linked holdings
                  </span>
                </div>

                <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 text-sm text-slate-600">
                  {group.description}
                </div>

                <ul className="divide-y divide-slate-100">
                  {group.appearances.map((item) => (
                    <li
                      key={`${group.key}-${item.corporationId}-${item.entityId}`}
                      className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.corporationName}
                          </span>
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {item.ticker}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          <span>{item.entityName}</span>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span>{item.roleOrSector}</span>
                          {item.ownershipPct !== undefined && (
                            <>
                              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono font-medium text-slate-800 tabular-nums">
                                {item.ownershipPct}% stake
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onJumpToEntity(item.corporationId, item.entityId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Inspect in Map</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
