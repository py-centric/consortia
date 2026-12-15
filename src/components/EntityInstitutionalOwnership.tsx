import { ArrowUpRight, Landmark, Layers, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  getInstitutionalOwnershipProfile,
  type EtfConstituentInclusion,
} from '../utils/institutionalOwnership';

interface EntityInstitutionalOwnershipProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
  highlightFundsOnMap?: boolean;
  onToggleHighlightFundsOnMap?: () => void;
}

export function EntityInstitutionalOwnership({
  corporation,
  selectedEntity,
  onSelectEntity,
  highlightFundsOnMap = false,
  onToggleHighlightFundsOnMap,
}: EntityInstitutionalOwnershipProps) {
  const [sectionView, setSectionView] = useState<'all' | 'funds' | 'etfs'>('all');
  const [etfCategoryFilter, setEtfCategoryFilter] = useState<
    'all' | EtfConstituentInclusion['category']
  >('all');

  const profile = useMemo(
    () => getInstitutionalOwnershipProfile(corporation, selectedEntity),
    [corporation, selectedEntity]
  );

  const filteredEtfs = useMemo(() => {
    if (etfCategoryFilter === 'all') return profile.etfConstituents;
    return profile.etfConstituents.filter((e) => e.category === etfCategoryFilter);
  }, [etfCategoryFilter, profile.etfConstituents]);

  const maxStakePct = useMemo(
    () => Math.max(10, ...profile.fundStakes.map((s) => s.ownershipPct)),
    [profile.fundStakes]
  );

  const maxEtfWeight = useMemo(
    () => Math.max(5, ...profile.etfConstituents.map((e) => e.weightPct)),
    [profile.etfConstituents]
  );

  const etfCategoriesPresent = useMemo(() => {
    const cats = new Set(profile.etfConstituents.map((e) => e.category));
    return Array.from(cats);
  }, [profile.etfConstituents]);

  return (
    <section
      data-testid="inspector-institutional-ownership"
      aria-label="Institutional investment fund stakes and ETF constituents"
      className="m3-glass-card p-3.5 space-y-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
            <Landmark className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>Institutional Funds &amp; ETFs</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
            {profile.freeFloatLabel}
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono text-sm font-bold text-emerald-800 tabular-nums">
            {profile.totalInstitutionalOwnershipPct.toFixed(1)}%
          </div>
          <div className="text-[10px] text-slate-500">Inst. Owned</div>
        </div>
      </div>

      {/* Above-the-Fold Top ETF Constituents Snapshot Strip */}
      {profile.etfConstituents.length > 0 && (
        <div
          data-testid="etf-quick-summary-strip"
          className="rounded-xl bg-indigo-50/75 border border-indigo-200/70 px-2.5 py-2 space-y-1"
        >
          <div className="flex items-center justify-between text-[10px] font-semibold text-indigo-950">
            <span>Top ETF Constitution</span>
            <span className="font-mono text-indigo-700 tabular-nums">
              {profile.etfConstituents.length} major ETFs
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-800">
            {profile.etfConstituents.slice(0, 4).map((etf, idx) => (
              <span key={etf.ticker} className="inline-flex items-center gap-1 whitespace-nowrap">
                {idx > 0 && (
                  <span className="text-indigo-300" aria-hidden="true">
                    ·
                  </span>
                )}
                <strong className="text-indigo-900">{etf.ticker}</strong>
                <span>{etf.weightPct.toFixed(1)}%</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Look-Through Note for Subsidiaries & JVs */}
      {profile.lookThroughContext && (
        <div
          data-testid="institutional-lookthrough-banner"
          className="rounded-xl bg-emerald-50/75 border border-emerald-200/80 px-2.5 py-2 text-[11px] text-emerald-950 leading-snug"
        >
          <strong>Look-Through Exposure:</strong> {profile.lookThroughContext.parentName} owns{' '}
          <span className="font-mono font-semibold tabular-nums">
            {profile.lookThroughContext.effectiveParentStakePct}%
          </span>{' '}
          of {profile.lookThroughContext.entityName}; institutional fund &amp; ETF holdings below
          scale proportionally.
        </div>
      )}

      {/* Map Highlight Quick Sync + Funds / ETFs View Filter */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div
          role="group"
          aria-label="Filter institutional view"
          className="m3-glass-pill-group inline-flex items-center p-0.5 text-[10px]"
        >
          {(['all', 'funds', 'etfs'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              data-testid={`institutional-view-${mode}`}
              aria-pressed={sectionView === mode}
              onClick={() => setSectionView(mode)}
              className={`px-2 py-0.5 rounded-full font-semibold transition-all whitespace-nowrap cursor-pointer ${
                sectionView === mode
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {mode === 'all' ? 'All' : mode === 'funds' ? 'Funds' : 'ETFs'}
            </button>
          ))}
        </div>

        {onToggleHighlightFundsOnMap && (
          <button
            type="button"
            data-testid="inspector-toggle-fund-highlight-btn"
            aria-pressed={highlightFundsOnMap}
            onClick={onToggleHighlightFundsOnMap}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              highlightFundsOnMap
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {highlightFundsOnMap ? 'Map Highlighted' : 'Highlight Map'}
          </button>
        )}
      </div>

      {/* Major Investment Fund Ownership Stakes (BlackRock, Vanguard, Berkshire Hathaway, etc.) */}
      {(sectionView === 'all' || sectionView === 'funds') && (
      <div className="space-y-2 pt-2 border-t border-slate-200/70">
        <div className="flex items-center justify-between text-[11px]">
          <h3 className="font-semibold text-slate-800 inline-flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-emerald-700" aria-hidden="true" />
            <span>Major Investment Fund Stakes</span>
          </h3>
          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
            {profile.fundStakes.length} tracked
          </span>
        </div>

        <ul data-testid="institutional-fund-stakes-list" className="space-y-2">
          {profile.fundStakes.map((stake) => {
            const lookThroughPct = profile.lookThroughContext
              ? Number(
                  (
                    (stake.ownershipPct *
                      profile.lookThroughContext.effectiveParentStakePct) /
                    100
                  ).toFixed(2)
                )
              : null;
            const barWidth = Math.min(100, Math.max(8, (stake.ownershipPct / maxStakePct) * 100));

            return (
              <li
                key={stake.id}
                data-testid={`institutional-stake-${stake.fundKey}`}
                className={`rounded-xl p-2.5 border transition-colors space-y-1.5 ${
                  stake.isFlagshipFund
                    ? 'bg-gradient-to-br from-emerald-50/80 via-white/90 to-indigo-50/55 border-emerald-300/80'
                    : 'bg-white/75 border-white/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-950 truncate">
                        {stake.fundName}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                      <span
                        className={
                          stake.isFlagshipFund ? 'font-semibold text-emerald-800' : ''
                        }
                      >
                        {stake.isFlagshipFund ? 'Flagship Fund' : stake.tierLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stake.filingSource}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-emerald-800 tabular-nums">
                      {stake.ownershipPct.toFixed(1)}%
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {stake.estimatedValueLabel}
                    </div>
                  </div>
                </div>

                {/* Proportional Stake Bar */}
                <div className="h-1.5 w-full rounded-full bg-slate-200/75 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      stake.isFlagshipFund
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-500'
                        : 'bg-indigo-500/80'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-600">
                  <span className="truncate">
                    {lookThroughPct !== null
                      ? `Look-through in ${selectedEntity.name}: ${lookThroughPct}%`
                      : stake.votingPct !== undefined
                        ? `Voting share: ${stake.votingPct.toFixed(1)}%`
                        : stake.stewardshipNote}
                  </span>

                  {stake.linkedEntityId && (
                    <button
                      type="button"
                      data-testid={`inspect-fund-node-${stake.fundKey}`}
                      onClick={() => onSelectEntity(stake.linkedEntityId!)}
                      className="inline-flex items-center gap-0.5 font-semibold text-indigo-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>On Map</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      )}

      {/* Top ETF & Index Fund Constitution */}
      {(sectionView === 'all' || sectionView === 'etfs') && (
      <div className="space-y-2 pt-2.5 border-t border-slate-200/70">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold text-slate-800 inline-flex items-center gap-1">
            <Layers className="w-3 h-3 text-indigo-700" aria-hidden="true" />
            <span>Top ETF &amp; Index Fund Constituents</span>
          </h3>
          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
            {profile.etfConstituents.length} ETFs
          </span>
        </div>

        {etfCategoriesPresent.length > 1 && (
          <div
            role="group"
            aria-label="Filter ETF constituents by category"
            className="flex flex-wrap gap-1"
          >
            <button
              type="button"
              onClick={() => setEtfCategoryFilter('all')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                etfCategoryFilter === 'all'
                  ? 'bg-indigo-700 text-white'
                  : 'bg-white/75 text-slate-600 hover:text-slate-950 border border-slate-200/80'
              }`}
            >
              All
            </button>
            {etfCategoriesPresent.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setEtfCategoryFilter(cat)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-colors cursor-pointer ${
                  etfCategoryFilter === cat
                    ? 'bg-indigo-700 text-white'
                    : 'bg-white/75 text-slate-600 hover:text-slate-950 border border-slate-200/80'
                }`}
              >
                {cat === 'Core Broad Market'
                  ? 'Broad Index'
                  : cat === 'Sector & Thematic'
                    ? 'Sector'
                    : 'Regional'}
              </button>
            ))}
          </div>
        )}

        {profile.etfConstituents.length === 0 ? (
          <div
            data-testid="etf-private-company-note"
            className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-2.5 text-[11px] text-slate-600 leading-relaxed"
          >
            {profile.privateMarketNote ??
              'Privately held entity - not a direct constituent of public index ETFs.'}
          </div>
        ) : (
          <ul data-testid="etf-constituents-list" className="divide-y divide-slate-200/60 bg-white/70 border border-white/90 rounded-xl overflow-hidden">
            {filteredEtfs.map((etf) => {
              const weightBar = Math.min(
                100,
                Math.max(6, (etf.weightPct / maxEtfWeight) * 100)
              );
              return (
                <li
                  key={etf.ticker}
                  data-testid={`etf-constituent-${etf.ticker}`}
                  className="px-2.5 py-2 space-y-1 hover:bg-white/90 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-indigo-900 tabular-nums">
                          {etf.ticker}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-900 truncate">
                          {etf.fundName}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {etf.issuer} · {etf.indexTracked}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-bold text-indigo-800 tabular-nums">
                        {etf.weightPct.toFixed(1)}%
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {etf.fundAum}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1 rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500"
                        style={{ width: `${weightBar}%` }}
                      />
                    </div>
                    {etf.rankLabel && (
                      <span className="text-[10px] font-medium text-slate-500 whitespace-nowrap shrink-0">
                        {etf.rankLabel}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      )}
    </section>
  );
}
