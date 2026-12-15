import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Newspaper,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import type {
  CorporateNewsCategory,
  CorporateNewsItem,
  CorporateNewsResponse,
} from '../utils/newsTicker';

interface CorporateNewsTickerProps {
  corporation: Corporation;
  onHeadlinesLoaded?: (corporationId: string, items: CorporateNewsItem[]) => void;
}

type TickerFilterKey = 'all' | 'filing' | 'ma' | 'news' | 'governance';

const CATEGORY_META: Record<
  CorporateNewsCategory,
  { label: string; textClass: string }
> = {
  filing: {
    label: 'Regulatory Filing',
    textClass: 'text-indigo-700',
  },
  ma: {
    label: 'M&A Deal',
    textClass: 'text-violet-700',
  },
  financial: {
    label: 'Earnings & News',
    textClass: 'text-blue-700',
  },
  governance: {
    label: 'Governance',
    textClass: 'text-amber-700',
  },
  strategy: {
    label: 'Corporate News',
    textClass: 'text-teal-700',
  },
  regulatory: {
    label: 'Regulatory',
    textClass: 'text-rose-700',
  },
};

const FILTER_TABS: Array<{ id: TickerFilterKey; label: string }> = [
  { id: 'all', label: 'All Wire' },
  { id: 'filing', label: 'Regulatory Filings' },
  { id: 'ma', label: 'M&A' },
  { id: 'news', label: 'News & Earnings' },
  { id: 'governance', label: 'Governance' },
];

function matchesTickerFilter(
  category: CorporateNewsCategory,
  filter: TickerFilterKey
): boolean {
  if (filter === 'all') return true;
  if (filter === 'filing') return category === 'filing' || category === 'regulatory';
  if (filter === 'ma') return category === 'ma';
  if (filter === 'news') return category === 'financial' || category === 'strategy';
  if (filter === 'governance') return category === 'governance' || category === 'regulatory';
  return true;
}

export function CorporateNewsTicker({
  corporation,
  onHeadlinesLoaded,
}: CorporateNewsTickerProps) {
  const [data, setData] = useState<CorporateNewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [activeFilter, setActiveFilter] = useState<TickerFilterKey>('all');
  const [showSourcesDrawer, setShowSourcesDrawer] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const fetchNews = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          name: corporation.name,
          ticker: corporation.ticker,
          exchange: corporation.exchange,
        });
        if (refresh) params.set('refresh', '1');

        const response = await fetch(`/api/corporate-news?${params.toString()}`, {
          signal,
        });
        const payload = (await response.json().catch(() => ({}))) as Partial<CorporateNewsResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error || `Unable to retrieve Search Grounding headlines (${response.status}).`
          );
        }

        if (!Array.isArray(payload.items)) {
          throw new Error('Unexpected news payload received from server.');
        }

        setData(payload as CorporateNewsResponse);
        setSelectedItemId(payload.items[0]?.id ?? null);
        onHeadlinesLoaded?.(corporation.id, payload.items);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setData(null);
        onHeadlinesLoaded?.(corporation.id, []);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load recent regulatory filings, M&A announcements, and corporate news.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [corporation.exchange, corporation.id, corporation.name, corporation.ticker, onHeadlinesLoaded]
  );

  useEffect(() => {
    const controller = new AbortController();
    setSelectedItemId(null);
    setActiveFilter('all');
    void fetchNews(false, controller.signal);
    return () => controller.abort();
  }, [fetchNews]);

  const allItems = data?.items ?? [];
  const filteredItems = useMemo(
    () => allItems.filter((item) => matchesTickerFilter(item.category, activeFilter)),
    [allItems, activeFilter]
  );
  const visibleItems = filteredItems.length > 0 ? filteredItems : allItems;

  const sources = data?.sources ?? [];
  const searchQueries = data?.searchQueries ?? [];
  const selectedItem: CorporateNewsItem | undefined =
    visibleItems.find((item) => item.id === selectedItemId) ?? visibleItems[0];

  const tickerSequence = visibleItems.length > 0 ? [...visibleItems, ...visibleItems] : [];

  return (
    <section
      data-testid="corporate-news-ticker"
      aria-labelledby="corporate-news-ticker-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Top Wire Control Strip */}
      <div className="px-4 py-2.5 bg-slate-950 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-indigo-300 shrink-0">
            <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
            <span id="corporate-news-ticker-heading">Corporate News Ticker</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-200 truncate">
            {corporation.shortName}{' '}
            <span className="font-mono text-slate-400 tabular-nums">({corporation.ticker})</span>
          </span>
          <span className="hidden lg:inline text-[11px] text-slate-400">
            · Regulatory Filings, M&amp;A &amp; News via Google Search
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Interactive Category Filter Controls */}
          <div
            role="group"
            aria-label="Filter corporate news categories"
            className="hidden sm:flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-800"
          >
            {FILTER_TABS.map((tab) => {
              const isSelected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`ticker-filter-${tab.id}`}
                  aria-pressed={isSelected}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {allItems.length > 0 && (
            <>
              <button
                type="button"
                data-testid="ticker-pause-btn"
                onClick={() => setIsPaused((prev) => !prev)}
                aria-pressed={isPaused}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPaused ? (
                  <>
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3 h-3" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="ticker-sources-btn"
                onClick={() => setShowSourcesDrawer((prev) => !prev)}
                aria-expanded={showSourcesDrawer}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Digest &amp; Sources ({sources.length})</span>
                {showSourcesDrawer ? (
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="ticker-refresh-btn"
            disabled={loading}
            onClick={() => void fetchNews(true)}
            aria-label="Refresh grounded corporate news"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Ticker Viewport */}
      {loading ? (
        <div
          data-testid="ticker-loading"
          className="px-4 py-3.5 bg-slate-50 flex items-center gap-3 text-xs text-slate-600"
        >
          <div className="w-24 h-4 bg-slate-200 rounded-xs animate-pulse shrink-0" />
          <div className="h-4 flex-1 max-w-md bg-slate-200 rounded-xs animate-pulse" />
          <span className="text-slate-500 shrink-0 hidden sm:inline">
            Searching latest {corporation.shortName} filings, M&amp;A deals &amp; news headlines…
          </span>
        </div>
      ) : error ? (
        <div
          data-testid="ticker-error"
          role="alert"
          className="px-4 py-3.5 bg-amber-50/70 border-t border-amber-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle
              className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="leading-relaxed">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchNews(true)}
            className="px-3 py-1 text-xs font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md transition-colors shrink-0 whitespace-nowrap cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : allItems.length === 0 ? (
        <div className="px-4 py-3.5 text-xs text-slate-500">
          No recent regulatory filings, M&amp;A announcements, or news headlines returned for {corporation.name}.
        </div>
      ) : (
        <>
          {filteredItems.length === 0 && activeFilter !== 'all' && (
            <div className="px-4 py-1.5 bg-indigo-50/70 border-b border-indigo-100 flex items-center justify-between text-[11px] text-indigo-900">
              <span>
                No headlines in the current batch matched this filter - showing all {allItems.length} grounded items.
              </span>
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="font-semibold text-indigo-700 hover:underline whitespace-nowrap cursor-pointer"
              >
                Reset filter
              </button>
            </div>
          )}

          {/* Continuous Horizontal Scrolling Ticker Track */}
          <div
            data-testid="ticker-marquee-viewport"
            className="relative overflow-hidden bg-slate-50/70 border-b border-slate-200/80 select-none"
          >
            <div
              className={`consortia-ticker-track flex items-center gap-6 whitespace-nowrap py-2.5 px-4 w-max ${
                isPaused ? 'consortia-ticker-paused' : ''
              }`}
            >
              {tickerSequence.map((item, idx) => {
                const meta = CATEGORY_META[item.category];
                const isSelected = selectedItem?.id === item.id;
                const isClone = idx >= visibleItems.length;
                return (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    tabIndex={isClone ? -1 : 0}
                    aria-hidden={isClone ? 'true' : undefined}
                    data-testid={isClone ? undefined : `ticker-item-${item.id}`}
                    onClick={() => {
                      setSelectedItemId(item.id);
                      setShowSourcesDrawer(true);
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white border-indigo-300 text-slate-950'
                        : 'bg-white/85 border-slate-200/90 text-slate-800 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <span className={`text-[11px] font-semibold ${meta.textClass}`}>
                      {meta.label}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-medium text-slate-900">
                      {item.headline}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {item.sourceName} · {item.publishedLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Selected Headline Preview Bar */}
          {selectedItem && (
            <div className="px-4 py-2.5 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="min-w-0 flex-1">
                <span className={`font-semibold ${CATEGORY_META[selectedItem.category].textClass}`}>
                  {CATEGORY_META[selectedItem.category].label}
                </span>
                <span className="mx-1.5 text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-slate-900">{selectedItem.headline}</span>
                <span className="mx-1.5 text-slate-400" aria-hidden="true">
                  -
                </span>
                <span className="text-slate-600">{selectedItem.summary}</span>
              </div>
              {selectedItem.sourceUrl && (
                <a
                  href={selectedItem.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900 font-medium shrink-0 whitespace-nowrap"
                >
                  <span>{selectedItem.sourceName}</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {/* Expandable Grounded Headlines & Search Sources Drawer */}
          {showSourcesDrawer && (
            <div
              data-testid="ticker-sources-drawer"
              className="border-t border-slate-200 bg-slate-50/70 px-4 py-4 space-y-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleItems.map((item) => {
                  const meta = CATEGORY_META[item.category];
                  return (
                    <article
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className={`font-semibold ${meta.textClass}`}>
                            {meta.label}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {item.publishedLabel}
                          </span>
                        </div>
                        <h3 className="mt-1 text-xs font-semibold text-slate-950 leading-snug">
                          {item.headline}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-slate-500 truncate">
                          {item.sourceName}
                        </span>
                        {item.sourceUrl && (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-700 hover:underline shrink-0 whitespace-nowrap"
                          >
                            <span>Read Source</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {(sources.length > 0 || searchQueries.length > 0) && (
                <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
                  {sources.length > 0 && (
                    <div>
                      <div className="text-xs font-semibold text-slate-700 mb-1.5">
                        Google Search Grounding Sources ({sources.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {sources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white border border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-800 rounded-md transition-colors max-w-xs truncate"
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchQueries.length > 0 && (
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-slate-600">Search Queries:</span>
                      <span>{searchQueries.join(' · ')}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
