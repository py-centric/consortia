import { Activity, ArrowUpRight, TrendingUp } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import { formatUsdBillionsLabel } from '../utils/strategicMergerSimulator';
import {
  buildSectorPerformanceTrend,
  type SectorMonthlyPoint,
  type SectorTrendMode,
} from '../utils/sectorPerformanceTrend';

interface SectorPerformanceTrendWidgetProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  onSelectCorporation: (corporationId: string) => void;
}

interface TrendTooltipEntry {
  payload?: SectorMonthlyPoint;
}

function SectorTrendTooltip({
  active,
  payload,
  mode,
  corpShortName,
  sectorShortLabel,
}: {
  active?: boolean;
  payload?: TrendTooltipEntry[];
  mode: SectorTrendMode;
  corpShortName: string;
  sectorShortLabel: string;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const pt = payload[0].payload;

  return (
    <div className="rounded-lg bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs max-w-xs">
      <div className="font-display font-semibold text-slate-950 flex items-center justify-between gap-4">
        <span>{pt.monthLabel}</span>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          {mode === 'valuation' ? 'Indexed (Jan = 100)' : 'Risk & Volatility'}
        </span>
      </div>

      {mode === 'valuation' ? (
        <dl className="mt-2 space-y-1 font-mono text-[11px] tabular-nums">
          <div className="flex items-center justify-between gap-5">
            <dt className="font-sans font-medium text-indigo-700">{corpShortName}</dt>
            <dd className="font-semibold text-slate-950">
              {pt.corpValuationIndex.toFixed(1)} (
              {pt.corpCumulativeGrowthPct >= 0 ? '+' : ''}
              {pt.corpCumulativeGrowthPct.toFixed(1)}%)
            </dd>
          </div>
          <div className="flex items-center justify-between gap-5">
            <dt className="font-sans text-slate-600">{sectorShortLabel} Avg</dt>
            <dd className="font-medium text-slate-800">
              {pt.sectorValuationIndex.toFixed(1)} (
              {pt.sectorCumulativeGrowthPct >= 0 ? '+' : ''}
              {pt.sectorCumulativeGrowthPct.toFixed(1)}%)
            </dd>
          </div>
          <div className="pt-1 mt-1 border-t border-slate-100 flex items-center justify-between gap-5">
            <dt className="font-sans text-slate-500">Implied Scale</dt>
            <dd className="text-slate-700">
              {formatUsdBillionsLabel(pt.corpValuationUsdB)}
            </dd>
          </div>
        </dl>
      ) : (
        <dl className="mt-2 space-y-1 font-mono text-[11px] tabular-nums">
          <div className="flex items-center justify-between gap-5">
            <dt className="font-sans font-medium text-indigo-700">
              {corpShortName} Risk
            </dt>
            <dd className="font-semibold text-slate-950">
              {pt.corpRiskScore.toFixed(1)} / 100
            </dd>
          </div>
          <div className="flex items-center justify-between gap-5">
            <dt className="font-sans text-amber-700">{sectorShortLabel} Mean Risk</dt>
            <dd className="font-medium text-slate-800">
              {pt.sectorAvgRisk.toFixed(1)} / 100
            </dd>
          </div>
          <div className="flex items-center justify-between gap-5">
            <dt className="font-sans text-slate-600">Sector Volatility</dt>
            <dd className="font-semibold text-slate-900">
              {pt.sectorRiskVolatilityPts.toFixed(1)} pts
            </dd>
          </div>
          <div className="pt-1 mt-1 border-t border-slate-100 flex items-center justify-between gap-5">
            <dt className="font-sans text-slate-500">Peer Risk Range</dt>
            <dd className="text-slate-700">
              {pt.sectorMinRisk.toFixed(0)}-{pt.sectorMaxRisk.toFixed(0)} ({pt.sectorRiskSpreadPts.toFixed(1)} spread)
            </dd>
          </div>
        </dl>
      )}

      {pt.catalystNote && (
        <p className="mt-2 pt-1.5 border-t border-slate-100 text-[11px] leading-snug text-slate-600">
          Catalyst: {pt.catalystNote}
        </p>
      )}
    </div>
  );
}

export function SectorPerformanceTrendWidget({
  corporation,
  allCorporations,
  onSelectCorporation,
}: SectorPerformanceTrendWidgetProps) {
  const [mode, setMode] = useState<SectorTrendMode>('valuation');
  const chartGradientUid = useId().replace(/:/g, '');

  const trend = useMemo(
    () => buildSectorPerformanceTrend(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const valuationDomain = useMemo<[number, number]>(() => {
    const vals = trend.points.flatMap((p) => [
      p.corpValuationIndex,
      p.sectorValuationIndex,
    ]);
    const minVal = Math.floor(Math.min(92, ...vals) - 4);
    const maxVal = Math.ceil(Math.max(108, ...vals) + 4);
    return [minVal, maxVal];
  }, [trend.points]);

  const maxVolAxis = useMemo<number>(() => {
    const peak = Math.max(
      12,
      ...trend.points.map((p) => p.sectorRiskVolatilityPts)
    );
    return Math.ceil(peak * 1.45);
  }, [trend.points]);

  const valFillId = `sector-val-fill-${chartGradientUid}`;
  const riskFillId = `sector-risk-fill-${chartGradientUid}`;

  return (
    <section
      data-testid="sector-performance-trend-widget"
      aria-labelledby="sector-performance-trend-heading"
      className="bg-white border border-slate-200 rounded-lg"
    >
      {/* Header & Lens Switch */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="sector-performance-trend-heading"
            className="font-display text-sm font-semibold text-slate-950"
          >
            Sector Performance Trend (12-Month Historical Benchmark)
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{trend.sector.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{trend.peerCount} sector peers</span>
            <span aria-hidden="true">·</span>
            <span>Jan &apos;26 - Dec &apos;26</span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Sector trend analytical lens"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
        >
          <button
            type="button"
            data-testid="sector-trend-mode-valuation"
            aria-pressed={mode === 'valuation'}
            onClick={() => setMode('valuation')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'valuation'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
            <span>Valuation Growth</span>
          </button>
          <button
            type="button"
            data-testid="sector-trend-mode-volatility"
            aria-pressed={mode === 'volatility'}
            onClick={() => setMode('volatility')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'volatility'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>Risk Volatility</span>
          </button>
        </div>
      </div>

      {/* 4-Column Metric Summary Strip */}
      {mode === 'valuation' ? (
        <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">
              {corporation.shortName} 12M Growth
            </dt>
            <dd
              data-testid="sector-trend-corp-growth"
              className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                trend.corp12mGrowthPct >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {trend.corp12mGrowthPct >= 0 ? '+' : ''}
              {trend.corp12mGrowthPct.toFixed(1)}%
            </dd>
            <div className="mt-0.5 text-xs text-slate-500">
              {trend.valuationBasisLabel}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">
              {trend.sector.shortLabel} Peer Mean (12M)
            </dt>
            <dd
              data-testid="sector-trend-peer-growth"
              className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
            >
              {trend.sector12mGrowthPct >= 0 ? '+' : ''}
              {trend.sector12mGrowthPct.toFixed(1)}%
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Index {(100 + trend.sector12mGrowthPct).toFixed(1)} vs 100.0 Jan
            </div>
          </div>

          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">Relative Sector Spread</dt>
            <dd
              className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                trend.relativeOutperformancePct >= 0
                  ? 'text-indigo-700'
                  : 'text-amber-700'
              }`}
            >
              {trend.relativeOutperformancePct >= 0 ? '+' : ''}
              {trend.relativeOutperformancePct.toFixed(1)} pts
            </dd>
            <div className="mt-0.5 text-xs text-slate-500">
              {trend.relativeOutperformancePct >= 0
                ? 'Outperforming sector index'
                : 'Trailing sector peer index'}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">Sector Momentum Rank</dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
              #{trend.corpRankInSector}{' '}
              <span className="text-sm font-normal text-slate-400">
                / {trend.peerCount}
              </span>
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Dec &apos;26 Index {(100 + trend.corp12mGrowthPct).toFixed(1)}
            </div>
          </div>
        </dl>
      ) : (
        <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">
              Sector-Wide Risk Volatility (12M)
            </dt>
            <dd
              data-testid="sector-trend-volatility-kpi"
              className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums"
            >
              {trend.sector12mVolatilityPts.toFixed(1)} pts
            </dd>
            <div className="mt-0.5 text-xs text-slate-500">
              Peak swing in {trend.peakVolatilityMonth}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">
              {corporation.shortName} Jurisdiction Risk
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
              {trend.currentCorpRisk.toFixed(1)}
              <span className="text-sm font-normal text-slate-400"> / 100</span>
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Jan &apos;26 baseline {trend.points[0].corpRiskScore.toFixed(1)}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">
              {trend.sector.shortLabel} Sector Mean Risk
            </dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
              {trend.currentSectorAvgRisk.toFixed(1)}
              <span className="text-sm font-normal text-slate-400"> / 100</span>
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              {trend.currentCorpRisk <= trend.currentSectorAvgRisk
                ? `${(trend.currentSectorAvgRisk - trend.currentCorpRisk).toFixed(1)} pts below sector mean`
                : `${(trend.currentCorpRisk - trend.currentSectorAvgRisk).toFixed(1)} pts above sector mean`}
            </div>
          </div>

          <div className="px-5 py-3.5">
            <dt className="text-xs text-slate-500">Cross-Peer Risk Spread</dt>
            <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
              {trend.points[11].sectorRiskSpreadPts.toFixed(1)} pts
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Range {trend.points[11].sectorMinRisk.toFixed(0)}-
              {trend.points[11].sectorMaxRisk.toFixed(0)} across peers
            </div>
          </div>
        </dl>
      )}

      {/* Recharts 12-Month Trajectory */}
      <div className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          {mode === 'valuation' ? (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <span className="w-3 h-0.5 bg-indigo-600 inline-block" aria-hidden="true" />
                <span>{corporation.shortName} Valuation Index</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span
                  className="w-3 h-0.5 border-t-2 border-dashed border-slate-500 inline-block"
                  aria-hidden="true"
                />
                <span>{trend.sector.shortLabel} Peer Average</span>
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <span className="w-3 h-0.5 bg-indigo-600 inline-block" aria-hidden="true" />
                <span>{corporation.shortName} Risk Score (Left Axis)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <span
                  className="w-3 h-0.5 border-t-2 border-dashed border-amber-600 inline-block"
                  aria-hidden="true"
                />
                <span>{trend.sector.shortLabel} Mean Risk (Left Axis)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 bg-slate-300 rounded-xs inline-block" aria-hidden="true" />
                <span>Monthly Volatility Swing (Right Axis, pts)</span>
              </span>
            </div>
          )}
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            12 monthly observations
          </span>
        </div>

        <div className="h-[280px] w-full" data-testid="sector-trend-chart-container">
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'valuation' ? (
              <ComposedChart
                data={trend.points}
                margin={{ top: 8, right: 14, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id={valFillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4338CA" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#4338CA" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={valuationDomain}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <ReferenceLine
                  y={100}
                  stroke="#94A3B8"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Jan = 100',
                    position: 'insideTopLeft',
                    fill: '#64748B',
                    fontSize: 10,
                  }}
                />
                <Tooltip
                  content={
                    <SectorTrendTooltip
                      mode="valuation"
                      corpShortName={corporation.shortName}
                      sectorShortLabel={trend.sector.shortLabel}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="sectorValuationIndex"
                  name={`${trend.sector.shortLabel} Peer Index`}
                  stroke="#64748B"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="corpValuationIndex"
                  name={`${corporation.shortName} Index`}
                  stroke="#4338CA"
                  strokeWidth={2.5}
                  fill={`url(#${valFillId})`}
                  dot={{ r: 3, fill: '#4338CA', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#312E81' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            ) : (
              <ComposedChart
                data={trend.points}
                margin={{ top: 8, right: 10, left: 0, bottom: 4 }}
              >
                <defs>
                  <linearGradient id={riskFillId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D97706" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#D97706" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="monthLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="risk"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={38}
                />
                <YAxis
                  yAxisId="vol"
                  orientation="right"
                  domain={[0, maxVolAxis]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                  tickFormatter={(v: number) => `${v}p`}
                />
                <Tooltip
                  content={
                    <SectorTrendTooltip
                      mode="volatility"
                      corpShortName={corporation.shortName}
                      sectorShortLabel={trend.sector.shortLabel}
                    />
                  }
                />
                <Bar
                  yAxisId="vol"
                  dataKey="sectorRiskVolatilityPts"
                  name="Sector Volatility (pts)"
                  fill="#CBD5E1"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={26}
                  isAnimationActive={false}
                />
                <Area
                  yAxisId="risk"
                  type="monotone"
                  dataKey="sectorAvgRisk"
                  name={`${trend.sector.shortLabel} Mean Risk`}
                  stroke="#D97706"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  fill={`url(#${riskFillId})`}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="risk"
                  type="monotone"
                  dataKey="corpRiskScore"
                  name={`${corporation.shortName} Risk`}
                  stroke="#4338CA"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#4338CA', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#312E81' }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Sector Peer Constituent Comparison Table */}
        <div className="mt-4 pt-4 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-slate-800">
              {trend.sector.label} Constituents (12M Valuation &amp; Risk Dispersion)
            </h3>
            <span className="text-xs text-slate-500">
              Select a peer to switch active corporation
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Corporation</th>
                  <th className="py-2 px-3 font-medium text-right">Valuation</th>
                  <th className="py-2 px-3 font-medium text-right">12M Growth</th>
                  <th className="py-2 px-3 font-medium text-right">Current Risk</th>
                  <th className="py-2 pl-3 font-medium text-right">12M Risk Vol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trend.peers.map((peer) => (
                  <tr
                    key={peer.corporationId}
                    className={
                      peer.isCurrent ? 'bg-indigo-50/55' : 'hover:bg-slate-50 transition-colors'
                    }
                  >
                    <td className="py-2 pr-3">
                      {peer.isCurrent ? (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-indigo-950">
                            {peer.shortName}
                          </span>
                          <span className="text-[11px] font-mono text-indigo-700 tabular-nums">
                            {peer.ticker} · Active
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`sector-peer-btn-${peer.corporationId}`}
                          onClick={() => onSelectCorporation(peer.corporationId)}
                          className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-indigo-700 transition-colors cursor-pointer"
                        >
                          <span>{peer.shortName}</span>
                          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                            {peer.ticker}
                          </span>
                          <ArrowUpRight className="w-3 h-3 text-slate-400" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {peer.valuationLabel}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        peer.growth12mPct >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {peer.growth12mPct >= 0 ? '+' : ''}
                      {peer.growth12mPct.toFixed(1)}%
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                      {peer.currentRiskScore.toFixed(1)} / 100
                    </td>
                    <td className="py-2 pl-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {peer.riskVolatility12mPts.toFixed(1)} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
