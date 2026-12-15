import { MessageSquareQuote, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
  buildGovernanceSentimentTrend,
  type ScoredTickerHeadline,
  type SentimentCategoryFilter,
} from '../utils/governanceSentiment';
import type { CorporateNewsItem } from '../utils/newsTicker';

interface GovernanceSentimentChartProps {
  corporation: Corporation;
  liveTickerItems?: CorporateNewsItem[];
}

const FILTER_OPTIONS: Array<{ id: SentimentCategoryFilter; label: string }> = [
  { id: 'all', label: 'All Wire' },
  { id: 'governance', label: 'Governance' },
  { id: 'regulatory', label: 'Regulatory' },
  { id: 'financial', label: 'Financial' },
];

function getPostureClass(posture: 'Constructive' | 'Balanced' | 'Cautious'): string {
  if (posture === 'Constructive') return 'text-emerald-700';
  if (posture === 'Cautious') return 'text-rose-700';
  return 'text-purple-700';
}

function getScoreTextClass(score: number): string {
  if (score >= 12) return 'text-emerald-700';
  if (score <= -12) return 'text-rose-700';
  return 'text-slate-700';
}

function formatSignedScore(score: number): string {
  if (score > 0) return `+${score}`;
  return `${score}`;
}

export function GovernanceSentimentChart({
  corporation,
  liveTickerItems = [],
}: GovernanceSentimentChartProps) {
  const [filter, setFilter] = useState<SentimentCategoryFilter>('all');
  const [selectedHeadlineId, setSelectedHeadlineId] = useState<string | null>(null);

  const summary = useMemo(
    () => buildGovernanceSentimentTrend(corporation, liveTickerItems, filter),
    [corporation, liveTickerItems, filter]
  );

  useEffect(() => {
    setSelectedHeadlineId(summary.headlines[0]?.id ?? null);
  }, [corporation.id, filter, summary.headlines.length]);

  const activeHeadline: ScoredTickerHeadline | undefined =
    summary.headlines.find((h) => h.id === selectedHeadlineId) ?? summary.headlines[0];

  const highlightedPoint = activeHeadline
    ? summary.points[Math.max(0, Math.min(29, activeHeadline.dayOffset))]
    : undefined;

  return (
    <section
      data-testid="governance-sentiment-module"
      aria-labelledby="governance-sentiment-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <MessageSquareQuote className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
              <span>30-Day Ticker Sentiment</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {summary.totalHeadlinesParsed} Headlines Parsed
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {summary.usingLiveHeadlines
                ? `Live Grounding (${summary.liveHeadlineCount}) + Wire Archive`
                : 'Corporate Wire & Governance Corpus'}
            </span>
          </div>
          <h2
            id="governance-sentiment-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Governance Sentiment
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Lexicon-scored headline polarity trajectory and 7-day rolling governance sentiment trend over the past 30 days
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="group"
          aria-label="Filter sentiment headlines by category"
          className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs overflow-x-auto"
        >
          {FILTER_OPTIONS.map((opt) => {
            const isActive = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`sentiment-filter-${opt.id}`}
                aria-pressed={isActive}
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                  isActive ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Column Sentiment KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 border-b border-slate-200/70 bg-white/30">
        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Current Sentiment</dt>
          <dd
            data-testid="sentiment-current-score"
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${getScoreTextClass(
              summary.currentSentiment
            )}`}
          >
            {formatSignedScore(summary.currentSentiment)}
            <span className="text-sm font-normal text-slate-400"> / ±100</span>
          </dd>
          <div className={`mt-1 text-xs font-semibold ${getPostureClass(summary.posture)}`}>
            {summary.posture} Posture
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">30-Day Average</dt>
          <dd className="mt-1 font-mono text-2xl font-bold text-purple-900 tabular-nums">
            {summary.thirtyDayAvg > 0 ? `+${summary.thirtyDayAvg.toFixed(1)}` : summary.thirtyDayAvg.toFixed(1)}
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Rolling 30D mean index
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">30-Day Net Momentum</dt>
          <dd
            className={`mt-1 font-mono text-2xl font-bold tabular-nums inline-flex items-center gap-1.5 ${
              summary.netDelta30d >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {summary.netDelta30d >= 0 ? (
              <TrendingUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <TrendingDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{formatSignedScore(summary.netDelta30d)} pts</span>
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Shift vs 30 days prior
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Headline Polarity Mix</dt>
          <dd className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
            <span className="text-emerald-700">{summary.positiveCount}</span>
            <span className="text-slate-300 mx-1">/</span>
            <span className="text-slate-600">{summary.neutralCount}</span>
            <span className="text-slate-300 mx-1">/</span>
            <span className="text-rose-700">{summary.negativeCount}</span>
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Pos · Neutral · Neg items
          </div>
        </div>
      </dl>

      {/* Main Content Split: 30-Day Line Graph Left + Parsed Ticker Headlines Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
        {/* Left: 30-Day Recharts LineChart */}
        <div className="lg:col-span-7 p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-purple-950">
                <span className="w-3.5 h-0.5 bg-[#7C3AED] inline-block" aria-hidden="true" />
                Daily Sentiment Score
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-teal-800">
                <span
                  className="w-3.5 border-t-2 border-dashed border-[#0D9488] inline-block"
                  aria-hidden="true"
                />
                7-Day Rolling Avg
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
              <span className="w-3 border-t border-dashed border-slate-400 inline-block" aria-hidden="true" />
              0 Neutral Baseline
            </span>
          </div>

          <div className="w-full h-[300px]" data-testid="chart-governance-sentiment">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={summary.points}
                margin={{ top: 14, right: 16, left: -6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="shortDate"
                  interval={4}
                  tick={{
                    fontSize: 11,
                    fill: '#475569',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[-100, 100]}
                  ticks={[-100, -50, 0, 50, 100]}
                  tickFormatter={(v) => (v > 0 ? `+${v}` : `${v}`)}
                  tick={{
                    fontSize: 11,
                    fill: '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(255, 255, 255, 0.94)',
                    backdropFilter: 'blur(18px)',
                    borderColor: 'rgba(255, 255, 255, 0.9)',
                    borderRadius: '16px',
                    boxShadow: '0 12px 28px -8px rgba(76, 29, 149, 0.22)',
                    fontSize: '12px',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const num = Number(value);
                    return [num > 0 ? `+${num}` : `${num}`, String(name)];
                  }}
                  labelFormatter={(label, payload) => {
                    const pt = payload?.[0]?.payload as { topHeadline?: string } | undefined;
                    return pt?.topHeadline ? `${label} · ${pt.topHeadline.slice(0, 56)}` : String(label);
                  }}
                />
                <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="4 4" strokeWidth={1.25} />
                {highlightedPoint && (
                  <ReferenceLine
                    x={highlightedPoint.shortDate}
                    stroke="#7C3AED"
                    strokeOpacity={0.35}
                    strokeWidth={2}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="movingAvg7d"
                  name="7-Day Rolling Avg"
                  stroke="#0D9488"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  animationDuration={220}
                />
                <Line
                  type="monotone"
                  dataKey="sentimentScore"
                  name="Daily Sentiment"
                  stroke="#7C3AED"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, fill: '#7C3AED', stroke: '#FFFFFF', strokeWidth: 2 }}
                  animationDuration={220}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {highlightedPoint && activeHeadline && (
            <div className="rounded-2xl bg-white/60 border border-white/85 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="font-mono font-semibold text-purple-800 mr-2">
                  {highlightedPoint.shortDate}
                </span>
                <span className="text-slate-700 font-medium">{activeHeadline.headline}</span>
              </div>
              <span
                className={`font-mono font-bold tabular-nums shrink-0 ${getScoreTextClass(
                  activeHeadline.sentimentScore
                )}`}
              >
                {formatSignedScore(activeHeadline.sentimentScore)} pts
              </span>
            </div>
          )}
        </div>

        {/* Right: Parsed Ticker Headlines Stream */}
        <div
          data-testid="sentiment-headlines-feed"
          className="lg:col-span-5 p-6 bg-white/35 flex flex-col gap-3"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-950">
              Parsed Ticker Headlines
            </h3>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              Click to highlight date
            </span>
          </div>

          <ul className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {summary.headlines.map((item) => {
              const isSelected = activeHeadline?.id === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    data-testid={`sentiment-headline-${item.id}`}
                    onClick={() => setSelectedHeadlineId(item.id)}
                    className={`w-full text-left rounded-2xl p-3 border transition-all ${
                      isSelected
                        ? 'bg-white/95 border-purple-300 shadow-xs'
                        : 'bg-white/60 border-white/80 hover:bg-white/85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono text-slate-500 uppercase tracking-wider">
                        {item.category} · {item.publishedLabel}
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${getScoreTextClass(
                          item.sentimentScore
                        )}`}
                      >
                        {item.polarity === 'positive'
                          ? 'Positive'
                          : item.polarity === 'negative'
                            ? 'Negative'
                            : 'Neutral'}{' '}
                        {formatSignedScore(item.sentimentScore)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-900 leading-snug">
                      {item.headline}
                    </div>
                    {item.drivers.length > 0 && (
                      <div className="mt-1.5 text-[11px] font-mono text-slate-500 truncate">
                        Signals: {item.drivers.join(' · ')}
                      </div>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
