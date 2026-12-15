import { AlertTriangle, ArrowUpRight, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import type { AggregatedCorporationRisk } from '../utils/aggregatedRisk';
import { computeSubsidiaryRiskProfiles } from '../utils/graphColoring';

interface SubsidiaryRiskListProps {
  corporation: Corporation;
  aggregatedRisk: AggregatedCorporationRisk;
  onInspectEntityOnMap: (entityId: string) => void;
}

export function SubsidiaryRiskList({
  corporation,
  aggregatedRisk,
  onInspectEntityOnMap,
}: SubsidiaryRiskListProps) {
  const [highRiskOnly, setHighRiskOnly] = useState(false);

  useEffect(() => {
    setHighRiskOnly(false);
  }, [corporation.id]);

  const profiles = useMemo(
    () => computeSubsidiaryRiskProfiles(corporation),
    [corporation]
  );

  const contributionMap = useMemo(
    () => new Map(aggregatedRisk.contributions.map((c) => [c.entityId, c])),
    [aggregatedRisk.contributions]
  );

  const highRiskCount = useMemo(
    () => profiles.filter((p) => p.isHighRisk).length,
    [profiles]
  );

  const visibleProfiles = useMemo(
    () => (highRiskOnly ? profiles.filter((p) => p.isHighRisk) : profiles),
    [profiles, highRiskOnly]
  );

  const aggBandColor =
    aggregatedRisk.band === 'elevated'
      ? 'text-red-700'
      : aggregatedRisk.band === 'moderate'
        ? 'text-amber-700'
        : 'text-emerald-700';

  const aggBarFill =
    aggregatedRisk.band === 'elevated'
      ? 'bg-red-600'
      : aggregatedRisk.band === 'moderate'
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  const aggTagClass =
    aggregatedRisk.band === 'elevated'
      ? 'bg-red-50 border-red-200 text-red-700'
      : aggregatedRisk.band === 'moderate'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-emerald-50 border-emerald-200 text-emerald-800';

  return (
    <section
      data-testid="subsidiary-risk-list"
      aria-labelledby="subsidiary-risk-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header & Controls */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="subsidiary-risk-heading"
              className="font-display text-sm font-semibold text-slate-950"
            >
              Subsidiaries &amp; Operating Units - Jurisdiction Risk Register
            </h2>
            {highRiskCount > 0 && (
              <span
                data-testid="high-risk-count-summary"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700 font-mono tabular-nums"
              >
                <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" aria-hidden="true" />
                <span>{highRiskCount} High Risk</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Direct subsidiaries and downstream joint ventures ordered by jurisdictional compliance risk score
          </p>
        </div>

        {/* Clean Filter Toggle */}
        <div
          role="group"
          aria-label="Filter subsidiaries by jurisdiction risk"
          className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200 shrink-0"
        >
          <button
            type="button"
            onClick={() => setHighRiskOnly(false)}
            aria-pressed={!highRiskOnly}
            className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors ${
              !highRiskOnly
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Units ({profiles.length})
          </button>
          <button
            type="button"
            data-testid="filter-high-risk-subs"
            onClick={() => setHighRiskOnly(true)}
            aria-pressed={highRiskOnly}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-sm transition-colors ${
              highRiskOnly
                ? 'bg-red-700 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <AlertTriangle
              className={`w-3 h-3 ${highRiskOnly ? 'text-white' : 'text-red-600'}`}
              aria-hidden="true"
            />
            <span>High Risk ({highRiskCount})</span>
          </button>
        </div>
      </div>

      {/* Aggregated Jurisdiction Risk Summary Bar (Weighted Sum Roll-Up) */}
      <div
        data-testid="aggregated-risk-summary"
        className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-4 min-w-0">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              Aggregated Jurisdiction Risk
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                data-testid="aggregated-risk-score-value"
                className={`font-mono text-xl font-semibold tabular-nums ${aggBandColor}`}
              >
                {aggregatedRisk.aggregatedScore.toFixed(1)}
                <span className="text-xs font-normal text-slate-400"> / 100</span>
              </span>
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded-sm border text-[10px] font-semibold uppercase tracking-wide ${aggTagClass}`}
              >
                {aggregatedRisk.bandLabel}
              </span>
            </div>
          </div>

          <div className="hidden sm:block h-8 w-px bg-slate-200" aria-hidden="true" />

          <div className="min-w-[180px] max-w-md">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>Ownership-weighted sum ({aggregatedRisk.unitCount} units)</span>
              <span className="font-mono tabular-nums text-slate-700">
                {aggregatedRisk.aggregatedScore.toFixed(1)}%
              </span>
            </div>
            <div
              className="mt-1.5 h-2 w-full bg-slate-200/80 rounded-xs overflow-hidden"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-xs transition-all duration-200 ${aggBarFill}`}
                style={{ width: `${Math.min(100, Math.max(0, aggregatedRisk.aggregatedScore))}%` }}
              />
            </div>
          </div>
        </div>

        {aggregatedRisk.topRiskDriver && (
          <div className="text-xs text-slate-600">
            <span className="text-slate-500">Top Driver: </span>
            <span className="font-semibold text-slate-900">
              {aggregatedRisk.topRiskDriver.entityName}
            </span>{' '}
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              (+{aggregatedRisk.topRiskDriver.weightedContribution.toFixed(1)} pts ·{' '}
              {aggregatedRisk.topRiskDriver.weightPct.toFixed(1)}% wt)
            </span>
          </div>
        )}
      </div>

      {/* Subsidiary Table */}
      {visibleProfiles.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-sm text-slate-600">
            No high-risk jurisdictions flagged among {corporation.shortName} subsidiaries.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            All mapped operating units currently reside in low-to-moderate risk regulatory regimes.
          </p>
          {highRiskOnly && (
            <button
              type="button"
              onClick={() => setHighRiskOnly(false)}
              className="mt-3 inline-flex items-center px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
            >
              Show All {profiles.length} Units
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th scope="col" className="py-2.5 pl-5 pr-3">
                  Subsidiary / Unit
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Jurisdiction &amp; Risk Profile
                </th>
                <th scope="col" className="py-2.5 px-3">
                  Ownership Chain
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  Weight &amp; Impact
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  Unit Risk
                </th>
                <th scope="col" className="py-2.5 pl-3 pr-5 text-right">
                  Inspect
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleProfiles.map((profile) => {
                const { entity, classification, riskScore, isHighRisk } = profile;
                const contribution = contributionMap.get(entity.id);
                const scoreTextClass = isHighRisk
                  ? 'text-red-700'
                  : classification.tierKey === 'risk-moderate'
                    ? 'text-amber-700'
                    : 'text-emerald-700';
                const meterFillClass = isHighRisk
                  ? 'bg-red-600'
                  : classification.tierKey === 'risk-moderate'
                    ? 'bg-amber-500'
                    : 'bg-emerald-600';

                return (
                  <tr
                    key={entity.id}
                    data-testid={`subsidiary-risk-row-${entity.id}`}
                    data-high-risk={isHighRisk ? 'true' : 'false'}
                    className={`transition-colors ${
                      isHighRisk
                        ? 'bg-red-50/40 hover:bg-red-50/75'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* Name + High Risk Warning Icon / Badge */}
                    <td className="py-3 pl-5 pr-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-950 text-sm leading-snug">
                          {entity.name}
                        </span>
                        {isHighRisk && (
                          <span
                            data-testid={`high-risk-badge-${entity.id}`}
                            title={`High Jurisdiction Risk (${riskScore}/100): ${classification.rationale}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-red-100 text-red-800 border border-red-200 text-[10px] font-semibold uppercase tracking-wide shrink-0"
                          >
                            <AlertTriangle className="w-3 h-3 text-red-600 shrink-0" aria-hidden="true" />
                            <span>High Risk</span>
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {entity.roleOrSector}
                        {entity.type === 'partner' && (
                          <span className="ml-1.5 text-slate-400">· Joint Venture</span>
                        )}
                      </div>
                    </td>

                    {/* Jurisdiction & Rationale */}
                    <td className="py-3 px-3 align-top max-w-xs">
                      <div className="font-medium text-slate-800 flex items-center gap-1.5">
                        {isHighRisk && (
                          <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                        )}
                        <span>{entity.jurisdiction}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                        {classification.rationale}
                      </p>
                    </td>

                    {/* Ownership & Chain Depth */}
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <div className="font-mono font-medium text-slate-900 tabular-nums">
                        {profile.effectiveOwnershipPct !== null
                          ? `${profile.effectiveOwnershipPct}%`
                          : '-'}
                        {profile.hopsFromParent > 1 && (
                          <span className="ml-1 text-[10px] font-normal text-slate-500">
                            eff.
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {profile.chainLabel}
                      </div>
                    </td>

                    {/* Normalized Weight & Weighted Points Contribution */}
                    <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                      {contribution ? (
                        <div>
                          <div className="font-mono font-semibold text-slate-900 tabular-nums">
                            +{contribution.weightedContribution.toFixed(1)} pts
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                            {contribution.weightPct.toFixed(1)}% weight
                          </div>
                        </div>
                      ) : (
                        <span className="font-mono text-slate-400">-</span>
                      )}
                    </td>

                    {/* Numeric Risk Score & Compact Bar */}
                    <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums ${scoreTextClass}`}
                        >
                          {riskScore}{' '}
                          <span className="text-[10px] font-normal text-slate-400">/ 100</span>
                        </span>
                        <div
                          className="mt-1.5 w-16 h-1.5 bg-slate-200/80 rounded-xs overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full rounded-xs ${meterFillClass}`}
                            style={{ width: `${riskScore}%` }}
                          />
                        </div>
                        <span className="mt-1 text-[10px] text-slate-500">
                          {classification.tierLabel}
                        </span>
                      </div>
                    </td>

                    {/* Inspect Action */}
                    <td className="py-3 pl-3 pr-5 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectEntityOnMap(entity.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-blue-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
