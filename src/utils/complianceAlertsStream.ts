import type { Corporation } from '../types/corporate.ts';
import {
  extractGroundingSources,
  sanitizeHttpUrl,
  type GroundingSource,
  type RawGroundingChunk,
} from './newsTicker.ts';

export type ComplianceAlertSeverity = 'critical' | 'material' | 'routine';

export interface ComplianceFilingAlert {
  id: string;
  filingCode: string;
  authority: string;
  jurisdiction: string;
  severity: ComplianceAlertSeverity;
  title: string;
  summary: string;
  complianceImplication: string;
  filedAtLabel: string;
  detectedAt: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface ComplianceAlertsPollResponse {
  corporationName: string;
  ticker: string;
  polledAt: string;
  alerts: ComplianceFilingAlert[];
  sources: GroundingSource[];
  searchQueries: string[];
}

export interface MergedComplianceStreamResult {
  mergedAlerts: ComplianceFilingAlert[];
  newAlertIds: string[];
  newCount: number;
}

export function normalizeAlertSeverity(raw?: string): ComplianceAlertSeverity {
  const val = (raw ?? '').toLowerCase();
  if (
    val.includes('crit') ||
    val.includes('high') ||
    val.includes('enforc') ||
    val.includes('sanction') ||
    val.includes('subpoena') ||
    val.includes('investigation') ||
    val.includes('8-k') ||
    val.includes('restatement')
  ) {
    return 'critical';
  }
  if (
    val.includes('mater') ||
    val.includes('elev') ||
    val.includes('10-k') ||
    val.includes('10-q') ||
    val.includes('20-f') ||
    val.includes('def 14a') ||
    val.includes('proxy') ||
    val.includes('sens') ||
    val.includes('edinet') ||
    val.includes('rns')
  ) {
    return 'material';
  }
  return 'routine';
}

function buildAlertFingerprint(
  filingCode: string,
  authority: string,
  title: string
): string {
  const normalized = `${filingCode}|${authority}|${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return normalized ? `ca-${normalized}` : 'ca-filing';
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
      filingCode: 'Regulatory Notice',
      authority: 'Filing Registry',
      jurisdiction: 'Global',
      severity: 'material',
      title,
      summary: summary || title,
      complianceImplication: 'Review filing disclosures for board oversight and reporting obligations.',
      filedAtLabel: 'Recent',
    };
  });
}

function matchBestGroundingSource(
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

export function parseGroundedComplianceAlertsResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  now: Date = new Date()
): ComplianceAlertsPollResponse {
  const sources = extractGroundingSources(groundingChunks);
  const records = tryExtractJsonArray(rawText) ?? parseBulletFallback(rawText);
  const seenIds = new Set<string>();
  const polledAt = now.toISOString();

  const alerts: ComplianceFilingAlert[] = [];
  for (let idx = 0; idx < records.length; idx += 1) {
    const rec = records[idx];
    const title = String(rec.title ?? rec.headline ?? '').trim();
    if (!title) continue;

    const filingCode =
      String(rec.filingCode ?? rec.formType ?? rec.form ?? 'Filing').trim().slice(0, 36) ||
      'Filing';
    const authority =
      String(rec.authority ?? rec.regulator ?? 'Regulatory Registry').trim().slice(0, 56) ||
      'Regulatory Registry';
    const jurisdiction =
      String(rec.jurisdiction ?? rec.region ?? 'Global').trim().slice(0, 48) || 'Global';
    const summary = String(rec.summary ?? rec.detail ?? title).trim().slice(0, 340);
    const complianceImplication =
      String(
        rec.complianceImplication ??
          rec.implication ??
          rec.actionRequired ??
          'Verify filing completeness and cross-border disclosure alignment.'
      )
        .trim()
        .slice(0, 260) || 'Verify filing completeness and cross-border disclosure alignment.';
    const severity = normalizeAlertSeverity(
      String(rec.severity ?? rec.priority ?? `${filingCode} ${title} ${summary}`)
    );
    const filedAtLabel =
      String(rec.filedAtLabel ?? rec.publishedLabel ?? rec.date ?? 'Recent')
        .trim()
        .slice(0, 32) || 'Recent';
    const rawSourceName = String(rec.sourceName ?? rec.source ?? authority).trim();

    const explicitUrl = sanitizeHttpUrl(
      typeof rec.sourceUrl === 'string'
        ? rec.sourceUrl
        : typeof rec.url === 'string'
          ? rec.url
          : undefined
    );
    const matched = matchBestGroundingSource(rawSourceName, authority, title, sources, idx);
    const sourceUrl = explicitUrl ?? matched?.uri;
    const sourceName = (rawSourceName || matched?.domain || authority).slice(0, 48);

    const baseId = buildAlertFingerprint(filingCode, authority, title);
    const id = seenIds.has(baseId) ? `${baseId}-${idx + 1}` : baseId;
    seenIds.add(id);

    alerts.push({
      id,
      filingCode,
      authority,
      jurisdiction,
      severity,
      title: title.slice(0, 160),
      summary,
      complianceImplication,
      filedAtLabel,
      detectedAt: polledAt,
      sourceName,
      sourceUrl,
    });

    if (alerts.length >= 8) break;
  }

  return {
    corporationName,
    ticker,
    polledAt,
    alerts,
    sources,
    searchQueries: Array.isArray(searchQueries)
      ? searchQueries
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 5)
      : [],
  };
}

/**
 * Merges incoming periodic poll alerts into an existing live stream without duplicates.
 * Newly discovered filings are prepended to the top of the stream while preserving
 * earlier discovery timestamps on existing items.
 */
export function mergeStreamedComplianceAlerts(
  existingStream: ComplianceFilingAlert[],
  incomingAlerts: ComplianceFilingAlert[],
  maxItems = 18
): MergedComplianceStreamResult {
  const existingById = new Map(existingStream.map((a) => [a.id, a]));
  const newAlerts: ComplianceFilingAlert[] = [];
  const updatedExistingIds = new Map<string, ComplianceFilingAlert>();

  for (const incoming of incomingAlerts) {
    const prev = existingById.get(incoming.id);
    if (!prev) {
      newAlerts.push(incoming);
    } else {
      updatedExistingIds.set(incoming.id, {
        ...prev,
        sourceUrl: prev.sourceUrl ?? incoming.sourceUrl,
        filedAtLabel: incoming.filedAtLabel || prev.filedAtLabel,
      });
    }
  }

  const preservedExisting = existingStream.map(
    (item) => updatedExistingIds.get(item.id) ?? item
  );
  const mergedAlerts = [...newAlerts, ...preservedExisting].slice(0, maxItems);

  return {
    mergedAlerts,
    newAlertIds: newAlerts.map((a) => a.id),
    newCount: newAlerts.length,
  };
}

/**
 * Matches a compliance alert to the most relevant corporate entity (subsidiary/parent)
 * based on entity name or jurisdiction overlap for quick Structure Map drill-down.
 */
export function matchAlertToCorporationEntity(
  alert: Pick<ComplianceFilingAlert, 'title' | 'summary' | 'jurisdiction'>,
  corporation: Corporation
): { entityId: string; entityName: string } {
  const haystack = `${alert.title} ${alert.summary}`.toLowerCase();
  const candidates = corporation.entities
    .filter((entity) => entity.id !== corporation.rootEntityId)
    .map((entity) => ({
      entity,
      shortToken: entity.name
        .replace(/\b(inc|llc|ltd|plc|corp|co)\b\.?/gi, '')
        .trim()
        .toLowerCase(),
    }))
    .filter((c) => c.shortToken.length >= 4)
    .sort((a, b) => b.shortToken.length - a.shortToken.length);

  for (const { entity, shortToken } of candidates) {
    if (haystack.includes(shortToken)) {
      return { entityId: entity.id, entityName: entity.name };
    }
  }

  const jurNeedle = alert.jurisdiction.toLowerCase().trim();
  if (jurNeedle.length >= 3) {
    const jurMatch = corporation.entities.find((e) =>
      e.jurisdiction.toLowerCase().includes(jurNeedle)
    );
    if (jurMatch) {
      return { entityId: jurMatch.id, entityName: jurMatch.name };
    }
  }

  const root =
    corporation.entities.find((e) => e.id === corporation.rootEntityId) ??
    corporation.entities[0];
  return {
    entityId: root.id,
    entityName: root.name,
  };
}
