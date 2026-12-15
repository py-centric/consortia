import { useEffect, useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import {
  computeGovernanceMaturity,
  GOVERNANCE_TARGET_BENCHMARK,
  type GovernanceMaturityAxis,
} from '../utils/governanceMaturity';
import type {
  ImpactSimulationResult,
  SimulatedGovernanceAxis,
  SimulatedGovernanceIndicatorKey,
} from '../utils/impactSimulation';

interface GovernanceMaturityRadarProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  simulation?: ImpactSimulationResult;
}

type BenchmarkMode = 'peer' | 'target' | 'off';

interface CustomTooltipPayloadItem {
  payload?: GovernanceMaturityAxis & Partial<SimulatedGovernanceAxis>;
}

function GovernanceTooltip({
  active,
  payload,
  corporationName,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  corporationName: string;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const axis = payload[0].payload;
  const delta = axis.score - axis.peerAverage;

  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs max-w-[230px]">
      <div className="font-display font-semibold text-slate-950">{axis.indicator}</div>
      <div className="mt-1 text-[11px] text-slate-600">{axis.metricValue}</div>
      <dl className="mt-2 pt-2 border-t border-slate-100 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-500 font-sans">{corporationName}</dt>
          <dd className="font-semibold text-teal-800">{axis.score}/100</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-500 font-sans">Tracked Peer Avg</dt>
          <dd className="text-slate-700">
            {axis.peerAverage}/100 ({delta >= 0 ? `+${delta}` : delta})
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-slate-500 font-sans">Best-Practice Target</dt>
          <dd className="text-amber-700">{GOVERNANCE_TARGET_BENCHMARK}/100</dd>
        </div>
      </dl>
    </div>
  );
}

export function GovernanceMaturityRadar({
  corporation,
  allCorporations,
  simulation,
}: GovernanceMaturityRadarProps) {
  const [benchmarkMode, setBenchmarkMode] = useState<BenchmarkMode>('peer');
  const [selectedAxisKey, setSelectedAxisKey] =
    useState<SimulatedGovernanceIndicatorKey | null>(null);

  const fallbackProfile = useMemo(
    () => computeGovernanceMaturity(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const isSimulated = Boolean(simulation?.isSimulated);
  const isEsgAuditActive = Boolean(simulation?.environmentalImpact.enabled);
  const profile = simulation ? simulation.simulatedGovernance : fallbackProfile;
  const radarAxes: Array<
    Omit<GovernanceMaturityAxis, 'key'> & {
      key: SimulatedGovernanceIndicatorKey;
      baselineScore?: number;
      simulatedDelta?: number;
    }
  > = profile.axes;

  useEffect(() => {
    setSelectedAxisKey(null);
  }, [corporation.id]);

  const focusedAxis =
    profile.axes.find((a) => a.key === selectedAxisKey) ?? profile.strongestAxis;
  const overallDelta = Math.round((profile.overallScore - profile.peerAverageOverall) * 10) / 10;

  return (
    <section
      data-testid="governance-maturity-radar"
      aria-labelledby="governance-maturity-heading"
      className="m3-glass-card p-6 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div>
          <h2
            id="governance-maturity-heading"
            className="font-display text-base font-semibold text-slate-950"
          >
            Governance Maturity
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {profile.frameworkLabel} · Board diversity, independent director ratio &amp; policy transparency
            {isEsgAuditActive && simulation && (
              <>
                {' · '}
                <span
                  data-testid="gov-radar-carbon-status"
                  className="font-medium text-emerald-700"
                >
                  Carbon-reduction initiatives active (−
                  {simulation.environmentalImpact.projectedCarbonReductionPct}% Scope 1-3)
                </span>
              </>
            )}
          </p>
        </div>

        {/* Benchmark Overlay Segmented Pill Group */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
            role="group"
            aria-label="Governance maturity benchmark overlay"
          >
            <button
              type="button"
              data-testid="gov-benchmark-peer"
              aria-pressed={benchmarkMode === 'peer'}
              onClick={() => setBenchmarkMode('peer')}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                benchmarkMode === 'peer'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Peer Avg
            </button>
            <button
              type="button"
              data-testid="gov-benchmark-target"
              aria-pressed={benchmarkMode === 'target'}
              onClick={() => setBenchmarkMode('target')}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                benchmarkMode === 'target'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Target 85
            </button>
            <button
              type="button"
              data-testid="gov-benchmark-off"
              aria-pressed={benchmarkMode === 'off'}
              onClick={() => setBenchmarkMode('off')}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                benchmarkMode === 'off'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Off
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Recharts Radar + Interactive 6-Indicator Breakdown */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Radar Chart */}
        <div className="lg:col-span-6 flex flex-col">
          {/* Compact Inline Legend & Maturity Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 mb-1 text-xs">
            <div className="flex flex-wrap items-center gap-3.5 text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full bg-teal-700 inline-block"
                  aria-hidden="true"
                />
                <span className="font-medium text-slate-800">
                  {corporation.shortName}
                  {isSimulated ? ' (Simulated)' : ''}
                </span>
              </span>
              {isSimulated && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-0 border-t-2 border-dashed border-slate-500 inline-block"
                    aria-hidden="true"
                  />
                  <span className="text-slate-500">Baseline</span>
                </span>
              )}
              {benchmarkMode === 'peer' && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-0 border-t-2 border-dashed border-indigo-500 inline-block"
                    aria-hidden="true"
                  />
                  <span className="text-slate-500">Tracked Peer Avg</span>
                </span>
              )}
              {benchmarkMode === 'target' && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-0 border-t-2 border-dashed border-amber-600 inline-block"
                    aria-hidden="true"
                  />
                  <span className="text-slate-500">Best-Practice Target (85)</span>
                </span>
              )}
            </div>

            <span
              data-testid="gov-radar-overall-score"
              className={`font-mono text-xs font-semibold tabular-nums ${profile.tierTextClass}`}
            >
              {profile.overallScore}/100 · {profile.maturityTier}
            </span>
          </div>

          <div
            className="w-full h-[310px]"
            data-testid="chart-governance-maturity-radar"
          >
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                cx="50%"
                cy="50%"
                outerRadius="65%"
                data={radarAxes}
              >
                <PolarGrid stroke="rgba(148, 163, 184, 0.38)" />
                <PolarAngleAxis
                  dataKey="shortLabel"
                  tick={{
                    fontSize: 11,
                    fill: '#334155',
                    fontWeight: 500,
                  }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tickCount={5}
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  axisLine={false}
                />

                {benchmarkMode === 'peer' && (
                  <Radar
                    name="Tracked Peer Avg"
                    dataKey="peerAverage"
                    stroke="#4F46E5"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                    fill="#4F46E5"
                    fillOpacity={0.07}
                    isAnimationActive={false}
                  />
                )}

                {benchmarkMode === 'target' && (
                  <Radar
                    name="Best-Practice Target"
                    dataKey="targetBenchmark"
                    stroke="#D97706"
                    strokeWidth={1.6}
                    strokeDasharray="5 4"
                    fill="#D97706"
                    fillOpacity={0.05}
                    isAnimationActive={false}
                  />
                )}

                {isSimulated && (
                  <Radar
                    name="Baseline"
                    dataKey="baselineScore"
                    stroke="#64748B"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    fill="#64748B"
                    fillOpacity={0.05}
                    isAnimationActive={false}
                  />
                )}

                <Radar
                  name={corporation.shortName}
                  dataKey="score"
                  stroke="#0F766E"
                  strokeWidth={2.4}
                  fill="#0F766E"
                  fillOpacity={0.22}
                  dot={{ r: 3.5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />

                <Tooltip
                  content={<GovernanceTooltip corporationName={corporation.shortName} />}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* 3-Column Maturity Summary Footer */}
          <dl className="mt-2 pt-3.5 border-t border-slate-200/70 grid grid-cols-3 gap-3 text-xs">
            <div>
              <dt className="text-slate-500">Overall Maturity</dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-950 tabular-nums">
                {profile.overallScore}
                <span className="ml-1 text-[11px] font-normal text-slate-500">
                  ({overallDelta >= 0 ? `+${overallDelta}` : overallDelta})
                </span>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-slate-500">Strongest Pillar</dt>
              <dd className="mt-0.5 font-medium text-teal-800 truncate">
                {profile.strongestAxis.shortLabel}{' '}
                <span className="font-mono tabular-nums text-slate-600">
                  {profile.strongestAxis.score}
                </span>
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-slate-500">Priority Gap</dt>
              <dd className="mt-0.5 font-medium text-amber-800 truncate">
                {profile.priorityGapAxis.shortLabel}{' '}
                <span className="font-mono tabular-nums text-slate-600">
                  {profile.priorityGapAxis.score}
                </span>
              </dd>
            </div>
          </dl>
        </div>

        {/* Right: Interactive 6-Axis Breakdown + Evidence Readout */}
        <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5" role="list" aria-label="Governance maturity indicators">
            {profile.axes.map((axis) => {
              const isSelected = focusedAxis.key === axis.key;
              const benchmarkVal =
                benchmarkMode === 'target' ? axis.targetBenchmark : axis.peerAverage;
              const delta = axis.score - benchmarkVal;
              const barColor =
                axis.score >= 82
                  ? '#0F766E'
                  : axis.score >= 70
                    ? '#304FD6'
                    : axis.score >= 55
                      ? '#D97706'
                      : '#DC2626';

              return (
                <button
                  key={axis.key}
                  type="button"
                  role="listitem"
                  data-testid={`gov-axis-${axis.key}`}
                  aria-pressed={isSelected}
                  onClick={() =>
                    setSelectedAxisKey((prev) => (prev === axis.key ? null : axis.key))
                  }
                  className={`w-full text-left px-3 py-2 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-white/85 border-teal-600/35 shadow-sm'
                      : 'bg-transparent border-transparent hover:bg-white/50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <div className="min-w-0 flex items-baseline gap-2">
                      <span className="font-semibold text-slate-900 truncate">
                        {axis.indicator}
                      </span>
                      <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                        {axis.metricValue}
                      </span>
                    </div>
                    <div className="shrink-0 flex items-baseline gap-2 font-mono tabular-nums">
                      {'simulatedDelta' in axis &&
                        typeof axis.simulatedDelta === 'number' &&
                        axis.simulatedDelta > 0 && (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            +{axis.simulatedDelta} sim
                          </span>
                        )}
                      {benchmarkMode !== 'off' && (
                        <span
                          className={`text-[11px] ${
                            delta >= 0 ? 'text-teal-700' : 'text-amber-700'
                          }`}
                        >
                          {delta >= 0 ? `+${delta}` : delta}
                        </span>
                      )}
                      <span className="font-semibold text-slate-950">{axis.score}</span>
                    </div>
                  </div>

                  {/* Progress Track with Optional Benchmark Tick */}
                  <div className="mt-1.5 relative h-1.5 rounded-full bg-slate-200/75 overflow-visible">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${axis.score}%`,
                        backgroundColor: barColor,
                      }}
                    />
                    {benchmarkMode !== 'off' && (
                      <span
                        className="absolute -top-0.5 w-0.5 h-2.5 rounded-full"
                        style={{
                          left: `${benchmarkVal}%`,
                          backgroundColor: benchmarkMode === 'target' ? '#D97706' : '#4F46E5',
                        }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Focused Axis Evidence & Executive Governance Summary */}
          <div
            data-testid="gov-axis-evidence"
            className="pt-3.5 border-t border-slate-200/70 space-y-1.5 text-xs"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {focusedAxis.indicator} ·{' '}
                <span className="font-normal text-slate-600">{focusedAxis.metricValue}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                Peer avg {focusedAxis.peerAverage}
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed">{focusedAxis.evidence}</p>
            <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
              {profile.executiveSummary}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
