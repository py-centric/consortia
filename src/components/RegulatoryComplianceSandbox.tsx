import { area as d3Area, curveMonotoneX, line as d3Line } from 'd3-shape';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  DEFAULT_SANDBOX_PARAMS,
  SANDBOX_PRESETS,
  SANDBOX_REGION_LABELS,
  simulateRegulatoryComplianceSandbox,
  type RegulatorySandboxParams,
  type SandboxForecastPoint,
  type SandboxRegionFocus,
} from '../utils/regulatoryComplianceSandbox';

interface RegulatoryComplianceSandboxProps {
  corporation: Corporation;
  allCorporations: Corporation[];
}

const OUTLOOK_TONE_CLASSES = {
  emerald: 'text-emerald-800',
  indigo: 'text-indigo-800',
  amber: 'text-amber-800',
  rose: 'text-rose-800',
} as const;

const OUTLOOK_STROKE_COLORS = {
  emerald: '#0F766E',
  indigo: '#304FD6',
  amber: '#D97706',
  rose: '#DC2626',
} as const;

function buildSparklineGeometry(
  points: SandboxForecastPoint[],
  width: number,
  height: number,
  padX: number,
  padY: number,
  mode: 'risk' | 'governance'
) {
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const allVals =
    mode === 'risk'
      ? points.flatMap((p) => [p.baselineRisk, p.projectedRisk, p.riskLowerBand, p.riskUpperBand])
      : points.flatMap((p) => [p.baselineGovernance, p.projectedGovernance]);

  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const span = Math.max(8, rawMax - rawMin);
  const minVal = Math.max(0, rawMin - span * 0.14);
  const maxVal = Math.min(100, rawMax + span * 0.14);

  const xScale = (idx: number) =>
    padX + (idx / Math.max(1, points.length - 1)) * innerW;
  const yScale = (val: number) =>
    padY + innerH - ((val - minVal) / Math.max(1, maxVal - minVal)) * innerH;

  const baselineLineGen = d3Line<SandboxForecastPoint>()
    .x((d) => xScale(d.quarterIndex))
    .y((d) => yScale(mode === 'risk' ? d.baselineRisk : d.baselineGovernance))
    .curve(curveMonotoneX);

  const projectedLineGen = d3Line<SandboxForecastPoint>()
    .x((d) => xScale(d.quarterIndex))
    .y((d) => yScale(mode === 'risk' ? d.projectedRisk : d.projectedGovernance))
    .curve(curveMonotoneX);

  const confidenceAreaGen =
    mode === 'risk'
      ? d3Area<SandboxForecastPoint>()
          .x((d) => xScale(d.quarterIndex))
          .y0((d) => yScale(d.riskLowerBand))
          .y1((d) => yScale(d.riskUpperBand))
          .curve(curveMonotoneX)
      : d3Area<SandboxForecastPoint>()
          .x((d) => xScale(d.quarterIndex))
          .y0(padY + innerH)
          .y1((d) => yScale(d.projectedGovernance))
          .curve(curveMonotoneX);

  return {
    baselinePath: baselineLineGen(points) ?? '',
    projectedPath: projectedLineGen(points) ?? '',
    areaPath: confidenceAreaGen(points) ?? '',
    coords: points.map((p) => ({
      point: p,
      x: xScale(p.quarterIndex),
      y: yScale(mode === 'risk' ? p.projectedRisk : p.projectedGovernance),
    })),
    minVal,
    maxVal,
  };
}

function formatSignedDelta(delta: number, suffix = ''): string {
  if (Math.abs(delta) < 0.05) return `0.0${suffix}`;
  return `${delta > 0 ? '+' : ''}${delta.toFixed(1)}${suffix}`;
}

export function RegulatoryComplianceSandbox({
  corporation,
  allCorporations,
}: RegulatoryComplianceSandboxProps) {
  const [params, setParams] = useState<RegulatorySandboxParams>(() => ({
    ...DEFAULT_SANDBOX_PARAMS,
  }));
  const [activeQuarterIdx, setActiveQuarterIdx] = useState<number>(11);

  useEffect(() => {
    setParams({ ...DEFAULT_SANDBOX_PARAMS });
    setActiveQuarterIdx(11);
  }, [corporation.id]);

  const impact = useMemo(
    () => simulateRegulatoryComplianceSandbox(corporation, allCorporations, params),
    [corporation, allCorporations, params]
  );

  const riskSparkline = useMemo(
    () => buildSparklineGeometry(impact.forecastSeries, 520, 144, 18, 16, 'risk'),
    [impact.forecastSeries]
  );

  const govSparkline = useMemo(
    () => buildSparklineGeometry(impact.forecastSeries, 520, 112, 18, 14, 'governance'),
    [impact.forecastSeries]
  );

  const focusedQuarter =
    impact.forecastSeries[activeQuarterIdx] ??
    impact.forecastSeries[impact.forecastSeries.length - 1];

  const riskStrokeColor = OUTLOOK_STROKE_COLORS[impact.outlookTone];

  return (
    <section
      data-testid="regulatory-compliance-sandbox"
      aria-labelledby="regulatory-compliance-sandbox-heading"
      className="m3-glass-card p-6 flex flex-col"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <span>Interactive Regulatory Stress Test</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{impact.regionLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{impact.regionalExposurePct}% footprint exposure</span>
          </div>
          <h2
            id="regulatory-compliance-sandbox-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Regulatory Compliance Sandbox
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjust regional tax and labor law parameters to model predicted governance maturity and 12-quarter future risk outlook for {corporation.shortName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <span className="sr-only">Regional regulatory scope</span>
            <select
              data-testid="sandbox-region-select"
              aria-label="Regional regulatory scope"
              value={params.regionFocus}
              onChange={(e) =>
                setParams((prev) => ({
                  ...prev,
                  regionFocus: e.target.value as SandboxRegionFocus,
                }))
              }
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {(Object.keys(SANDBOX_REGION_LABELS) as SandboxRegionFocus[]).map((key) => (
                <option key={key} value={key}>
                  {SANDBOX_REGION_LABELS[key]}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            data-testid="sandbox-reset-btn"
            disabled={!impact.isModified && params.regionFocus === 'global-weighted'}
            onClick={() => {
              setParams({ ...DEFAULT_SANDBOX_PARAMS });
              setActiveQuarterIdx(11);
            }}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Baseline</span>
          </button>
        </div>
      </div>

      {/* Quick Regulatory Scenario Presets */}
      <div className="mt-3 pb-4 border-b border-slate-200/70 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 font-medium mr-1">Scenarios:</span>
        {SANDBOX_PRESETS.map((preset) => {
          const isCurrent =
            params.regionFocus === preset.params.regionFocus &&
            params.corporateTaxShiftPct === preset.params.corporateTaxShiftPct &&
            params.taxTransparencyStrictness === preset.params.taxTransparencyStrictness &&
            params.laborWageMandateIndex === preset.params.laborWageMandateIndex &&
            params.laborProtectionStrictness === preset.params.laborProtectionStrictness;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`sandbox-preset-${preset.id}`}
              aria-pressed={isCurrent}
              title={preset.description}
              onClick={() => setParams({ ...preset.params })}
              className={`px-3 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Interactive Grid */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (5 cols): Regional Tax & Labor Law Sliders */}
        <div className="lg:col-span-5 space-y-5">
          <div>
            <h3 className="font-display text-xs font-semibold text-slate-900 pb-2 border-b border-slate-200/70">
              01. Regional Tax Policy Levers
            </h3>

            <div className="mt-3 space-y-4">
              {/* Slider 1: Corporate Tax Rate Shift */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <label
                    htmlFor="sandbox-slider-tax-rate"
                    className="font-medium text-slate-800"
                  >
                    Corporate Tax Rate Shift (CIT / Pillar Two)
                  </label>
                  <span
                    data-testid="sandbox-val-tax-rate"
                    className="font-mono font-semibold text-indigo-800 tabular-nums"
                  >
                    {params.corporateTaxShiftPct > 0 ? '+' : ''}
                    {params.corporateTaxShiftPct} pp
                  </span>
                </div>
                <input
                  id="sandbox-slider-tax-rate"
                  data-testid="sandbox-slider-tax-rate"
                  type="range"
                  min={-10}
                  max={15}
                  step={1}
                  value={params.corporateTaxShiftPct}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      corporateTaxShiftPct: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>-10 pp relief</span>
                  <span>0 baseline</span>
                  <span>+15 pp hike</span>
                </div>
              </div>

              {/* Slider 2: Tax Transparency & Transfer Pricing */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <label
                    htmlFor="sandbox-slider-tax-transparency"
                    className="font-medium text-slate-800"
                  >
                    Tax Transparency &amp; Audit Enforcement
                  </label>
                  <span
                    data-testid="sandbox-val-tax-transparency"
                    className="font-mono font-semibold text-indigo-800 tabular-nums"
                  >
                    {params.taxTransparencyStrictness} / 100
                  </span>
                </div>
                <input
                  id="sandbox-slider-tax-transparency"
                  data-testid="sandbox-slider-tax-transparency"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={params.taxTransparencyStrictness}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      taxTransparencyStrictness: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>0 light filing</span>
                  <span>40 baseline</span>
                  <span>100 strict CbCR</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-display text-xs font-semibold text-slate-900 pb-2 border-b border-slate-200/70">
              02. Regional Labor Law Levers
            </h3>

            <div className="mt-3 space-y-4">
              {/* Slider 3: Minimum Wage & Collective Bargaining */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <label
                    htmlFor="sandbox-slider-labor-wage"
                    className="font-medium text-slate-800"
                  >
                    Wage Floor &amp; Collective Bargaining Mandate
                  </label>
                  <span
                    data-testid="sandbox-val-labor-wage"
                    className="font-mono font-semibold text-teal-800 tabular-nums"
                  >
                    {params.laborWageMandateIndex > 0 ? '+' : ''}
                    {params.laborWageMandateIndex} idx
                  </span>
                </div>
                <input
                  id="sandbox-slider-labor-wage"
                  data-testid="sandbox-slider-labor-wage"
                  type="range"
                  min={-20}
                  max={40}
                  step={2}
                  value={params.laborWageMandateIndex}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      laborWageMandateIndex: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-teal-700 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>-20 flexible</span>
                  <span>0 baseline</span>
                  <span>+40 living wage</span>
                </div>
              </div>

              {/* Slider 4: Workforce Protection & Due Diligence */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <label
                    htmlFor="sandbox-slider-labor-protection"
                    className="font-medium text-slate-800"
                  >
                    Workforce Protection &amp; Supply-Chain Labor Law
                  </label>
                  <span
                    data-testid="sandbox-val-labor-protection"
                    className="font-mono font-semibold text-teal-800 tabular-nums"
                  >
                    {params.laborProtectionStrictness} / 100
                  </span>
                </div>
                <input
                  id="sandbox-slider-labor-protection"
                  data-testid="sandbox-slider-labor-protection"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={params.laborProtectionStrictness}
                  onChange={(e) =>
                    setParams((prev) => ({
                      ...prev,
                      laborProtectionStrictness: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-teal-700 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                  <span>0 minimal</span>
                  <span>45 baseline</span>
                  <span>100 strict CSDDD</span>
                </div>
              </div>
            </div>
          </div>

          {/* Policy Impact Attribution Breakdown */}
          <div className="pt-3 border-t border-slate-200/70">
            <div className="text-[11px] font-display font-semibold text-slate-800 mb-2">
              Policy Lever Attribution
            </div>
            <ul className="divide-y divide-slate-100 text-[11px]">
              {impact.policyDrivers.map((driver) => (
                <li key={driver.id} className="py-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-slate-700 font-medium truncate">{driver.label}</span>
                  <span className="font-mono tabular-nums shrink-0 text-slate-600">
                    Gov {formatSignedDelta(driver.governanceImpact)} · Risk{' '}
                    {formatSignedDelta(driver.riskImpact)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Column (7 cols): Predicted Metrics & D3 Predictive Sparkline Charts */}
        <div className="lg:col-span-7 space-y-5">
          {/* 3-Column Live Predicted Outcome Strip */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-200/70">
            <div>
              <dt className="text-xs text-slate-500">Predicted Governance Score</dt>
              <dd
                data-testid="sandbox-predicted-governance"
                className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
              >
                {impact.predictedGovernanceScore.toFixed(1)}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </dd>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums">
                <span
                  className={
                    impact.governanceDelta > 0
                      ? 'text-emerald-700 font-semibold'
                      : impact.governanceDelta < 0
                        ? 'text-rose-700 font-semibold'
                        : 'text-slate-500'
                  }
                >
                  {formatSignedDelta(impact.governanceDelta, ' pts')}
                </span>{' '}
                <span className="text-slate-500">vs {impact.baselineGovernanceScore.toFixed(1)} base</span>
              </div>
            </div>

            <div>
              <dt className="text-xs text-slate-500">3-Year Future Risk Outlook</dt>
              <dd
                data-testid="sandbox-predicted-risk"
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  OUTLOOK_TONE_CLASSES[impact.outlookTone]
                }`}
              >
                {impact.predictedRiskScore.toFixed(1)}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </dd>
              <div className="mt-0.5 text-[11px] font-mono tabular-nums">
                <span className={`font-sans font-semibold ${OUTLOOK_TONE_CLASSES[impact.outlookTone]}`}>
                  {impact.outlookBand}
                </span>
                <span className="text-slate-400"> · </span>
                <span
                  className={
                    impact.riskDelta > 0
                      ? 'text-rose-700 font-semibold'
                      : impact.riskDelta < 0
                        ? 'text-emerald-700 font-semibold'
                        : 'text-slate-500'
                  }
                >
                  {formatSignedDelta(impact.riskDelta, ' risk')}
                </span>
              </div>
            </div>

            <div>
              <dt className="text-xs text-slate-500">Est. Annual Compliance Delta</dt>
              <dd
                data-testid="sandbox-compliance-cost"
                className="mt-1 font-mono text-2xl font-semibold text-[#304FD6] tabular-nums"
              >
                {impact.estimatedComplianceCostUsdM === 0
                  ? '$0M'
                  : `${impact.estimatedComplianceCostUsdM > 0 ? '+' : '-'}$${Math.abs(
                      impact.estimatedComplianceCostUsdM
                    ).toLocaleString()}M`}
              </dd>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
                <span className="whitespace-nowrap">
                  Eff. tax {formatSignedDelta(impact.effectiveTaxRateDeltaPct, '%')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Tax Gov {impact.taxGovernanceScore}</span>
              </div>
            </div>
          </dl>

          {/* Primary Predictive D3 Sparkline: 12-Quarter Risk Outlook */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div>
                <h3 className="font-display font-semibold text-slate-900">
                  Predictive Risk Outlook Sparkline (12-Quarter D3 Forecast)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Shaded uncertainty band · Dashed baseline vs. solid simulated trajectory
                </p>
              </div>
              {focusedQuarter && (
                <div
                  data-testid="sandbox-quarter-readout"
                  className="font-mono text-[11px] text-slate-700 tabular-nums"
                >
                  <strong className="text-slate-950">{focusedQuarter.quarterLabel}:</strong> Risk{' '}
                  {focusedQuarter.projectedRisk.toFixed(1)} (range{' '}
                  {focusedQuarter.riskLowerBand.toFixed(1)}-{focusedQuarter.riskUpperBand.toFixed(1)})
                </div>
              )}
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 px-3 py-2.5">
              <svg
                data-testid="d3-risk-outlook-sparkline"
                viewBox="0 0 520 144"
                role="img"
                aria-label={`Predictive 12-quarter D3 risk outlook sparkline for ${corporation.name}`}
                className="w-full h-[144px] overflow-visible"
              >
                {/* Horizontal guide hairlines */}
                <line x1="18" y1="24" x2="502" y2="24" stroke="#E2E8F0" strokeDasharray="2 3" />
                <line x1="18" y1="72" x2="502" y2="72" stroke="#E2E8F0" strokeDasharray="2 3" />
                <line x1="18" y1="120" x2="502" y2="120" stroke="#E2E8F0" strokeDasharray="2 3" />

                {/* D3 Confidence Interval Area */}
                <path
                  data-testid="d3-risk-confidence-area"
                  d={riskSparkline.areaPath}
                  fill={riskStrokeColor}
                  fillOpacity={0.12}
                />

                {/* D3 Baseline Risk Line */}
                <path
                  d={riskSparkline.baselinePath}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                />

                {/* D3 Predicted Risk Sparkline */}
                <path
                  data-testid="d3-risk-projected-path"
                  d={riskSparkline.projectedPath}
                  fill="none"
                  stroke={riskStrokeColor}
                  strokeWidth={2.6}
                />

                {/* Interactive Quarter Nodes */}
                {riskSparkline.coords.map(({ point, x, y }) => {
                  const isFocused = point.quarterIndex === activeQuarterIdx;
                  return (
                    <g
                      key={point.quarterLabel}
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveQuarterIdx(point.quarterIndex)}
                      onClick={() => setActiveQuarterIdx(point.quarterIndex)}
                    >
                      <circle cx={x} cy={y} r={11} fill="transparent" />
                      <circle
                        cx={x}
                        cy={y}
                        r={isFocused ? 4.5 : 2.5}
                        fill={isFocused ? riskStrokeColor : '#FFFFFF'}
                        stroke={riskStrokeColor}
                        strokeWidth={isFocused ? 2 : 1.5}
                      />
                    </g>
                  );
                })}
              </svg>

              <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-slate-500 tabular-nums px-2">
                <span>{impact.forecastSeries[0]?.quarterLabel}</span>
                <span>{impact.forecastSeries[3]?.quarterLabel}</span>
                <span>{impact.forecastSeries[7]?.quarterLabel}</span>
                <span>{impact.forecastSeries[11]?.quarterLabel}</span>
              </div>
            </div>
          </div>

          {/* Companion Predictive D3 Sparkline: 12-Quarter Governance Score Trajectory */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <h3 className="font-display font-semibold text-slate-900">
                Governance Score Trajectory Sparkline (D3)
              </h3>
              {focusedQuarter && (
                <span className="font-mono text-[11px] text-indigo-800 tabular-nums">
                  {focusedQuarter.quarterLabel}: {focusedQuarter.projectedGovernance.toFixed(1)} / 100
                  (base {focusedQuarter.baselineGovernance.toFixed(1)})
                </span>
              )}
            </div>

            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 px-3 py-2">
              <svg
                data-testid="d3-governance-outlook-sparkline"
                viewBox="0 0 520 112"
                role="img"
                aria-label={`Predictive 12-quarter D3 governance trajectory sparkline for ${corporation.name}`}
                className="w-full h-[112px] overflow-visible"
              >
                <defs>
                  <linearGradient id="sandbox-gov-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#304FD6" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#304FD6" stopOpacity={0.01} />
                  </linearGradient>
                </defs>

                <path d={govSparkline.areaPath} fill="url(#sandbox-gov-fill)" />
                <path
                  d={govSparkline.baselinePath}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                />
                <path
                  data-testid="d3-governance-projected-path"
                  d={govSparkline.projectedPath}
                  fill="none"
                  stroke="#304FD6"
                  strokeWidth={2.4}
                />

                {govSparkline.coords.map(({ point, x, y }) => {
                  const isFocused = point.quarterIndex === activeQuarterIdx;
                  return (
                    <circle
                      key={`gov-pt-${point.quarterLabel}`}
                      cx={x}
                      cy={y}
                      r={isFocused ? 4 : 2.2}
                      fill={isFocused ? '#304FD6' : '#FFFFFF'}
                      stroke="#304FD6"
                      strokeWidth={1.6}
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveQuarterIdx(point.quarterIndex)}
                      onClick={() => setActiveQuarterIdx(point.quarterIndex)}
                    />
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
