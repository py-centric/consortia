import {
  AlertCircle,
  ExternalLink,
  FileSpreadsheet,
  Globe2,
  Landmark,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import type {
  FilingEventKind,
  RegulatoryFilingEvent,
  RegulatoryFilingTimelineResponse,
} from '../utils/regulatoryFilingTimeline';

interface RegulatoryFilingTimelineProps {
  corporation: Corporation;
}

type TimelineFilter = 'all' | FilingEventKind;

const FILTER_TABS: Array<{ id: TimelineFilter; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'public-filing', label: 'Public Filings' },
  { id: 'governance-change', label: 'Governance Changes' },
];

export function RegulatoryFilingTimeline({ corporation }: RegulatoryFilingTimelineProps) {
  const [data, setData] = useState<RegulatoryFilingTimelineResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const fetchTimeline = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          name: corporation.name,
          ticker: corporation.ticker,
          exchange: corporation.exchange,
          country: corporation.country,
        });
        if (refresh) params.set('refresh', '1');

        const response = await fetch(`/api/regulatory-filings-timeline?${params.toString()}`, {
          signal,
        });
        const payload = (await response
          .json()
          .catch(() => ({}))) as Partial<RegulatoryFilingTimelineResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error ||
              `Unable to retrieve live regulatory filing timeline (${response.status}).`
          );
        }

        if (!Array.isArray(payload.events)) {
          throw new Error('Unexpected regulatory filing timeline payload received from server.');
        }

        setData(payload as RegulatoryFilingTimelineResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to retrieve public filings and governance milestones via Google Search.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [corporation.country, corporation.exchange, corporation.name, corporation.ticker]
  );

  useEffect(() => {
    const controller = new AbortController();
    setFilter('all');
    void fetchTimeline(false, controller.signal);
    return () => controller.abort();
  }, [fetchTimeline]);

  const allEvents = data?.events ?? [];
  const filteredEvents = useMemo(() => {
    if (filter === 'all') return allEvents;
    return allEvents.filter((evt) => evt.kind === filter);
  }, [allEvents, filter]);

  const filingCount = useMemo(
    () => allEvents.filter((e) => e.kind === 'public-filing').length,
    [allEvents]
  );
  const governanceCount = useMemo(
    () => allEvents.filter((e) => e.kind === 'governance-change').length,
    [allEvents]
  );

  const sources = data?.groundingSources ?? [];
  const searchQueries = data?.searchQueries ?? [];

  return (
    <section
      data-testid="regulatory-filing-timeline"
      aria-labelledby="regulatory-filing-timeline-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Globe2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span>Google Search Grounding</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{corporation.ticker}</span>
            <span aria-hidden="true">·</span>
            <span>{corporation.exchange}</span>
          </div>
          <h2
            id="regulatory-filing-timeline-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Regulatory Filing Timeline
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chronological public filings (10-K, 8-K, DEF 14A, EDINET, RNS) and major corporate governance milestones for {corporation.shortName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter filing timeline events"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs overflow-x-auto"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`filing-timeline-filter-${tab.id}`}
                  aria-pressed={isActive}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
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
            data-testid="filing-timeline-refresh-btn"
            disabled={loading}
            onClick={() => void fetchTimeline(true)}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Filings</span>
          </button>
        </div>
      </div>

      {/* Metadata Summary Bar */}
      {!loading && !error && data && (
        <div className="px-6 py-2.5 border-b border-slate-200/70 bg-white/30 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums">
            <span className="font-semibold text-slate-900">{allEvents.length} Tracked Disclosures</span>
            <span aria-hidden="true">·</span>
            <span className="text-indigo-800 font-medium">{filingCount} Public Filings</span>
            <span aria-hidden="true">·</span>
            <span className="text-teal-800 font-medium">{governanceCount} Governance Changes</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            Primary Registry Scope: {corporation.country}
          </span>
        </div>
      )}

      {/* Timeline Viewport */}
      <div className="p-6 space-y-4">
        {loading ? (
          <div data-testid="filing-timeline-loading" className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-700" aria-hidden="true" />
              <span>
                Retrieving chronological regulatory filings and board governance changes for {corporation.name}…
              </span>
            </div>
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-24 rounded-xl bg-white/55 border border-white/80 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div
            data-testid="filing-timeline-error"
            role="alert"
            className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Live Regulatory Filing Timeline Temporarily Unavailable
                </div>
                <p className="text-amber-900/90 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              data-testid="filing-timeline-retry-btn"
              onClick={() => void fetchTimeline(true)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry Search
            </button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-2">
            <p>No regulatory filings or governance milestones matched the selected filter.</p>
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="font-semibold text-indigo-700 hover:underline cursor-pointer"
              >
                Show all filings and governance milestones
              </button>
            )}
          </div>
        ) : (
          <ol
            data-testid="filing-timeline-list"
            className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-slate-300/80"
          >
            {filteredEvents.map((evt: RegulatoryFilingEvent) => {
              const isGov = evt.kind === 'governance-change';
              return (
                <li
                  key={evt.id}
                  data-testid={`filing-timeline-event-${evt.id}`}
                  className="relative"
                >
                  {/* Timeline Node Marker */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-6 top-4 w-[18px] h-[18px] rounded-full border-2 border-white flex items-center justify-center shadow-xs ${
                      isGov ? 'bg-teal-600' : 'bg-indigo-600'
                    }`}
                  />

                  <article className="rounded-xl bg-white/75 border border-slate-200/80 p-4 space-y-2 hover:bg-white/95 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isGov ? 'text-teal-800' : 'text-indigo-800'
                          }`}
                        >
                          {isGov ? (
                            <Landmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{isGov ? 'Governance Change' : 'Public Filing'}</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-slate-900">
                          {evt.formOrCode}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-600">{evt.authority}</span>
                      </div>

                      <time className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                        {evt.dateLabel}
                      </time>
                    </div>

                    <h3 className="font-display text-sm font-semibold text-slate-950 leading-snug">
                      {evt.title}
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed">{evt.summary}</p>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <p className="text-slate-700 min-w-0 flex-1">
                        <span className="font-semibold text-slate-900">Governance Impact: </span>
                        {evt.governanceImpact}
                      </p>
                      <div className="flex items-center gap-3 text-[11px] shrink-0">
                        <span className="font-mono text-slate-500">{evt.sourceName}</span>
                        {evt.sourceUrl && (
                          <a
                            href={evt.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
                          >
                            <span>View Record</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        )}

        {/* Grounded Sources Footer */}
        {(sources.length > 0 || searchQueries.length > 0) && (
          <div className="pt-3 border-t border-slate-200/70 space-y-2">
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
      </div>
    </section>
  );
}
