import { ArrowLeftRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import {
  buildPortfolioComparison,
  type PortfolioComparisonRow,
} from '../utils/portfolioComparison';

interface PortfolioComparisonProps {
  activeCorporation: Corporation;
  allCorporations: Corporation[];
}

type ComparisonChartView = 'risk-scale' | 'subsidiary-tiers';

function pickDefaultPeerId(activeId: string, allCorps: Corporation[]): string {
  if (activeId === 'alphabet') {
    return allCorps.find((c) => c.id === 'mtn-group')?.id ?? allCorps[1]?.id ?? activeId;
  }
  const active = allCorps.find((c) => c.id === activeId);
  const peer =
    allCorps.find((c) => c.id !== activeId && c.country === active?.country) ??
    allCorps.find((c) => c.id !== activeId);
  return peer?.id ?? activeId;
}

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: PortfolioComparisonRow;
}

function ComparisonTooltip({
  active,
  payload,
  nameA,
  nameB,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  nameA: string;
  nameB: string;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs">
      <div className="font-display font-semibold text-slate-950">{row.label}</div>
      <dl className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-indigo-800 font-medium">{nameA}</dt>
          <dd className="font-semibold text-slate-950">{row.formattedA}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-teal-800 font-medium">{nameB}</dt>
          <dd className="font-semibold text-slate-950">{row.formattedB}</dd>
        </div>
      </dl>
    </div>
  );
}

export function PortfolioComparison({
  activeCorporation,
  allCorporations,
}: PortfolioComparisonProps) {
  const [corpAId, setCorpAId] = useState<string>(activeCorporation.id);
  const [corpBId, setCorpBId] = useState<string>(() =>
    pickDefaultPeerId(activeCorporation.id, allCorporations)
  );
  const [chartView, setChartView] = useState<ComparisonChartView>('risk-scale');

  useEffect(() => {
    setCorpAId(activeCorporation.id);
    setCorpBId((prev) =>
      prev === activeCorporation.id
        ? pickDefaultPeerId(activeCorporation.id, allCorporations)
        : prev
    );
  }, [activeCorporation.id, allCorporations]);

  const corpA = useMemo(
    () => allCorporations.find((c) => c.id === corpAId) ?? activeCorporation,
    [allCorporations, corpAId, activeCorporation]
  );

  const corpB = useMemo(
    () =>
      allCorporations.find((c) => c.id === corpBId) ??
      allCorporations.find((c) => c.id !== corpA.id) ??
      activeCorporation,
    [allCorporations, corpBId, corpA.id, activeCorporation]
  );

  const comparison = useMemo(
    () => buildPortfolioComparison(corpA, corpB),
    [corpA, corpB]
  );

  const activeRightChartData =
    chartView === 'risk-scale'
      ? comparison.riskAndSubsidiaryChartData
      : comparison.subsidiaryTierChartData;

  const handleSwap = () => {
    setCorpAId(corpB.id);
    setCorpBId(corpA.id);
  };

  return (
    <section
      data-testid="portfolio-comparison"
      aria-labelledby="portfolio-comparison-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header & View Toggle */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="portfolio-comparison-heading"
            className="font-display text-base font-semibold text-slate-950"
          >
            Portfolio Comparison
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Side-by-side market capitalization, jurisdiction risk profile &amp; subsidiary distribution
          </p>
        </div>

        <div
          role="group"
          aria-label="Comparison chart focus"
          className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
        >
          <button
            type="button"
            data-testid="portfolio-view-risk"
            aria-pressed={chartView === 'risk-scale'}
            onClick={() => setChartView('risk-scale')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              chartView === 'risk-scale'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Risk &amp; Ratios
          </button>
          <button
            type="button"
            data-testid="portfolio-view-subsidiaries"
            aria-pressed={chartView === 'subsidiary-tiers'}
            onClick={() => setChartView('subsidiary-tiers')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              chartView === 'subsidiary-tiers'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Subsidiary Distribution
          </button>
        </div>
      </div>

      {/* Corporation A / B Selector Bar */}
      <div className="px-6 py-3.5 bg-white/35 border-b border-slate-200/65 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px]">
          <label
            htmlFor="portfolio-select-a"
            className="block text-[11px] font-medium text-indigo-800 mb-1"
          >
            Corporation A
          </label>
          <select
            id="portfolio-select-a"
            data-testid="portfolio-select-a"
            value={corpA.id}
            onChange={(e) => setCorpAId(e.target.value)}
            className="m3-glass-input w-full rounded-xl px-3 py-2 text-xs font-medium text-slate-900"
          >
            {allCorporations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} ({c.ticker}) · {c.country}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          data-testid="portfolio-swap-btn"
          onClick={handleSwap}
          aria-label="Swap compared corporations"
          className="mt-4 inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/80 border border-white/90 text-slate-600 hover:text-indigo-800 shadow-xs transition-colors shrink-0"
        >
          <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex-1 min-w-[200px]">
          <label
            htmlFor="portfolio-select-b"
            className="block text-[11px] font-medium text-teal-800 mb-1"
          >
            Corporation B
          </label>
          <select
            id="portfolio-select-b"
            data-testid="portfolio-select-b"
            value={corpB.id}
            onChange={(e) => setCorpBId(e.target.value)}
            className="m3-glass-input w-full rounded-xl px-3 py-2 text-xs font-medium text-slate-900"
          >
            {allCorporations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} ({c.ticker}) · {c.country}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Side-by-Side KPI Comparison Strip */}
      <dl
        data-testid="portfolio-kpi-strip"
        className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200/70 border-b border-slate-200/70"
      >
        <div className="px-6 py-4 space-y-1.5">
          <dt className="text-xs text-slate-500">Market Cap (USD Eq.)</dt>
          <dd className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <span className="text-base font-bold text-indigo-900">
              {comparison.corpA.marketCapLabel}
            </span>
            <span className="text-xs text-slate-400">vs</span>
            <span className="text-base font-bold text-teal-800">
              {comparison.corpB.marketCapLabel}
            </span>
          </dd>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            {comparison.marketCapRatio !== null
              ? `${comparison.corpA.shortName} is ${comparison.marketCapRatio}x ${comparison.corpB.shortName}`
              : 'Valuation ratio unavailable'}
          </div>
        </div>

        <div className="px-6 py-4 space-y-1.5">
          <dt className="text-xs text-slate-500">Aggregated Risk Profile</dt>
          <dd className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <span className="text-base font-bold text-indigo-900">
              {comparison.corpA.aggregatedRisk.aggregatedScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-500">/100</span>
            </span>
            <span className="text-xs text-slate-400">vs</span>
            <span className="text-base font-bold text-teal-800">
              {comparison.corpB.aggregatedRisk.aggregatedScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-500">/100</span>
            </span>
          </dd>
          <div className="text-[11px] text-slate-500">
            Lower risk exposure: <span className="font-medium text-slate-700">{comparison.lowerRiskName}</span>
          </div>
        </div>

        <div className="px-6 py-4 space-y-1.5">
          <dt className="text-xs text-slate-500">Subsidiary Distribution</dt>
          <dd className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
            <span className="text-base font-bold text-indigo-900">
              {comparison.corpA.totalSubsidiaries} subs
            </span>
            <span className="text-xs text-slate-400">vs</span>
            <span className="text-base font-bold text-teal-800">
              {comparison.corpB.totalSubsidiaries} subs
            </span>
          </dd>
          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
            100%-owned: {comparison.corpA.whollyOwnedCount} vs {comparison.corpB.whollyOwnedCount} · Avg{' '}
            {comparison.corpA.avgSubsidiaryOwnershipPct.toFixed(0)}% vs{' '}
            {comparison.corpB.avgSubsidiaryOwnershipPct.toFixed(0)}%
          </div>
        </div>
      </dl>

      {/* Comparative Grouped Bar Charts: Left Market Cap ($B) | Right Risk & Subsidiary Distribution */}
      <div className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#304FD6] inline-block" aria-hidden="true" />
              <span className="font-semibold text-slate-900">{comparison.corpA.shortName}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0F766E] inline-block" aria-hidden="true" />
              <span className="font-semibold text-slate-900">{comparison.corpB.shortName}</span>
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Dual-scale comparative bar charts (USD Billions &amp; 0-100 / Unit counts)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Chart 1: Market Cap & Annual Revenue ($B USD) */}
          <div className="lg:col-span-4 flex flex-col">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Valuation &amp; Revenue ($B USD)
            </div>
            <div className="w-full h-[250px]" data-testid="chart-portfolio-marketcap">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparison.marketCapChartData}
                  margin={{ top: 10, right: 12, left: -8, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10.5, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(219, 231, 255, 0.35)' }}
                    content={
                      <ComparisonTooltip
                        nameA={comparison.corpA.shortName}
                        nameB={comparison.corpB.shortName}
                      />
                    }
                  />
                  <Bar
                    name={comparison.corpA.shortName}
                    dataKey="valueA"
                    fill="#304FD6"
                    radius={[6, 6, 0, 0]}
                    barSize={26}
                    isAnimationActive={false}
                  />
                  <Bar
                    name={comparison.corpB.shortName}
                    dataKey="valueB"
                    fill="#0F766E"
                    radius={[6, 6, 0, 0]}
                    barSize={26}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Risk Profile & Subsidiary Distribution */}
          <div className="lg:col-span-8 flex flex-col">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              {chartView === 'risk-scale'
                ? 'Risk Profile, Ownership & ESG Scores (0-100 Scale)'
                : 'Subsidiary Ownership Tiers & Jurisdictional Footprint (Counts)'}
            </div>
            <div className="w-full h-[250px]" data-testid="chart-portfolio-comparison">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeRightChartData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#334155' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    domain={chartView === 'risk-scale' ? [0, 100] : [0, 'auto']}
                    tick={{ fontSize: 10.5, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(219, 231, 255, 0.35)' }}
                    content={
                      <ComparisonTooltip
                        nameA={comparison.corpA.shortName}
                        nameB={comparison.corpB.shortName}
                      />
                    }
                  />
                  <Bar
                    name={comparison.corpA.shortName}
                    dataKey="valueA"
                    fill="#304FD6"
                    radius={[6, 6, 0, 0]}
                    barSize={22}
                    isAnimationActive={false}
                  />
                  <Bar
                    name={comparison.corpB.shortName}
                    dataKey="valueB"
                    fill="#0F766E"
                    radius={[6, 6, 0, 0]}
                    barSize={22}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
