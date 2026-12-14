import {
  extractGroundingSources,
  type GroundingSource,
  type RawGroundingChunk,
} from './newsTicker.ts';
import type { CanonicalSectorKey } from './pinnedWatchlist.ts';

export type MarketBenchmarkId =
  | 'sp500'
  | 'msci-world'
  | 'ftse-global'
  | 'global-sector';

export interface MarketBenchmarkOption {
  id: MarketBenchmarkId;
  label: string;
  shortLabel: string;
  indexSymbol: string;
  description: string;
}

export interface SectorIndexDefinition {
  sectorKey: CanonicalSectorKey;
  sectorLabel: string;
  indexName: string;
  indexTicker: string;
  globalPeerBenchmarkName: string;
  globalPeerBenchmarkTicker: string;
}

export interface ComparativeBenchmarkPoint {
  periodLabel: string;
  sectorIndex: number; // Base 100 at start of period
  benchmarkIndex: number; // Base 100 at start of period
  sectorReturnPct: number; // Cumulative % from base 100
  benchmarkReturnPct: number; // Cumulative % from base 100
  spreadPct: number; // sectorReturnPct - benchmarkReturnPct
}

export interface ComparativeSectorBenchmarkResponse {
  sectorLabel: string;
  sectorIndexName: string;
  sectorIndexTicker: string;
  benchmarkId: MarketBenchmarkId;
  benchmarkLabel: string;
  benchmarkTicker: string;
  periodWindowLabel: string;
  sectorPeriodReturnPct: number;
  benchmarkPeriodReturnPct: number;
  alphaSpreadPct: number;
  latestSectorLevel: string;
  latestBenchmarkLevel: string;
  marketTakeaway: string;
  series: ComparativeBenchmarkPoint[];
  groundingSources: GroundingSource[];
  searchQueries: string[];
  fetchedAt: string;
}

export const SECTOR_INDEX_DEFINITIONS: Record<
  CanonicalSectorKey,
  SectorIndexDefinition
> = {
  'tech-ai': {
    sectorKey: 'tech-ai',
    sectorLabel: 'Technology, AI & Semiconductors',
    indexName: 'S&P 500 Information Technology (XLK)',
    indexTicker: 'XLK / S5INFT',
    globalPeerBenchmarkName: 'MSCI ACWI Information Technology',
    globalPeerBenchmarkTicker: 'IXN / MXWD0IT',
  },
  'financials-capital': {
    sectorKey: 'financials-capital',
    sectorLabel: 'Financials, Banking & Capital',
    indexName: 'S&P 500 Financials Sector (XLF)',
    indexTicker: 'XLF / S5FINL',
    globalPeerBenchmarkName: 'S&P Global 1200 Financials (IXG)',
    globalPeerBenchmarkTicker: 'IXG',
  },
  'auto-mobility': {
    sectorKey: 'auto-mobility',
    sectorLabel: 'Automotive & Mobility',
    indexName: 'S&P Global Mobility & Auto Index',
    indexTicker: 'CARZ / S5AUTP',
    globalPeerBenchmarkName: 'MSCI World Automobiles & Components',
    globalPeerBenchmarkTicker: 'MXWO0AU',
  },
  'industrial-aerospace': {
    sectorKey: 'industrial-aerospace',
    sectorLabel: 'Industrial, Aerospace & Logistics',
    indexName: 'S&P 500 Industrials Sector (XLI)',
    indexTicker: 'XLI / S5INDU',
    globalPeerBenchmarkName: 'S&P Global 1200 Industrials (EXI)',
    globalPeerBenchmarkTicker: 'EXI',
  },
  'energy-resources': {
    sectorKey: 'energy-resources',
    sectorLabel: 'Energy, Mining & Chemicals',
    indexName: 'S&P 500 Energy & Materials Composite',
    indexTicker: 'XLE / XLB',
    globalPeerBenchmarkName: 'S&P Global 1200 Energy & Natural Resources',
    globalPeerBenchmarkTicker: 'IXC / GNR',
  },
  'consumer-telecom': {
    sectorKey: 'consumer-telecom',
    sectorLabel: 'Consumer, Luxury & Telecom',
    indexName: 'S&P Global Consumer & Comm Services',
    indexTicker: 'XLY / XLC',
    globalPeerBenchmarkName: 'MSCI World Consumer & Telecom Index',
    globalPeerBenchmarkTicker: 'RXI / IXP',
  },
};

export function getSectorIndexDefinition(
  sectorKey: CanonicalSectorKey
): SectorIndexDefinition {
  return SECTOR_INDEX_DEFINITIONS[sectorKey] ?? SECTOR_INDEX_DEFINITIONS['tech-ai'];
}

export function getBenchmarkOptionsForSector(
  sectorKey: CanonicalSectorKey
): MarketBenchmarkOption[] {
  const def = getSectorIndexDefinition(sectorKey);
  return [
    {
      id: 'sp500',
      label: 'S&P 500',
      shortLabel: 'S&P 500',
      indexSymbol: '^GSPC',
      description: 'U.S. large-cap equity benchmark',
    },
    {
      id: 'msci-world',
      label: 'MSCI World',
      shortLabel: 'MSCI World',
      indexSymbol: 'URTH / MXWO',
      description: 'Global developed-markets equity index',
    },
    {
      id: 'ftse-global',
      label: 'FTSE Global All Cap',
      shortLabel: 'FTSE Global',
      indexSymbol: 'VT',
      description: 'Broad global equity benchmark across developed & emerging markets',
    },
    {
      id: 'global-sector',
      label: def.globalPeerBenchmarkName,
      shortLabel: 'Global Industry',
      indexSymbol: def.globalPeerBenchmarkTicker,
      description: `Global industry benchmark (${def.globalPeerBenchmarkTicker})`,
    },
  ];
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[%,+$\s,]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function tryExtractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1]?.trim(), cleaned].filter((s): s is string =>
    Boolean(s)
  );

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

/**
 * Parses and normalizes Google Search-grounded comparative market index data
 * into an indexed (base 100) dual-line Recharts time series and KPI summary.
 */
export function parseGroundedSectorBenchmarkResponse(
  rawText: string,
  groundingChunks: RawGroundingChunk[] | undefined,
  searchQueries: string[] | undefined,
  meta: {
    sectorLabel: string;
    sectorIndexName: string;
    sectorIndexTicker: string;
    benchmarkId: MarketBenchmarkId;
    benchmarkLabel: string;
    benchmarkTicker: string;
  }
): ComparativeSectorBenchmarkResponse {
  const obj = tryExtractJsonObject(rawText);
  const groundingSources = extractGroundingSources(groundingChunks);
  const cleanQueries = Array.isArray(searchQueries)
    ? searchQueries
        .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        .slice(0, 4)
    : [];

  const rawSeries = Array.isArray(obj?.series) ? obj.series : [];
  const rawNumericPoints: Array<{
    periodLabel: string;
    sectorRaw: number;
    benchRaw: number;
  }> = [];

  for (let i = 0; i < rawSeries.length; i += 1) {
    const item = rawSeries[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const periodLabel = String(rec.periodLabel ?? rec.month ?? '').trim().slice(0, 24);
    if (!periodLabel) continue;

    let sectorIdx = toFiniteNumber(rec.sectorIndex);
    let benchIdx = toFiniteNumber(rec.benchmarkIndex);
    const secRet = toFiniteNumber(rec.sectorReturnPct);
    const benRet = toFiniteNumber(rec.benchmarkReturnPct);

    if (sectorIdx === null && secRet !== null) {
      sectorIdx = 100 + secRet;
    }
    if (benchIdx === null && benRet !== null) {
      benchIdx = 100 + benRet;
    }
    if (sectorIdx === null || benchIdx === null || sectorIdx <= 0 || benchIdx <= 0) {
      continue;
    }

    rawNumericPoints.push({
      periodLabel,
      sectorRaw: sectorIdx,
      benchRaw: benchIdx,
    });
  }

  const parsedPoints: ComparativeBenchmarkPoint[] = [];
  if (rawNumericPoints.length >= 2) {
    const first = rawNumericPoints[0];
    const shouldReanchor =
      Math.abs(first.sectorRaw - 100) > 1.5 || Math.abs(first.benchRaw - 100) > 1.5;

    for (const pt of rawNumericPoints) {
      const normalizedSector = shouldReanchor
        ? (pt.sectorRaw / first.sectorRaw) * 100
        : pt.sectorRaw;
      const normalizedBench = shouldReanchor
        ? (pt.benchRaw / first.benchRaw) * 100
        : pt.benchRaw;

      const clampedSector = roundOneDecimal(Math.max(40, Math.min(260, normalizedSector)));
      const clampedBench = roundOneDecimal(Math.max(40, Math.min(260, normalizedBench)));
      const sectorReturnPct = roundOneDecimal(clampedSector - 100);
      const benchmarkReturnPct = roundOneDecimal(clampedBench - 100);

      parsedPoints.push({
        periodLabel: pt.periodLabel,
        sectorIndex: clampedSector,
        benchmarkIndex: clampedBench,
        sectorReturnPct,
        benchmarkReturnPct,
        spreadPct: roundOneDecimal(sectorReturnPct - benchmarkReturnPct),
      });
    }
  }

  const trimmedSeries = parsedPoints.slice(-12);
  const lastPoint = trimmedSeries[trimmedSeries.length - 1];

  const reportedSectorRet = toFiniteNumber(obj?.sectorPeriodReturnPct);
  const reportedBenchRet = toFiniteNumber(obj?.benchmarkPeriodReturnPct);

  const sectorPeriodReturnPct = roundOneDecimal(
    reportedSectorRet !== null
      ? Math.max(-75, Math.min(180, reportedSectorRet))
      : lastPoint?.sectorReturnPct ?? 0
  );
  const benchmarkPeriodReturnPct = roundOneDecimal(
    reportedBenchRet !== null
      ? Math.max(-75, Math.min(180, reportedBenchRet))
      : lastPoint?.benchmarkReturnPct ?? 0
  );

  const alphaSpreadPct = roundOneDecimal(
    sectorPeriodReturnPct - benchmarkPeriodReturnPct
  );

  const periodWindowLabel =
    typeof obj?.periodWindowLabel === 'string' && obj.periodWindowLabel.trim()
      ? obj.periodWindowLabel.trim().slice(0, 48)
      : trimmedSeries.length >= 2
        ? `${trimmedSeries[0].periodLabel} - ${trimmedSeries[trimmedSeries.length - 1].periodLabel}`
        : 'Trailing 12 Months';

  const latestSectorLevel =
    typeof obj?.latestSectorLevel === 'string' && obj.latestSectorLevel.trim()
      ? obj.latestSectorLevel.trim().slice(0, 36)
      : `${(100 + sectorPeriodReturnPct).toFixed(1)} idx`;

  const latestBenchmarkLevel =
    typeof obj?.latestBenchmarkLevel === 'string' && obj.latestBenchmarkLevel.trim()
      ? obj.latestBenchmarkLevel.trim().slice(0, 36)
      : `${(100 + benchmarkPeriodReturnPct).toFixed(1)} idx`;

  const marketTakeaway =
    typeof obj?.marketTakeaway === 'string' && obj.marketTakeaway.trim()
      ? obj.marketTakeaway.trim().slice(0, 420)
      : `${meta.sectorIndexName} delivered ${sectorPeriodReturnPct >= 0 ? '+' : ''}${sectorPeriodReturnPct.toFixed(1)}% versus ${meta.benchmarkLabel} (${benchmarkPeriodReturnPct >= 0 ? '+' : ''}${benchmarkPeriodReturnPct.toFixed(1)}%) over ${periodWindowLabel}.`;

  return {
    sectorLabel: meta.sectorLabel,
    sectorIndexName: meta.sectorIndexName,
    sectorIndexTicker: meta.sectorIndexTicker,
    benchmarkId: meta.benchmarkId,
    benchmarkLabel: meta.benchmarkLabel,
    benchmarkTicker: meta.benchmarkTicker,
    periodWindowLabel,
    sectorPeriodReturnPct,
    benchmarkPeriodReturnPct,
    alphaSpreadPct,
    latestSectorLevel,
    latestBenchmarkLevel,
    marketTakeaway,
    series: trimmedSeries,
    groundingSources,
    searchQueries: cleanQueries,
    fetchedAt: new Date().toISOString(),
  };
}
