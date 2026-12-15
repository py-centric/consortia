import { AlertTriangle, ArrowUpRight, CalendarClock, TrendingDown, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getUpcomingCorporateEvents } from '../data/timelines';
import type { Corporation, TimelineEventCategory } from '../types/corporate';
import type { AggregatedCorporationRisk } from '../utils/aggregatedRisk';
import {
  buildProjectedRiskTrend,
  type ProjectedRiskPoint,
} from '../utils/projectedRiskTrend';

interface ProjectedRiskTrendChartProps {
  corporation: Corporation;
  aggregatedRisk: AggregatedCorporationRisk;
  onInspectEntityOnMap: (entityId: string) => void;
}

type ProjectionScenario = 'base' | 'stress';

const CATEGORY_LABELS: Record<TimelineEventCategory, string> = {
  acquisition: 'Acquisition',
  divestiture: 'Divestiture',
  'joint-venture': 'Joint Venture',
  milestone: 'Regulatory / Milestone',
};

function RiskTrendTooltip({
  active,
  payload,
  scenario,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ProjectedRiskPoint }>;
  scenario: ProjectionScenario;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const pt = payload[0].payload;
  const activeScore = scenario === 'stress' ? pt.stressScore : pt.projectedScore;
  const delta = Math.round((activeScore - pt.baselineScore) * 10) / 10;

  return (
    <div className="m3-glass-modal rounded-2xl px-3.5 py-3 max-w-[290px] text-xs shadow-lg">
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-200/70">
        <span className="font-display font-bold text-slate-950">{pt.monthLabel}</span>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          Month {pt.monthIndex + 1} / 12
        </span>
      </div>

      <dl className="mt-2 space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-600">
            {scenario === 'stress' ? 'Stress-Case Risk' : 'Projected Risk'}
          </dt>
          <dd
            className={`font-mono font-bold tabular-nums ${
              activeScore >= 70
                ? 'text-red-700'
                : activeScore >= 40
                  ? 'text-indigo-700'
                  : 'text-emerald-700'
            }`}
          >
            {activeScore.toFixed(1)} / 100
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Status-Quo Baseline</dt>
          <dd className="font-mono text-slate-700 tabular-nums">
            {pt.baselineScore.toFixed(1)}
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Event Impact vs Baseline</dt>
          <dd
            className={`font-mono font-semibold tabular-nums ${
              delta > 0 ? 'text-rose-700' : delta < 0 ? 'text-emerald-700' : 'text-slate-600'
            }`}
          >
            {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)} pts
          </dd>
        </div>
      </dl>

      {pt.events.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-slate-200/70 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700">
            Scheduled Timeline Catalyst
          </div>
          {pt.events.map((ev) => (
            <div key={ev.id} className="space-y-0.5">
              <div className="font-medium text-slate-900 leading-snug">{ev.title}</div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>{CATEGORY_LABELS[ev.category]}</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    ev.riskDelta >= 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {ev.riskDelta >= 0 ? `+${ev.riskDelta.toFixed(1)}` : ev.riskDelta.toFixed(1)} pts
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProjectedRiskTrendChart({
  corporation,
  aggregatedRisk,
  onInspectEntityOnMap,
}: ProjectedRiskTrendChartProps) {
  const [scenario, setScenario] = useState<ProjectionScenario>('base');

  const upcomingEvents = useMemo(
    () => getUpcomingCorporateEvents(corporation.id),
    [corporation.id]
  );

  const trend = useMemo(
    () => buildProjectedRiskTrend(corporation, aggregatedRisk, upcomingEvents),
    [corporation, aggregatedRisk, upcomingEvents]
  );

  const activeEndScore =
    scenario === 'stress' ? trend.stressMonth12Score : trend.month12Score;
  const activeNetDelta = Math.round((activeEndScore - trend.currentScore) * 10) / 10;

  const { activePeakScore, activePeakMonthLabel, activeBreachesHighRisk, activeFirstBreachMonthLabel } =
    useMemo(() => {
      if (scenario === 'base') {
        return {
          activePeakScore: trend.peakScore,
          activePeakMonthLabel: trend.peakMonthLabel,
          activeBreachesHighRisk: trend.breachesHighRisk,
          activeFirstBreachMonthLabel: trend.firstBreachMonthLabel,
        };
      }
      let peakPoint = trend.points[0];
      for (const pt of trend.points) {
        if (pt.stressScore > peakPoint.stressScore) {
          peakPoint = pt;
        }
      }
      const firstBreach = trend.points.find(
        (pt) => pt.stressScore >= trend.highRiskThreshold
      );
      return {
        activePeakScore: peakPoint.stressScore,
        activePeakMonthLabel: peakPoint.monthLabel,
        activeBreachesHighRisk: Boolean(firstBreach),
        activeFirstBreachMonthLabel: firstBreach ? firstBreach.monthLabel : null,
      };
    }, [scenario, trend]);

  const eventPoints = useMemo(
    () => trend.points.filter((pt) => pt.events.length > 0),
    [trend.points]
  );

  const chartDomain = useMemo<[number, number]>(() => {
    const scores = trend.points.flatMap((p) => [
      p.baselineScore,
      p.projectedScore,
      p.stressScore,
      p.lowerBound,
      p.upperBound,
    ]);
    const minVal = Math.min(...scores);
    const maxVal = Math.max(...scores, trend.highRiskThreshold);
    const lo = Math.max(0, Math.floor((minVal - 8) / 5) * 5);
    const hi = Math.min(100, Math.ceil((maxVal + 6) / 5) * 5);
    return [lo, Math.max(lo + 20, hi)];
  }, [trend.points, trend.highRiskThreshold]);

  const seriesKey = scenario === 'stress' ? 'stressScore' : 'projectedScore';
  const primaryStroke = scenario === 'stress' ? '#C2410C' : '#304FD6';

  return (
    <section
      data-testid="projected-risk-trend-section"
      aria-labelledby="projected-risk-trend-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="projected-risk-trend-heading"
              className="font-display text-sm font-bold tracking-tight text-slate-950"
            >
              Projected Risk Trend (Next 12 Months)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Forward 12-month jurisdictional risk trajectory combining {corporation.shortName}’s live
            aggregated score with {trend.catalysts.length} upcoming timeline{' '}
            {trend.catalysts.length === 1 ? 'event' : 'events'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Projection scenario mode"
          className="m3-glass-pill-group inline-flex items-center gap-1 p-1 rounded-full shrink-0"
        >
          <button
            type="button"
            data-testid="projected-risk-mode-base"
            onClick={() => setScenario('base')}
            aria-pressed={scenario === 'base'}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
              scenario === 'base'
                ? 'm3-glass-pill-active font-semibold'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Base Forecast
          </button>
          <button
            type="button"
            data-testid="projected-risk-mode-stress"
            onClick={() => setScenario('stress')}
            aria-pressed={scenario === 'stress'}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
              scenario === 'stress'
                ? 'm3-glass-pill-active font-semibold'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Stress Case
          </button>
        </div>
      </div>

      {/* Compact Projection Metrics Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/60 border-b border-slate-200/60 bg-white/40">
        <div className="px-5 py-3">
          <dt className="text-[11px] text-slate-500">Current Baseline</dt>
          <dd className="mt-0.5 font-mono text-lg font-bold text-slate-950 tabular-nums">
            {trend.currentScore.toFixed(1)}
            <span className="text-xs font-normal text-slate-400"> / 100</span>
          </dd>
        </div>

        <div className="px-5 py-3">
          <dt className="text-[11px] text-slate-500">12-Month Outlook</dt>
          <dd
            data-testid="projected-risk-12m"
            className="mt-0.5 flex items-baseline gap-2 font-mono text-lg font-bold tabular-nums"
          >
            <span
              className={
                activeEndScore >= 70
                  ? 'text-red-700'
                  : activeEndScore >= 40
                    ? 'text-indigo-700'
                    : 'text-emerald-700'
              }
            >
              {activeEndScore.toFixed(1)}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
                activeNetDelta > 0
                  ? 'text-rose-700'
                  : activeNetDelta < 0
                    ? 'text-emerald-700'
                    : 'text-slate-500'
              }`}
            >
              {activeNetDelta > 0 ? (
                <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {activeNetDelta > 0 ? `+${activeNetDelta.toFixed(1)}` : activeNetDelta.toFixed(1)}
            </span>
          </dd>
        </div>

        <div className="px-5 py-3">
          <dt className="text-[11px] text-slate-500">Projected Peak</dt>
          <dd
            data-testid="projected-risk-peak"
            className="mt-0.5 font-mono text-lg font-bold text-slate-950 tabular-nums"
          >
            {activePeakScore.toFixed(1)}
            <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
              in {activePeakMonthLabel}
            </span>
          </dd>
        </div>

        <div className="px-5 py-3">
          <dt className="text-[11px] text-slate-500">Threshold Status (70.0)</dt>
          <dd className="mt-1 flex items-center gap-1.5 text-xs font-semibold">
            {activeBreachesHighRisk ? (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                <span className="text-red-700">
                  Breach projected ({activeFirstBreachMonthLabel})
                </span>
              </>
            ) : (
              <span className="text-emerald-700">Remains below high-risk threshold</span>
            )}
          </dd>
        </div>
      </dl>

      {/* Main Recharts ComposedChart */}
      <div className="px-4 sm:px-5 pt-4 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0.5 rounded-full inline-block"
                style={{ backgroundColor: primaryStroke }}
                aria-hidden="true"
              />
              <span className="text-slate-700 font-medium">
                {scenario === 'stress' ? 'Stress-Case Projection' : 'Event-Adjusted Projection'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 border-t-2 border-dashed border-slate-400 inline-block"
                aria-hidden="true"
              />
              <span>Status-Quo Baseline</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 border border-white inline-block shadow-xs" aria-hidden="true" />
              <span>Timeline Event Catalyst</span>
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            Horizon: {trend.points[0]?.monthLabel} - {trend.points[trend.points.length - 1]?.monthLabel}
          </span>
        </div>

        <div className="w-full h-[265px]" data-testid="chart-projected-risk-trend">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={trend.points}
              margin={{ top: 18, right: 36, left: -4, bottom: 4 }}
            >
              <defs>
                <linearGradient id={`riskArea-${corporation.id}-${scenario}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={primaryStroke} stopOpacity={0.28} />
                  <stop offset="95%" stopColor={primaryStroke} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="monthLabel"
                padding={{ left: 10, right: 16 }}
                tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                domain={chartDomain}
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<RiskTrendTooltip scenario={scenario} />} />

              <ReferenceLine
                y={trend.highRiskThreshold}
                stroke="#DC2626"
                strokeDasharray="4 4"
                strokeWidth={1.4}
                label={{
                  value: `High Risk (${trend.highRiskThreshold})`,
                  position: 'insideTopRight',
                  fill: '#B91C1C',
                  fontSize: 10,
                  fontFamily: 'IBM Plex Mono, monospace',
                }}
              />

              <Line
                type="monotone"
                dataKey="baselineScore"
                stroke="#94A3B8"
                strokeWidth={1.6}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4, fill: '#64748B' }}
                animationDuration={220}
              />

              <Area
                type="monotone"
                dataKey={seriesKey}
                stroke={primaryStroke}
                strokeWidth={2.5}
                fill={`url(#riskArea-${corporation.id}-${scenario})`}
                dot={{ r: 3, fill: '#FFFFFF', stroke: primaryStroke, strokeWidth: 2 }}
                activeDot={{ r: 5.5, fill: primaryStroke, stroke: '#FFFFFF', strokeWidth: 2 }}
                animationDuration={240}
              />

              {eventPoints.map((pt) => {
                const isUp = pt.eventDelta >= 0;
                return (
                  <ReferenceDot
                    key={`cat-dot-${pt.monthKey}`}
                    x={pt.monthLabel}
                    y={scenario === 'stress' ? pt.stressScore : pt.projectedScore}
                    r={6}
                    fill={isUp ? '#EA580C' : '#059669'}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                );
              })}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Upcoming Corporate Event Catalysts Strip */}
      {trend.catalysts.length > 0 && (
        <div className="px-5 py-3.5 border-t border-slate-200/70 bg-white/45">
          <div className="text-[11px] font-semibold text-slate-500 mb-2.5">
            Upcoming Timeline Catalysts Driving the 12-Month Forecast
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {trend.catalysts.map((ev) => {
              const isIncrease = ev.riskDelta >= 0;
              return (
                <div
                  key={ev.id}
                  className="rounded-2xl bg-white/75 border border-white/90 px-3.5 py-2.5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-slate-600 tabular-nums">
                        {ev.displayDate} · {CATEGORY_LABELS[ev.category]}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          isIncrease ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {isIncrease ? `+${ev.riskDelta.toFixed(1)}` : ev.riskDelta.toFixed(1)} pts
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-950 leading-snug">
                      {ev.title}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                      {ev.strategicImpact}
                    </p>
                  </div>

                  {ev.relatedEntityId && (
                    <button
                      type="button"
                      onClick={() => onInspectEntityOnMap(ev.relatedEntityId!)}
                      className="self-start inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 transition-colors"
                    >
                      <span>Inspect affected entity</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
