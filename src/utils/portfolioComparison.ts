import type { Corporation } from '../types/corporate';
import {
  calculateAggregatedJurisdictionRisk,
  type AggregatedCorporationRisk,
} from './aggregatedRisk';
import { computeCorporationSummary } from './corporationStats';
import { computeEsgPerformance } from './esgPerformance';

export interface PortfolioCorpSnapshot {
  corporationId: string;
  name: string;
  shortName: string;
  ticker: string;
  country: string;
  sector: string;
  marketCapLabel: string;
  marketCapUsdBillions: number;
  annualRevenueLabel: string;
  annualRevenueUsdBillions: number;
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

const CURRENCY_TO_USD: Record<string, number> = {
  $: 1,
  '€': 1.08,
  '£': 1.27,
  R: 0.055,
  '¥': 0.0066,
  '₩': 0.00073,
};

/**
 * Parses formatted currency valuation strings (e.g. "$2.14T", "€334.2B", "¥36.8T ($242B)")
 * into normalized USD Billions for accurate cross-market bar chart comparisons.
 */
export function parseMoneyToUsdBillions(raw?: string): number {
  if (!raw || typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // Prefer explicit parenthetical USD conversion if present, e.g. "¥36.8T ($242B)"
  const usdParenMatch = trimmed.match(/\(\$([0-9.,]+)\s*([TBMK]?)\)/i);
  if (usdParenMatch) {
    const num = Number(usdParenMatch[1].replace(/,/g, ''));
    const unit = usdParenMatch[2].toUpperCase();
    if (Number.isFinite(num)) {
      if (unit === 'T') return Math.round(num * 1000 * 10) / 10;
      if (unit === 'M') return Math.round((num / 1000) * 10) / 10;
      return Math.round(num * 10) / 10;
    }
  }

  const match = trimmed.match(/^([R$€£¥₩]?)\s*([0-9.,]+)\s*([TBMK]?)/i);
  if (!match) return 0;

  const currencySymbol = match[1] || '$';
  const numericVal = Number(match[2].replace(/,/g, ''));
  const unit = match[3].toUpperCase();
  if (!Number.isFinite(numericVal)) return 0;

  const fx = CURRENCY_TO_USD[currencySymbol] ?? 1;
  let inBillions = numericVal;
  if (unit === 'T') inBillions = numericVal * 1000;
  else if (unit === 'M') inBillions = numericVal / 1000;
  else if (unit === 'K') inBillions = numericVal / 1_000_000;

  return Math.round(inBillions * fx * 10) / 10;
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
  const marketCapUsdBillions = corp.publicMarketData?.marketCap
    ? parseMoneyToUsdBillions(corp.publicMarketData.marketCap)
    : parseMoneyToUsdBillions(corp.annualRevenue);

  const annualRevenueUsdBillions = parseMoneyToUsdBillions(corp.annualRevenue);

  return {
    corporationId: corp.id,
    name: corp.name,
    shortName: corp.shortName,
    ticker: corp.ticker,
    country: corp.country,
    sector: corp.sector,
    marketCapLabel,
    marketCapUsdBillions,
    annualRevenueLabel: corp.annualRevenue,
    annualRevenueUsdBillions,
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
      valueA: corpA.marketCapUsdBillions,
      valueB: corpB.marketCapUsdBillions,
      formattedA: corpA.marketCapLabel,
      formattedB: corpB.marketCapLabel,
    },
    {
      metricKey: 'annualRevenue',
      label: 'Revenue ($B)',
      unit: '$B',
      valueA: corpA.annualRevenueUsdBillions,
      valueB: corpB.annualRevenueUsdBillions,
      formattedA: corpA.annualRevenueLabel,
      formattedB: corpB.annualRevenueLabel,
    },
  ];

  const peakRiskA = corpA.aggregatedRisk.topRiskDriver?.individualRiskScore ?? corpA.aggregatedRisk.aggregatedScore;
  const peakRiskB = corpB.aggregatedRisk.topRiskDriver?.individualRiskScore ?? corpB.aggregatedRisk.aggregatedScore;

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
    corpB.marketCapUsdBillions > 0
      ? Math.round((corpA.marketCapUsdBillions / corpB.marketCapUsdBillions) * 10) / 10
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
