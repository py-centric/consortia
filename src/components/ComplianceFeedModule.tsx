import {
  AlertCircle,
  ExternalLink,
  FileText,
  Gavel,
  Globe2,
  Megaphone,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import type {
  ComplianceFeedCategory,
  ComplianceFeedItem,
  ComplianceFeedResponse,
  ComplianceFeedSeverity,
} from '../utils/complianceFeed';

interface ComplianceFeedModuleProps {
  corporation: Corporation;
}

type FeedFilter = 'all' | ComplianceFeedCategory;

const FILTER_TABS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'all', label: 'All Feed' },
  { id: 'filing', label: 'Filings' },
  { id: 'enforcement', label: 'Enforcement' },
  { id: 'press-release', label: 'Press Releases' },
];

const CATEGORY_META: Record<
  ComplianceFeedCategory,
  { label: string; icon: typeof FileText; textClass: string }
> = {
  filing: {
    label: 'Regulatory Filing',
    icon: FileText,
    textClass: 'text-purple-800',
  },
  enforcement: {
    label: 'Enforcement Action',
    icon: Gavel,
    textClass: 'text-rose-700',
  },
  'press-release': {
    label: 'Press Release',
    icon: Megaphone,
    textClass: 'text-teal-700',
  },
};

const SEVERITY_META: Record<
  ComplianceFeedSeverity,
  { label: string; textClass: string }
> = {
  critical: { label: 'Critical Notice', textClass: 'text-rose-700' },
  elevated: { label: 'Elevated Focus', textClass: 'text-amber-700' },
  routine: { label: 'Routine Disclosure', textClass: 'text-slate-600' },
};

export function ComplianceFeedModule({ corporation }: ComplianceFeedModuleProps) {
  const [data, setData] = useState<ComplianceFeedResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FeedFilter>('all');

  const distinctJurisdictions = useMemo(() => {
    const set = new Set<string>();
    for (const entity of corporation.entities) {
      const countryPart = entity.jurisdiction.split(',').pop()?.trim();
      if (countryPart) set.add(countryPart);
    }
    return Array.from(set).slice(0, 6);
  }, [corporation.entities]);

  const fetchFeed = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          name: corporation.name,
          ticker: corporation.ticker,
          country: corporation.country,
          exchange: corporation.exchange,
          jurisdictions: distinctJurisdictions.join(', '),
        });
        if (refresh) params.set('refresh', '1');

        const response = await fetch(`/api/compliance-feed?${params.toString()}`, {
          signal,
        });
        const payload = (await response.json().catch(() => ({}))) as Partial<ComplianceFeedResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error ||
              `Unable to retrieve Search Grounding compliance feed (${response.status}).`
          );
        }

        if (!Array.isArray(payload.items)) {
          throw new Error('Unexpected compliance feed payload received from server.');
        }

        setData(payload as ComplianceFeedResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch international filings, enforcement actions, and regulatory press releases.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [corporation.country, corporation.exchange, corporation.name, corporation.ticker, distinctJurisdictions]
  );

  useEffect(() => {
    const controller = new AbortController();
    setFilter('all');
    void fetchFeed(false, controller.signal);
    return () => controller.abort();
  }, [fetchFeed]);

  const allItems = data?.items ?? [];
  const filteredItems = useMemo(() => {
    if (filter === 'all') return allItems;
    return allItems.filter((item) => item.category === filter);
  }, [allItems, filter]);

  const sources = data?.sources ?? [];
  const searchQueries = data?.searchQueries ?? [];

  return (
    <section
      data-testid="compliance-feed-module"
      aria-labelledby="compliance-feed-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
              <span>Google Search Grounding</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{corporation.ticker}</span>
            <span aria-hidden="true">·</span>
            <span>{distinctJurisdictions.length} Monitored Jurisdictions</span>
          </div>
          <h2
            id="compliance-feed-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Compliance Feed
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time international regulatory filings, enforcement actions, and official regulatory press releases for {corporation.shortName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter compliance feed items"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs overflow-x-auto"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`compliance-feed-filter-${tab.id}`}
                  aria-pressed={isActive}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all ${
                    isActive ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="compliance-feed-refresh-btn"
            disabled={loading}
            onClick={() => void fetchFeed(true)}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Feed</span>
          </button>
        </div>
      </div>

      {/* Coverage Strip */}
      <div className="px-6 py-2.5 border-b border-slate-200/70 bg-white/30 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <span className="font-medium text-slate-800">Active Regulatory Scope:</span>
          <span className="truncate">{distinctJurisdictions.join(' · ')}</span>
        </div>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
          Exchange {corporation.exchange}
        </span>
      </div>

      {/* Main Feed Viewport */}
      <div className="p-6 space-y-4">
        {loading ? (
          <div data-testid="compliance-feed-loading" className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-purple-700" aria-hidden="true" />
              <span>
                Querying international filings, enforcement dockets &amp; regulatory press wires for {corporation.name}…
              </span>
            </div>
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-20 rounded-2xl bg-white/55 border border-white/75 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div
            data-testid="compliance-feed-error"
            role="alert"
            className="p-4 rounded-2xl bg-amber-50/85 border border-amber-200/90 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Live Compliance Feed Grounding Temporarily Unavailable
                </div>
                <p className="text-amber-900/90 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchFeed(true)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              Retry Query
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-2">
            <p>No compliance items matched the selected feed filter.</p>
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="font-semibold text-purple-700 hover:underline"
              >
                Show all filings, enforcement &amp; releases
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="compliance-feed-list">
            {filteredItems.map((item: ComplianceFeedItem) => {
              const cat = CATEGORY_META[item.category];
              const sev = SEVERITY_META[item.severity];
              const CatIcon = cat.icon;
              return (
                <article
                  key={item.id}
                  data-testid={`compliance-feed-item-${item.id}`}
                  className="rounded-2xl bg-white/70 border border-white/85 p-4 flex flex-col justify-between gap-3 hover:bg-white/90 transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${cat.textClass}`}>
                        <CatIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{cat.label}</span>
                      </span>
                      <div className="flex items-center gap-2 font-mono tabular-nums text-slate-500">
                        {item.filingCode && (
                          <span className="font-semibold text-slate-700">{item.filingCode}</span>
                        )}
                        <span>{item.publishedLabel}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                      <span className="font-mono font-semibold text-slate-900">
                        {item.authority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.jurisdiction}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${sev.textClass}`}>{sev.label}</span>
                    </div>

                    <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200/60 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-slate-500 truncate">{item.sourceName}</span>
                    {item.sourceUrl && (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-purple-700 hover:text-purple-900 hover:underline shrink-0"
                      >
                        <span>View Filing / Source</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {(sources.length > 0 || searchQueries.length > 0) && (
          <div className="pt-3 border-t border-slate-200/70 space-y-2.5">
            {searchQueries.length > 0 && (
              <div className="text-[11px] text-slate-500 font-mono truncate">
                Search Queries: {searchQueries.join(' · ')}
              </div>
            )}
            {sources.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/75 border border-white/85 text-[11px] text-slate-700 hover:text-purple-800 max-w-[240px] truncate"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
