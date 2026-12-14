import {
  extractGroundingSources,
  sanitizeHttpUrl,
  type GroundingSource,
  type RawGroundingChunk,
} from './newsTicker.ts';

export type FilingEventKind = 'public-filing' | 'governance-change';

export interface RegulatoryFilingEvent {
  id: string;
  dateLabel: string;
  sortKey: number;
  kind: FilingEventKind;
  formOrCode: string;
  authority: string;
  title: string;
  summary: string;
  governanceImpact: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface RegulatoryFilingTimelineResponse {
  corporationName: string;
  ticker: string;
  exchange: string;
  events: RegulatoryFilingEvent[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
  fetchedAt: string;
}

const MONTH_INDEX: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export function normalizeFilingEventKind(raw?: unknown): FilingEventKind {
  const val = String(raw ?? '').toLowerCase();
  if (
    val.includes('governance') ||
    val.includes('board') ||
    val.includes('director') ||
    val.includes('chair') ||
    val.includes('ceo') ||
    val.includes('bylaw') ||
    val.includes('charter') ||
    val.includes('voting') ||
    val.includes('committee') ||
    val.includes('shareholder') ||
    val.includes('restructur')
  ) {
    return 'governance-change';
  }
  return 'public-filing';
}

export function computeDateSortKey(dateLabel: string, fallbackIndex = 0): number {
  const clean = dateLabel.trim();
  if (!clean) return fallbackIndex;

  // ISO YYYY-MM-DD or YYYY-MM
  const isoMatch = clean.match(/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = isoMatch[2] ? Math.min(12, Math.max(1, Number(isoMatch[2]))) : 6;
    const d = isoMatch[3] ? Math.min(31, Math.max(1, Number(isoMatch[3]))) : 15;
    return y * 10000 + m * 100 + d;
  }

  // Quarter format: Q1 2025, 2025 Q4
  const qMatch = clean.match(/Q([1-4])\s*(\d{4})|(\d{4})\s*Q([1-4])/i);
  if (qMatch) {
    const q = Number(qMatch[1] ?? qMatch[4]);
    const y = Number(qMatch[2] ?? qMatch[3]);
    return y * 10000 + q * 3 * 100 + 15;
  }

  // Month name + year: "Nov 2025", "March 14, 2024", "14 Mar 2024"
  const yearMatch = clean.match(/\b(19\d{2}|20\d{2})\b/);
  if (yearMatch) {
    const y = Number(yearMatch[1]);
    const tokens = clean.toLowerCase().split(/[^a-z0-9]+/);
    let m = 6;
    let d = 15;
    for (const tok of tokens) {
      if (MONTH_INDEX[tok]) {
        m = MONTH_INDEX[tok];
        break;
      }
    }
    const dayMatch = clean.match(/\b([0-2]?\d|3[01])(?:st|nd|rd|th)?\b/);
    if (dayMatch) {
      const candidateDay = Number(dayMatch[1]);
      if (candidateDay >= 1 && candidateDay <= 31) {
        d = candidateDay;
      }
    }
    return y * 10000 + m * 100 + d;
  }

  return fallbackIndex;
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
            typeof entry === 'object' && entry !== null && !Array.isArray(entry)
        );
      }
    } catch {
      // try next candidate
    }
  }
  return null;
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
    const direct = sources.find(
      (s) =>
        s.title.toLowerCase().includes(needle) || s.domain.toLowerCase().includes(needle)
    );
    if (direct) return direct;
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

export function parseRegulatoryFilingTimelineResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  exchange: string,
  now: Date = new Date()
): RegulatoryFilingTimelineResponse {
  const sources = extractGroundingSources(groundingChunks);
  const records = tryExtractJsonArray(rawText) ?? [];

  const events: RegulatoryFilingEvent[] = records
    .map((rec, idx): RegulatoryFilingEvent | null => {
      const title = String(rec.title ?? rec.headline ?? '').trim();
      if (!title) return null;

      const dateLabel =
        String(rec.dateLabel ?? rec.date ?? rec.filedDate ?? 'Recent').trim().slice(0, 32) ||
        'Recent';
      const summary = String(rec.summary ?? rec.detail ?? title).trim().slice(0, 300);
      const authority =
        String(rec.authority ?? rec.regulator ?? 'Filing Registry').trim().slice(0, 56) ||
        'Filing Registry';
      const formOrCode =
        String(rec.formOrCode ?? rec.filingCode ?? rec.form ?? 'Disclosure')
          .trim()
          .slice(0, 36) || 'Disclosure';
      const rawKind = rec.kind ?? rec.category ?? rec.type;
      const kind = normalizeFilingEventKind(
        rawKind ? String(rawKind) : `${formOrCode} ${title} ${summary}`
      );
      const governanceImpact =
        String(
          rec.governanceImpact ??
            rec.impact ??
            (kind === 'governance-change'
              ? 'Alters board composition, oversight structure, or shareholder rights.'
              : 'Updates mandatory public financial and governance disclosures.')
        )
          .trim()
          .slice(0, 220);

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
      const sourceName = (rawSourceName || matched?.domain || authority).slice(0, 52);

      return {
        id: `rft-${idx + 1}`,
        dateLabel,
        sortKey: computeDateSortKey(dateLabel, 100 - idx),
        kind,
        formOrCode,
        authority,
        title: title.slice(0, 150),
        summary,
        governanceImpact,
        sourceName,
        sourceUrl,
      };
    })
    .filter((item): item is RegulatoryFilingEvent => item !== null)
    .sort((a, b) => b.sortKey - a.sortKey)
    .slice(0, 8);

  return {
    corporationName,
    ticker,
    exchange,
    events,
    groundingSources: sources,
    searchQueries: Array.isArray(searchQueries)
      ? searchQueries
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 5)
      : [],
    fetchedAt: now.toISOString(),
  };
}
