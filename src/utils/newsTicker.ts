export type CorporateNewsCategory =
  | 'filing'
  | 'ma'
  | 'financial'
  | 'governance'
  | 'strategy'
  | 'regulatory';

export interface GroundingSource {
  title: string;
  uri: string;
  domain: string;
}

export interface CorporateNewsItem {
  id: string;
  headline: string;
  summary: string;
  category: CorporateNewsCategory;
  publishedLabel: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface CorporateNewsResponse {
  corporationName: string;
  ticker: string;
  fetchedAt: string;
  items: CorporateNewsItem[];
  sources: GroundingSource[];
  searchQueries: string[];
}

export interface RawGroundingChunk {
  web?: {
    uri?: string;
    title?: string;
  };
}

export function sanitizeHttpUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function extractDomainLabel(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./i, '');
  } catch {
    return 'Web Source';
  }
}

export function normalizeNewsCategory(raw?: string): CorporateNewsCategory {
  const val = (raw ?? '').toLowerCase();
  if (
    val.includes('filing') ||
    val.includes('10-k') ||
    val.includes('10-q') ||
    val.includes('8-k') ||
    val.includes('20-f') ||
    val.includes('edgar') ||
    val.includes('edinet') ||
    val.includes('sens') ||
    val.includes('prospectus') ||
    val.includes('proxy')
  ) {
    return 'filing';
  }
  if (
    val.includes('m&a') ||
    val === 'ma' ||
    val.includes('merger') ||
    val.includes('acqui') ||
    val.includes('buyout') ||
    val.includes('takeover') ||
    val.includes('divest') ||
    val.includes('spin-off') ||
    val.includes('spinoff') ||
    val.includes('joint venture')
  ) {
    return 'ma';
  }
  if (val.includes('gov') || val.includes('board') || val.includes('exec') || val.includes('shareholder')) {
    return 'governance';
  }
  if (val.includes('reg') || val.includes('antitrust') || val.includes('legal') || val.includes('policy') || val.includes('sanction')) {
    return 'regulatory';
  }
  if (val.includes('strat') || val.includes('partner') || val.includes('product')) {
    return 'strategy';
  }
  return 'financial';
}

export function extractGroundingSources(chunks?: RawGroundingChunk[]): GroundingSource[] {
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    const uri = sanitizeHttpUrl(chunk?.web?.uri);
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    const domain = extractDomainLabel(uri);
    const title = (chunk?.web?.title ?? '').trim() || domain;
    sources.push({ title, uri, domain });
  }

  return sources;
}

function tryExtractJsonArray(rawText: string): Array<Record<string, unknown>> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  // Attempt 1: strip ```json fences
  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidateStrings = [
    fencedMatch?.[1]?.trim(),
    cleaned,
  ].filter((s): s is string => Boolean(s));

  for (const str of candidateStrings) {
    const startIdx = str.indexOf('[');
    const endIdx = str.lastIndexOf(']');
    if (startIdx === -1 || endIdx <= startIdx) continue;
    try {
      const parsed: unknown = JSON.parse(str.slice(startIdx, endIdx + 1));
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (entry): entry is Record<string, unknown> =>
            typeof entry === 'object' && entry !== null
        );
      }
    } catch {
      // continue to fallback parsing
    }
  }

  return null;
}

function parseBulletFallback(rawText: string): Array<Record<string, unknown>> {
  const lines = rawText
    .split('\n')
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 20);

  return lines.slice(0, 6).map((line) => {
    const parts = line.split(/\s+[ - --]\s+/);
    const headline = (parts[0] ?? line).replace(/\*\*/g, '').trim();
    const summary = parts.slice(1).join(' - ').replace(/\*\*/g, '').trim();
    return {
      headline,
      summary: summary || headline,
      category: 'financial',
      publishedLabel: 'Recent',
    };
  });
}

function matchBestSource(
  sourceName: string,
  headline: string,
  sources: GroundingSource[],
  index: number
): GroundingSource | undefined {
  if (sources.length === 0) return undefined;
  const nameLower = sourceName.toLowerCase();
  if (nameLower) {
    const byName = sources.find(
      (s) =>
        s.title.toLowerCase().includes(nameLower) ||
        s.domain.toLowerCase().includes(nameLower)
    );
    if (byName) return byName;
  }

  const headlineTokens = headline
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4);

  let best: GroundingSource | undefined;
  let bestOverlap = 0;
  for (const source of sources) {
    const titleLower = source.title.toLowerCase();
    const overlap = headlineTokens.reduce(
      (count, token) => count + (titleLower.includes(token) ? 1 : 0),
      0
    );
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      best = source;
    }
  }

  return best ?? sources[index % sources.length];
}

export function parseGroundedNewsResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  now: Date = new Date()
): CorporateNewsResponse {
  const sources = extractGroundingSources(groundingChunks);
  const parsedRecords = tryExtractJsonArray(rawText) ?? parseBulletFallback(rawText);

  const items: CorporateNewsItem[] = parsedRecords
    .map((rec, idx): CorporateNewsItem | null => {
      const headline = String(rec.headline ?? rec.title ?? '').trim();
      if (!headline) return null;

      const summary = String(rec.summary ?? rec.detail ?? headline).trim();
      const rawCategory = String(rec.category ?? rec.topic ?? '');
      const category = normalizeNewsCategory(rawCategory || `${headline} ${summary}`);
      const publishedLabel = String(rec.publishedLabel ?? rec.date ?? 'Recent').trim() || 'Recent';
      const rawSourceName = String(rec.sourceName ?? rec.source ?? '').trim();
      const explicitUrl = sanitizeHttpUrl(
        typeof rec.sourceUrl === 'string'
          ? rec.sourceUrl
          : typeof rec.url === 'string'
            ? rec.url
            : undefined
      );

      const matchedSource = matchBestSource(rawSourceName, headline, sources, idx);
      const sourceUrl = explicitUrl ?? matchedSource?.uri;
      const sourceName =
        rawSourceName ||
        (matchedSource ? matchedSource.domain : 'Web Search');

      return {
        id: `news-${idx + 1}`,
        headline: headline.slice(0, 180),
        summary: summary.slice(0, 320),
        category,
        publishedLabel: publishedLabel.slice(0, 32),
        sourceName: sourceName.slice(0, 48),
        sourceUrl,
      };
    })
    .filter((item): item is CorporateNewsItem => item !== null)
    .slice(0, 8);

  return {
    corporationName,
    ticker,
    fetchedAt: now.toISOString(),
    items,
    sources,
    searchQueries: Array.isArray(searchQueries)
      ? searchQueries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 5)
      : [],
  };
}
