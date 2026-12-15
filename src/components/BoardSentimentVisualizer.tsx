import {
  AlertCircle,
  ExternalLink,
  MessageSquareText,
  Newspaper,
  RefreshCw,
  Send,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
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
import type {
  BoardSentimentChannel,
  BoardSentimentPolarity,
  BoardSentimentResponse,
  BoardSentimentSnippet,
} from '../utils/boardSentimentAnalysis';

interface BoardSentimentVisualizerProps {
  corporation: Corporation;
}

type ChannelFilter = 'all' | BoardSentimentChannel;

const CHANNEL_TABS: Array<{ id: ChannelFilter; label: string }> = [
  { id: 'all', label: 'All Channels' },
  { id: 'news', label: 'Public News' },
  { id: 'social', label: 'Social & Investor' },
];

const POLARITY_STYLES: Record<
  BoardSentimentPolarity,
  { label: string; textClass: string }
> = {
  positive: { label: 'Constructive', textClass: 'text-emerald-700' },
  neutral: { label: 'Balanced', textClass: 'text-slate-700' },
  negative: { label: 'Cautious / Critical', textClass: 'text-rose-700' },
};

function formatSignedScore(score: number): string {
  return score > 0 ? `+${score}` : `${score}`;
}

export function BoardSentimentVisualizer({ corporation }: BoardSentimentVisualizerProps) {
  const [data, setData] = useState<BoardSentimentResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [customInput, setCustomInput] = useState<string>('');
  const [formValidationError, setFormValidationError] = useState<string | null>(null);

  const boardMemberNames = useMemo(() => {
    const boardEntities = corporation.entities.filter(
      (e) =>
        e.type === 'board' ||
        (e.type === 'executive' && /chair|chief executive|ceo/i.test(e.roleOrSector))
    );
    return boardEntities.map((e) => `${e.name} (${e.roleOrSector})`).slice(0, 8);
  }, [corporation.entities]);

  const fetchSentiment = useCallback(
    async (
      options: { refresh?: boolean; customSnippets?: string } = {},
      signal?: AbortSignal
    ) => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch('/api/board-sentiment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            corporationName: corporation.name,
            ticker: corporation.ticker,
            boardMembers: boardMemberNames,
            customSnippets: options.customSnippets ?? '',
            refresh: options.refresh === true,
          }),
        });

        const payload = (await response.json().catch(() => ({}))) as Partial<BoardSentimentResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error || `Unable to retrieve Gemini board sentiment analysis (${response.status}).`
          );
        }

        if (!Array.isArray(payload.snippets) || !Array.isArray(payload.trendSeries)) {
          throw new Error('Unexpected board sentiment payload received from server.');
        }

        setData(payload as BoardSentimentResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to analyze public news and social sentiment for the board.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [boardMemberNames, corporation.name, corporation.ticker]
  );

  useEffect(() => {
    const controller = new AbortController();
    setChannelFilter('all');
    setCustomInput('');
    setFormValidationError(null);
    void fetchSentiment({ refresh: false }, controller.signal);
    return () => controller.abort();
  }, [fetchSentiment]);

  const handleAnalyzeCustomSnippet = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customInput.trim();
    if (trimmed.length < 15) {
      setFormValidationError('Enter at least 15 characters from a news article or social post to interpret.');
      return;
    }
    if (trimmed.length > 1500) {
      setFormValidationError('Snippet text must be 1,500 characters or fewer.');
      return;
    }
    setFormValidationError(null);
    void fetchSentiment({ refresh: true, customSnippets: trimmed });
  };

  const snippets = data?.snippets ?? [];
  const filteredSnippets = useMemo(() => {
    if (channelFilter === 'all') return snippets;
    return snippets.filter((s) => s.channel === channelFilter);
  }, [channelFilter, snippets]);

  const trendSeries = data?.trendSeries ?? [];
  const sources = data?.groundingSources ?? [];
  const searchQueries = data?.searchQueries ?? [];
  const polarityStyle = data ? POLARITY_STYLES[data.overallPolarity] : POLARITY_STYLES.neutral;

  return (
    <section
      data-testid="board-sentiment-visualizer"
      aria-labelledby="board-sentiment-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <span>Gemini Sentiment Interpretation</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{corporation.ticker}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{boardMemberNames.length} Board &amp; Chair Profiles</span>
          </div>
          <h2
            id="board-sentiment-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Board News &amp; Social Sentiment Visualizer
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Public press coverage and investor social sentiment trends regarding the {corporation.shortName} board of directors
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter sentiment snippets by channel"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs overflow-x-auto"
          >
            {CHANNEL_TABS.map((tab) => {
              const isActive = channelFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`board-sentiment-channel-${tab.id}`}
                  aria-pressed={isActive}
                  onClick={() => setChannelFilter(tab.id)}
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
            data-testid="board-sentiment-toggle-custom-btn"
            aria-expanded={showCustomForm}
            onClick={() => {
              setShowCustomForm((prev) => !prev);
              setFormValidationError(null);
            }}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showCustomForm ? 'Close Snippet Input' : 'Interpret Snippet'}</span>
          </button>

          <button
            type="button"
            data-testid="board-sentiment-refresh-btn"
            disabled={loading}
            onClick={() => void fetchSentiment({ refresh: true, customSnippets: customInput.trim() })}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Collapsible Custom Snippet Submission Panel */}
      {showCustomForm && (
        <form
          data-testid="board-sentiment-custom-form"
          onSubmit={handleAnalyzeCustomSnippet}
          className="px-6 py-4 border-b border-slate-200/70 bg-white/45 space-y-2.5"
        >
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="board-sentiment-custom-textarea"
              className="text-xs font-semibold text-slate-800"
            >
              Paste a recent news or social snippet regarding {corporation.shortName}&apos;s board for live Gemini interpretation
            </label>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
              {customInput.trim().length} / 1500
            </span>
          </div>
          <textarea
            id="board-sentiment-custom-textarea"
            data-testid="board-sentiment-custom-input"
            rows={3}
            maxLength={1500}
            value={customInput}
            onChange={(e) => {
              setCustomInput(e.target.value);
              if (formValidationError) setFormValidationError(null);
            }}
            placeholder={`Example: Institutional proxy advisor raised questions regarding board independence and executive compensation oversight ahead of ${corporation.shortName}'s annual meeting...`}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {formValidationError && (
            <p
              data-testid="board-sentiment-form-error"
              role="alert"
              className="text-xs text-rose-700 font-medium"
            >
              {formValidationError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCustomInput('');
                setFormValidationError(null);
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              Clear
            </button>
            <button
              type="submit"
              data-testid="board-sentiment-submit-custom-btn"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Analyze with Gemini</span>
            </button>
          </div>
        </form>
      )}

      {/* Body */}
      <div className="p-6 space-y-5">
        {loading ? (
          <div data-testid="board-sentiment-loading" className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-700" aria-hidden="true" />
              <span>
                Retrieving recent board press coverage &amp; social discourse and scoring sentiment with Gemini for {corporation.name}…
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  className="h-20 rounded-xl bg-white/55 border border-white/80 animate-pulse"
                />
              ))}
            </div>
            <div className="h-[220px] rounded-xl bg-white/55 border border-white/80 animate-pulse" />
          </div>
        ) : error ? (
          <div
            data-testid="board-sentiment-error"
            role="alert"
            className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Live Gemini Board Sentiment Analysis Temporarily Unavailable
                </div>
                <p className="text-amber-900/90 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              data-testid="board-sentiment-retry-btn"
              onClick={() => void fetchSentiment({ refresh: true, customSnippets: customInput.trim() })}
              className="px-3.5 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry Live Analysis
            </button>
          </div>
        ) : data ? (
          <>
            {/* 4-Column KPI Strip */}
            <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 bg-white/65 border border-slate-200/80 rounded-xl">
              <div className="px-4 py-3.5">
                <dt className="text-xs text-slate-500">Composite Board Sentiment</dt>
                <dd
                  data-testid="board-sentiment-overall-score"
                  className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${polarityStyle.textClass}`}
                >
                  {formatSignedScore(data.overallScore)}
                  <span className="text-xs font-normal text-slate-400"> / 100</span>
                </dd>
                <div className={`mt-0.5 text-xs font-medium ${polarityStyle.textClass}`}>
                  {data.overallLabel}
                </div>
              </div>

              <div className="px-4 py-3.5">
                <dt className="text-xs text-slate-500">Public News Sentiment</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
                  {formatSignedScore(data.newsAvgScore)}
                </dd>
                <div className="mt-0.5 text-xs text-slate-500">
                  Financial press &amp; wire coverage
                </div>
              </div>

              <div className="px-4 py-3.5">
                <dt className="text-xs text-slate-500">Social &amp; Investor Sentiment</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-violet-700 tabular-nums">
                  {formatSignedScore(data.socialAvgScore)}
                </dd>
                <div className="mt-0.5 text-xs text-slate-500">
                  Proxy commentary &amp; public discourse
                </div>
              </div>

              <div className="px-4 py-3.5">
                <dt className="text-xs text-slate-500">Snippets Interpreted</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                  {snippets.length}
                </dd>
                <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {snippets.filter((s) => s.channel === 'news').length} news ·{' '}
                  {snippets.filter((s) => s.channel === 'social').length} social
                </div>
              </div>
            </dl>

            {/* Gemini Executive Synthesis & Key Themes */}
            {(data.executiveInterpretation || data.keyThemes.length > 0) && (
              <div className="px-4 py-3.5 rounded-xl bg-white/60 border border-slate-200/75 space-y-2">
                {data.executiveInterpretation && (
                  <p className="text-xs text-slate-800 leading-relaxed">
                    <span className="font-semibold text-slate-950">Gemini Synthesis: </span>
                    {data.executiveInterpretation}
                  </p>
                )}
                {data.keyThemes.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Key Board Themes:</span>
                    {data.keyThemes.map((theme, idx) => (
                      <span key={theme} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{theme}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recharts Public News vs Social Sentiment Trend */}
            {trendSeries.length > 0 && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      News vs. Social Sentiment Trajectory
                    </h3>
                    <p className="text-xs text-slate-500">
                      Calibrated -100 to +100 board sentiment index across recent periods
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-blue-700 inline-block" aria-hidden="true" />
                      <span>Public News</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-violet-700 inline-block" aria-hidden="true" />
                      <span>Social &amp; Investor</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-slate-900 inline-block" aria-hidden="true" />
                      <span>Composite</span>
                    </span>
                  </div>
                </div>

                <div
                  className="w-full h-[230px] bg-white/60 border border-slate-200/75 rounded-xl p-3"
                  data-testid="board-sentiment-trend-chart"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={trendSeries}
                      margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis
                        dataKey="periodLabel"
                        tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                        axisLine={{ stroke: '#CBD5E1' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[-100, 100]}
                        ticks={[-100, -50, 0, 50, 100]}
                        tickFormatter={(v) => (v > 0 ? `+${v}` : `${v}`)}
                        tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="4 4" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgba(255, 255, 255, 0.96)',
                          borderColor: '#CBD5E1',
                          borderRadius: '12px',
                          fontSize: '12px',
                          fontFamily: 'Plus Jakarta Sans, sans-serif',
                        }}
                        formatter={(value: unknown, name: unknown) => [
                          formatSignedScore(Number(value ?? 0)),
                          String(name),
                        ]}
                      />
                      <Line
                        type="monotone"
                        dataKey="newsScore"
                        name="Public News"
                        stroke="#1D4ED8"
                        strokeWidth={2.25}
                        dot={{ r: 3.5, fill: '#1D4ED8' }}
                        activeDot={{ r: 5 }}
                        animationDuration={220}
                      />
                      <Line
                        type="monotone"
                        dataKey="socialScore"
                        name="Social & Investor"
                        stroke="#7C3AED"
                        strokeWidth={2.25}
                        dot={{ r: 3.5, fill: '#7C3AED' }}
                        activeDot={{ r: 5 }}
                        animationDuration={220}
                      />
                      <Line
                        type="monotone"
                        dataKey="compositeScore"
                        name="Composite"
                        stroke="#0F172A"
                        strokeWidth={1.75}
                        strokeDasharray="4 3"
                        dot={false}
                        animationDuration={220}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Interpreted Snippets List */}
            {filteredSnippets.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 space-y-2">
                <p>No snippets matched the selected sentiment channel.</p>
                {channelFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setChannelFilter('all')}
                    className="font-semibold text-indigo-700 hover:underline cursor-pointer"
                  >
                    Show all news and social snippets
                  </button>
                )}
              </div>
            ) : (
              <div
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
                data-testid="board-sentiment-snippet-list"
              >
                {filteredSnippets.map((item: BoardSentimentSnippet) => {
                  const pStyle = POLARITY_STYLES[item.polarity];
                  const isSocial = item.channel === 'social';
                  return (
                    <article
                      key={item.id}
                      data-testid={`board-sentiment-item-${item.id}`}
                      className="rounded-xl bg-white/75 border border-slate-200/80 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              isSocial ? 'text-violet-700' : 'text-blue-700'
                            }`}
                          >
                            {isSocial ? (
                              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Newspaper className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{isSocial ? 'Social & Investor' : 'Public News'}</span>
                          </span>

                          <div className="flex items-center gap-2 font-mono tabular-nums">
                            <span className={`font-semibold ${pStyle.textClass}`}>
                              {formatSignedScore(item.sentimentScore)} ({pStyle.label})
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-slate-500">{item.publishedLabel}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <span className="font-medium text-slate-900">{item.sourceName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.boardFocus}</span>
                        </div>

                        <h4 className="font-display text-sm font-semibold text-slate-950 leading-snug">
                          {item.headline}
                        </h4>

                        <p className="text-xs text-slate-600 leading-relaxed">{item.snippet}</p>

                        <p className="text-xs text-slate-800 leading-relaxed pt-1 border-t border-slate-100">
                          <span className="font-semibold text-indigo-800">Gemini Read: </span>
                          {item.geminiInterpretation}
                        </p>
                      </div>

                      {item.sourceUrl && (
                        <div className="pt-2 border-t border-slate-200/60 flex justify-end text-[11px]">
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900 hover:underline"
                          >
                            <span>Inspect Source</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Grounded Citations Footer */}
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
          </>
        ) : null}
      </div>
    </section>
  );
}
