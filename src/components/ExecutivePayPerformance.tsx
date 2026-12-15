import {
  AlertCircle,
  BarChart3,
  ExternalLink,
  Globe2,
  RefreshCw,
  ScatterChart as ScatterIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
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
  buildAnnualGovernanceBaseline,
  findPrimaryCeoName,
  type ExecutiveCompensationResponse,
} from '../utils/executivePayPerformance';
import { computeGovernanceMaturity } from '../utils/governanceMaturity';

interface ExecutivePayPerformanceProps {
  corporation: Corporation;
  allCorporations: Corporation[];
}

type PayChartMode = 'dual-axis' | 'correlation-scatter';

const ALIGNMENT_TEXT_CLASSES = {
  emerald: 'text-emerald-800',
  indigo: 'text-indigo-800',
  amber: 'text-amber-800',
  rose: 'text-rose-800',
  slate: 'text-slate-700',
} as const;

export function ExecutivePayPerformance({
  corporation,
  allCorporations,
}: ExecutivePayPerformanceProps) {
  const [data, setData] = useState<ExecutiveCompensationResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<PayChartMode>('dual-axis');

  const ceoName = useMemo(() => findPrimaryCeoName(corporation), [corporation]);
  const govBaseline = useMemo(
    () => buildAnnualGovernanceBaseline(corporation, allCorporations),
    [corporation, allCorporations]
  );
  const liveMaturity = useMemo(
    () => computeGovernanceMaturity(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const govBaselineParam = useMemo(
    () => govBaseline.map((pt) => `${pt.fiscalYear}:${pt.governanceScore}`).join(','),
    [govBaseline]
  );

  const fetchCompensation = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          name: corporation.name,
          ticker: corporation.ticker,
          exchange: corporation.exchange,
          country: corporation.country,
          ceo: ceoName,
          govBaseline: govBaselineParam,
        });
        if (refresh) params.set('refresh', '1');

        const response = await fetch(`/api/executive-compensation?${params.toString()}`, {
          signal,
        });
        const payload = (await response
          .json()
          .catch(() => ({}))) as Partial<ExecutiveCompensationResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error ||
              `Unable to retrieve live executive compensation data (${response.status}).`
          );
        }

        if (!Array.isArray(payload.yearlyCompensation)) {
          throw new Error('Unexpected executive compensation payload received from server.');
        }

        setData(payload as ExecutiveCompensationResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve public executive compensation disclosures via Google Search.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [
      ceoName,
      corporation.country,
      corporation.exchange,
      corporation.name,
      corporation.ticker,
      govBaselineParam,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchCompensation(false, controller.signal);
    return () => controller.abort();
  }, [fetchCompensation]);

  const yearlyData = data?.yearlyCompensation ?? [];
  const correlation = data?.correlation;
  const sources = data?.groundingSources ?? [];
  const searchQueries = data?.searchQueries ?? [];

  const scatterTrendEndpoints = useMemo(() => {
    if (
      yearlyData.length < 2 ||
      !correlation ||
      correlation.slopePerGovPoint === null ||
      correlation.interceptUsdM === null
    ) {
      return null;
    }
    const minGov = Math.min(...yearlyData.map((d) => d.governanceScore));
    const maxGov = Math.max(...yearlyData.map((d) => d.governanceScore));
    if (maxGov - minGov < 0.2) return null;
    const y1 = Math.max(0, correlation.interceptUsdM + correlation.slopePerGovPoint * minGov);
    const y2 = Math.max(0, correlation.interceptUsdM + correlation.slopePerGovPoint * maxGov);
    return [
      { x: minGov, y: Math.round(y1 * 100) / 100 },
      { x: maxGov, y: Math.round(y2 * 100) / 100 },
    ] as const;
  }, [correlation, yearlyData]);

  return (
    <section
      data-testid="executive-pay-performance"
      aria-labelledby="executive-pay-performance-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <span>Google Search Grounding</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{corporation.ticker}</span>
            <span aria-hidden="true">·</span>
            <span>Lead Executive: {ceoName}</span>
          </div>
          <h2
            id="executive-pay-performance-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Executive Pay-to-Performance Correlation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Publicly disclosed executive remuneration correlated against annual corporate governance performance scores for {corporation.shortName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Pay-to-performance chart view"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          >
            <button
              type="button"
              data-testid="pay-perf-view-dual"
              aria-pressed={chartMode === 'dual-axis'}
              onClick={() => setChartMode('dual-axis')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                chartMode === 'dual-axis'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dual-Axis Trend</span>
            </button>
            <button
              type="button"
              data-testid="pay-perf-view-scatter"
              aria-pressed={chartMode === 'correlation-scatter'}
              onClick={() => setChartMode('correlation-scatter')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                chartMode === 'correlation-scatter'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <ScatterIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Correlation Scatter</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="pay-perf-refresh-btn"
            disabled={loading}
            onClick={() => void fetchCompensation(true)}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Pay Data</span>
          </button>
        </div>
      </div>

      {/* Live Governance Performance Baseline Strip (always visible from verified model data) */}
      <div className="px-6 py-2.5 border-b border-slate-200/70 bg-white/35 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
          <span className="font-semibold text-slate-900">
            Current Governance Score: {liveMaturity.overallScore.toFixed(1)} / 100
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Executive Alignment Pillar:{' '}
            <strong className="font-mono text-indigo-800">
              {liveMaturity.axes.find((a) => a.key === 'executiveAlignment')?.score ?? '-'}/100
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>5-Yr Gov. Baseline: {govBaseline[0]?.governanceScore.toFixed(1)} → {govBaseline[govBaseline.length - 1]?.governanceScore.toFixed(1)}</span>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          {liveMaturity.frameworkLabel}
        </span>
      </div>

      {/* Main Content */}
      <div className="p-6 space-y-5">
        {loading ? (
          <div data-testid="pay-perf-loading" className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-700" aria-hidden="true" />
              <span>
                Searching public proxy filings &amp; remuneration reports for {corporation.name} ({ceoName})…
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="h-16 rounded-lg bg-white/60 border border-slate-200/60 animate-pulse"
                />
              ))}
            </div>
            <div className="h-[260px] rounded-xl bg-white/60 border border-slate-200/60 animate-pulse" />
          </div>
        ) : error ? (
          <div
            data-testid="pay-perf-error"
            role="alert"
            className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Live Executive Compensation Search Temporarily Unavailable
                </div>
                <p className="text-amber-900/90 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              data-testid="pay-perf-retry-btn"
              onClick={() => void fetchCompensation(true)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry Search
            </button>
          </div>
        ) : data && correlation ? (
          <>
            {/* 4-Column Pay-to-Performance KPI Strip */}
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200/70">
              <div>
                <dt className="text-xs text-slate-500">Latest Disclosed Total Pay</dt>
                <dd
                  data-testid="pay-perf-latest-comp"
                  className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
                >
                  {correlation.latestTotalCompUsdM !== null
                    ? `$${correlation.latestTotalCompUsdM.toFixed(2)}M`
                    : '-'}
                </dd>
                <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {data.ceoName} · FY{yearlyData[yearlyData.length - 1]?.fiscalYear}
                </div>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Pay-to-Governance Correlation</dt>
                <dd
                  data-testid="pay-perf-correlation-r"
                  className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                    ALIGNMENT_TEXT_CLASSES[correlation.alignmentTone]
                  }`}
                >
                  {correlation.pearsonR !== null
                    ? `r = ${correlation.pearsonR >= 0 ? '+' : ''}${correlation.pearsonR.toFixed(2)}`
                    : '-'}
                </dd>
                <div
                  className={`mt-0.5 text-[11px] font-semibold ${
                    ALIGNMENT_TEXT_CLASSES[correlation.alignmentTone]
                  }`}
                >
                  {correlation.alignmentLabel}
                  {correlation.rSquared !== null ? ` · R² ${correlation.rSquared.toFixed(2)}` : ''}
                </div>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Multi-Year Pay CAGR</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-[#304FD6] tabular-nums">
                  {correlation.payCagrPct !== null
                    ? `${correlation.payCagrPct >= 0 ? '+' : ''}${correlation.payCagrPct.toFixed(1)}%`
                    : '-'}
                </dd>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  Gov. delta{' '}
                  {correlation.govScoreChange !== null
                    ? `${correlation.govScoreChange >= 0 ? '+' : ''}${correlation.govScoreChange.toFixed(1)} pts`
                    : '-'}
                </div>
              </div>

              <div>
                <dt className="text-xs text-slate-500">Avg. Say-on-Pay Support</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-teal-800 tabular-nums">
                  {correlation.avgSayOnPayPct !== null
                    ? `${correlation.avgSayOnPayPct.toFixed(1)}%`
                    : 'Not Disclosed'}
                </dd>
                <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  {correlation.payPerGovPointUsdM !== null
                    ? `$${correlation.payPerGovPointUsdM.toFixed(2)}M / gov pt`
                    : data.currencyNote}
                </div>
              </div>
            </dl>

            {/* Executive Grounded Summary */}
            <p className="text-xs text-slate-700 leading-relaxed">{data.executiveSummary}</p>

            {/* Visualization Viewport */}
            {chartMode === 'dual-axis' ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" aria-hidden="true" />
                      Base Salary ($M)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-sky-600 inline-block" aria-hidden="true" />
                      Cash Bonus ($M)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#304FD6] inline-block" aria-hidden="true" />
                      Equity &amp; LTIP ($M)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
                      Annual Governance Score (/100)
                    </span>
                  </div>
                  <span className="font-mono">{data.currencyNote}</span>
                </div>

                <div className="w-full h-[270px]" data-testid="chart-pay-perf-dual">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={yearlyData}
                      margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="fiscalYear"
                        tickFormatter={(y) => `FY${y}`}
                        tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                        axisLine={{ stroke: '#CBD5E1' }}
                        tickLine={false}
                      />
                      <YAxis
                        yAxisId="pay"
                        orientation="left"
                        tickFormatter={(v) => `$${v}M`}
                        tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        yAxisId="gov"
                        orientation="right"
                        domain={[40, 100]}
                        tickFormatter={(v) => `${v}`}
                        tick={{ fontSize: 11, fill: '#0F766E', fontFamily: 'IBM Plex Mono, monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgba(255, 255, 255, 0.96)',
                          borderColor: '#E2E8F0',
                          borderRadius: '14px',
                          fontSize: '12px',
                          fontFamily: 'Plus Jakarta Sans, sans-serif',
                        }}
                        formatter={(value: unknown, name: unknown) => {
                          const label = String(name);
                          const num = Number(value);
                          if (label === 'Governance Score') {
                            return [`${num.toFixed(1)} / 100`, label];
                          }
                          return [`$${num.toFixed(2)}M`, label];
                        }}
                        labelFormatter={(yr) => `Fiscal Year ${yr}`}
                      />
                      <Bar
                        yAxisId="pay"
                        dataKey="baseSalaryUsdM"
                        name="Base Salary"
                        stackId="comp"
                        fill="#475569"
                        barSize={32}
                      />
                      <Bar
                        yAxisId="pay"
                        dataKey="cashBonusUsdM"
                        name="Cash Bonus"
                        stackId="comp"
                        fill="#0284C7"
                        barSize={32}
                      />
                      <Bar
                        yAxisId="pay"
                        dataKey="equityIncentivesUsdM"
                        name="Equity & LTIP"
                        stackId="comp"
                        fill="#304FD6"
                        radius={[4, 4, 0, 0]}
                        barSize={32}
                      />
                      <Line
                        yAxisId="gov"
                        type="monotone"
                        dataKey="governanceScore"
                        name="Governance Score"
                        stroke="#0F766E"
                        strokeWidth={2.5}
                        dot={{ r: 4.5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 2 }}
                        activeDot={{ r: 6 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Each point maps an annual filing year: Governance Performance Score (X) vs. Disclosed Total Executive Pay (Y)
                  </span>
                  {correlation.slopePerGovPoint !== null && (
                    <span className="font-mono tabular-nums text-indigo-800">
                      Regression slope: {correlation.slopePerGovPoint >= 0 ? '+' : ''}
                      ${correlation.slopePerGovPoint.toFixed(2)}M per gov pt
                    </span>
                  )}
                </div>

                <div className="w-full h-[270px]" data-testid="chart-pay-perf-scatter">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 14, right: 20, bottom: 16, left: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis
                        type="number"
                        dataKey="governanceScore"
                        name="Governance Score"
                        domain={['dataMin - 3', 'dataMax + 3']}
                        tickFormatter={(v) => `${Number(v).toFixed(0)}`}
                        tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                        label={{
                          value: 'Annual Governance Score (/100)',
                          position: 'insideBottom',
                          offset: -10,
                          fontSize: 11,
                          fill: '#64748B',
                        }}
                      />
                      <YAxis
                        type="number"
                        dataKey="totalCompUsdM"
                        name="Total Pay"
                        tickFormatter={(v) => `$${Number(v).toFixed(0)}M`}
                        tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                      />
                      <ZAxis range={[90, 90]} />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3' }}
                        contentStyle={{
                          backgroundColor: 'rgba(255, 255, 255, 0.96)',
                          borderColor: '#E2E8F0',
                          borderRadius: '14px',
                          fontSize: '12px',
                        }}
                        formatter={(value: unknown, name: unknown) => {
                          if (String(name) === 'Governance Score') {
                            return [`${Number(value).toFixed(1)} / 100`, 'Governance Score'];
                          }
                          return [`$${Number(value).toFixed(2)}M`, 'Total Executive Pay'];
                        }}
                      />
                      {scatterTrendEndpoints && (
                        <ReferenceLine
                          segment={scatterTrendEndpoints}
                          stroke="#0F766E"
                          strokeDasharray="5 4"
                          strokeWidth={1.8}
                        />
                      )}
                      <Scatter
                        name="Fiscal Year"
                        data={yearlyData}
                        fill="#304FD6"
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Annual Remuneration Disclosure Table */}
            <div className="overflow-x-auto border-t border-slate-200/70 pt-3">
              <table className="w-full min-w-[640px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 text-left font-semibold">Fiscal Year</th>
                    <th className="py-2 px-3 text-left font-semibold">Executive</th>
                    <th className="py-2 px-3 text-right font-semibold">Base ($M)</th>
                    <th className="py-2 px-3 text-right font-semibold">Bonus ($M)</th>
                    <th className="py-2 px-3 text-right font-semibold">Equity ($M)</th>
                    <th className="py-2 px-3 text-right font-semibold">Total Pay</th>
                    <th className="py-2 px-3 text-right font-semibold">Gov. Score</th>
                    <th className="py-2 pl-3 text-left font-semibold">Disclosure Filing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearlyData.map((row) => (
                    <tr key={row.fiscalYear} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2 pr-3 font-mono font-semibold text-slate-900 tabular-nums">
                        FY{row.fiscalYear}
                      </td>
                      <td className="py-2 px-3 text-slate-800 whitespace-nowrap">{row.ceoName}</td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                        ${row.baseSalaryUsdM.toFixed(2)}M
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                        ${row.cashBonusUsdM.toFixed(2)}M
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600 tabular-nums">
                        ${row.equityIncentivesUsdM.toFixed(2)}M
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-950 tabular-nums">
                        ${row.totalCompUsdM.toFixed(2)}M
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-teal-800 tabular-nums">
                        {row.governanceScore.toFixed(1)}
                      </td>
                      <td className="py-2 pl-3 text-slate-500 max-w-[210px] truncate" title={row.summaryNote}>
                        {row.filingRef}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Grounded Sources Footer */}
            {(sources.length > 0 || searchQueries.length > 0) && (
              <div className="pt-3 border-t border-slate-200/70 space-y-1.5">
                {searchQueries.length > 0 && (
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    Search Queries: {searchQueries.join(' · ')}
                  </div>
                )}
                {sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-700">Grounded Sources:</span>
                    {sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 hover:underline max-w-[220px] truncate"
                      >
                        <span className="truncate">{src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>
    </section>
  );
}
