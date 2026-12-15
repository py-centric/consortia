import { CalendarRange, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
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
import {
  buildDebtSustainabilityProfile,
  formatDebtValue,
  type DebtSustainabilityScenario,
  type RefinancingBand,
} from '../utils/debtSustainability';

interface DebtSustainabilityChartProps {
  corporation: Corporation;
}

function getBandTextClass(band: RefinancingBand): string {
  if (band === 'ample') return 'text-emerald-700';
  if (band === 'adequate') return 'text-purple-700';
  return 'text-amber-700';
}

export function DebtSustainabilityChart({ corporation }: DebtSustainabilityChartProps) {
  const [scenario, setScenario] = useState<DebtSustainabilityScenario>('baseline');
  const [selectedYear, setSelectedYear] = useState<string>('2027');

  const profile = useMemo(
    () => buildDebtSustainabilityProfile(corporation, scenario),
    [corporation, scenario]
  );

  useEffect(() => {
    setSelectedYear(profile.peakMaturityYear || '2027');
  }, [corporation.id, profile.peakMaturityYear]);

  const activePoint =
    profile.years.find((y) => y.year === selectedYear) ?? profile.years[0];

  const fmt = (val: number) =>
    formatDebtValue(val, profile.currencyPrefix, profile.unitSuffix);

  return (
    <section
      data-testid="debt-sustainability-module"
      aria-labelledby="debt-sustainability-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <CalendarRange className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
              <span>5-Year Horizon (2027-2031)</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Rating {profile.creditRating}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Gross Debt {profile.totalDebtFormatted}</span>
          </div>
          <h2
            id="debt-sustainability-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Debt Sustainability &amp; 5-Year Maturity Profile
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Annual debt maturity stack by instrument tranche overlaid with liquidity coverage ratios
          </p>
        </div>

        {/* Interactive Baseline vs Stress Toggle */}
        <div
          role="group"
          aria-label="Debt sustainability stress scenario"
          className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs"
        >
          <button
            type="button"
            data-testid="debt-scenario-baseline"
            aria-pressed={scenario === 'baseline'}
            onClick={() => setScenario('baseline')}
            className={`px-3.5 py-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
              scenario === 'baseline'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Baseline Schedule
          </button>
          <button
            type="button"
            data-testid="debt-scenario-stress"
            aria-pressed={scenario === 'stress'}
            onClick={() => setScenario('stress')}
            className={`px-3.5 py-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
              scenario === 'stress'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Credit Stress (+200 bps)
          </button>
        </div>
      </div>

      {/* 4-Column Summary KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70 border-b border-slate-200/70 bg-white/30">
        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">5-Year Maturing Debt</dt>
          <dd
            data-testid="debt-five-year-total"
            className="mt-1 font-mono text-2xl font-bold text-slate-950 tabular-nums"
          >
            {fmt(profile.fiveYearMaturingTotal)}
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {profile.fiveYearShareOfDebtPct.toFixed(1)}% of gross debt ({fmt(profile.beyondFiveYearResidual)} 2032+)
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Peak Maturity Wall</dt>
          <dd className="mt-1 font-mono text-2xl font-bold text-purple-800 tabular-nums">
            {fmt(profile.peakMaturityAmount)}
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Scheduled peak in FY {profile.peakMaturityYear}
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Min Liquidity Coverage</dt>
          <dd
            data-testid="debt-min-liquidity-ratio"
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${getBandTextClass(
              profile.verdictBand
            )}`}
          >
            {profile.minLiquidityRatio.toFixed(2)}x
          </dd>
          <div className={`mt-1 text-xs font-semibold ${getBandTextClass(profile.verdictBand)}`}>
            {profile.verdict} · Trough {profile.minLiquidityYear}
          </div>
        </div>

        <div className="px-6 py-4">
          <dt className="text-xs text-slate-500">Current / Quick Ratio</dt>
          <dd className="mt-1 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {profile.latestCurrentRatio.toFixed(2)}x
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {profile.latestQuickRatio.toFixed(2)}x
            </span>
          </dd>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Avg 5Y liquidity cover {profile.avgLiquidityRatio.toFixed(2)}x
          </div>
        </div>
      </dl>

      {/* Main Content Split: Stacked Bar + Liquidity Line Chart Left, Year Inspector Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
        {/* Left: Recharts Stacked Bar + Liquidity Ratio Overlay */}
        <div className="lg:col-span-8 p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C4B5FD] inline-block" aria-hidden="true" />
                Short-Term &amp; RCF
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#7C3AED] inline-block" aria-hidden="true" />
                Senior Bonds &amp; Notes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0D9488] inline-block" aria-hidden="true" />
                Term Loans &amp; Leases
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-purple-950">
                <span className="w-3.5 h-0.5 bg-[#3B0764] inline-block" aria-hidden="true" />
                Liquidity Ratio (x)
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800 font-mono text-[11px]">
                <span
                  className="w-3.5 border-t-2 border-dashed border-amber-600 inline-block"
                  aria-hidden="true"
                />
                1.25x Min Cover
              </span>
            </div>
          </div>

          <div
            className="w-full h-[300px]"
            data-testid="chart-debt-sustainability"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={profile.years}
                margin={{ top: 18, right: 16, left: 0, bottom: 4 }}
                onClick={(state) => {
                  if (state && typeof state.activeLabel === 'string') {
                    setSelectedYear(state.activeLabel);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="year"
                  tick={{
                    fontSize: 12,
                    fill: '#334155',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="debt"
                  tickFormatter={(v) => `${profile.currencyPrefix}${v}${profile.unitSuffix}`}
                  tick={{
                    fontSize: 11,
                    fill: '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <YAxis
                  yAxisId="ratio"
                  orientation="right"
                  tickFormatter={(v) => `${Number(v).toFixed(1)}x`}
                  tick={{
                    fontSize: 11,
                    fill: '#581C87',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(233, 213, 255, 0.28)' }}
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
                    const label = String(name);
                    if (label === 'Liquidity Ratio') {
                      return [`${num.toFixed(2)}x`, label];
                    }
                    return [fmt(num), label];
                  }}
                  labelFormatter={(label) => `Fiscal Maturity Year ${label}`}
                />
                <ReferenceLine
                  yAxisId="ratio"
                  y={1.25}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
                <Bar
                  yAxisId="debt"
                  dataKey="revolvingShortTerm"
                  name="Short-Term & RCF"
                  stackId="maturity"
                  fill="#C4B5FD"
                  barSize={42}
                  animationDuration={220}
                />
                <Bar
                  yAxisId="debt"
                  dataKey="seniorBonds"
                  name="Senior Bonds & Notes"
                  stackId="maturity"
                  fill="#7C3AED"
                  barSize={42}
                  animationDuration={220}
                />
                <Bar
                  yAxisId="debt"
                  dataKey="termLoansLeases"
                  name="Term Loans & Leases"
                  stackId="maturity"
                  fill="#0D9488"
                  radius={[6, 6, 0, 0]}
                  barSize={42}
                  animationDuration={220}
                />
                <Line
                  yAxisId="ratio"
                  type="monotone"
                  dataKey="liquidityRatio"
                  name="Liquidity Ratio"
                  stroke="#3B0764"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#FFFFFF', stroke: '#3B0764', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: '#7C3AED', stroke: '#FFFFFF', strokeWidth: 2 }}
                  animationDuration={220}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Interactive Year Selector & Ratio Breakdown */}
        <div
          data-testid="debt-year-inspector"
          className="lg:col-span-4 p-6 bg-white/35 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-2">
                Select Maturity Year Breakdown
              </div>
              <div
                role="group"
                aria-label="Inspect debt maturity year"
                className="flex flex-wrap items-center gap-1.5"
              >
                {profile.years.map((pt) => {
                  const isActive = pt.year === activePoint.year;
                  return (
                    <button
                      key={pt.year}
                      type="button"
                      data-testid={`debt-year-btn-${pt.year}`}
                      aria-pressed={isActive}
                      onClick={() => setSelectedYear(pt.year)}
                      className={`px-2.5 py-1 rounded-full font-mono text-xs font-semibold tabular-nums transition-all ${
                        isActive
                          ? 'bg-purple-700 text-white shadow-xs'
                          : 'bg-white/70 text-slate-700 border border-white/85 hover:bg-white'
                      }`}
                    >
                      {pt.year}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200/70">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-950">
                  FY {activePoint.year} Obligations
                </h3>
                <span className="font-mono text-base font-bold text-purple-900 tabular-nums">
                  {fmt(activePoint.totalMaturing)}
                </span>
              </div>

              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-600 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-xs bg-[#C4B5FD]" aria-hidden="true" />
                    Short-Term &amp; RCF
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {fmt(activePoint.revolvingShortTerm)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-600 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-xs bg-[#7C3AED]" aria-hidden="true" />
                    Senior Bonds &amp; Notes
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {fmt(activePoint.seniorBonds)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-600 inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-xs bg-[#0D9488]" aria-hidden="true" />
                    Term Loans &amp; Leases
                  </dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    {fmt(activePoint.termLoansLeases)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-3 border-t border-slate-200/70 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-slate-500">Liquidity Pool</span>
                <span className="font-mono font-semibold text-slate-950 tabular-nums">
                  {fmt(activePoint.availableLiquidity)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-slate-500">Liquidity Cover</span>
                <span
                  className={`font-mono font-bold tabular-nums ${getBandTextClass(
                    activePoint.refinancingBand
                  )}`}
                >
                  {activePoint.liquidityRatio.toFixed(2)}x · {activePoint.refinancingLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                <span className="text-slate-500">Current / Quick</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {activePoint.currentRatio.toFixed(2)}x / {activePoint.quickRatio.toFixed(2)}x
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200/70 flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{profile.treasuryNote}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
