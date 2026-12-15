import { ArrowUpRight, Landmark } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import { buildPoliticalViewsProfile } from '../utils/politicalViewsMapping';

interface PoliticalAlignmentModuleProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

export function PoliticalAlignmentModule({
  corporation,
  onInspectEntityOnMap,
}: PoliticalAlignmentModuleProps) {
  const [showAllEntities, setShowAllEntities] = useState<boolean>(false);

  const profile = useMemo(
    () => buildPoliticalViewsProfile(corporation),
    [corporation]
  );

  useEffect(() => {
    setShowAllEntities(false);
  }, [corporation.id]);

  const visibleRows = useMemo(() => {
    if (showAllEntities) return profile.entityRows;
    const available = profile.entityRows.filter((r) => r.hasAvailableData);
    return available.length > 0 ? available : profile.entityRows;
  }, [profile.entityRows, showAllEntities]);

  const { record } = profile;
  const demPct = record.democraticOrProgressivePct ?? 50;
  const repPct = record.republicanOrConservativePct ?? 50;
  const spectrumMarkerX =
    record.spectrumScore !== null
      ? Math.max(4, Math.min(96, 50 + record.spectrumScore * 0.46))
      : null;

  return (
    <section
      data-testid="political-alignment-module"
      aria-labelledby="political-alignment-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header & Coverage Toggle */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="political-alignment-heading"
              className="font-display text-sm font-semibold text-slate-950"
            >
              Political Views &amp; Public Policy Alignment Mapping
            </h2>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{record.coverageLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {profile.availableEntityCount} of {profile.entityRows.length} entities with public disclosures
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter entity political disclosure rows"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
        >
          <button
            type="button"
            data-testid="political-filter-available"
            aria-pressed={!showAllEntities}
            onClick={() => setShowAllEntities(false)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !showAllEntities
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Available Data ({profile.availableEntityCount})
          </button>
          <button
            type="button"
            data-testid="political-filter-all"
            aria-pressed={showAllEntities}
            onClick={() => setShowAllEntities(true)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showAllEntities
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            All Entities ({profile.entityRows.length})
          </button>
        </div>
      </div>

      {/* Top Split: Partisan PAC / Orientation Spectrum vs. Legislative Policy Priorities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
        {/* Left: Partisan Contribution Split or Non-Partisan Coverage Explanation */}
        <div className="lg:col-span-6 p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-slate-500">
                Corporate Political Posture
              </div>
              <div
                data-testid="political-orientation-label"
                className="mt-0.5 font-display text-sm font-semibold text-slate-950"
              >
                {record.orientationLabel}
              </div>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {record.filingCycleLabel}
            </span>
          </div>

          {record.hasPartisanSplitData ? (
            <div data-testid="political-pac-split-panel" className="space-y-3">
              {/* FEC / PAC Split Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-blue-700 font-semibold">
                    Dem / Center-Left {demPct}%
                  </span>
                  <span className="text-red-700 font-semibold">
                    {repPct}% Rep / Center-Right
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  aria-label={`Partisan contribution split: ${demPct}% Democratic/Center-Left, ${repPct}% Republican/Center-Right`}
                  className="w-full h-3 rounded-xs overflow-hidden block"
                >
                  <rect x="0" y="0" width={demPct} height="10" fill="#2563EB" />
                  <rect
                    x={demPct}
                    y="0"
                    width={100 - demPct}
                    height="10"
                    fill="#DC2626"
                  />
                  <line
                    x1="50"
                    y1="0"
                    x2="50"
                    y2="10"
                    stroke="#FFFFFF"
                    strokeWidth="0.8"
                  />
                </svg>
              </div>

              {/* Spectrum Position Indicator */}
              {spectrumMarkerX !== null && (
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Progressive (-100)</span>
                    <span>Bipartisan Parity (0)</span>
                    <span>Market-Conservative (+100)</span>
                  </div>
                  <svg
                    viewBox="0 0 100 14"
                    aria-hidden="true"
                    className="w-full h-3.5 block"
                  >
                    <rect
                      x="0"
                      y="5"
                      width="100"
                      height="4"
                      rx="2"
                      fill="#E2E8F0"
                    />
                    <line
                      x1="50"
                      y1="2"
                      x2="50"
                      y2="12"
                      stroke="#94A3B8"
                      strokeWidth="0.8"
                    />
                    <circle
                      cx={spectrumMarkerX}
                      cy="7"
                      r="4.5"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="political-no-pac-notice"
              className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs"
            >
              <div className="font-semibold text-slate-900">
                Partisan PAC Split Not Applicable / Not Recorded in Public Filings
              </div>
              <p className="text-slate-600 leading-relaxed">
                {record.methodologyNote}
              </p>
            </div>
          )}

          <dl className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-500">Primary Disclosure Registry</dt>
              <dd className="mt-0.5 font-medium text-slate-800">
                {record.registrySource}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Disclosed Lobbying / Policy Spend</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {record.annualLobbyingSpend}
              </dd>
            </div>
          </dl>
        </div>

        {/* Right: Documented Legislative & Regulatory Priorities */}
        <div className="lg:col-span-6 p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              Documented Legislative &amp; Regulatory Priorities
            </h3>
            <ol className="mt-2.5 space-y-2 text-xs text-slate-700">
              {record.policyPriorities.map((priority, idx) => (
                <li key={priority} className="flex items-baseline gap-2.5">
                  <span className="font-mono text-[11px] text-indigo-700 font-semibold tabular-nums shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{priority}</span>
                </li>
              ))}
            </ol>
          </div>

          {record.hasPartisanSplitData && (
            <p className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
              Source note: {record.methodologyNote}
            </p>
          )}
        </div>
      </div>

      {/* Entity-Level Political & Policy Disclosure Table */}
      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <h3 className="text-xs font-semibold text-slate-900">
            Entity &amp; Leadership Political Disclosure Coverage
          </h3>
          <span className="text-xs text-slate-500">
            Unverified private individuals default to &ldquo;Data Not Available&rdquo;
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Entity / Stakeholder</th>
                <th className="py-2 px-3 font-medium">Registry Coverage</th>
                <th className="py-2 px-3 font-medium">Documented Posture</th>
                <th className="py-2 pl-3 font-medium">Primary Policy Focus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((row) => (
                <tr
                  key={row.entityId}
                  className={
                    row.hasAvailableData
                      ? 'hover:bg-slate-50 transition-colors'
                      : 'opacity-60 bg-slate-50/40'
                  }
                >
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => onInspectEntityOnMap(row.entityId)}
                      className="inline-flex items-center gap-1 font-medium text-slate-900 hover:text-indigo-700 cursor-pointer text-left"
                    >
                      <span>{row.entityName}</span>
                      <ArrowUpRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    </button>
                    <div className="text-[11px] text-slate-500">{row.roleOrSector}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    <span
                      className={
                        row.hasAvailableData
                          ? 'text-emerald-800 font-medium'
                          : 'text-slate-400'
                      }
                    >
                      {row.sourceBadge}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-800">
                    {row.orientationSummary}
                  </td>
                  <td className="py-2.5 pl-3 text-slate-600">{row.policyFocus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
