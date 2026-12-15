import { ArrowUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import {
  buildExecutiveTurnoverSummary,
  type ExecutiveTurnoverYearPoint,
} from '../utils/executiveTurnover';

interface ExecutiveTurnoverChartProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

type TurnoverMetricMode = 'rates' | 'counts';

interface TooltipPayloadItem {
  payload?: ExecutiveTurnoverYearPoint;
}

function TurnoverTooltip({
  active,
  payload,
  metricMode,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  metricMode: TurnoverMetricMode;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const pt = payload[0].payload;
  const primaryNote = pt.keyTransitions[0];

  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs max-w-[260px]">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display font-semibold text-slate-950">FY {pt.yearLabel}</span>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          Sector avg {pt.sectorBenchmarkPct.toFixed(1)}%
        </span>
      </div>

      <dl className="mt-2 pt-2 border-t border-slate-100 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600 inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#304FD6] inline-block" aria-hidden="true" />
            C-Suite
          </dt>
          <dd className="font-semibold text-[#304FD6]">
            {metricMode === 'rates'
              ? `${pt.cSuiteChurnPct.toFixed(1)}% (${pt.cSuiteChanges})`
              : `${pt.cSuiteChanges} changes (${pt.cSuiteChurnPct.toFixed(1)}%)`}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600 inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0F766E] inline-block" aria-hidden="true" />
            Board
          </dt>
          <dd className="font-semibold text-[#0F766E]">
            {metricMode === 'rates'
              ? `${pt.boardChurnPct.toFixed(1)}% (${pt.boardChanges})`
              : `${pt.boardChanges} changes (${pt.boardChurnPct.toFixed(1)}%)`}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100">
          <dt className="font-sans text-slate-700 font-medium">Combined Churn</dt>
          <dd className="font-semibold text-slate-950">
            {metricMode === 'rates'
              ? `${pt.totalChurnPct.toFixed(1)}%`
              : `${pt.totalChanges} total`}
          </dd>
        </div>
      </dl>

      {primaryNote && (
        <p className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600 leading-snug">
          {primaryNote}
        </p>
      )}
    </div>
  );
}

export function ExecutiveTurnoverChart({
  corporation,
  onInspectEntityOnMap,
}: ExecutiveTurnoverChartProps) {
  const [metricMode, setMetricMode] = useState<TurnoverMetricMode>('rates');

  const summary = useMemo(
    () => buildExecutiveTurnoverSummary(corporation),
    [corporation]
  );

  const sectorBenchmark = summary.years[0]?.sectorBenchmarkPct ?? 12.0;

  return (
    <section
      data-testid="executive-turnover-chart"
      aria-labelledby="executive-turnover-heading"
      className="m3-glass-card p-6 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div>
          <h2
            id="executive-turnover-heading"
            className="font-display text-base font-semibold text-slate-950"
          >
            Executive &amp; Board Turnover
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            2022-2026 · {summary.stabilityBand} · {summary.trendDirection}
          </p>
        </div>

        <div
          className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          role="group"
          aria-label="Executive turnover display metric"
        >
          <button
            type="button"
            data-testid="turnover-view-rates"
            aria-pressed={metricMode === 'rates'}
            onClick={() => setMetricMode('rates')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              metricMode === 'rates'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Churn Rate (%)
          </button>
          <button
            type="button"
            data-testid="turnover-view-headcount"
            aria-pressed={metricMode === 'counts'}
            onClick={() => setMetricMode('counts')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              metricMode === 'counts'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Transition Count
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200/70">
        <div>
          <dt className="text-xs text-slate-500">5-Year Avg Churn</dt>
          <dd
            data-testid="turnover-avg-churn"
            className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
          >
            {summary.fiveYearAvgChurnPct.toFixed(1)}%
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            vs {sectorBenchmark.toFixed(1)}% sector avg
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Peak Churn Year</dt>
          <dd
            data-testid="turnover-peak-year"
            className="mt-1 font-mono text-xl font-semibold text-indigo-700 tabular-nums"
          >
            {summary.peakYearLabel}{' '}
            <span className="text-sm font-normal text-slate-500">
              · {summary.peakChurnPct.toFixed(1)}%
            </span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            Latest {summary.latestYearChurnPct.toFixed(1)}% (2026)
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Total 5Y Transitions</dt>
          <dd
            data-testid="turnover-total-changes"
            className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
          >
            {summary.totalTransitionsCount}{' '}
            <span className="text-sm font-normal text-slate-500">changes</span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            C-suite &amp; board combined
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Avg Leadership Tenure</dt>
          <dd
            data-testid="turnover-avg-tenure"
            className="mt-1 font-mono text-xl font-semibold text-teal-800 tabular-nums"
          >
            {summary.cSuiteAvgTenureYears}y{' '}
            <span className="text-sm font-normal text-slate-500">
              · {summary.boardAvgTenureYears}y board
            </span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            C-suite vs non-exec continuity
          </div>
        </div>
      </dl>

      {/* Main 2-Column Content: 5-Year Recharts LineChart + Succession Ledger */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Line Chart */}
        <div className="lg:col-span-7 flex flex-col">
          {/* Inline Series Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#304FD6] inline-block" aria-hidden="true" />
                <span className="font-medium text-slate-800">C-Suite</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#0F766E] inline-block" aria-hidden="true" />
                <span className="font-medium text-slate-800">Board</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3.5 h-0 border-t-2 border-dashed border-[#1E1B4B] inline-block"
                  aria-hidden="true"
                />
                <span className="font-medium text-slate-800">Combined</span>
              </span>
            </div>

            {metricMode === 'rates' && (
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                Sector benchmark {sectorBenchmark.toFixed(1)}%
              </span>
            )}
          </div>

          <div className="w-full h-[280px]" data-testid="chart-executive-turnover">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={summary.years}
                margin={{ top: 18, right: 20, left: -6, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="yearLabel"
                  tick={{
                    fontSize: 11,
                    fill: '#475569',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={metricMode === 'rates'}
                  domain={metricMode === 'rates' ? [0, 'auto'] : [0, 'auto']}
                  tickFormatter={(v) => (metricMode === 'rates' ? `${v}%` : String(v))}
                  tick={{
                    fontSize: 11,
                    fill: '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                />

                {metricMode === 'rates' && (
                  <ReferenceLine
                    y={sectorBenchmark}
                    stroke="#64748B"
                    strokeDasharray="3 3"
                    strokeWidth={1.2}
                    label={{
                      value: `Sector avg ${sectorBenchmark.toFixed(1)}%`,
                      position: 'insideTopRight',
                      fill: '#64748B',
                      fontSize: 10,
                      fontFamily: 'IBM Plex Mono, monospace',
                    }}
                  />
                )}

                <Tooltip
                  cursor={{ stroke: 'rgba(48, 79, 214, 0.28)', strokeWidth: 1.5 }}
                  content={<TurnoverTooltip metricMode={metricMode} />}
                />

                <Line
                  type="monotone"
                  dataKey={metricMode === 'rates' ? 'cSuiteChurnPct' : 'cSuiteChanges'}
                  name="C-Suite"
                  stroke="#304FD6"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#304FD6', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: '#304FD6', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey={metricMode === 'rates' ? 'boardChurnPct' : 'boardChanges'}
                  name="Board"
                  stroke="#0F766E"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey={metricMode === 'rates' ? 'totalChurnPct' : 'totalChanges'}
                  name="Combined"
                  stroke="#1E1B4B"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3, fill: '#1E1B4B', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 4.5, fill: '#1E1B4B', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Leadership Succession Ledger */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-slate-200/70">
            <h3 className="font-display text-xs font-semibold text-slate-900">
              Leadership Succession Ledger
            </h3>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {summary.notableTransitions.length} annual milestones
            </span>
          </div>

          <ul
            data-testid="turnover-succession-ledger"
            className="divide-y divide-slate-200/70 text-xs"
          >
            {summary.notableTransitions.map((item) => (
              <li
                key={item.id}
                className="py-2.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    <span className="font-semibold text-slate-800">{item.year}</span>
                    <span aria-hidden="true"> · </span>
                    <span
                      className={
                        item.roleGroup === 'C-Suite' ? 'text-[#304FD6]' : 'text-[#0F766E]'
                      }
                    >
                      {item.roleGroup}
                    </span>
                  </div>
                  <p className="mt-0.5 text-slate-700 leading-snug">{item.summary}</p>
                </div>

                {item.entityId && (
                  <button
                    type="button"
                    data-testid={`turnover-inspect-${item.year}`}
                    onClick={() => onInspectEntityOnMap(item.entityId!)}
                    className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 transition-colors pt-0.5"
                  >
                    <span>Inspect</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
