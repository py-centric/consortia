import {
  extractGroundingSources,
  sanitizeHttpUrl,
  type GroundingSource,
  type RawGroundingChunk,
} from './newsTicker.ts';

export type RegulatoryImpactLevel = 'high' | 'moderate' | 'advisory';

export interface RegulatoryUpdateItem {
  id: string;
  regulator: string;
  jurisdiction: string;
  title: string;
  summary: string;
  impactLevel: RegulatoryImpactLevel;
  publishedLabel: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface RegulatoryComplianceResponse {
  corporationName: string;
  ticker: string;
  fetchedAt: string;
  updates: RegulatoryUpdateItem[];
  sources: GroundingSource[];
  searchQueries: string[];
}

export function normalizeImpactLevel(raw?: string): RegulatoryImpactLevel {
  const v = (raw ?? '').toLowerCase();
  if (
    v.includes('high') ||
    v.includes('critical') ||
    v.includes('enforce') ||
    v.includes('fine') ||
    v.includes('sanction')
  ) {
    return 'high';
  }
  if (v.includes('advis') || v.includes('low') || v.includes('consult')) {
    return 'advisory';
  }
  return 'moderate';
}

function tryExtractJsonArray(rawText: string): Array<Record<string, unknown>> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const fencedMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fencedMatch?.[1]?.trim(), cleaned].filter((s): s is string => Boolean(s));

  for (const str of candidates) {
    const startIdx = str.indexOf('[');
    const endIdx = str.lastIndexOf(']');
    if (startIdx === -1 || endIdx <= startIdx) continue;
    try {
      const parsed: unknown = JSON.parse(str.slice(startIdx, endIdx + 1));
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is Record<string, unknown> => typeof item === 'object' && item !== null
        );
      }
    } catch {
      // continue to bullet fallback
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
      regulator: 'Global Regulator',
      jurisdiction: 'International',
      title,
      summary: summary || title,
      impactLevel: 'moderate',
      publishedLabel: 'Recent',
    };
  });
}

function matchBestSource(
  sourceName: string,
  regulator: string,
  title: string,
  sources: GroundingSource[],
  index: number
): GroundingSource | undefined {
  if (sources.length === 0) return undefined;
  const needles = [sourceName, regulator]
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);

  for (const needle of needles) {
    const match = sources.find(
      (s) =>
        s.title.toLowerCase().includes(needle) || s.domain.toLowerCase().includes(needle)
    );
    if (match) return match;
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

export function parseGroundedRegulatoryResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  now: Date = new Date()
): RegulatoryComplianceResponse {
  const sources = extractGroundingSources(groundingChunks);
  const records = tryExtractJsonArray(rawText) ?? parseBulletFallback(rawText);

  const updates: RegulatoryUpdateItem[] = records
    .map((rec, idx): RegulatoryUpdateItem | null => {
      const title = String(rec.title ?? rec.headline ?? '').trim();
      if (!title) return null;

      const regulator = String(rec.regulator ?? rec.authority ?? 'Financial Regulator').trim();
      const jurisdiction = String(rec.jurisdiction ?? rec.region ?? 'International').trim();
      const summary = String(rec.summary ?? rec.detail ?? title).trim();
      const impactLevel = normalizeImpactLevel(
        String(rec.impactLevel ?? rec.severity ?? `${title} ${summary}`)
      );
      const publishedLabel =
        String(rec.publishedLabel ?? rec.date ?? 'Recent').trim() || 'Recent';
      const rawSourceName = String(rec.sourceName ?? rec.source ?? regulator).trim();

      const explicitUrl = sanitizeHttpUrl(
        typeof rec.sourceUrl === 'string'
          ? rec.sourceUrl
          : typeof rec.url === 'string'
            ? rec.url
            : undefined
      );

      const matched = matchBestSource(rawSourceName, regulator, title, sources, idx);
      const sourceUrl = explicitUrl ?? matched?.uri;
      const sourceName = rawSourceName || matched?.domain || 'Regulatory Release';

      return {
        id: `reg-${idx + 1}`,
        regulator: regulator.slice(0, 48),
        jurisdiction: jurisdiction.slice(0, 48),
        title: title.slice(0, 150),
        summary: summary.slice(0, 320),
        impactLevel,
        publishedLabel: publishedLabel.slice(0, 32),
        sourceName: sourceName.slice(0, 48),
        sourceUrl,
      };
    })
    .filter((item): item is RegulatoryUpdateItem => item !== null)
    .slice(0, 6);

  return {
    corporationName,
    ticker,
    fetchedAt: now.toISOString(),
    updates,
    sources,
    searchQueries: Array.isArray(searchQueries)
      ? searchQueries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0).slice(0, 5)
      : [],
  };
}

/**
 * Checks whether a regulatory update item aligns with a triggered Risk Alert's
 * jurisdiction or sanctions/regulator scope so alerts link visibly to regulator news.
 */
export function isRegulatoryUpdateLinkedToAlert(
  update: RegulatoryUpdateItem,
  alertJurisdiction?: string,
  corporationCountry?: string
): boolean {
  const hay = `${update.regulator} ${update.jurisdiction} ${update.title} ${update.summary}`.toLowerCase();
  const tokens: string[] = [];

  if (alertJurisdiction) {
    tokens.push(
      ...alertJurisdiction
        .toLowerCase()
        .split(/[,/\s]+/)
        .filter((t) => t.length >= 4)
    );
  }
  if (corporationCountry) {
    tokens.push(
      ...corporationCountry
        .toLowerCase()
        .split(/[,/\s]+/)
        .filter((t) => t.length >= 4)
    );
  }

  if (update.impactLevel === 'high') return true;
  if (tokens.some((tok) => hay.includes(tok))) return true;
  return (
    hay.includes('ofac') ||
    hay.includes('fatf') ||
    hay.includes('sanction') ||
    hay.includes('aml') ||
    hay.includes('cross-border')
  );
}
