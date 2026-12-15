import { ArrowUpRight, Globe2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  COMPLIANCE_AGENCIES,
  computeComplianceScorecard,
  OECD_G20_BENCHMARK_SCORE,
  scoreToComplianceGrade,
  type AgencyId,
  type ComplianceStanding,
} from '../utils/complianceScorecard';

interface RegulatoryComplianceScorecardProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

type AgencyFocus = 'composite' | AgencyId;

function getStandingStyles(standing: ComplianceStanding): {
  textClass: string;
  barColor: string;
} {
  if (standing === 'strong') {
    return { textClass: 'text-emerald-700', barColor: '#059669' };
  }
  if (standing === 'moderate') {
    return { textClass: 'text-amber-700', barColor: '#D97706' };
  }
  return { textClass: 'text-rose-700', barColor: '#DC2626' };
}

export function RegulatoryComplianceScorecard({
  corporation,
  onInspectEntityOnMap,
}: RegulatoryComplianceScorecardProps) {
  const [scope, setScope] = useState<'operating' | 'all'>('operating');
  const [agencyFocus, setAgencyFocus] = useState<AgencyFocus>('composite');
  const [selectedIso, setSelectedIso] = useState<string>('');

  const scorecard = useMemo(
    () => computeComplianceScorecard(corporation, scope),
    [corporation, scope]
  );

  useEffect(() => {
    setSelectedIso(scorecard.jurisdictions[0]?.isoAlpha2 ?? '');
  }, [corporation.id, scope, scorecard.jurisdictions]);

  const activeJurisdiction =
    scorecard.jurisdictions.find((j) => j.isoAlpha2 === selectedIso) ??
    scorecard.jurisdictions[0];

  const activeStandingStyle = getStandingStyles(scorecard.standing);
  const deltaFormatted =
    scorecard.vsOecdDelta >= 0
      ? `+${scorecard.vsOecdDelta.toFixed(1)}`
      : scorecard.vsOecdDelta.toFixed(1);

  return (
    <section
      data-testid="regulatory-compliance-scorecard"
      aria-labelledby="compliance-scorecard-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>IMF Article IV</span>
            <span aria-hidden="true">·</span>
            <span>OECD Governance &amp; Tax</span>
            <span aria-hidden="true">·</span>
            <span>FATF AML / CFT</span>
            <span aria-hidden="true">·</span>
            <span>FSB Basel</span>
          </div>
          <h2
            id="compliance-scorecard-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Regulatory Compliance Scorecard
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Entity-weighted international agency ratings across {corporation.shortName}&apos;s operating jurisdictions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Entity Scope Toggle */}
          <div
            role="group"
            aria-label="Entity scope for compliance aggregation"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs"
          >
            <button
              type="button"
              data-testid="scorecard-scope-operating"
              aria-pressed={scope === 'operating'}
              onClick={() => setScope('operating')}
              className={`px-3 py-1 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                scope === 'operating'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Operating Units
            </button>
            <button
              type="button"
              data-testid="scorecard-scope-all"
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
              className={`px-3 py-1 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                scope === 'all'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              All Entities
            </button>
          </div>

          {/* Agency Focus Filter */}
          <div
            role="group"
            aria-label="Focus compliance agency rating"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs"
          >
            <button
              type="button"
              aria-pressed={agencyFocus === 'composite'}
              onClick={() => setAgencyFocus('composite')}
              className={`px-2.5 py-1 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                agencyFocus === 'composite'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Composite
            </button>
            {COMPLIANCE_AGENCIES.map((agency) => (
              <button
                key={agency.id}
                type="button"
                data-testid={`scorecard-agency-btn-${agency.id}`}
                aria-pressed={agencyFocus === agency.id}
                onClick={() => setAgencyFocus(agency.id)}
                className={`px-2.5 py-1 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                  agencyFocus === agency.id
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {agency.shortName}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4-Column Summary KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 border-b border-slate-200/70 bg-white/30">
        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Composite Agency Score</dt>
          <dd className="mt-1 flex items-baseline gap-2">
            <span
              data-testid="scorecard-composite-score"
              className="font-mono text-2xl font-bold text-slate-950 tabular-nums"
            >
              {scorecard.compositeScore.toFixed(1)}
            </span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">/ 100</span>
            <span className={`text-xs font-bold font-mono ${activeStandingStyle.textClass}`}>
              {scorecard.compositeGrade}
            </span>
          </dd>
          <div className={`mt-1 text-xs font-semibold ${activeStandingStyle.textClass}`}>
            {scorecard.standingLabel}
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">vs OECD / G20 Baseline</dt>
          <dd
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              scorecard.vsOecdDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {deltaFormatted}
            <span className="text-xs font-normal text-slate-500"> pts</span>
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Benchmark {OECD_G20_BENCHMARK_SCORE.toFixed(1)} / 100
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Jurisdiction Footprint</dt>
          <dd className="mt-1 font-mono text-2xl font-bold text-purple-900 tabular-nums">
            {scorecard.jurisdictionCount}
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {scorecard.totalEntitiesEvaluated} entities weighted
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Enhanced Watch Jurisdictions</dt>
          <dd className="mt-1 flex items-center gap-2">
            <span
              data-testid="scorecard-watch-count"
              className={`font-mono text-2xl font-bold tabular-nums ${
                scorecard.watchJurisdictionCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {scorecard.watchJurisdictionCount}
            </span>
            {scorecard.watchJurisdictionCount > 0 ? (
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            )}
          </dd>
          <div className="mt-1 text-xs text-slate-500">
            {scorecard.watchJurisdictionCount > 0
              ? 'FATF / cross-border action items'
              : 'All operating domiciles clear'}
          </div>
        </div>
      </dl>

      {/* 4 Agency Sub-Score Tiles */}
      <div className="px-6 py-4 border-b border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-white/20">
        {scorecard.agencyAggregates.map((agency) => {
          const isSelected = agencyFocus === agency.id;
          return (
            <button
              key={agency.id}
              type="button"
              onClick={() =>
                setAgencyFocus((prev) => (prev === agency.id ? 'composite' : agency.id))
              }
              aria-pressed={isSelected}
              className={`text-left p-3.5 rounded-2xl border transition-all ${
                isSelected
                  ? 'bg-white/90 border-purple-500/40 ring-1 ring-purple-400/25'
                  : 'bg-white/45 border-white/80 hover:bg-white/75'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-xs font-bold text-slate-900">
                  {agency.shortName}
                </span>
                <span className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                  {agency.weightedScore.toFixed(1)}
                  <span className="ml-1 text-[11px] font-semibold text-purple-700">
                    {agency.grade}
                  </span>
                </span>
              </div>

              <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, agency.weightedScore))}%`,
                    backgroundColor: agency.accentHex,
                  }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="truncate">{agency.fullName}</span>
                <span className="font-mono tabular-nums shrink-0 text-slate-600">
                  Low: {agency.lowestScore}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Operating Jurisdiction Matrix + Active Jurisdiction Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
        {/* Left Table: Operating Jurisdictions */}
        <div className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] font-semibold text-slate-500 bg-white/30">
                <th className="py-2.5 pl-6 pr-3">Jurisdiction</th>
                <th className="py-2.5 px-2 text-right">Weight</th>
                <th className="py-2.5 px-2 text-right">IMF</th>
                <th className="py-2.5 px-2 text-right">OECD</th>
                <th className="py-2.5 px-2 text-right">FATF</th>
                <th className="py-2.5 px-2 text-right">FSB</th>
                <th className="py-2.5 pl-2 pr-6 text-right">
                  {agencyFocus === 'composite'
                    ? 'Score'
                    : COMPLIANCE_AGENCIES.find((a) => a.id === agencyFocus)?.shortName ?? 'Score'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/55">
              {scorecard.jurisdictions.map((row) => {
                const isActive = activeJurisdiction?.isoAlpha2 === row.isoAlpha2;
                const rowStyle = getStandingStyles(row.standing);
                const focusScore =
                  agencyFocus === 'composite' ? row.compositeScore : row[agencyFocus];
                const focusGrade =
                  agencyFocus === 'composite'
                    ? row.grade
                    : scoreToComplianceGrade(focusScore);

                return (
                  <tr
                    key={row.isoAlpha2}
                    data-testid={`scorecard-row-${row.isoAlpha2}`}
                    className={`transition-colors ${
                      isActive ? 'bg-purple-50/75' : 'hover:bg-white/50'
                    }`}
                  >
                    <td className="py-2.5 pl-6 pr-3">
                      <button
                        type="button"
                        onClick={() => setSelectedIso(row.isoAlpha2)}
                        className="text-left w-full group focus-visible:outline-2 focus-visible:outline-purple-600 rounded"
                      >
                        <div className="font-semibold text-slate-900 group-hover:text-purple-800 flex items-center gap-1.5">
                          <span>{row.countryName}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {row.isoAlpha2}
                          </span>
                        </div>
                        <div className={`text-[11px] ${rowStyle.textClass}`}>
                          {row.standingLabel}
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                      {row.entityCount} ({row.sharePct.toFixed(0)}%)
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {row.imf}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {row.oecd}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right font-mono tabular-nums font-medium ${
                        row.fatf < 72 ? 'text-amber-700' : 'text-slate-700'
                      }`}
                    >
                      {row.fatf}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                      {row.fsb}
                    </td>
                    <td className="py-2.5 pl-2 pr-6 text-right font-mono tabular-nums font-bold text-slate-950">
                      {typeof focusScore === 'number' ? focusScore.toFixed(1) : focusScore}
                      <span className={`ml-1 text-[11px] ${rowStyle.textClass}`}>
                        {focusGrade}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Right Dossier: Selected Jurisdiction Agency Breakdown */}
        {activeJurisdiction && (
          <div
            data-testid="scorecard-jurisdiction-detail"
            className="lg:col-span-5 p-6 bg-white/35 flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/70">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Globe2 className="w-3.5 h-3.5 text-purple-700 shrink-0" aria-hidden="true" />
                    <span>{activeJurisdiction.regionGroup}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeJurisdiction.entityCount}{' '}
                      {activeJurisdiction.entityCount === 1 ? 'entity' : 'entities'}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-sm font-bold text-slate-950">
                    {activeJurisdiction.countryName} Agency Profile
                  </h3>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-lg font-bold text-slate-950">
                    {activeJurisdiction.compositeScore.toFixed(1)}
                  </div>
                  <div className="text-[11px] font-semibold text-purple-700">
                    Grade {activeJurisdiction.grade}
                  </div>
                </div>
              </div>

              <dl className="space-y-3 text-xs">
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">IMF Article IV &amp; FSAP</dt>
                  <dd className="mt-0.5 text-slate-800 font-medium">
                    {activeJurisdiction.imfReviewCycle}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">OECD Governance &amp; Tax</dt>
                  <dd className="mt-0.5 text-slate-800 font-medium">
                    {activeJurisdiction.oecdStatus}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">FATF Mutual Evaluation</dt>
                  <dd
                    className={`mt-0.5 font-semibold ${
                      activeJurisdiction.fatf < 72 ? 'text-amber-700' : 'text-slate-800'
                    }`}
                  >
                    {activeJurisdiction.fatfStatus}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-200/65">
                {activeJurisdiction.regulatoryNote}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-slate-500">Lead node: </span>
                <span className="font-semibold text-slate-900 truncate">
                  {activeJurisdiction.leadEntityName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onInspectEntityOnMap(activeJurisdiction.leadEntityId)}
                className="inline-flex items-center gap-1 font-semibold text-purple-700 hover:text-purple-900 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Inspect on map</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
