import { CORPORATION_TIMELINES } from '../data/timelines.ts';
import type { Corporation } from '../types/corporate.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';
import {
  CENTS_PER_BILLION,
  CENTS_PER_MILLION,
  divRoundHalfUp,
  formatUsdCentsTrillionOrBillion,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';
import {
  resolveCanonicalSector,
  type CanonicalSectorKey,
  type CanonicalSectorMeta,
} from './pinnedWatchlist.ts';
import { parseMoneyToUsdCents } from './portfolioComparison.ts';

export type SectorTrendMode = 'valuation' | 'volatility';

export interface SectorMonthlyPoint {
  monthIndex: number;
  monthKey: string;
  monthLabel: string;
  corpValuationIndex: number;
  sectorValuationIndex: number;
  corpCumulativeGrowthPct: number;
  sectorCumulativeGrowthPct: number;
  corpValuationCents: bigint;
  corpRiskScore: number;
  sectorAvgRisk: number;
  sectorMinRisk: number;
  sectorMaxRisk: number;
  sectorRiskSpreadPts: number;
  sectorRiskVolatilityPts: number;
  catalystNote?: string;
}

export interface SectorPeerPerformanceItem {
  corporationId: string;
  name: string;
  shortName: string;
  ticker: string;
  isPublic: boolean;
  isCurrent: boolean;
  currentValuationCents: bigint;
  valuationLabel: string;
  growth12mPct: number;
  currentRiskScore: number;
  riskVolatility12mPts: number;
}

export interface SectorPerformanceSummary {
  corporationId: string;
  corporationName: string;
  shortName: string;
  isPublic: boolean;
  valuationBasisLabel: string;
  sector: CanonicalSectorMeta;
  peerCount: number;
  points: SectorMonthlyPoint[];
  corp12mGrowthPct: number;
  sector12mGrowthPct: number;
  relativeOutperformancePct: number;
  corpRankInSector: number;
  currentCorpRisk: number;
  currentSectorAvgRisk: number;
  sector12mVolatilityPts: number;
  peakVolatilityMonth: string;
  peers: SectorPeerPerformanceItem[];
}

const MONTHS_12M: Array<{ key: string; label: string }> = [
  { key: '2026-01', label: "Jan '26" },
  { key: '2026-02', label: "Feb '26" },
  { key: '2026-03', label: "Mar '26" },
  { key: '2026-04', label: "Apr '26" },
  { key: '2026-05', label: "May '26" },
  { key: '2026-06', label: "Jun '26" },
  { key: '2026-07', label: "Jul '26" },
  { key: '2026-08', label: "Aug '26" },
  { key: '2026-09', label: "Sep '26" },
  { key: '2026-10', label: "Oct '26" },
  { key: '2026-11', label: "Nov '26" },
  { key: '2026-12', label: "Dec '26" },
];

const SECTOR_MACRO_DRIFT: Record<
  CanonicalSectorKey,
  {
    annualBaseGrowthPct: number;
    monthlySeasonality: number[];
    riskShockWave: number[];
    macroCatalysts: Partial<Record<number, string>>;
  }
> = {
  'tech-ai': {
    annualBaseGrowthPct: 24.5,
    monthlySeasonality: [0, 1.8, 3.9, 2.7, 6.4, 9.8, 12.1, 11.3, 15.2, 18.6, 21.9, 24.5],
    riskShockWave: [1.4, 0.8, 2.6, 1.9, -0.4, -0.9, 1.7, 2.8, 1.5, 0.6, -0.3, 0],
    macroCatalysts: {
      2: 'EU AI Act & frontier compute compliance enforcement milestone',
      5: 'Hyperscaler cloud & custom silicon Q2 capex expansion',
      7: 'Cross-border antitrust & search remedies review cycle',
      10: 'Enterprise agentic AI adoption & cloud backlog surge',
    },
  },
  'financials-capital': {
    annualBaseGrowthPct: 14.2,
    monthlySeasonality: [0, 1.1, 2.4, 3.8, 4.5, 6.2, 7.9, 7.1, 9.4, 11.2, 12.8, 14.2],
    riskShockWave: [1.8, 2.1, 1.2, 0.5, -0.6, -1.1, 0.4, 1.3, 0.9, -0.2, -0.4, 0],
    macroCatalysts: {
      2: 'Basel III endgame & capital adequacy stress-test disclosures',
      6: 'Net interest margin stabilization & wealth fee expansion',
      9: 'Cross-border AML & emerging-market FX liquidity review',
    },
  },
  'auto-mobility': {
    annualBaseGrowthPct: 8.6,
    monthlySeasonality: [0, -0.9, 0.7, 1.8, 3.1, 4.4, 3.6, 4.9, 6.1, 5.4, 7.2, 8.6],
    riskShockWave: [2.2, 3.1, 2.5, 1.4, 0.8, 1.9, 2.7, 1.6, 0.9, 1.2, 0.4, 0],
    macroCatalysts: {
      1: 'EV import tariff schedule & battery mineral sourcing audit',
      5: 'Hybrid powertrain & solid-state pilot margin inflection',
      8: 'Autonomous fleet safety & regional supply-chain re-shoring',
    },
  },
  'industrial-aerospace': {
    annualBaseGrowthPct: 16.8,
    monthlySeasonality: [0, 1.4, 2.9, 4.6, 6.1, 7.8, 9.2, 10.4, 11.9, 13.5, 15.1, 16.8],
    riskShockWave: [0.9, 1.5, 2.1, 1.3, 0.4, -0.5, 0.8, 1.4, 0.7, 0.2, -0.2, 0],
    macroCatalysts: {
      3: 'Commercial widebody & defense order-book backlog record',
      6: 'Titanium & precision avionics supplier qualification',
      9: 'Dual-use export control & sovereign defense procurement cycle',
    },
  },
  'energy-resources': {
    annualBaseGrowthPct: 11.4,
    monthlySeasonality: [0, 2.1, 0.8, -0.4, 1.9, 3.7, 5.2, 4.1, 6.8, 8.4, 9.9, 11.4],
    riskShockWave: [2.6, 1.9, 3.4, 2.8, 1.5, 0.7, 2.1, 2.9, 1.8, 1.1, 0.5, 0],
    macroCatalysts: {
      2: 'Critical minerals & PGM export licensing framework update',
      6: 'Carbon intensity & industrial decarbonization capex review',
      9: 'Grid transition metals & LNG long-term contract repricing',
    },
  },
  'consumer-telecom': {
    annualBaseGrowthPct: 12.6,
    monthlySeasonality: [0, 0.9, 2.1, 3.4, 4.8, 5.9, 6.7, 7.8, 9.1, 10.2, 11.5, 12.6],
    riskShockWave: [1.1, 0.7, 1.4, 0.9, 0.2, -0.4, 0.6, 1.2, 0.8, 0.3, -0.1, 0],
    macroCatalysts: {
      3: 'Spectrum renewal & digital wallet cross-border licensing',
      7: 'Asia-Pacific discretionary luxury & subscriber ARPU update',
      10: 'Holiday omnichannel & fintech merchant volume expansion',
    },
  },
};

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function hashStringDeterministic(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

export function resolveEffectiveValuationCents(corp: Corporation): {
  valuationCents: bigint;
  valuationLabel: string;
  basisLabel: string;
} {
  if (corp.isPublic && corp.publicMarketData?.marketCap) {
    const parsedCents = parseMoneyToUsdCents(corp.publicMarketData.marketCap);
    if (parsedCents > 0n) {
      return {
        valuationCents: parsedCents,
        valuationLabel: corp.publicMarketData.marketCap,
        basisLabel: 'Public Market Cap',
      };
    }
  }
  const minRevCents = 1200n * CENTS_PER_MILLION; // $1.2B
  const rawRevCents = parseMoneyToUsdCents(corp.annualRevenue);
  const revCents = rawRevCents > minRevCents ? rawRevCents : minRevCents;
  const sectorKey = resolveCanonicalSector(corp.sector).key;
  const revMultiple =
    sectorKey === 'tech-ai'
      ? 9.5
      : sectorKey === 'financials-capital'
        ? 3.2
        : sectorKey === 'industrial-aerospace'
          ? 2.8
          : 2.2;
  const impliedCents = scaleCentsByRatio(revCents, revMultiple);
  const formatted = `${formatUsdCentsTrillionOrBillion(impliedCents)} (Implied)`;
  return {
    valuationCents: impliedCents,
    valuationLabel: formatted,
    basisLabel: 'Implied Enterprise Valuation',
  };
}

interface InternalCorpTrajectory {
  corp: Corporation;
  currentValuationCents: bigint;
  valuationLabel: string;
  basisLabel: string;
  valuationIndices: number[];
  monthlyValuationsCents: bigint[];
  riskScores: number[];
  growth12mPct: number;
  currentRiskScore: number;
  riskVolatility12mPts: number;
  monthlyCatalysts: Partial<Record<number, string>>;
}

function computeSingleCorpTrajectory(
  corp: Corporation,
  sectorKey: CanonicalSectorKey
): InternalCorpTrajectory {
  const macro = SECTOR_MACRO_DRIFT[sectorKey];
  const seed = hashStringDeterministic(corp.id);
  const { valuationCents, valuationLabel, basisLabel } =
    resolveEffectiveValuationCents(corp);
  const aggRisk = calculateAggregatedJurisdictionRisk(corp);
  const currentRisk = aggRisk.aggregatedScore;

  const opMargin = corp.publicMarketData?.operatingMarginPct ?? 18;
  const shareAlpha = (corp.marketSharePct - 18) * 0.22;
  const marginAlpha = (opMargin - 16) * 0.28;
  const riskDrag = (currentRisk - 42) * -0.14;
  const idiosyncraticTilt = ((seed % 13) - 6) * 0.65;

  const total12mGrowthPct = clamp(
    roundOne(macro.annualBaseGrowthPct + shareAlpha + marginAlpha + riskDrag + idiosyncraticTilt),
    -14.5,
    54.0
  );

  const phase = (seed % 7) * 0.72;
  const waveAmp = 1.2 + (seed % 5) * 0.38;

  const valuationIndices: number[] = MONTHS_12M.map((_, idx) => {
    if (idx === 0) return 100;
    if (idx === 11) return roundOne(100 + total12mGrowthPct);
    const progress = idx / 11;
    const macroFrac =
      macro.annualBaseGrowthPct !== 0
        ? macro.monthlySeasonality[idx] / macro.annualBaseGrowthPct
        : progress;
    const blendedProgress = 0.65 * macroFrac + 0.35 * progress;
    const harmonic = Math.sin(idx * 0.95 + phase) * waveAmp * (1 - Math.abs(progress - 0.5));
    return roundOne(Math.max(60, 100 + total12mGrowthPct * blendedProgress + harmonic));
  });

  const endIndex = valuationIndices[11];
  const endIndexScaled = BigInt(Math.max(1, Math.round(endIndex * 10)));
  const janValuationCents =
    endIndex > 0 ? divRoundHalfUp(valuationCents * 1_000n, endIndexScaled) : valuationCents;
  const monthlyValuationsCents = valuationIndices.map((idxVal) => {
    const idxScaled = BigInt(Math.round(idxVal * 10));
    return divRoundHalfUp(janValuationCents * idxScaled, 1_000n);
  });

  const monthlyCatalysts: Partial<Record<number, string>> = { ...macro.macroCatalysts };
  const timelineEvents = CORPORATION_TIMELINES[corp.id] ?? [];
  for (const ev of timelineEvents) {
    if (ev.date.startsWith('2025-') || ev.date.startsWith('2026-')) {
      const parts = ev.date.split('-');
      const monthNum = Number(parts[1] ?? '1');
      if (Number.isFinite(monthNum) && monthNum >= 1 && monthNum <= 12) {
        monthlyCatalysts[monthNum - 1] = ev.title;
      }
    }
  }

  const highRiskSensitivity = 1 + Math.min(0.65, aggRisk.highRiskUnitCount * 0.14);
  const riskAmplitude = 1.4 + (seed % 6) * 0.42;

  const riskScores: number[] = MONTHS_12M.map((_, idx) => {
    if (idx === 11) return roundOne(currentRisk);
    const monthsRemaining = (11 - idx) / 11;
    const baselineOffset = ((seed % 9) - 4) * 0.55 * monthsRemaining;
    const wave =
      (macro.riskShockWave[idx] * highRiskSensitivity +
        Math.cos(idx * 0.85 + phase) * riskAmplitude) *
      (0.45 + 0.55 * monthsRemaining);
    return clamp(roundOne(currentRisk + baselineOffset + wave), 5, 96);
  });

  const meanRisk = riskScores.reduce((sum, r) => sum + r, 0) / riskScores.length;
  const variance =
    riskScores.reduce((sum, r) => sum + (r - meanRisk) ** 2, 0) / riskScores.length;
  const stdDev = Math.sqrt(variance);
  const maxSwing = Math.max(...riskScores) - Math.min(...riskScores);
  const riskVolatility12mPts = roundOne(stdDev * 1.65 + maxSwing * 0.35);

  void CENTS_PER_BILLION;

  return {
    corp,
    currentValuationCents: valuationCents,
    valuationLabel,
    basisLabel,
    valuationIndices,
    monthlyValuationsCents,
    riskScores,
    growth12mPct: roundOne(valuationIndices[11] - 100),
    currentRiskScore: roundOne(currentRisk),
    riskVolatility12mPts,
    monthlyCatalysts,
  };
}

export function buildSectorPerformanceTrend(
  corporation: Corporation,
  allCorporations: Corporation[]
): SectorPerformanceSummary {
  const sector = resolveCanonicalSector(corporation.sector);
  const peerCorps = allCorporations.filter(
    (c) => resolveCanonicalSector(c.sector).key === sector.key
  );
  const effectivePeers = peerCorps.some((c) => c.id === corporation.id)
    ? peerCorps
    : [corporation, ...peerCorps];

  const trajectories = effectivePeers.map((peer) =>
    computeSingleCorpTrajectory(peer, sector.key)
  );

  const activeTrajectory =
    trajectories.find((t) => t.corp.id === corporation.id) ??
    computeSingleCorpTrajectory(corporation, sector.key);

  const points: SectorMonthlyPoint[] = MONTHS_12M.map((m, idx) => {
    const sectorValuationIndex = roundOne(
      trajectories.reduce((sum, t) => sum + t.valuationIndices[idx], 0) / trajectories.length
    );

    const monthRisks = trajectories.map((t) => t.riskScores[idx]);
    const sectorAvgRisk = roundOne(
      monthRisks.reduce((sum, r) => sum + r, 0) / monthRisks.length
    );
    const sectorMinRisk = roundOne(Math.min(...monthRisks));
    const sectorMaxRisk = roundOne(Math.max(...monthRisks));
    const sectorRiskSpreadPts = roundOne(sectorMaxRisk - sectorMinRisk);

    const crossSectionVariance =
      monthRisks.reduce((sum, r) => sum + (r - sectorAvgRisk) ** 2, 0) / monthRisks.length;
    const prevSectorAvg =
      idx > 0
        ? trajectories.reduce((sum, t) => sum + t.riskScores[idx - 1], 0) /
          trajectories.length
        : sectorAvgRisk;
    const momDelta = Math.abs(sectorAvgRisk - prevSectorAvg);
    const sectorRiskVolatilityPts = roundOne(
      Math.sqrt(crossSectionVariance) + momDelta * 1.4
    );

    const corpValIdx = activeTrajectory.valuationIndices[idx];

    return {
      monthIndex: idx,
      monthKey: m.key,
      monthLabel: m.label,
      corpValuationIndex: corpValIdx,
      sectorValuationIndex,
      corpCumulativeGrowthPct: roundOne(corpValIdx - 100),
      sectorCumulativeGrowthPct: roundOne(sectorValuationIndex - 100),
      corpValuationCents: activeTrajectory.monthlyValuationsCents[idx],
      corpRiskScore: activeTrajectory.riskScores[idx],
      sectorAvgRisk,
      sectorMinRisk,
      sectorMaxRisk,
      sectorRiskSpreadPts,
      sectorRiskVolatilityPts,
      catalystNote: activeTrajectory.monthlyCatalysts[idx],
    };
  });

  const sortedPeers: SectorPeerPerformanceItem[] = [...trajectories]
    .sort((a, b) => b.growth12mPct - a.growth12mPct)
    .map((t) => ({
      corporationId: t.corp.id,
      name: t.corp.name,
      shortName: t.corp.shortName,
      ticker: t.corp.ticker,
      isPublic: t.corp.isPublic,
      isCurrent: t.corp.id === corporation.id,
      currentValuationCents: t.currentValuationCents,
      valuationLabel: t.valuationLabel,
      growth12mPct: t.growth12mPct,
      currentRiskScore: t.currentRiskScore,
      riskVolatility12mPts: t.riskVolatility12mPts,
    }));

  const rankIndex = sortedPeers.findIndex((p) => p.corporationId === corporation.id);
  const corp12mGrowthPct = activeTrajectory.growth12mPct;
  const sector12mGrowthPct = points[11].sectorCumulativeGrowthPct;
  const relativeOutperformancePct = roundOne(corp12mGrowthPct - sector12mGrowthPct);

  const sector12mVolatilityPts = roundOne(
    points.reduce((sum, pt) => sum + pt.sectorRiskVolatilityPts, 0) / points.length
  );
  const peakPoint = points.reduce(
    (best, pt) => (pt.sectorRiskVolatilityPts > best.sectorRiskVolatilityPts ? pt : best),
    points[0]
  );

  return {
    corporationId: corporation.id,
    corporationName: corporation.name,
    shortName: corporation.shortName,
    isPublic: corporation.isPublic,
    valuationBasisLabel: activeTrajectory.basisLabel,
    sector,
    peerCount: sortedPeers.length,
    points,
    corp12mGrowthPct,
    sector12mGrowthPct,
    relativeOutperformancePct,
    corpRankInSector: rankIndex >= 0 ? rankIndex + 1 : 1,
    currentCorpRisk: points[11].corpRiskScore,
    currentSectorAvgRisk: points[11].sectorAvgRisk,
    sector12mVolatilityPts,
    peakVolatilityMonth: peakPoint.monthLabel,
    peers: sortedPeers,
  };
}
