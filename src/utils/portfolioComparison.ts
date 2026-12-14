import type { Corporation } from '../types/corporate.ts';
import {
  calculateAggregatedJurisdictionRisk,
  type AggregatedCorporationRisk,
} from './aggregatedRisk.ts';
import { computeCorporationSummary } from './corporationStats.ts';
import { computeEsgPerformance } from './esgPerformance.ts';
import {
  CENTS_PER_BILLION,
  centsRatio,
  parseMoneyStringToUsdCents,
} from './moneyMinorUnits.ts';

export interface PortfolioCorpSnapshot {
  corporationId: string;
  name: string;
  shortName: string;
  ticker: string;
  country: string;
  sector: string;
  marketCapLabel: string;
  marketCapCents: bigint;
  annualRevenueLabel: string;
  annualRevenueCents: bigint;
  marketSharePct: number;
  aggregatedRisk: AggregatedCorporationRisk;
  totalSubsidiaries: number;
  whollyOwnedCount: number;
  majorityOwnedCount: number;
  minorityOrJvCount: number;
  partnerCount: number;
  avgSubsidiaryOwnershipPct: number;
  distinctJurisdictions: number;
  esgCompositeScore: number;
}

export interface PortfolioComparisonRow {
  metricKey: string;
  label: string;
  unit: string;
  valueA: number;
  valueB: number;
  valueCentsA?: bigint;
  valueCentsB?: bigint;
  formattedA: string;
  formattedB: string;
}

export interface PortfolioComparisonResult {
  corpA: PortfolioCorpSnapshot;
  corpB: PortfolioCorpSnapshot;
  marketCapChartData: PortfolioComparisonRow[];
  riskAndSubsidiaryChartData: PortfolioComparisonRow[];
  subsidiaryTierChartData: PortfolioComparisonRow[];
  marketCapRatio: number | null;
  riskLeaderName: string;
  lowerRiskName: string;
}

/**
 * Parses formatted currency valuation strings (e.g. "$2.14T", "€334.2B", "¥36.8T ($242B)")
 * into normalized USD minor-unit cents (`bigint`) per [INV-ZAR-CENTS].
 */
export function parseMoneyToUsdCents(raw?: string): bigint {
  return parseMoneyStringToUsdCents(raw);
}

function buildSnapshot(corp: Corporation): PortfolioCorpSnapshot {
  const summary = computeCorporationSummary(corp);
  const aggregatedRisk = calculateAggregatedJurisdictionRisk(corp);
  const esg = computeEsgPerformance(corp);

  const subsidiaries = corp.entities.filter((e) => e.type === 'subsidiary');
  const whollyOwnedCount = subsidiaries.filter((s) => (s.ownershipPct ?? 0) === 100).length;
  const majorityOwnedCount = subsidiaries.filter(
    (s) => (s.ownershipPct ?? 0) >= 50 && (s.ownershipPct ?? 0) < 100
  ).length;
  const minorityOrJvCount =
    subsidiaries.filter((s) => (s.ownershipPct ?? 0) > 0 && (s.ownershipPct ?? 0) < 50).length +
    summary.partnerCount;

  const marketCapLabel = corp.publicMarketData?.marketCap ?? 'Unlisted';
  const marketCapCents = corp.publicMarketData?.marketCap
    ? parseMoneyToUsdCents(corp.publicMarketData.marketCap)
    : parseMoneyToUsdCents(corp.annualRevenue);

  const annualRevenueCents = parseMoneyToUsdCents(corp.annualRevenue);

  return {
    corporationId: corp.id,
    name: corp.name,
    shortName: corp.shortName,
    ticker: corp.ticker,
    country: corp.country,
    sector: corp.sector,
    marketCapLabel,
    marketCapCents,
    annualRevenueLabel: corp.annualRevenue,
    annualRevenueCents,
    marketSharePct: corp.marketSharePct,
    aggregatedRisk,
    totalSubsidiaries: summary.totalSubsidiaries,
    whollyOwnedCount,
    majorityOwnedCount,
    minorityOrJvCount,
    partnerCount: summary.partnerCount,
    avgSubsidiaryOwnershipPct: summary.averageSubsidiaryOwnershipPct ?? 0,
    distinctJurisdictions: summary.jurisdictionBreakdown.length,
    esgCompositeScore: esg.compositeScore,
  };
}

export function buildPortfolioComparison(
  corporationA: Corporation,
  corporationB: Corporation
): PortfolioComparisonResult {
  const corpA = buildSnapshot(corporationA);
  const corpB = buildSnapshot(corporationB);

  const marketCapChartData: PortfolioComparisonRow[] = [
    {
      metricKey: 'marketCap',
      label: 'Market Cap ($B)',
      unit: '$B',
      valueA: centsRatio(corpA.marketCapCents, CENTS_PER_BILLION, 1),
      valueB: centsRatio(corpB.marketCapCents, CENTS_PER_BILLION, 1),
      valueCentsA: corpA.marketCapCents,
      valueCentsB: corpB.marketCapCents,
      formattedA: corpA.marketCapLabel,
      formattedB: corpB.marketCapLabel,
    },
    {
      metricKey: 'annualRevenue',
      label: 'Revenue ($B)',
      unit: '$B',
      valueA: centsRatio(corpA.annualRevenueCents, CENTS_PER_BILLION, 1),
      valueB: centsRatio(corpB.annualRevenueCents, CENTS_PER_BILLION, 1),
      valueCentsA: corpA.annualRevenueCents,
      valueCentsB: corpB.annualRevenueCents,
      formattedA: corpA.annualRevenueLabel,
      formattedB: corpB.annualRevenueLabel,
    },
  ];

  const peakRiskA =
    corpA.aggregatedRisk.topRiskDriver?.individualRiskScore ??
    corpA.aggregatedRisk.aggregatedScore;
  const peakRiskB =
    corpB.aggregatedRisk.topRiskDriver?.individualRiskScore ??
    corpB.aggregatedRisk.aggregatedScore;

  const riskAndSubsidiaryChartData: PortfolioComparisonRow[] = [
    {
      metricKey: 'aggregatedRisk',
      label: 'Agg. Risk Score',
      unit: '/100',
      valueA: corpA.aggregatedRisk.aggregatedScore,
      valueB: corpB.aggregatedRisk.aggregatedScore,
      formattedA: `${corpA.aggregatedRisk.aggregatedScore.toFixed(1)}/100`,
      formattedB: `${corpB.aggregatedRisk.aggregatedScore.toFixed(1)}/100`,
    },
    {
      metricKey: 'peakUnitRisk',
      label: 'Peak Unit Risk',
      unit: '/100',
      valueA: peakRiskA,
      valueB: peakRiskB,
      formattedA: `${peakRiskA.toFixed(0)}/100`,
      formattedB: `${peakRiskB.toFixed(0)}/100`,
    },
    {
      metricKey: 'avgOwnership',
      label: 'Avg Sub. Stake %',
      unit: '%',
      valueA: corpA.avgSubsidiaryOwnershipPct,
      valueB: corpB.avgSubsidiaryOwnershipPct,
      formattedA: `${corpA.avgSubsidiaryOwnershipPct.toFixed(1)}%`,
      formattedB: `${corpB.avgSubsidiaryOwnershipPct.toFixed(1)}%`,
    },
    {
      metricKey: 'esgScore',
      label: 'ESG Composite',
      unit: '/100',
      valueA: corpA.esgCompositeScore,
      valueB: corpB.esgCompositeScore,
      formattedA: `${corpA.esgCompositeScore.toFixed(1)}/100`,
      formattedB: `${corpB.esgCompositeScore.toFixed(1)}/100`,
    },
    {
      metricKey: 'marketShare',
      label: 'Market Share %',
      unit: '%',
      valueA: corpA.marketSharePct,
      valueB: corpB.marketSharePct,
      formattedA: `${corpA.marketSharePct.toFixed(1)}%`,
      formattedB: `${corpB.marketSharePct.toFixed(1)}%`,
    },
  ];

  const subsidiaryTierChartData: PortfolioComparisonRow[] = [
    {
      metricKey: 'totalSubs',
      label: 'Total Subsidiaries',
      unit: 'units',
      valueA: corpA.totalSubsidiaries,
      valueB: corpB.totalSubsidiaries,
      formattedA: `${corpA.totalSubsidiaries} subs`,
      formattedB: `${corpB.totalSubsidiaries} subs`,
    },
    {
      metricKey: 'whollyOwned',
      label: 'Wholly Owned (100%)',
      unit: 'units',
      valueA: corpA.whollyOwnedCount,
      valueB: corpB.whollyOwnedCount,
      formattedA: `${corpA.whollyOwnedCount} units`,
      formattedB: `${corpB.whollyOwnedCount} units`,
    },
    {
      metricKey: 'majorityOwned',
      label: 'Majority (50-99%)',
      unit: 'units',
      valueA: corpA.majorityOwnedCount,
      valueB: corpB.majorityOwnedCount,
      formattedA: `${corpA.majorityOwnedCount} units`,
      formattedB: `${corpB.majorityOwnedCount} units`,
    },
    {
      metricKey: 'minorityAndJv',
      label: 'Minority / Partners',
      unit: 'units',
      valueA: corpA.minorityOrJvCount,
      valueB: corpB.minorityOrJvCount,
      formattedA: `${corpA.minorityOrJvCount} units`,
      formattedB: `${corpB.minorityOrJvCount} units`,
    },
    {
      metricKey: 'highRiskUnits',
      label: 'High-Risk Units',
      unit: 'units',
      valueA: corpA.aggregatedRisk.highRiskUnitCount,
      valueB: corpB.aggregatedRisk.highRiskUnitCount,
      formattedA: `${corpA.aggregatedRisk.highRiskUnitCount} flagged`,
      formattedB: `${corpB.aggregatedRisk.highRiskUnitCount} flagged`,
    },
    {
      metricKey: 'jurisdictions',
      label: 'Regimes / Regions',
      unit: 'regions',
      valueA: corpA.distinctJurisdictions,
      valueB: corpB.distinctJurisdictions,
      formattedA: `${corpA.distinctJurisdictions} regions`,
      formattedB: `${corpB.distinctJurisdictions} regions`,
    },
  ];

  const marketCapRatio =
    corpB.marketCapCents > 0n
      ? centsRatio(corpA.marketCapCents, corpB.marketCapCents, 1)
      : null;

  const lowerRiskName =
    corpA.aggregatedRisk.aggregatedScore <= corpB.aggregatedRisk.aggregatedScore
      ? corpA.shortName
      : corpB.shortName;

  const riskLeaderName =
    corpA.aggregatedRisk.aggregatedScore >= corpB.aggregatedRisk.aggregatedScore
      ? corpA.shortName
      : corpB.shortName;

  return {
    corpA,
    corpB,
    marketCapChartData,
    riskAndSubsidiaryChartData,
    subsidiaryTierChartData,
    marketCapRatio,
    riskLeaderName,
    lowerRiskName,
  };
}
