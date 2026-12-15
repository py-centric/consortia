import {
  extractGroundingSources,
  sanitizeHttpUrl,
  type GroundingSource,
  type RawGroundingChunk,
} from './newsTicker';

export type BoardSentimentChannel = 'news' | 'social';
export type BoardSentimentPolarity = 'positive' | 'neutral' | 'negative';

export interface BoardSentimentSnippet {
  id: string;
  channel: BoardSentimentChannel;
  sourceName: string;
  publishedLabel: string;
  headline: string;
  snippet: string;
  sentimentScore: number; // -100 to +100
  polarity: BoardSentimentPolarity;
  boardFocus: string;
  geminiInterpretation: string;
  sourceUrl?: string;
}

export interface BoardSentimentTrendPoint {
  periodLabel: string;
  newsScore: number; // -100 to +100
  socialScore: number; // -100 to +100
  compositeScore: number; // -100 to +100
  mentionVolume: number;
}

export interface BoardSentimentResponse {
  corporationName: string;
  ticker: string;
  boardMembersAnalyzed: string[];
  overallScore: number; // -100 to +100
  newsAvgScore: number;
  socialAvgScore: number;
  overallPolarity: BoardSentimentPolarity;
  overallLabel: string;
  executiveInterpretation: string;
  keyThemes: string[];
  trendSeries: BoardSentimentTrendPoint[];
  snippets: BoardSentimentSnippet[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
  customSnippetIncluded: boolean;
  fetchedAt: string;
}

export function clampSentimentScore(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.max(-100, Math.min(100, num)));
}

export function classifyBoardSentimentPolarity(score: number): BoardSentimentPolarity {
  if (score >= 15) return 'positive';
  if (score <= -15) return 'negative';
  return 'neutral';
}

export function formatBoardSentimentLabel(score: number): string {
  if (score >= 45) return 'Strongly Constructive';
  if (score >= 15) return 'Moderately Favorable';
  if (score > -15) return 'Balanced / Mixed';
  if (score > -45) return 'Cautious Scrutiny';
  return 'Heightened Criticism';
}

export function normalizeSentimentChannel(raw?: unknown): BoardSentimentChannel {
  const val = String(raw ?? '').toLowerCase();
  if (
    val.includes('social') ||
    val.includes('x.com') ||
    val.includes('twitter') ||
    val.includes('reddit') ||
    val.includes('linkedin') ||
    val.includes('forum') ||
    val.includes('investor') ||
    val.includes('community') ||
    val.includes('retail') ||
    val.includes('proxy')
  ) {
    return 'social';
  }
  return 'news';
}

function tryExtractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1]?.trim(), cleaned].filter((s): s is string => Boolean(s));

  for (const str of candidates) {
    const startIdx = str.indexOf('{');
    const endIdx = str.lastIndexOf('}');
    if (startIdx === -1 || endIdx <= startIdx) continue;
    try {
      const parsed: unknown = JSON.parse(str.slice(startIdx, endIdx + 1));
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function matchBestSource(
  sourceName: string,
  headline: string,
  sources: GroundingSource[],
  index: number
): GroundingSource | undefined {
  if (sources.length === 0) return undefined;
  const needle = sourceName.trim().toLowerCase();
  if (needle.length >= 2) {
    const direct = sources.find(
      (s) =>
        s.title.toLowerCase().includes(needle) || s.domain.toLowerCase().includes(needle)
    );
    if (direct) return direct;
  }

  const tokens = headline
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4);

  let best: GroundingSource | undefined;
  let bestScore = 0;
  for (const src of sources) {
    const hay = `${src.title} ${src.domain}`.toLowerCase();
    const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = src;
    }
  }
  return best ?? sources[index % sources.length];
}

export function parseBoardSentimentResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  boardMembersAnalyzed: string[],
  customSnippetIncluded = false,
  now: Date = new Date()
): BoardSentimentResponse {
  const sources = extractGroundingSources(groundingChunks);
  const obj = tryExtractJsonObject(rawText);

  const rawSnippets = Array.isArray(obj?.snippets) ? obj.snippets : [];
  const snippets: BoardSentimentSnippet[] = rawSnippets
    .map((entry, idx): BoardSentimentSnippet | null => {
      if (!entry || typeof entry !== 'object') return null;
      const rec = entry as Record<string, unknown>;
      const headline = String(rec.headline ?? rec.title ?? '').trim();
      const snippet = String(rec.snippet ?? rec.excerpt ?? rec.summary ?? '').trim();
      if (!headline && !snippet) return null;

      const channel = normalizeSentimentChannel(rec.channel ?? rec.medium ?? rec.sourceName);
      const sentimentScore = clampSentimentScore(rec.sentimentScore ?? rec.score, 0);
      const polarity = classifyBoardSentimentPolarity(sentimentScore);
      const rawSourceName = String(
        rec.sourceName ?? rec.source ?? (channel === 'social' ? 'Investor & Social Discourse' : 'Financial Press')
      ).trim();

      const explicitUrl = sanitizeHttpUrl(
        typeof rec.sourceUrl === 'string'
          ? rec.sourceUrl
          : typeof rec.url === 'string'
            ? rec.url
            : undefined
      );
      const matched = matchBestSource(rawSourceName, headline || snippet, sources, idx);
      const sourceUrl = explicitUrl ?? matched?.uri;

      const publishedLabel =
        String(rec.publishedLabel ?? rec.date ?? 'Recent').trim().slice(0, 32) || 'Recent';
      const boardFocus =
        String(rec.boardFocus ?? rec.topic ?? 'Board Governance').trim().slice(0, 72) ||
        'Board Governance';
      const geminiInterpretation =
        String(
          rec.geminiInterpretation ??
            rec.interpretation ??
            rec.analysis ??
            snippet ??
            headline
        )
          .trim()
          .slice(0, 320) || headline;

      return {
        id: `bs-${idx + 1}`,
        channel,
        sourceName: (rawSourceName || matched?.domain || 'Public Wire').slice(0, 48),
        publishedLabel,
        headline: (headline || snippet.slice(0, 96)).slice(0, 150),
        snippet: (snippet || headline).slice(0, 280),
        sentimentScore,
        polarity,
        boardFocus,
        geminiInterpretation,
        sourceUrl,
      };
    })
    .filter((item): item is BoardSentimentSnippet => item !== null)
    .slice(0, 8);

  const newsSnippets = snippets.filter((s) => s.channel === 'news');
  const socialSnippets = snippets.filter((s) => s.channel === 'social');

  const computedNewsAvg =
    newsSnippets.length > 0
      ? Math.round(newsSnippets.reduce((acc, s) => acc + s.sentimentScore, 0) / newsSnippets.length)
      : undefined;
  const computedSocialAvg =
    socialSnippets.length > 0
      ? Math.round(
          socialSnippets.reduce((acc, s) => acc + s.sentimentScore, 0) / socialSnippets.length
        )
      : undefined;

  const rawTrend = Array.isArray(obj?.trendSeries) ? obj.trendSeries : [];
  const trendSeries: BoardSentimentTrendPoint[] = rawTrend
    .map((entry, idx): BoardSentimentTrendPoint | null => {
      if (!entry || typeof entry !== 'object') return null;
      const rec = entry as Record<string, unknown>;
      const periodLabel = String(rec.periodLabel ?? rec.period ?? rec.month ?? '').trim();
      if (!periodLabel) return null;
      const newsScore = clampSentimentScore(rec.newsScore ?? rec.news, computedNewsAvg ?? 0);
      const socialScore = clampSentimentScore(
        rec.socialScore ?? rec.social,
        computedSocialAvg ?? newsScore
      );
      const compositeScore = clampSentimentScore(
        rec.compositeScore ?? rec.composite,
        Math.round((newsScore + socialScore) / 2)
      );
      const rawVol = Number(rec.mentionVolume ?? rec.volume);
      const mentionVolume =
        Number.isFinite(rawVol) && rawVol > 0 ? Math.min(100, Math.round(rawVol)) : 35 + idx * 8;

      return {
        periodLabel: periodLabel.slice(0, 24),
        newsScore,
        socialScore,
        compositeScore,
        mentionVolume,
      };
    })
    .filter((pt): pt is BoardSentimentTrendPoint => pt !== null)
    .slice(0, 8);

  const newsAvgScore =
    typeof obj?.newsAvgScore === 'number' || typeof obj?.newsAvgScore === 'string'
      ? clampSentimentScore(obj.newsAvgScore, computedNewsAvg ?? 0)
      : computedNewsAvg ??
        (trendSeries.length > 0
          ? Math.round(trendSeries.reduce((s, p) => s + p.newsScore, 0) / trendSeries.length)
          : 0);

  const socialAvgScore =
    typeof obj?.socialAvgScore === 'number' || typeof obj?.socialAvgScore === 'string'
      ? clampSentimentScore(obj.socialAvgScore, computedSocialAvg ?? newsAvgScore)
      : computedSocialAvg ??
        (trendSeries.length > 0
          ? Math.round(trendSeries.reduce((s, p) => s + p.socialScore, 0) / trendSeries.length)
          : newsAvgScore);

  const overallScore =
    typeof obj?.overallScore === 'number' || typeof obj?.overallScore === 'string'
      ? clampSentimentScore(obj.overallScore, Math.round((newsAvgScore + socialAvgScore) / 2))
      : Math.round((newsAvgScore + socialAvgScore) / 2);

  const overallPolarity = classifyBoardSentimentPolarity(overallScore);
  const overallLabel = formatBoardSentimentLabel(overallScore);

  const executiveInterpretation = String(
    obj?.executiveInterpretation ?? obj?.summary ?? ''
  )
    .trim()
    .slice(0, 480);

  const keyThemes = Array.isArray(obj?.keyThemes)
    ? obj.keyThemes
        .map((t) => String(t ?? '').trim())
        .filter((t) => t.length >= 2)
        .map((t) => t.slice(0, 48))
        .slice(0, 6)
    : [];

  return {
    corporationName,
    ticker,
    boardMembersAnalyzed: boardMembersAnalyzed.slice(0, 8),
    overallScore,
    newsAvgScore,
    socialAvgScore,
    overallPolarity,
    overallLabel,
    executiveInterpretation,
    keyThemes,
    trendSeries,
    snippets,
    groundingSources: sources,
    searchQueries: Array.isArray(searchQueries)
      ? searchQueries
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 5)
      : [],
    customSnippetIncluded,
    fetchedAt: now.toISOString(),
  };
}
