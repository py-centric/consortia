import { ArrowUpRight, Compass, Crosshair } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import {
  buildMarketLandscape,
  type MarketCompetitorPoint,
  type MarketLandscapeAxisMetric,
  type StrategicQuadrantName,
} from '../utils/marketLandscape';

interface MarketLandscapeChartProps {
  corporation: Corporation;
  onSelectCorporation?: (corporationId: string) => void;
}

const QUADRANT_ORDER: StrategicQuadrantName[] = [
  'Category Leaders',
  'High-Growth Disruptors',
  'Incumbent Scale',
  'Niche Challengers',
];

function getQuadrantColor(quadrant: StrategicQuadrantName): string {
  switch (quadrant) {
    case 'Category Leaders':
      return '#304FD6';
    case 'High-Growth Disruptors':
      return '#0284C7';
    case 'Incumbent Scale':
      return '#D97706';
    case 'Niche Challengers':
      return '#64748B';
  }
}

function getQuadrantBadgeClasses(quadrant: StrategicQuadrantName): string {
  switch (quadrant) {
    case 'Category Leaders':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200/80';
    case 'High-Growth Disruptors':
      return 'bg-sky-50 text-sky-800 border-sky-200/80';
    case 'Incumbent Scale':
      return 'bg-amber-50 text-amber-800 border-amber-200/80';
    case 'Niche Challengers':
      return 'bg-slate-100 text-slate-700 border-slate-200/90';
  }
}

interface LandscapeTooltipEntry {
  payload?: MarketCompetitorPoint;
}

function LandscapeTooltip({
  active,
  payload,
  axisLabel,
}: {
  active?: boolean;
  payload?: LandscapeTooltipEntry[];
  axisLabel: string;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const pt = payload[0].payload;
  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs max-w-[260px]">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display font-semibold text-slate-950">{pt.name}</span>
        <span className="font-mono text-[10px] text-slate-500">{pt.ticker}</span>
      </div>
      <div className="mt-0.5 text-[11px] font-medium text-indigo-800">{pt.quadrant}</div>
      <dl className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600">Market Share</dt>
          <dd className="font-semibold text-slate-950">{pt.marketSharePct.toFixed(1)}%</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600">{axisLabel}</dt>
          <dd className="font-semibold text-slate-950">{pt.yValue}/100</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600">Est. Revenue</dt>
          <dd className="font-semibold text-slate-950">${pt.annualRevenueUsdB.toFixed(1)}B</dd>
        </div>
      </dl>
    </div>
  );
}

interface CustomScatterShapeProps {
  cx?: number;
  cy?: number;
  payload?: MarketCompetitorPoint;
  selectedPointId: string;
  labeledIds: Set<string>;
  xDomainMaxPct: number;
  onSelectPoint: (pointId: string) => void;
}

function LandscapeDotShape({
  cx,
  cy,
  payload,
  selectedPointId,
  labeledIds,
  xDomainMaxPct,
  onSelectPoint,
}: CustomScatterShapeProps) {
  if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) {
    return null;
  }

  const isSelected = payload.id === selectedPointId;
  const isSubject = payload.isSubject;
  const baseRadius = isSubject
    ? 9.5
    : isSelected
      ? 8
      : Math.max(5.5, Math.min(8.5, 5 + Math.log10(Math.max(1, payload.annualRevenueUsdB)) * 1.4));

  const fillColor = isSubject
    ? '#304FD6'
    : isSelected
      ? '#0F766E'
      : getQuadrantColor(payload.quadrant);

  const showLabel = labeledIds.has(payload.id);
  const haloPad = isSubject ? 6 : isSelected ? 5 : 0;
  const placeLeft = payload.marketSharePct > xDomainMaxPct * 0.7;
  const dx = placeLeft ? -(baseRadius + haloPad + 6) : baseRadius + haloPad + 6;
  const dy = payload.yValue > 94 ? 13 : payload.yValue < 50 ? -6 : 4;

  return (
    <g
      className="cursor-pointer"
      onClick={() => onSelectPoint(payload.id)}
      role="button"
      aria-label={`${payload.name}: ${payload.marketSharePct.toFixed(1)}% market share`}
    >
      {isSubject && (
        <circle
          cx={cx}
          cy={cy}
          r={baseRadius + 6}
          fill="rgba(48, 79, 214, 0.16)"
          stroke="#304FD6"
          strokeWidth={1.4}
        />
      )}
      {!isSubject && isSelected && (
        <circle
          cx={cx}
          cy={cy}
          r={baseRadius + 5}
          fill="rgba(15, 118, 110, 0.16)"
          stroke="#0F766E"
          strokeWidth={1.4}
        />
      )}
      <circle
        cx={cx}
        cy={cy}
        r={baseRadius}
        fill={fillColor}
        fillOpacity={isSubject || isSelected ? 0.96 : 0.84}
        stroke="#FFFFFF"
        strokeWidth={2}
      />
      {showLabel && (
        <text
          x={cx + dx}
          y={cy + dy}
          textAnchor={placeLeft ? 'end' : 'start'}
          fontSize={isSubject ? 11.5 : 10.5}
          fontWeight={isSubject || isSelected ? 700 : 600}
          fontFamily="Plus Jakarta Sans, sans-serif"
          fill={isSubject ? '#1E3A8A' : isSelected ? '#0F766E' : '#334155'}
          stroke="#FFFFFF"
          strokeWidth={3.5}
          strokeLinejoin="round"
          paintOrder="stroke"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {payload.shortName}
        </text>
      )}
    </g>
  );
}

export function MarketLandscapeChart({
  corporation,
  onSelectCorporation,
}: MarketLandscapeChartProps) {
  const [axisMetric, setAxisMetric] = useState<MarketLandscapeAxisMetric>('innovation');
  const [selectedPointId, setSelectedPointId] = useState<string>(corporation.id);

  useEffect(() => {
    setSelectedPointId(corporation.id);
  }, [corporation.id]);

  const analysis = useMemo(
    () => buildMarketLandscape(corporation, axisMetric),
    [corporation, axisMetric]
  );

  const selectedPoint =
    analysis.points.find((p) => p.id === selectedPointId) ?? analysis.subjectPoint;

  const axisLabel =
    axisMetric === 'innovation' ? 'Innovation Index' : 'Operational Resilience';

  // Collision-free SVG label selection: always label active subject & selected point,
  // then label other peers only when sufficiently separated in normalized plot space.
  const labeledIds = useMemo(() => {
    const chosen = new Set<string>();
    const accepted: MarketCompetitorPoint[] = [];

    const ordered = [...analysis.points].sort((a, b) => {
      if (a.isSubject) return -1;
      if (b.isSubject) return 1;
      if (a.id === selectedPoint.id) return -1;
      if (b.id === selectedPoint.id) return 1;
      return b.marketSharePct - a.marketSharePct;
    });

    for (const pt of ordered) {
      if (pt.isSubject || pt.id === selectedPoint.id) {
        chosen.add(pt.id);
        accepted.push(pt);
        continue;
      }

      const collides = accepted.some((acc) => {
        const dxNorm = Math.abs(pt.marketSharePct - acc.marketSharePct) / Math.max(10, analysis.xDomainMaxPct);
        const dyNorm = Math.abs(pt.yValue - acc.yValue) / 55;
        return dxNorm < 0.17 && dyNorm < 0.14;
      });

      if (!collides) {
        chosen.add(pt.id);
        accepted.push(pt);
      }
    }

    return chosen;
  }, [analysis.points, analysis.xDomainMaxPct, selectedPoint.id]);

  return (
    <section
      data-testid="market-landscape-chart"
      aria-labelledby="market-landscape-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header & Axis Metric Toggle */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="market-landscape-heading"
              className="font-display text-base font-semibold text-slate-950"
            >
              Market Landscape Quadrant
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {analysis.segmentLabel} · {analysis.points.length} tracked players plotted against
            category crosshairs ({analysis.xThresholdPct}% share, {analysis.yThresholdScore} score)
          </p>
        </div>

        <div
          role="group"
          aria-label="Market landscape vertical axis metric"
          className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
        >
          <button
            type="button"
            data-testid="landscape-lens-innovation"
            aria-pressed={axisMetric === 'innovation'}
            onClick={() => setAxisMetric('innovation')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              axisMetric === 'innovation'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Innovation vs. Share
          </button>
          <button
            type="button"
            data-testid="landscape-lens-resilience"
            aria-pressed={axisMetric === 'resilience'}
            onClick={() => setAxisMetric('resilience')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              axisMetric === 'resilience'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Resilience vs. Share
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 border-b border-slate-200/70">
        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Strategic Quadrant</dt>
          <dd
            data-testid="landscape-subject-quadrant"
            className="mt-1 font-display text-base font-bold text-indigo-900"
          >
            {analysis.subjectPoint.quadrant}
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Rank #{analysis.subjectShareRank} share · #{analysis.subjectYRank}{' '}
            {axisMetric === 'innovation' ? 'innovation' : 'resilience'}
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Segment Market Share</dt>
          <dd
            data-testid="landscape-subject-share"
            className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums"
          >
            {analysis.subjectPoint.marketSharePct.toFixed(1)}%
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 truncate">{analysis.segmentLabel}</div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">{axisLabel}</dt>
          <dd
            data-testid="landscape-subject-metric"
            className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums"
          >
            {analysis.subjectPoint.yValue}
            <span className="text-xs font-normal text-slate-400"> / 100</span>
          </dd>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Crosshair threshold {analysis.yThresholdScore}/100
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Nearest Competitor</dt>
          <dd
            data-testid="landscape-nearest-rival"
            className="mt-1 font-display text-base font-bold text-slate-950 truncate"
          >
            {analysis.nearestRival.shortName}
          </dd>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
            {analysis.shareGapPct >= 0
              ? `+${analysis.shareGapPct.toFixed(1)} pts lead`
              : `${analysis.shareGapPct.toFixed(1)} pts gap`}{' '}
            ({analysis.nearestRival.marketSharePct.toFixed(1)}%)
          </div>
        </div>
      </dl>

      {/* Main Content: Quadrant Chart Left | Competitor Selector & Spotlight Right */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          {/* Upper Quadrant Header Indicators */}
          <div className="flex items-center justify-between px-9 text-[11px] font-medium text-slate-500">
            <span className="text-sky-800">High-Growth Disruptors</span>
            <span className="text-indigo-800">Category Leaders</span>
          </div>

          <div className="w-full h-[312px]" data-testid="chart-market-landscape">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 22, bottom: 28, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  type="number"
                  dataKey="marketSharePct"
                  domain={[0, analysis.xDomainMaxPct]}
                  tickFormatter={(v) => `${v}%`}
                  name="Market Share"
                  tick={{ fontSize: 10.5, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  label={{
                    value: 'Segment Market Share (%)',
                    position: 'insideBottom',
                    offset: -14,
                    fontSize: 11,
                    fill: '#475569',
                    fontFamily: 'Plus Jakarta Sans, sans-serif',
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="yValue"
                  domain={[45, 100]}
                  name={axisLabel}
                  tick={{ fontSize: 10.5, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  width={54}
                  label={{
                    value: axisLabel,
                    angle: -90,
                    position: 'insideLeft',
                    offset: 4,
                    style: {
                      textAnchor: 'middle',
                      fontSize: 11,
                      fill: '#475569',
                      fontFamily: 'Plus Jakarta Sans, sans-serif',
                    },
                  }}
                />
                <ZAxis type="number" dataKey="annualRevenueUsdB" range={[110, 420]} />

                {/* 4 Shaded Strategic Quadrants */}
                <ReferenceArea
                  x1={0}
                  x2={analysis.xThresholdPct}
                  y1={analysis.yThresholdScore}
                  y2={100}
                  fill="rgba(14, 165, 233, 0.06)"
                  ifOverflow="extendDomain"
                />
                <ReferenceArea
                  x1={analysis.xThresholdPct}
                  x2={analysis.xDomainMaxPct}
                  y1={analysis.yThresholdScore}
                  y2={100}
                  fill="rgba(48, 79, 214, 0.08)"
                  ifOverflow="extendDomain"
                />
                <ReferenceArea
                  x1={0}
                  x2={analysis.xThresholdPct}
                  y1={45}
                  y2={analysis.yThresholdScore}
                  fill="rgba(100, 116, 139, 0.05)"
                  ifOverflow="extendDomain"
                />
                <ReferenceArea
                  x1={analysis.xThresholdPct}
                  x2={analysis.xDomainMaxPct}
                  y1={45}
                  y2={analysis.yThresholdScore}
                  fill="rgba(217, 119, 6, 0.06)"
                  ifOverflow="extendDomain"
                />

                <ReferenceLine
                  x={analysis.xThresholdPct}
                  stroke="#64748B"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
                <ReferenceLine
                  y={analysis.yThresholdScore}
                  stroke="#64748B"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />

                <Tooltip
                  cursor={{ strokeDasharray: '3 3', stroke: '#94A3B8' }}
                  content={<LandscapeTooltip axisLabel={axisLabel} />}
                />

                <Scatter
                  name="Competitors"
                  data={analysis.points}
                  isAnimationActive={false}
                  shape={(props: unknown) => {
                    const p = props as {
                      cx?: number;
                      cy?: number;
                      payload?: MarketCompetitorPoint;
                    };
                    return (
                      <LandscapeDotShape
                        cx={p.cx}
                        cy={p.cy}
                        payload={p.payload}
                        selectedPointId={selectedPoint.id}
                        labeledIds={labeledIds}
                        xDomainMaxPct={analysis.xDomainMaxPct}
                        onSelectPoint={setSelectedPointId}
                      />
                    );
                  }}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          {/* Lower Quadrant Footer Indicators */}
          <div className="flex items-center justify-between px-9 text-[11px] font-medium text-slate-500">
            <span className="text-slate-600">Niche Challengers</span>
            <span className="text-amber-800">Incumbent Scale</span>
          </div>

          {/* Quadrant Distribution Summary + Strategic Takeaway */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {QUADRANT_ORDER.map((qName) => (
              <div
                key={qName}
                className="px-2.5 py-2 rounded-xl bg-white/55 border border-white/85 flex items-center justify-between gap-2"
              >
                <span className="text-[11px] font-medium text-slate-700 leading-tight">
                  {qName}
                </span>
                <span className="font-mono text-xs font-bold text-slate-950 tabular-nums shrink-0">
                  {analysis.quadrantCounts[qName]}
                </span>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">{analysis.strategicTakeaway}</p>
        </div>

        {/* Right: Selected Competitor Detail Spotlight + Benchmark Roster */}
        <div className="lg:col-span-5 space-y-4">
          <div
            data-testid="landscape-selected-spotlight"
            className="p-4 rounded-2xl bg-white/65 border border-white/90 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Crosshair className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                  <span>
                    {selectedPoint.isSubject ? 'Active Subject' : 'Benchmarked Competitor'}
                  </span>
                </div>
                <h3 className="mt-0.5 font-display text-sm font-bold text-slate-950">
                  {selectedPoint.name}
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 rounded-md border text-[11px] font-medium shrink-0 ${getQuadrantBadgeClasses(
                  selectedPoint.quadrant
                )}`}
              >
                {selectedPoint.quadrant}
              </span>
            </div>

            <dl className="grid grid-cols-3 gap-2 pt-1 font-mono text-xs tabular-nums">
              <div className="p-2 rounded-xl bg-white/70 border border-slate-200/60">
                <dt className="font-sans text-[10px] text-slate-500">Share</dt>
                <dd className="mt-0.5 font-bold text-slate-950">
                  {selectedPoint.marketSharePct.toFixed(1)}%
                </dd>
              </div>
              <div className="p-2 rounded-xl bg-white/70 border border-slate-200/60">
                <dt className="font-sans text-[10px] text-slate-500">Innovation</dt>
                <dd className="mt-0.5 font-bold text-indigo-800">
                  {selectedPoint.innovationScore}/100
                </dd>
              </div>
              <div className="p-2 rounded-xl bg-white/70 border border-slate-200/60">
                <dt className="font-sans text-[10px] text-slate-500">Resilience</dt>
                <dd className="mt-0.5 font-bold text-teal-800">
                  {selectedPoint.resilienceScore}/100
                </dd>
              </div>
            </dl>

            <p className="text-xs text-slate-600 leading-relaxed">{selectedPoint.competitiveNote}</p>

            {selectedPoint.linkedCorporationId &&
              selectedPoint.linkedCorporationId !== corporation.id &&
              onSelectCorporation && (
                <button
                  type="button"
                  onClick={() => onSelectCorporation(selectedPoint.linkedCorporationId!)}
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                >
                  <span>Open {selectedPoint.shortName} Profile</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
          </div>

          <div className="p-4 rounded-2xl bg-white/50 border border-white/85 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 pb-1 border-b border-slate-200/70">
              <span>Tracked Peer Roster</span>
              <span className="font-mono text-slate-500">Share · {axisMetric === 'innovation' ? 'Innov.' : 'Resil.'}</span>
            </div>
            <div data-testid="landscape-competitor-list" className="space-y-1.5">
              {[...analysis.points]
                .sort((a, b) => b.marketSharePct - a.marketSharePct)
                .map((pt) => {
                  const isSelected = pt.id === selectedPoint.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      data-testid={`landscape-peer-${pt.id}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedPointId(pt.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-white/95 border-indigo-500/40 shadow-xs'
                          : 'bg-white/45 border-white/75 hover:bg-white/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: pt.isSubject
                                ? '#304FD6'
                                : getQuadrantColor(pt.quadrant),
                            }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {pt.shortName}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {pt.ticker}
                          </span>
                        </div>
                      </div>
                      <div className="font-mono text-xs tabular-nums shrink-0 text-right">
                        <span className="font-semibold text-slate-900">
                          {pt.marketSharePct.toFixed(1)}%
                        </span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span className="font-semibold text-indigo-800">{pt.yValue}</span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
