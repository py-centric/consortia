import { AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { resolveCanonicalSector } from '../utils/pinnedWatchlist';
import {
  getBenchmarkOptionsForSector,
  getSectorIndexDefinition,
  type ComparativeBenchmarkPoint,
  type ComparativeSectorBenchmarkResponse,
  type MarketBenchmarkId,
} from '../utils/sectorBenchmarkComparison';

interface ComparativeSectorBenchmarkWidgetProps {
  corporation: Corporation;
}

interface BenchmarkTooltipEntry {
  payload?: ComparativeBenchmarkPoint;
}

function BenchmarkDualLineTooltip({
  active,
  payload,
  sectorShortName,
  benchmarkShortName,
}: {
  active?: boolean;
  payload?: BenchmarkTooltipEntry[];
  sectorShortName: string;
  benchmarkShortName: string;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const pt = payload[0].payload;

  return (
    <div className="rounded-lg bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs max-w-xs">
      <div className="font-display font-semibold text-slate-950 flex items-center justify-between gap-4">
        <span>{pt.periodLabel}</span>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          Base = 100
        </span>
      </div>
      <dl className="mt-2 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-5">
          <dt className="font-sans font-medium text-indigo-700">{sectorShortName}</dt>
          <dd className="font-semibold text-slate-950">
            {pt.sectorIndex.toFixed(1)} ({pt.sectorReturnPct >= 0 ? '+' : ''}
            {pt.sectorReturnPct.toFixed(1)}%)
          </dd>
        </div>
        <div className="flex items-center justify-between gap-5">
          <dt className="font-sans font-medium text-teal-700">{benchmarkShortName}</dt>
          <dd className="font-semibold text-slate-900">
            {pt.benchmarkIndex.toFixed(1)} ({pt.benchmarkReturnPct >= 0 ? '+' : ''}
            {pt.benchmarkReturnPct.toFixed(1)}%)
          </dd>
        </div>
        <div className="pt-1 mt-1 border-t border-slate-100 flex items-center justify-between gap-5">
          <dt className="font-sans text-slate-500">Relative Spread</dt>
          <dd
            className={`font-semibold ${
              pt.spreadPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {pt.spreadPct >= 0 ? '+' : ''}
            {pt.spreadPct.toFixed(1)} pts
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function ComparativeSectorBenchmarkWidget({
  corporation,
}: ComparativeSectorBenchmarkWidgetProps) {
  const canonicalSector = useMemo(
    () => resolveCanonicalSector(corporation.sector),
    [corporation.sector]
  );
  const sectorDef = useMemo(
    () => getSectorIndexDefinition(canonicalSector.key),
    [canonicalSector.key]
  );
  const benchmarkOptions = useMemo(
    () => getBenchmarkOptionsForSector(canonicalSector.key),
    [canonicalSector.key]
  );

  const [selectedBenchmarkId, setSelectedBenchmarkId] =
    useState<MarketBenchmarkId>('sp500');
  const [data, setData] = useState<ComparativeSectorBenchmarkResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const activeBenchmark = useMemo(
    () =>
      benchmarkOptions.find((opt) => opt.id === selectedBenchmarkId) ??
      benchmarkOptions[0],
    [benchmarkOptions, selectedBenchmarkId]
  );

  const fetchComparison = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          sectorLabel: sectorDef.sectorLabel,
          sectorIndexName: sectorDef.indexName,
          sectorIndexTicker: sectorDef.indexTicker,
          benchmarkId: activeBenchmark.id,
          benchmarkLabel: activeBenchmark.label,
          benchmarkTicker: activeBenchmark.indexSymbol,
          corpName: corporation.name,
        });
        if (refresh) {
          params.set('refresh', '1');
        }

        const resp = await fetch(`/api/sector-benchmark?${params.toString()}`, {
          signal,
        });
        const payload = (await resp.json().catch(() => ({}))) as Partial<ComparativeSectorBenchmarkResponse> & {
          error?: string;
        };

        if (!resp.ok) {
          throw new Error(
            payload.error ||
              `Unable to retrieve live market index comparison (${resp.status}).`
          );
        }

        if (!Array.isArray(payload.series) || payload.series.length < 2) {
          throw new Error(
            'Market benchmark search returned incomplete index series data.'
          );
        }

        setData(payload as ComparativeSectorBenchmarkResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch live sector benchmark data.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [
      activeBenchmark.id,
      activeBenchmark.indexSymbol,
      activeBenchmark.label,
      corporation.name,
      sectorDef.indexName,
      sectorDef.indexTicker,
      sectorDef.sectorLabel,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchComparison(false, controller.signal);
    return () => controller.abort();
  }, [fetchComparison]);

  const yDomain = useMemo<[number, number]>(() => {
    if (!data || data.series.length === 0) return [90, 120];
    const allVals = data.series.flatMap((p) => [p.sectorIndex, p.benchmarkIndex]);
    const minVal = Math.floor(Math.min(96, ...allVals) - 4);
    const maxVal = Math.ceil(Math.max(104, ...allVals) + 4);
    return [minVal, maxVal];
  }, [data]);

  return (
    <section
      data-testid="comparative-sector-benchmark-widget"
      aria-labelledby="comparative-sector-benchmark-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header & Benchmark Selector */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="comparative-sector-benchmark-heading"
            className="font-display text-sm font-semibold text-slate-950"
          >
            Comparative Sector Performance vs. Market Benchmarks
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{sectorDef.indexName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{sectorDef.indexTicker}</span>
            <span aria-hidden="true">·</span>
            <span>Live Google Search Index Data</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Select comparative market benchmark"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {benchmarkOptions.map((opt) => {
              const isSelected = opt.id === selectedBenchmarkId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`benchmark-option-${opt.id}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedBenchmarkId(opt.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="comparative-sector-refresh-btn"
            disabled={loading}
            onClick={() => void fetchComparison(true)}
            aria-label="Refresh live market index comparison"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && !data && (
        <div
          data-testid="comparative-sector-loading"
          className="px-5 py-10 flex flex-col items-center justify-center gap-2 text-center"
        >
          <RefreshCw className="w-5 h-5 text-indigo-600 animate-spin" aria-hidden="true" />
          <div className="text-xs font-medium text-slate-700">
            Fetching live {sectorDef.sectorLabel} vs. {activeBenchmark.label} index series via Google Search…
          </div>
          <div className="text-[11px] text-slate-500">
            Indexing trailing 12-month returns to Base 100 for dual-line comparison
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          data-testid="comparative-sector-error"
          className="px-5 py-6 flex flex-wrap items-center justify-between gap-4 bg-amber-50/50"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertCircle
              className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-950">
                Live Market Index Comparison Unavailable
              </div>
              <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchComparison(true)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Retry Search
          </button>
        </div>
      )}

      {/* Loaded Live Comparison View */}
      {data && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          {/* 4-Column Metric Summary Strip */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
            <div className="px-5 py-3.5">
              <dt className="text-xs text-slate-500 truncate">
                {canonicalSector.shortLabel} Index Return
              </dt>
              <dd
                data-testid="comparative-sector-return"
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  data.sectorPeriodReturnPct >= 0 ? 'text-indigo-700' : 'text-rose-700'
                }`}
              >
                {data.sectorPeriodReturnPct >= 0 ? '+' : ''}
                {data.sectorPeriodReturnPct.toFixed(1)}%
              </dd>
              <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
                Latest {data.latestSectorLevel}
              </div>
            </div>

            <div className="px-5 py-3.5">
              <dt className="text-xs text-slate-500 truncate">
                {data.benchmarkLabel} Return
              </dt>
              <dd
                data-testid="comparative-benchmark-return"
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  data.benchmarkPeriodReturnPct >= 0 ? 'text-teal-700' : 'text-rose-700'
                }`}
              >
                {data.benchmarkPeriodReturnPct >= 0 ? '+' : ''}
                {data.benchmarkPeriodReturnPct.toFixed(1)}%
              </dd>
              <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
                Latest {data.latestBenchmarkLevel}
              </div>
            </div>

            <div className="px-5 py-3.5">
              <dt className="text-xs text-slate-500">Relative Alpha Spread</dt>
              <dd
                data-testid="comparative-alpha-spread"
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  data.alphaSpreadPct >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {data.alphaSpreadPct >= 0 ? '+' : ''}
                {data.alphaSpreadPct.toFixed(1)} pts
              </dd>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {data.alphaSpreadPct >= 0 ? 'Sector outperforming' : 'Sector trailing'} benchmark
              </div>
            </div>

            <div className="px-5 py-3.5">
              <dt className="text-xs text-slate-500">Comparison Window</dt>
              <dd className="mt-1 font-mono text-base font-semibold text-slate-950 tabular-nums truncate">
                {data.periodWindowLabel}
              </dd>
              <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                {data.series.length} monthly points · Base 100
              </div>
            </div>
          </dl>

          {/* Dual-Line Legend Row */}
          <div className="px-5 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <span
                  className="w-5 h-0.5 bg-indigo-600 inline-block rounded-full"
                  aria-hidden="true"
                />
                <span>
                  {sectorDef.indexName} ({sectorDef.indexTicker})
                </span>
              </span>
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <span
                  className="w-5 border-t-2 border-dashed border-teal-700 inline-block"
                  aria-hidden="true"
                />
                <span>
                  {data.benchmarkLabel} ({data.benchmarkTicker})
                </span>
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              Indexed Performance (Start = 100.0)
            </span>
          </div>

          {/* Dual-Line Recharts Graph */}
          <div
            data-testid="comparative-sector-dual-line-chart"
            className="px-4 pt-3 pb-2 w-full h-[270px]"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data.series}
                margin={{ top: 12, right: 20, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="periodLabel"
                  tick={{
                    fontSize: 11,
                    fill: '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={yDomain}
                  tickFormatter={(v: number) => `${Math.round(v)}`}
                  tick={{
                    fontSize: 11,
                    fill: '#64748B',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <ReferenceLine
                  y={100}
                  stroke="#94A3B8"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <Tooltip
                  content={
                    <BenchmarkDualLineTooltip
                      sectorShortName={canonicalSector.shortLabel}
                      benchmarkShortName={activeBenchmark.shortLabel}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="sectorIndex"
                  name={sectorDef.indexName}
                  stroke="#4F46E5"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#4F46E5', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="benchmarkIndex"
                  name={data.benchmarkLabel}
                  stroke="#0F766E"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 2.5, fill: '#0F766E', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#0F766E', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Grounded Market Takeaway & Search Sources */}
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/50 space-y-2">
            <p className="text-xs text-slate-700 leading-relaxed">
              <span className="font-semibold text-slate-900">Market Benchmark Synthesis: </span>
              {data.marketTakeaway}
            </p>
            {data.groundingSources.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                <span className="font-medium text-slate-600">Grounded Sources:</span>
                {data.groundingSources.slice(0, 4).map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 hover:underline truncate max-w-[220px]"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
