import { useMemo } from 'react';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import type { Corporation } from '../types/corporate';
import { getEnrichedCorporationWithNestedStructure } from '../utils/nestedStructure';

export interface ConsortiaOwnershipSummary {
  corporation: Corporation;
  entityCount: number;
  edgeCount: number;
  interlockCount: number;
  jurisdictionCount: number;
}

/**
 * Resolves a corporation record by ticker, short name, or ID for Sentient Wealth integration.
 */
export function resolveConsortiaCorporation(
  query: string
): ConsortiaOwnershipSummary {
  const norm = query.trim().toLowerCase();
  const base =
    INITIAL_CORPORATIONS.find(
      (c) =>
        c.id.toLowerCase() === norm ||
        c.ticker.toLowerCase() === norm ||
        c.shortName.toLowerCase().includes(norm) ||
        c.name.toLowerCase().includes(norm)
    ) ?? INITIAL_CORPORATIONS[0];
  const enriched = getEnrichedCorporationWithNestedStructure(base);
  const interlockCount = enriched.entities.filter((e) => Boolean(e.interlockKey)).length;
  const jurisdictions = new Set(enriched.entities.map((e) => e.jurisdiction));
  return {
    corporation: enriched,
    entityCount: enriched.entities.length,
    edgeCount: enriched.edges.length,
    interlockCount,
    jurisdictionCount: jurisdictions.size,
  };
}

export interface ConsortiaOwnershipPanelProps {
  tickerOrName?: string;
}

/**
 * Standalone embeddable corporate ownership & governance summary widget for Wave 2 platforms.
 */
export function ConsortiaOwnershipPanel({
  tickerOrName = 'Alphabet',
}: ConsortiaOwnershipPanelProps) {
  const summary = useMemo(
    () => resolveConsortiaCorporation(tickerOrName),
    [tickerOrName]
  );
  const { corporation } = summary;
  const subsidiaries = corporation.entities.filter((e) => e.type === 'subsidiary');

  return (
    <section
      data-testid="consortia-embed-panel"
      className="rounded-2xl border border-indigo-200/70 bg-white/85 p-4 space-y-3 text-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono text-indigo-700">{corporation.ticker}</p>
          <h3 className="text-base font-bold">{corporation.name}</h3>
        </div>
        <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
          {summary.entityCount} Entities | {summary.interlockCount} Interlocks
        </span>
      </div>
      <p className="text-xs text-slate-600">{corporation.description}</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {subsidiaries.slice(0, 8).map((sub) => (
          <div
            key={sub.id}
            className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-2.5 py-2"
          >
            <div className="font-semibold truncate">{sub.name}</div>
            <div className="text-[11px] text-slate-500">
              {sub.ownershipPct !== undefined ? `${sub.ownershipPct}%` : sub.jurisdiction}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
