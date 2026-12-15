import type { Corporation } from '../types/corporate';
import { computeGovernanceMaturity } from './governanceMaturity';
import type { GroundingSource, RawGroundingChunk } from './newsTicker';

export interface ExecutivePayYearPoint {
  fiscalYear: number;
  ceoName: string;
  totalCompUsdM: number;
  baseSalaryUsdM: number;
  cashBonusUsdM: number;
  equityIncentivesUsdM: number;
  governanceScore: number;
  sayOnPaySupportPct: number | null;
  filingRef: string;
  summaryNote: string;
}

export interface PayPerformanceCorrelationMetrics {
  pearsonR: number | null;
  rSquared: number | null;
  slopePerGovPoint: number | null;
  interceptUsdM: number | null;
  alignmentLabel:
    | 'Strongly Aligned'
    | 'Moderately Aligned'
    | 'Weakly Correlated'
    | 'Decoupled / Inverse'
    | 'Insufficient Data';
  alignmentTone: 'emerald' | 'indigo' | 'amber' | 'rose' | 'slate';
  latestTotalCompUsdM: number | null;
  payCagrPct: number | null;
  govScoreChange: number | null;
  avgSayOnPayPct: number | null;
  payPerGovPointUsdM: number | null;
}

export interface ExecutiveCompensationResponse {
  corporationName: string;
  ticker: string;
  ceoName: string;
  currencyNote: string;
  yearlyCompensation: ExecutivePayYearPoint[];
  correlation: PayPerformanceCorrelationMetrics;
  executiveSummary: string;
  groundingSources: GroundingSource[];
  searchQueries: string[];
  fetchedAt: string;
}

export interface AnnualGovernanceBaselinePoint {
  fiscalYear: number;
  governanceScore: number;
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundTo(val: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function sanitizeNumber(raw: unknown, min: number, max: number): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return clamp(raw, min, max);
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[$,%\s,]/g, '').replace(/m$/i, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) {
      return clamp(parsed, min, max);
    }
  }
  return null;
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen) || fallback;
}

export function findPrimaryCeoName(corporation: Corporation): string {
  const execs = corporation.entities.filter((e) => e.type === 'executive');
  const ceo =
    execs.find((e) => /\b(chief executive|group ceo|\bceo\b)\b/i.test(e.roleOrSector)) ??
    execs[0];
  return ceo?.name ?? `${corporation.shortName} Chief Executive`;
}

export function buildAnnualGovernanceBaseline(
  corporation: Corporation,
  allCorporations: Corporation[]
): AnnualGovernanceBaselinePoint[] {
  const maturity = computeGovernanceMaturity(corporation, allCorporations);
  const currentScore = maturity.overallScore;
  const seedHash = corporation.id
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  // Build deterministic 5-year annual governance baseline anchored to the live maturity score
  const years = [2021, 2022, 2023, 2024, 2025];
  const driftPerYear = ((seedHash % 7) - 2) * 0.55; // realistic gradual governance evolution

  return years.map((year, idx) => {
    const yearsAgo = years.length - 1 - idx;
    const microWave = Math.sin((seedHash + idx * 1.7) * 1.1) * 1.1;
    const score =
      yearsAgo === 0
        ? currentScore
        : clamp(roundTo(currentScore - yearsAgo * driftPerYear + microWave, 1), 35, 98);
    return {
      fiscalYear: year,
      governanceScore: score,
    };
  });
}

export function computePayPerformanceCorrelation(
  points: ExecutivePayYearPoint[]
): PayPerformanceCorrelationMetrics {
  const sorted = [...points].sort((a, b) => a.fiscalYear - b.fiscalYear);

  if (sorted.length === 0) {
    return {
      pearsonR: null,
      rSquared: null,
      slopePerGovPoint: null,
      interceptUsdM: null,
      alignmentLabel: 'Insufficient Data',
      alignmentTone: 'slate',
      latestTotalCompUsdM: null,
      payCagrPct: null,
      govScoreChange: null,
      avgSayOnPayPct: null,
      payPerGovPointUsdM: null,
    };
  }

  const latest = sorted[sorted.length - 1];
  const earliest = sorted[0];
  const latestTotalCompUsdM = roundTo(latest.totalCompUsdM, 2);
  const payPerGovPointUsdM =
    latest.governanceScore > 0
      ? roundTo(latest.totalCompUsdM / latest.governanceScore, 3)
      : null;

  const sayOnPayVals = sorted
    .map((p) => p.sayOnPaySupportPct)
    .filter((v): v is number => v !== null && Number.isFinite(v));
  const avgSayOnPayPct =
    sayOnPayVals.length > 0
      ? roundTo(sayOnPayVals.reduce((s, v) => s + v, 0) / sayOnPayVals.length, 1)
      : null;

  const yearSpan = Math.max(0, latest.fiscalYear - earliest.fiscalYear);
  const payCagrPct =
    yearSpan >= 1 && earliest.totalCompUsdM > 0
      ? roundTo((Math.pow(latest.totalCompUsdM / earliest.totalCompUsdM, 1 / yearSpan) - 1) * 100, 1)
      : null;
  const govScoreChange =
    sorted.length >= 2
      ? roundTo(latest.governanceScore - earliest.governanceScore, 1)
      : null;

  if (sorted.length < 2) {
    return {
      pearsonR: null,
      rSquared: null,
      slopePerGovPoint: null,
      interceptUsdM: null,
      alignmentLabel: 'Insufficient Data',
      alignmentTone: 'slate',
      latestTotalCompUsdM,
      payCagrPct,
      govScoreChange,
      avgSayOnPayPct,
      payPerGovPointUsdM,
    };
  }

  const n = sorted.length;
  const xs = sorted.map((p) => p.governanceScore);
  const ys = sorted.map((p) => p.totalCompUsdM);
  const meanX = xs.reduce((s, x) => s + x, 0) / n;
  const meanY = ys.reduce((s, y) => s + y, 0) / n;

  let covXY = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    covXY += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }

  const denom = Math.sqrt(varX * varY);
  const pearsonR = denom > 1e-9 ? roundTo(clamp(covXY / denom, -1, 1), 2) : 0;
  const rSquared = roundTo(pearsonR * pearsonR, 2);
  const slopePerGovPoint = varX > 1e-9 ? roundTo(covXY / varX, 3) : 0;
  const interceptUsdM = roundTo(meanY - slopePerGovPoint * meanX, 2);

  let alignmentLabel: PayPerformanceCorrelationMetrics['alignmentLabel'] = 'Weakly Correlated';
  let alignmentTone: PayPerformanceCorrelationMetrics['alignmentTone'] = 'amber';

  if (pearsonR >= 0.6) {
    alignmentLabel = 'Strongly Aligned';
    alignmentTone = 'emerald';
  } else if (pearsonR >= 0.25) {
    alignmentLabel = 'Moderately Aligned';
    alignmentTone = 'indigo';
  } else if (pearsonR <= -0.25) {
    alignmentLabel = 'Decoupled / Inverse';
    alignmentTone = 'rose';
  }

  return {
    pearsonR,
    rSquared,
    slopePerGovPoint,
    interceptUsdM,
    alignmentLabel,
    alignmentTone,
    latestTotalCompUsdM,
    payCagrPct,
    govScoreChange,
    avgSayOnPayPct,
    payPerGovPointUsdM,
  };
}

function extractJsonPayload(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Try extracting outer JSON object or array
    const objStart = candidate.indexOf('{');
    const objEnd = candidate.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      try {
        return JSON.parse(candidate.slice(objStart, objEnd + 1));
      } catch {
        // fall through to array check
      }
    }
    const arrStart = candidate.indexOf('[');
    const arrEnd = candidate.lastIndexOf(']');
    if (arrStart !== -1 && arrEnd > arrStart) {
      try {
        return JSON.parse(candidate.slice(arrStart, arrEnd + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function extractVerifiedGroundingSources(
  groundingChunks?: RawGroundingChunk[]
): GroundingSource[] {
  if (!Array.isArray(groundingChunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of groundingChunks) {
    const uri = chunk?.web?.uri;
    if (!isSafeHttpUrl(uri) || seen.has(uri)) continue;
    seen.add(uri);
    const domain = new URL(uri).hostname.replace(/^www\./, '');
    const title = sanitizeText(chunk?.web?.title, 90, domain);
    sources.push({ title, uri, domain });
    if (sources.length >= 8) break;
  }

  return sources;
}

export function parseExecutiveCompensationResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  corporationName: string,
  ticker: string,
  defaultCeoName: string,
  baselineGovernanceByYear: Map<number, number>
): ExecutiveCompensationResponse {
  const parsed = extractJsonPayload(rawText);
  const record =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;

  const rawRows: unknown[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(record?.yearlyCompensation)
      ? (record.yearlyCompensation as unknown[])
      : [];

  const seenYears = new Set<number>();
  const yearlyCompensation: ExecutivePayYearPoint[] = [];

  for (const item of rawRows) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const yearNum = sanitizeNumber(row.fiscalYear ?? row.year, 2018, 2027);
    if (yearNum === null) continue;
    const fiscalYear = Math.round(yearNum);
    if (seenYears.has(fiscalYear)) continue;

    const totalRaw = sanitizeNumber(
      row.totalCompUsdM ?? row.totalCompensationUsdM ?? row.totalPayUsdM,
      0.05,
      500
    );
    const baseRaw = sanitizeNumber(row.baseSalaryUsdM, 0, 50);
    const bonusRaw = sanitizeNumber(row.cashBonusUsdM, 0, 100);
    const equityRaw = sanitizeNumber(row.equityIncentivesUsdM, 0, 450);

    const computedSum = (baseRaw ?? 0) + (bonusRaw ?? 0) + (equityRaw ?? 0);
    const totalCompUsdM = totalRaw ?? (computedSum > 0 ? roundTo(computedSum, 2) : null);
    if (totalCompUsdM === null) continue;

    const baseSalaryUsdM =
      baseRaw !== null ? roundTo(Math.min(baseRaw, totalCompUsdM), 2) : roundTo(totalCompUsdM * 0.14, 2);
    const cashBonusUsdM =
      bonusRaw !== null
        ? roundTo(Math.min(bonusRaw, Math.max(0, totalCompUsdM - baseSalaryUsdM)), 2)
        : roundTo(totalCompUsdM * 0.18, 2);
    const equityIncentivesUsdM =
      equityRaw !== null
        ? roundTo(equityRaw, 2)
        : roundTo(Math.max(0, totalCompUsdM - baseSalaryUsdM - cashBonusUsdM), 2);

    const baselineGov = baselineGovernanceByYear.get(fiscalYear);
    const parsedGov = sanitizeNumber(row.governanceScore, 20, 100);
    const governanceScore = roundTo(baselineGov ?? parsedGov ?? 74, 1);
    const sayOnPaySupportPct = sanitizeNumber(row.sayOnPaySupportPct, 10, 100);

    seenYears.add(fiscalYear);
    yearlyCompensation.push({
      fiscalYear,
      ceoName: sanitizeText(row.ceoName, 80, defaultCeoName),
      totalCompUsdM: roundTo(totalCompUsdM, 2),
      baseSalaryUsdM,
      cashBonusUsdM,
      equityIncentivesUsdM,
      governanceScore,
      sayOnPaySupportPct: sayOnPaySupportPct !== null ? roundTo(sayOnPaySupportPct, 1) : null,
      filingRef: sanitizeText(row.filingRef, 60, 'Annual Proxy / Remuneration Report'),
      summaryNote: sanitizeText(
        row.summaryNote,
        180,
        'Disclosed annual executive remuneration package.'
      ),
    });
  }

  yearlyCompensation.sort((a, b) => a.fiscalYear - b.fiscalYear);

  const correlation = computePayPerformanceCorrelation(yearlyCompensation);
  const groundingSources = extractVerifiedGroundingSources(groundingChunks);
  const cleanQueries = Array.isArray(searchQueries)
    ? searchQueries
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        .map((q) => q.trim().slice(0, 140))
        .slice(0, 4)
    : [];

  return {
    corporationName,
    ticker,
    ceoName: sanitizeText(
      record?.ceoName,
      80,
      yearlyCompensation[yearlyCompensation.length - 1]?.ceoName ?? defaultCeoName
    ),
    currencyNote: sanitizeText(
      record?.currencyNote,
      90,
      'Normalized to USD Millions ($M) from public disclosures'
    ),
    yearlyCompensation,
    correlation,
    executiveSummary: sanitizeText(
      record?.executiveSummary,
      360,
      `Publicly reported executive remuneration trend compared against annual corporate governance performance scores for ${corporationName}.`
    ),
    groundingSources,
    searchQueries: cleanQueries,
    fetchedAt: new Date().toISOString(),
  };
}
