import { ArrowUpRight, Building2, GitMerge, Layers, Sparkles, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import {
  formatUsdBillionsCompact,
  simulateMaSynergy,
  type SynergyHorizonMonths,
  type SynergyQuarterPoint,
} from '../utils/maSynergy';

interface MaSynergySimulatorProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
  onOpenStrategicMaModal?: () => void;
}

const HORIZON_OPTIONS: Array<{ value: SynergyHorizonMonths; label: string }> = [
  { value: 12, label: '12m' },
  { value: 24, label: '24m' },
  { value: 36, label: '36m' },
];

interface SynergyTooltipEntry {
  payload?: SynergyQuarterPoint;
}

function SynergyQuarterTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: SynergyTooltipEntry[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const pt = payload[0].payload;
  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs">
      <div className="font-display font-semibold text-slate-950">
        {pt.quarterLabel} Realization Forecast
      </div>
      <dl className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-5">
          <dt className="font-sans text-teal-800 font-medium">Cost Savings</dt>
          <dd className="font-semibold text-slate-950">
            +{formatUsdBillionsCompact(pt.costSavingsUsdB)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-5">
          <dt className="font-sans text-indigo-800 font-medium">Revenue Uplift</dt>
          <dd className="font-semibold text-slate-950">
            +{formatUsdBillionsCompact(pt.revenueUpliftUsdB)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-5">
          <dt className="font-sans text-amber-800 font-medium">Integration Spend</dt>
          <dd className="font-semibold text-amber-900">
            -{formatUsdBillionsCompact(pt.integrationCostUsdB)}
          </dd>
        </div>
        <div className="pt-1 mt-1 border-t border-slate-200/80 flex items-center justify-between gap-5">
          <dt className="font-sans text-slate-700 font-semibold">Cumulative Net</dt>
          <dd
            className={`font-bold ${
              pt.cumulativeNetUsdB >= 0 ? 'text-indigo-800' : 'text-rose-700'
            }`}
          >
            {formatUsdBillionsCompact(pt.cumulativeNetUsdB)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function getFrictionBadgeClasses(friction: 'Low' | 'Moderate' | 'Complex'): string {
  if (friction === 'Low') {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200/80';
  }
  if (friction === 'Moderate') {
    return 'bg-amber-50 text-amber-800 border-amber-200/80';
  }
  return 'bg-rose-50 text-rose-800 border-rose-200/80';
}

export function MaSynergySimulator({
  corporation,
  onInspectEntityOnMap,
  onOpenStrategicMaModal,
}: MaSynergySimulatorProps) {
  const [integrationDepthPct, setIntegrationDepthPct] = useState<number>(72);
  const [crossSellIntensityPct, setCrossSellIntensityPct] = useState<number>(60);
  const [horizonMonths, setHorizonMonths] = useState<SynergyHorizonMonths>(24);
  const [targetSubsidiaryId, setTargetSubsidiaryId] = useState<string>('portfolio');

  useEffect(() => {
    setIntegrationDepthPct(72);
    setCrossSellIntensityPct(60);
    setHorizonMonths(24);
    setTargetSubsidiaryId('portfolio');
  }, [corporation.id]);

  const simulation = useMemo(
    () =>
      simulateMaSynergy(corporation, {
        integrationDepthPct,
        crossSellIntensityPct,
        horizonMonths,
        targetSubsidiaryId,
      }),
    [corporation, integrationDepthPct, crossSellIntensityPct, horizonMonths, targetSubsidiaryId]
  );

  const formatAxisUsd = (val: number): string => {
    if (Math.abs(val) < 0.01) return '$0';
    if (Math.abs(val) < 1) return `${val < 0 ? '-' : ''}$${Math.round(Math.abs(val) * 1000)}M`;
    return `${val < 0 ? '-' : ''}$${Math.abs(val).toFixed(1)}B`;
  };

  return (
    <section
      data-testid="ma-synergy-simulator"
      aria-labelledby="ma-synergy-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header & Horizon Switcher */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="ma-synergy-heading"
              className="font-display text-base font-semibold text-slate-950"
            >
              M&amp;A Synergy Simulation
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Projected post-acquisition cost savings &amp; revenue uplift grounded in{' '}
            {simulation.historicalDeals.length} historical M&amp;A events and{' '}
            {simulation.subsidiaryMetrics.length} operating units
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenStrategicMaModal && (
            <button
              type="button"
              data-testid="synergy-open-strategic-ma-btn"
              onClick={onOpenStrategicMaModal}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Model Cross-Company Merger</span>
            </button>
          )}
          <div
            role="group"
            aria-label="Synergy realization horizon"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          >
            {HORIZON_OPTIONS.map((opt) => {
              const isActive = horizonMonths === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-testid={`synergy-horizon-${opt.value}`}
                  aria-pressed={isActive}
                  onClick={() => setHorizonMonths(opt.value)}
                  className={`px-3 py-1 rounded-full font-mono font-medium transition-all ${
                    isActive ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Simulation Controls Bar */}
      <div className="px-6 py-4 bg-white/35 border-b border-slate-200/65 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-4">
          <label
            htmlFor="synergy-target-select"
            className="block text-[11px] font-medium text-slate-700 mb-1.5"
          >
            Integration Target Scope
          </label>
          <select
            id="synergy-target-select"
            data-testid="synergy-target-select"
            value={targetSubsidiaryId}
            onChange={(e) => setTargetSubsidiaryId(e.target.value)}
            className="m3-glass-input w-full rounded-xl px-3 py-2 text-xs font-medium text-slate-900"
          >
            <option value="portfolio">
              Full Subsidiary Portfolio ({simulation.subsidiaryMetrics.length} operating units)
            </option>
            {simulation.subsidiaryMetrics.map((sub) => (
              <option key={sub.entityId} value={sub.entityId}>
                {sub.name} ({sub.ownershipPct}% owned · {sub.integrationFriction} friction)
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <label htmlFor="synergy-depth-slider" className="font-medium text-slate-700">
              Platform &amp; Cost Integration Depth
            </label>
            <span className="font-mono font-semibold text-teal-800 tabular-nums">
              {integrationDepthPct}%
            </span>
          </div>
          <input
            id="synergy-depth-slider"
            data-testid="synergy-depth-slider"
            type="range"
            min={20}
            max={100}
            step={1}
            value={integrationDepthPct}
            onChange={(e) => setIntegrationDepthPct(Number(e.target.value))}
            className="w-full accent-[#0F766E] cursor-pointer"
          />
        </div>

        <div className="lg:col-span-4">
          <div className="flex items-center justify-between text-[11px] mb-1.5">
            <label htmlFor="synergy-crosssell-slider" className="font-medium text-slate-700">
              Cross-Sell &amp; Channel Intensity
            </label>
            <span className="font-mono font-semibold text-indigo-800 tabular-nums">
              {crossSellIntensityPct}%
            </span>
          </div>
          <input
            id="synergy-crosssell-slider"
            data-testid="synergy-crosssell-slider"
            type="range"
            min={10}
            max={100}
            step={1}
            value={crossSellIntensityPct}
            onChange={(e) => setCrossSellIntensityPct(Number(e.target.value))}
            className="w-full accent-[#304FD6] cursor-pointer"
          />
        </div>
      </div>

      {/* KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 border-b border-slate-200/70">
        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Annual Cost Savings</dt>
          <dd
            data-testid="synergy-cost-savings"
            className="mt-1 font-mono text-xl font-bold text-teal-800 tabular-nums"
          >
            {simulation.formattedCostSavings}
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {simulation.costSavingsPctOfRevenue.toFixed(1)}% of group revenue
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Revenue Growth Uplift</dt>
          <dd
            data-testid="synergy-revenue-growth"
            className="mt-1 font-mono text-xl font-bold text-indigo-800 tabular-nums"
          >
            +{simulation.revenueGrowthPct.toFixed(1)}%
            <span className="text-sm font-semibold text-slate-700">
              {' '}
              · {simulation.formattedRevenueUplift}
            </span>
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Run-rate annualized expansion
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Net Annual Synergy</dt>
          <dd
            data-testid="synergy-net-value"
            className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums"
          >
            {simulation.formattedNetAnnualSynergy}
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Gross {simulation.formattedTotalSynergy} · One-time {simulation.formattedIntegrationCost}
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Integration Readiness</dt>
          <dd
            data-testid="synergy-readiness-score"
            className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums"
          >
            {simulation.integrationReadinessScore}
            <span className="text-xs font-normal text-slate-400"> / 100</span>
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            +{simulation.ebitdaMarginLiftBps} bps EBITDA · {simulation.paybackMonths}m payback
          </div>
        </div>
      </dl>

      {/* Quarterly Synergy Realization Chart + Driver & Lineage Breakdown */}
      <div className="p-6 space-y-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-950">
                Quarterly Synergy Realization Curve ({horizonMonths}-Month Horizon)
              </h3>
              <p className="text-xs text-slate-500">
                {simulation.targetScopeLabel} · {simulation.readinessBand} (
                {simulation.executionConfidencePct}% execution confidence)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F766E] inline-block" aria-hidden="true" />
                Cost Savings
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#304FD6] inline-block" aria-hidden="true" />
                Revenue Uplift
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706] inline-block" aria-hidden="true" />
                Integration Spend
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#1E1B4B] inline-block" aria-hidden="true" />
                Cumulative Net
              </span>
            </div>
          </div>

          <div className="w-full h-[270px]" data-testid="chart-ma-synergy">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={simulation.horizonCurve}
                margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="quarterLabel"
                  tick={{ fontSize: 11, fill: '#334155', fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="quarterly"
                  tickFormatter={formatAxisUsd}
                  tick={{ fontSize: 10.5, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <YAxis
                  yAxisId="cumulative"
                  orientation="right"
                  tickFormatter={formatAxisUsd}
                  tick={{ fontSize: 10.5, fill: '#1E1B4B', fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(219, 231, 255, 0.3)' }}
                  content={<SynergyQuarterTooltip />}
                />
                <Bar
                  yAxisId="quarterly"
                  dataKey="costSavingsUsdB"
                  name="Cost Savings"
                  fill="#0F766E"
                  radius={[4, 4, 0, 0]}
                  barSize={14}
                  isAnimationActive={false}
                />
                <Bar
                  yAxisId="quarterly"
                  dataKey="revenueUpliftUsdB"
                  name="Revenue Uplift"
                  fill="#304FD6"
                  radius={[4, 4, 0, 0]}
                  barSize={14}
                  isAnimationActive={false}
                />
                <Bar
                  yAxisId="quarterly"
                  dataKey="integrationCostUsdB"
                  name="Integration Spend"
                  fill="#D97706"
                  radius={[4, 4, 0, 0]}
                  barSize={14}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="cumulative"
                  type="monotone"
                  dataKey="cumulativeNetUsdB"
                  name="Cumulative Net"
                  stroke="#1E1B4B"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#1E1B4B', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Bottom 2-Column Detail Grid: Historical Deals + Drivers & Subsidiary Readiness */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Historical M&A & JV Lineage */}
          <div className="lg:col-span-6 p-5 rounded-2xl bg-white/55 border border-white/85 space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-slate-950">
                  Historical M&amp;A &amp; JV Lineage
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {simulation.historicalDeals.length} deal
                {simulation.historicalDeals.length === 1 ? '' : 's'}
              </span>
            </div>

            {simulation.historicalDeals.length === 0 ? (
              <div className="py-6 text-xs text-slate-500">
                No historical acquisitions or joint ventures recorded in the active timeline;
                baseline simulation draws from organic subsidiary ownership metrics.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200/65 max-h-[300px] overflow-y-auto pr-1">
                {simulation.historicalDeals.map((deal) => (
                  <li key={deal.id} className="py-3 first:pt-1 last:pb-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11px] font-semibold text-indigo-800 shrink-0 tabular-nums">
                          {deal.displayDate}
                        </span>
                        <span className="text-xs font-semibold text-slate-950 truncate">
                          {deal.title}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-700 shrink-0 tabular-nums">
                        {deal.dealValueLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {deal.strategicImpact}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span className="text-slate-500">
                        {deal.category === 'joint-venture' ? 'Joint Venture' : 'Acquisition'} ·{' '}
                        {deal.counterparty}
                      </span>
                      {deal.relatedEntityId && (
                        <button
                          type="button"
                          onClick={() => onInspectEntityOnMap(deal.relatedEntityId!)}
                          className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:text-indigo-900 transition-colors"
                        >
                          <span>Inspect unit</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Right: Synergy Drivers & Subsidiary Readiness */}
          <div className="lg:col-span-6 p-5 rounded-2xl bg-white/55 border border-white/85 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-slate-950">
                  Synergy Value Drivers &amp; Unit Readiness
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {simulation.formattedTotalSynergy}/yr gross
              </span>
            </div>

            <ul className="space-y-2.5">
              {simulation.synergyDrivers.map((drv) => {
                const isCost = drv.kind === 'cost';
                return (
                  <li key={drv.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800">{drv.label}</span>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          isCost ? 'text-teal-800' : 'text-indigo-800'
                        }`}
                      >
                        {drv.formattedValue} ({drv.sharePct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${drv.sharePct}%`,
                          backgroundColor: isCost ? '#0F766E' : '#304FD6',
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>

            {simulation.subsidiaryMetrics.length > 0 && (
              <div className="pt-3 border-t border-slate-200/70 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Subsidiary Integration Readiness (click to focus scope)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {simulation.subsidiaryMetrics.slice(0, 4).map((sub) => {
                    const isFocused = targetSubsidiaryId === sub.entityId;
                    return (
                      <button
                        key={sub.entityId}
                        type="button"
                        onClick={() =>
                          setTargetSubsidiaryId((prev) =>
                            prev === sub.entityId ? 'portfolio' : sub.entityId
                          )
                        }
                        className={`text-left px-3 py-2 rounded-xl border transition-all ${
                          isFocused
                            ? 'bg-indigo-50/90 border-indigo-400/60 shadow-xs'
                            : 'bg-white/60 border-white/80 hover:bg-white/85'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {sub.name}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900 tabular-nums shrink-0">
                            {sub.readinessScore}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-1 text-[10.5px]">
                          <span className="font-mono text-slate-500 tabular-nums">
                            {sub.ownershipPct}% · {sub.yearsIntegrated}y
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-md border font-medium ${getFrictionBadgeClasses(
                              sub.integrationFriction
                            )}`}
                          >
                            {sub.integrationFriction}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
