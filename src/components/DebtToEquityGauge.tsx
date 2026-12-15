import { Gauge, Scale } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  computeDebtToEquityProfile,
  describeGaugeArc,
  GAUGE_MAX_DE_RATIO,
  gaugeAngleToCartesian,
  ratioToGaugeAngle,
  type LeverageScenario,
} from '../utils/financialLeverage';

interface DebtToEquityGaugeProps {
  corporation: Corporation;
}

const GAUGE_CX = 180;
const GAUGE_CY = 148;
const GAUGE_RADIUS = 110;

const ZONE_SEGMENTS: Array<{
  id: string;
  label: string;
  range: string;
  startRatio: number;
  endRatio: number;
  trackColor: string;
  activeColor: string;
}> = [
  {
    id: 'conservative',
    label: 'Conservative',
    range: '< 0.5x',
    startRatio: 0,
    endRatio: 0.5,
    trackColor: 'rgba(16, 185, 129, 0.22)',
    activeColor: '#059669',
  },
  {
    id: 'balanced',
    label: 'Balanced',
    range: '0.5x-1.0x',
    startRatio: 0.5,
    endRatio: 1.0,
    trackColor: 'rgba(48, 79, 214, 0.22)',
    activeColor: '#304FD6',
  },
  {
    id: 'elevated',
    label: 'Elevated',
    range: '1.0x-1.5x',
    startRatio: 1.0,
    endRatio: 1.5,
    trackColor: 'rgba(245, 158, 11, 0.24)',
    activeColor: '#D97706',
  },
  {
    id: 'high',
    label: 'High',
    range: '1.5x+',
    startRatio: 1.5,
    endRatio: GAUGE_MAX_DE_RATIO,
    trackColor: 'rgba(239, 68, 68, 0.22)',
    activeColor: '#DC2626',
  },
];

const SCALE_TICKS = [0, 0.5, 1.0, 1.5, 2.0, 2.5];

export function DebtToEquityGauge({ corporation }: DebtToEquityGaugeProps) {
  const [scenario, setScenario] = useState<LeverageScenario>('reported');

  const profile = useMemo(
    () => computeDebtToEquityProfile(corporation, scenario),
    [corporation, scenario]
  );

  const needleTip = useMemo(
    () => gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS - 14, profile.needleAngleDeg),
    [profile.needleAngleDeg]
  );

  const needleTail = useMemo(
    () => gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, -10, profile.needleAngleDeg),
    [profile.needleAngleDeg]
  );

  const sectorInner = useMemo(
    () => gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS - 11, profile.sectorAngleDeg),
    [profile.sectorAngleDeg]
  );

  const sectorOuter = useMemo(
    () => gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS + 11, profile.sectorAngleDeg),
    [profile.sectorAngleDeg]
  );

  const activeArcPath = useMemo(() => {
    const safeAngle = Math.max(1.5, profile.needleAngleDeg);
    return describeGaugeArc(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS, 0, safeAngle);
  }, [profile.needleAngleDeg]);

  const vsSectorFormatted =
    profile.vsSectorDelta > 0
      ? `+${profile.vsSectorDelta.toFixed(2)}x above sector`
      : profile.vsSectorDelta < 0
        ? `${Math.abs(profile.vsSectorDelta).toFixed(2)}x below sector`
        : 'At sector median';

  const glowFilterId = `de-gauge-glow-${corporation.id}`;

  return (
    <section
      data-testid="debt-to-equity-section"
      aria-labelledby="debt-to-equity-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-5 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="debt-to-equity-heading"
              className="font-display text-sm font-bold tracking-tight text-slate-950"
            >
              Financial Leverage &amp; Debt-to-Equity Gauge
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            <span>{profile.sectorLabel}</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums">{profile.fiscalPeriod}</span>
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>Credit Profile {profile.creditRating}</span>
          </p>
        </div>

        <div
          role="group"
          aria-label="Financial leverage scenario"
          className="m3-glass-pill-group inline-flex items-center gap-1 p-1 rounded-full shrink-0"
        >
          <button
            type="button"
            data-testid="leverage-mode-reported"
            aria-pressed={scenario === 'reported'}
            onClick={() => setScenario('reported')}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
              scenario === 'reported'
                ? 'm3-glass-pill-active font-semibold'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Reported
          </button>
          <button
            type="button"
            data-testid="leverage-mode-shock"
            aria-pressed={scenario === 'rate-shock'}
            onClick={() => setScenario('rate-shock')}
            className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
              scenario === 'rate-shock'
                ? 'm3-glass-pill-active font-semibold'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Rate Shock (+200 bps)
          </button>
        </div>
      </div>

      {/* Main Content Split: Semicircular Gauge Left + Structured Balance-Sheet Metrics Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/65">
        {/* Left: Precision Radial Gauge */}
        <div className="lg:col-span-5 px-5 py-5 flex flex-col items-center justify-center bg-gradient-to-b from-white/40 to-purple-50/25">
          <div className="w-full max-w-[340px]">
            <svg
              viewBox="0 0 360 236"
              role="img"
              data-testid="debt-to-equity-gauge-svg"
              aria-label={`${corporation.shortName} Debt-to-Equity ratio is ${profile.activeRatio.toFixed(2)}x (${profile.bandLabel}), compared to ${profile.sectorLabel} median of ${profile.sectorMedianDe.toFixed(2)}x`}
              className="w-full h-auto overflow-visible"
            >
              <defs>
                <filter id={glowFilterId} x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <linearGradient id={`hub-grad-${corporation.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="100%" stopColor="#CBD5E1" />
                </linearGradient>
                <radialGradient id={`arch-glass-${corporation.id}`} cx="50%" cy="85%" r="65%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.75)" />
                  <stop offset="100%" stopColor="rgba(219,231,255,0.18)" />
                </radialGradient>
              </defs>

              {/* Translucent interior dial arch */}
              <path
                d={`${describeGaugeArc(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS - 12, 0, 180)} Z`}
                fill={`url(#arch-glass-${corporation.id})`}
              />

              {/* Soft frosted backing arc */}
              <path
                d={describeGaugeArc(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS, 0, 180)}
                fill="none"
                stroke="rgba(255, 255, 255, 0.88)"
                strokeWidth={22}
                strokeLinecap="round"
              />

              {/* Segmented zone tracks */}
              {ZONE_SEGMENTS.map((zone) => {
                const startDeg = ratioToGaugeAngle(zone.startRatio);
                const endDeg = ratioToGaugeAngle(zone.endRatio);
                return (
                  <path
                    key={zone.id}
                    d={describeGaugeArc(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS, startDeg + 1, endDeg - 1)}
                    fill="none"
                    stroke={zone.trackColor}
                    strokeWidth={15}
                    strokeLinecap="butt"
                  />
                );
              })}

              {/* Active ratio luminous arc */}
              <path
                d={activeArcPath}
                fill="none"
                stroke={profile.bandColorHex}
                strokeWidth={15}
                strokeLinecap="round"
                filter={`url(#${glowFilterId})`}
                style={{ transition: 'stroke 200ms ease' }}
              />

              {/* Scale tick labels along outer perimeter */}
              {SCALE_TICKS.map((tick) => {
                const angle = ratioToGaugeAngle(tick);
                const pos = gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS + 25, angle);
                const innerTick = gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS + 8, angle);
                const outerTick = gaugeAngleToCartesian(GAUGE_CX, GAUGE_CY, GAUGE_RADIUS + 13, angle);
                return (
                  <g key={tick}>
                    <line
                      x1={innerTick.x}
                      y1={innerTick.y}
                      x2={outerTick.x}
                      y2={outerTick.y}
                      stroke="#94A3B8"
                      strokeWidth={1.25}
                      strokeLinecap="round"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 3}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#64748B"
                    >
                      {tick === GAUGE_MAX_DE_RATIO ? `${tick.toFixed(1)}x+` : `${tick.toFixed(1)}x`}
                    </text>
                  </g>
                );
              })}

              {/* Sector Median Benchmark marker */}
              <g data-testid="gauge-sector-marker">
                <line
                  x1={sectorInner.x}
                  y1={sectorInner.y}
                  x2={sectorOuter.x}
                  y2={sectorOuter.y}
                  stroke="#0F172A"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <circle
                  cx={sectorOuter.x}
                  cy={sectorOuter.y}
                  r={3.2}
                  fill="#0F172A"
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />
              </g>

              {/* Precision Needle (sweeps freely above readout) */}
              <g data-testid="gauge-needle">
                <line
                  x1={needleTail.x}
                  y1={needleTail.y}
                  x2={needleTip.x}
                  y2={needleTip.y}
                  stroke="#0F172A"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                />
                <circle
                  cx={GAUGE_CX}
                  cy={GAUGE_CY}
                  r={9.5}
                  fill={`url(#hub-grad-${corporation.id})`}
                  stroke="#334155"
                  strokeWidth={2}
                />
                <circle cx={GAUGE_CX} cy={GAUGE_CY} r={3.5} fill={profile.bandColorHex} />
              </g>

              {/* Crisp Readout Positioned Cleanly Below Pivot Hub (Zero Needle Collision) */}
              <text
                x={GAUGE_CX}
                y={192}
                textAnchor="middle"
                fontSize="28"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0F172A"
                data-testid="debt-to-equity-ratio-value"
              >
                {profile.activeRatio.toFixed(2)}x
              </text>
              <text
                x={GAUGE_CX}
                y={210}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fill={profile.bandColorHex}
                data-testid="debt-to-equity-band-label"
              >
                {profile.bandLabel}
              </text>

              {/* Bottom Benchmark Legend inside SVG */}
              <text
                x={GAUGE_CX}
                y={228}
                textAnchor="middle"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
                fill="#475569"
              >
                Sector Median: {profile.sectorMedianDe.toFixed(2)}x ({vsSectorFormatted})
              </text>
            </svg>
          </div>

          {/* Compact Zone Scale Reference (Quiet unboxed inline metadata) */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11px] text-slate-600">
            {ZONE_SEGMENTS.map((zone) => (
              <span key={zone.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2.5 h-1.5 rounded-full inline-block"
                  style={{ backgroundColor: zone.activeColor }}
                  aria-hidden="true"
                />
                <span className="font-medium text-slate-700">{zone.label}</span>
                <span className="font-mono text-slate-400 tabular-nums">{zone.range}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Right: Structured Balance Sheet & Capital Mix Breakdown */}
        <div className="lg:col-span-7 flex flex-col justify-between divide-y divide-slate-200/65">
          {/* 4-Metric Grid */}
          <dl className="grid grid-cols-2 divide-x divide-y divide-slate-200/60">
            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Total Debt</dt>
              <dd
                data-testid="leverage-total-debt"
                className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums"
              >
                {profile.totalDebt}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                {profile.debtSharePct.toFixed(1)}% of total capital
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Shareholders’ Equity</dt>
              <dd
                data-testid="leverage-total-equity"
                className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums"
              >
                {profile.totalEquity}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                {profile.equitySharePct.toFixed(1)}% equity cushion
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Net Debt / EBITDA</dt>
              <dd className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                {profile.netDebtToEbitda}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500">
                {profile.netDebtToEbitda.startsWith('-')
                  ? 'Net cash position'
                  : profile.netDebtToEbitda.includes('Bank')
                    ? 'Regulated Tier-1 capital basis'
                    : 'Operating cash-flow gearing'}
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Interest Coverage (EBIT)</dt>
              <dd
                data-testid="leverage-interest-coverage"
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  profile.activeInterestCoverage < 4
                    ? 'text-red-700'
                    : profile.activeInterestCoverage < 7
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {profile.activeInterestCoverage.toFixed(1)}x
              </dd>
              <div className="mt-0.5 text-xs text-slate-500">
                {scenario === 'rate-shock'
                  ? 'Stressed at +200 bps funding cost'
                  : 'Reported trailing coverage'}
              </div>
            </div>
          </dl>

          {/* Capital Structure Mix Proportion Bar */}
          <div className="px-5 py-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">Capital Structure Mix (Debt vs. Equity)</span>
              <span className="font-mono text-slate-600 tabular-nums">
                Debt {profile.debtSharePct.toFixed(1)}% · Equity {profile.equitySharePct.toFixed(1)}%
              </span>
            </div>

            <div
              className="h-3 w-full rounded-full bg-slate-200/75 overflow-hidden flex shadow-inner"
              role="img"
              aria-label={`Capital structure is ${profile.debtSharePct.toFixed(1)}% debt and ${profile.equitySharePct.toFixed(1)}% equity`}
            >
              <div
                style={{
                  width: `${profile.debtSharePct}%`,
                  backgroundColor: profile.bandColorHex,
                }}
                className="h-full transition-all duration-200"
              />
              <div
                style={{ width: `${profile.equitySharePct}%` }}
                className="h-full bg-slate-800/80 transition-all duration-200"
              />
            </div>

            <div className="flex items-start gap-2 pt-1 text-xs text-slate-600 leading-relaxed">
              <Gauge className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{profile.leverageNote}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
