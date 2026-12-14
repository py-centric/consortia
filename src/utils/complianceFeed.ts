import {
  extractGroundingSources,
  sanitizeHttpUrl,
  type GroundingSource,
  type RawGroundingChunk,
} from './newsTicker.ts';

export type ComplianceFeedCategory = 'filing' | 'enforcement' | 'press-release';

export type ComplianceFeedSeverity = 'critical' | 'elevated' | 'routine';

export interface ComplianceFeedItem {
  id: string;
  category: ComplianceFeedCategory;
  severity: ComplianceFeedSeverity;
  authority: string;
  jurisdiction: string;
  filingCode?: string;
  title: string;
  summary: string;
  publishedLabel: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface ComplianceFeedResponse {
  corporationName: string;
  ticker: string;
  fetchedAt: string;
  items: ComplianceFeedItem[];
  sources: GroundingSource[];
  searchQueries: string[];
}

export function normalizeComplianceCategory(raw?: string): ComplianceFeedCategory {
  const val = (raw ?? '').toLowerCase();
  if (
    val.includes('enforc') ||
    val.includes('action') ||
    val.includes('fine') ||
    val.includes('penalt') ||
    val.includes('antitrust') ||
    val.includes('lawsuit') ||
    val.includes('sanction') ||
    val.includes('investigat') ||
    val.includes('probe')
  ) {
    return 'enforcement';
  }
  if (
    val.includes('press') ||
    val.includes('release') ||
    val.includes('statement') ||
    val.includes('announce') ||
    val.includes('advis')
  ) {
    return 'press-release';
  }
  return 'filing';
}

export function normalizeComplianceSeverity(raw?: string): ComplianceFeedSeverity {
  const val = (raw ?? '').toLowerCase();
  if (
    val.includes('crit') ||
    val.includes('high') ||
    val.includes('fine') ||
    val.includes('sanction') ||
    val.includes('ban') ||
    val.includes('remedy') ||
    val.includes('violat')
  ) {
    return 'critical';
  }
  if (
    val.includes('elev') ||
    val.includes('mod') ||
    val.includes('investigat') ||
    val.includes('review') ||
    val.includes('audit')
  ) {
    return 'elevated';
  }
  return 'routine';
}

function tryExtractJsonArray(rawText: string): Array<Record<string, unknown>> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1]?.trim(), cleaned].filter((s): s is string => Boolean(s));

  for (const str of candidates) {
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
      // try next candidate
    }
  }
  return null;
}

function parseBulletFallback(rawText: string): Array<Record<string, unknown>> {
  const lines = rawText
    .split('\n')
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length >= 20);

  return lines.slice(0, 6).map((line) => {
    const parts = line.split(/\s+[ - --]\s+/);
    const title = (parts[0] ?? line).replace(/\*\*/g, '').trim();
    const summary = parts.slice(1).join(' - ').replace(/\*\*/g, '').trim();
    return {
      category: 'filing',
      authority: 'Regulatory Authority',
      jurisdiction: 'International',
      title,
      summary: summary || title,
      severity: 'elevated',
      publishedLabel: 'Recent',
    };
  });
}

function matchBestSource(
  sourceName: string,
  authority: string,
  title: string,
  sources: GroundingSource[],
  index: number
): GroundingSource | undefined {
  if (sources.length === 0) return undefined;
  const needles = [sourceName, authority]
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);

  for (const needle of needles) {
    const hit = sources.find(
      (s) =>
        s.title.toLowerCase().includes(needle) || s.domain.toLowerCase().includes(needle)
    );
    if (hit) return hit;
  }

  const tokens = title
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

export function parseGroundedComplianceFeedResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  now: Date = new Date()
): ComplianceFeedResponse {
  const sources = extractGroundingSources(groundingChunks);
  const records = tryExtractJsonArray(rawText) ?? parseBulletFallback(rawText);

  const items: ComplianceFeedItem[] = records
    .map((rec, idx): ComplianceFeedItem | null => {
      const title = String(rec.title ?? rec.headline ?? '').trim();
      if (!title) return null;

      const summary = String(rec.summary ?? rec.detail ?? title).trim();
      const authority = String(rec.authority ?? rec.regulator ?? 'Regulatory Authority').trim();
      const jurisdiction = String(rec.jurisdiction ?? rec.region ?? 'International').trim();
      const rawCat = String(rec.category ?? rec.type ?? '');
      const category = normalizeComplianceCategory(rawCat || `${title} ${summary}`);
      const severity = normalizeComplianceSeverity(
        String(rec.severity ?? rec.impactLevel ?? `${category} ${title} ${summary}`)
      );
      const filingCode =
        typeof rec.filingCode === 'string' && rec.filingCode.trim().length > 0
          ? rec.filingCode.trim().slice(0, 36)
          : undefined;
      const publishedLabel =
        String(rec.publishedLabel ?? rec.date ?? 'Recent').trim() || 'Recent';
      const rawSourceName = String(rec.sourceName ?? rec.source ?? authority).trim();

      const explicitUrl = sanitizeHttpUrl(
        typeof rec.sourceUrl === 'string'
          ? rec.sourceUrl
          : typeof rec.url === 'string'
            ? rec.url
            : undefined
      );

      const matched = matchBestSource(rawSourceName, authority, title, sources, idx);
      const sourceUrl = explicitUrl ?? matched?.uri;
      const sourceName = rawSourceName || matched?.domain || 'Regulatory Wire';

      return {
        id: `cf-${idx + 1}`,
        category,
        severity,
        authority: authority.slice(0, 48),
        jurisdiction: jurisdiction.slice(0, 48),
        filingCode,
        title: title.slice(0, 160),
        summary: summary.slice(0, 320),
        publishedLabel: publishedLabel.slice(0, 32),
        sourceName: sourceName.slice(0, 48),
        sourceUrl,
      };
    })
    .filter((item): item is ComplianceFeedItem => item !== null)
    .slice(0, 8);

  return {
    corporationName,
    ticker,
    fetchedAt: now.toISOString(),
    items,
    sources,
    searchQueries: Array.isArray(searchQueries)
      ? searchQueries
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 5)
      : [],
  };
}
