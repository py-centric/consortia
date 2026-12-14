import { getAllTimelineEvents } from '../data/timelines.ts';
import type {
  CorporateEntity,
  CorporateTimelineEvent,
  Corporation,
} from '../types/corporate.ts';
import { computeCorporationSummary } from './corporationStats.ts';
import {
  CENTS_PER_BILLION,
  CENTS_PER_MILLION,
  applyBpsToCents,
  centsRatioPct,
  divRoundHalfUp,
  formatUsdCentsCompact,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';
import { parseMoneyToUsdCents } from './portfolioComparison.ts';

export type SynergyHorizonMonths = 12 | 24 | 36;

export interface SynergySimulationParams {
  integrationDepthPct: number;
  crossSellIntensityPct: number;
  horizonMonths: SynergyHorizonMonths;
  targetSubsidiaryId?: string;
}

export interface HistoricalDealSummary {
  id: string;
  year: number;
  displayDate: string;
  title: string;
  counterparty: string;
  dealValueLabel: string;
  dealValueCents: bigint;
  category: 'acquisition' | 'joint-venture';
  relatedEntityId?: string;
  strategicImpact: string;
}

export interface SubsidiaryIntegrationMetric {
  entityId: string;
  name: string;
  ownershipPct: number;
  jurisdiction: string;
  yearsIntegrated: number;
  integrationFriction: 'Low' | 'Moderate' | 'Complex';
  readinessScore: number;
  estimatedSynergySharePct: number;
}

export interface SynergyQuarterPoint {
  quarterLabel: string;
  quarterNumber: number;
  costSavingsCents: bigint;
  revenueUpliftCents: bigint;
  integrationCostCents: bigint;
  netSynergyCents: bigint;
  cumulativeNetCents: bigint;
}

export interface SynergyDriverBreakdown {
  id: string;
  label: string;
  kind: 'cost' | 'revenue';
  annualValueCents: bigint;
  formattedValue: string;
  sharePct: number;
  rationale: string;
}

export interface MaSynergySimulationResult {
  corporationId: string;
  corporationName: string;
  baselineRevenueCents: bigint;
  targetScopeLabel: string;
  integrationReadinessScore: number;
  readinessBand: 'High Readiness' | 'Moderate Readiness' | 'Complex Integration';
  executionConfidencePct: number;
  annualCostSavingsCents: bigint;
  formattedCostSavings: string;
  costSavingsPctOfRevenue: number;
  annualRevenueUpliftCents: bigint;
  formattedRevenueUplift: string;
  revenueGrowthPct: number;
  totalAnnualSynergyCents: bigint;
  formattedTotalSynergy: string;
  oneTimeIntegrationCostCents: bigint;
  formattedIntegrationCost: string;
  netAnnualSynergyCents: bigint;
  formattedNetAnnualSynergy: string;
  ebitdaMarginLiftBps: number;
  paybackMonths: number;
  historicalDeals: HistoricalDealSummary[];
  subsidiaryMetrics: SubsidiaryIntegrationMetric[];
  synergyDrivers: SynergyDriverBreakdown[];
  horizonCurve: SynergyQuarterPoint[];
}

const REFERENCE_YEAR = 2026;

export function formatUsdCentsCompactLabel(cents: bigint): string {
  return formatUsdCentsCompact(cents);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function classifyFriction(
  entity: CorporateEntity,
  homeCountry: string
): 'Low' | 'Moderate' | 'Complex' {
  const ownership = entity.ownershipPct ?? 50;
  const jurLower = entity.jurisdiction.toLowerCase();
  const homeLower = homeCountry.toLowerCase();
  const isDomestic =
    jurLower.includes(homeLower) ||
    (homeLower === 'united states' &&
      (jurLower.includes('california') ||
        jurLower.includes('delaware') ||
        jurLower.includes('new york') ||
        jurLower.includes('nebraska') ||
        jurLower.includes('texas')));

  if (ownership >= 95 && isDomestic) return 'Low';
  if (ownership >= 70 || isDomestic) return 'Moderate';
  return 'Complex';
}

export function extractHistoricalMaDeals(corporationId: string): HistoricalDealSummary[] {
  const combined: CorporateTimelineEvent[] = getAllTimelineEvents(corporationId);

  return combined
    .filter((ev) => ev.category === 'acquisition' || ev.category === 'joint-venture')
    .sort((a, b) => b.year - a.year || b.date.localeCompare(a.date))
    .map((ev) => ({
      id: ev.id,
      year: ev.year,
      displayDate: ev.displayDate,
      title: ev.title,
      counterparty: ev.counterparty ?? 'Strategic Counterparty',
      dealValueLabel: ev.dealValue ?? 'Undisclosed',
      dealValueCents: ev.dealValueCents ?? parseMoneyToUsdCents(ev.dealValue),
      category: ev.category === 'acquisition' ? 'acquisition' : 'joint-venture',
      relatedEntityId: ev.relatedEntityId,
      strategicImpact: ev.strategicImpact,
    }));
}

export function simulateMaSynergy(
  corporation: Corporation,
  params: SynergySimulationParams
): MaSynergySimulationResult {
  const depthPct = clamp(params.integrationDepthPct, 20, 100);
  const crossSellPct = clamp(params.crossSellIntensityPct, 10, 100);
  const horizonMonths: SynergyHorizonMonths =
    params.horizonMonths === 12 || params.horizonMonths === 36 ? params.horizonMonths : 24;

  const stats = computeCorporationSummary(corporation);
  const parsedBaselineCents = parseMoneyToUsdCents(corporation.annualRevenue);
  const minBaselineCents = 250n * 10n * CENTS_PER_MILLION; // $2.5B
  const baselineRevenueCents =
    parsedBaselineCents > minBaselineCents ? parsedBaselineCents : minBaselineCents;
  const historicalDeals = extractHistoricalMaDeals(corporation.id);

  const subsidiariesAndJvs = corporation.entities.filter(
    (e) => e.type === 'subsidiary' || e.type === 'partner'
  );
  const operatingSubsidiaries = corporation.entities.filter((e) => e.type === 'subsidiary');
  const poolForMetrics =
    operatingSubsidiaries.length > 0 ? operatingSubsidiaries : subsidiariesAndJvs;

  const selectedTarget =
    params.targetSubsidiaryId && params.targetSubsidiaryId !== 'portfolio'
      ? poolForMetrics.find((e) => e.id === params.targetSubsidiaryId)
      : undefined;

  const targetScopeLabel = selectedTarget
    ? `${selectedTarget.name} Integration Scope`
    : `Full Subsidiary Portfolio (${poolForMetrics.length} units)`;

  const distinctRegions = new Set(
    poolForMetrics.map((e) => e.jurisdiction.split(',').pop()?.trim().toLowerCase() ?? 'global')
  ).size;

  const rawSubsidiaryMetrics: SubsidiaryIntegrationMetric[] = poolForMetrics.map((entity) => {
    const ownership = clamp(entity.ownershipPct ?? 55, 5, 100);
    const yearsIntegrated = entity.sinceYear
      ? clamp(REFERENCE_YEAR - entity.sinceYear, 0, 45)
      : 5;
    const friction = classifyFriction(entity, corporation.country);
    const frictionPenalty = friction === 'Low' ? 0 : friction === 'Moderate' ? 7 : 16;
    const tenureBonus = Math.min(14, yearsIntegrated * 1.1);
    const readiness = Math.round(
      clamp(48 + ownership * 0.42 + tenureBonus - frictionPenalty, 34, 98)
    );
    const parsedRevCents = parseMoneyToUsdCents(entity.revenue);
    const weight =
      parsedRevCents > 0n
        ? Number(divRoundHalfUp(parsedRevCents, CENTS_PER_MILLION))
        : Math.max(1, Math.round(ownership * 50));

    return {
      entityId: entity.id,
      name: entity.name,
      ownershipPct: ownership,
      jurisdiction: entity.jurisdiction,
      yearsIntegrated,
      integrationFriction: friction,
      readinessScore: readiness,
      estimatedSynergySharePct: weight,
    };
  });

  const totalMetricWeight = rawSubsidiaryMetrics.reduce(
    (sum, item) => sum + item.estimatedSynergySharePct,
    0
  );

  const subsidiaryMetrics = rawSubsidiaryMetrics.map((item) => ({
    ...item,
    estimatedSynergySharePct:
      totalMetricWeight > 0
        ? Math.round((item.estimatedSynergySharePct / totalMetricWeight) * 100)
        : Math.round(100 / Math.max(1, rawSubsidiaryMetrics.length)),
  }));

  const whollyOwnedShare =
    stats.totalSubsidiaries > 0 ? stats.whollyOwnedSubsidiaries / stats.totalSubsidiaries : 0.65;
  const avgOwnership = stats.averageSubsidiaryOwnershipPct ?? 78;
  const dealMaturityBonus = Math.min(10, historicalDeals.length * 2.2);
  const crossBorderFriction = Math.min(14, Math.max(0, distinctRegions - 1) * 2.4);

  const portfolioReadiness = clamp(
    Math.round(
      46 + whollyOwnedShare * 22 + avgOwnership * 0.22 + dealMaturityBonus - crossBorderFriction
    ),
    38,
    95
  );

  const selectedMetric = selectedTarget
    ? subsidiaryMetrics.find((m) => m.entityId === selectedTarget.id)
    : undefined;

  const integrationReadinessScore = selectedMetric
    ? selectedMetric.readinessScore
    : portfolioReadiness;

  const readinessBand: MaSynergySimulationResult['readinessBand'] =
    integrationReadinessScore >= 75
      ? 'High Readiness'
      : integrationReadinessScore >= 58
        ? 'Moderate Readiness'
        : 'Complex Integration';

  const horizonConfidenceBoost = horizonMonths === 36 ? 7 : horizonMonths === 24 ? 3 : -4;
  const executionConfidencePct = Math.round(
    clamp(
      integrationReadinessScore * 0.78 + 16 + horizonConfidenceBoost - (depthPct > 85 ? 5 : 0),
      42,
      96
    )
  );

  let addressableRevenueCents = baselineRevenueCents;
  if (selectedTarget) {
    const targetRevCents = parseMoneyToUsdCents(selectedTarget.revenue);
    const minTargetCents = 400n * CENTS_PER_MILLION; // $0.4B
    if (targetRevCents > 0n) {
      addressableRevenueCents =
        targetRevCents < minTargetCents
          ? minTargetCents
          : targetRevCents > baselineRevenueCents
            ? baselineRevenueCents
            : targetRevCents;
    } else {
      const shareFraction =
        selectedMetric ? clamp(selectedMetric.estimatedSynergySharePct / 100, 0.16, 0.6) : 0.28;
      const scaled = scaleCentsByRatio(baselineRevenueCents, shareFraction);
      const minShareCents = 500n * CENTS_PER_MILLION; // $0.5B
      addressableRevenueCents = scaled > minShareCents ? scaled : minShareCents;
    }
  }

  const readinessMultiplier = 0.65 + (integrationReadinessScore / 100) * 0.45;
  const maTrackRecordBoost = 1 + Math.min(0.22, historicalDeals.length * 0.045);
  const costCaptureRate =
    (0.018 + (depthPct / 100) * 0.036) * readinessMultiplier * (0.95 + whollyOwnedShare * 0.18);
  const annualCostSavingsCents = scaleCentsByRatio(addressableRevenueCents, costCaptureRate);
  const costSavingsPctOfRevenue = centsRatioPct(
    annualCostSavingsCents,
    baselineRevenueCents,
    1
  );

  const partnerNetworkBonus = 1 + Math.min(0.18, stats.partnerCount * 0.04);
  const revenueCaptureRate =
    (0.011 + (crossSellPct / 100) * 0.042) *
    maTrackRecordBoost *
    partnerNetworkBonus *
    (0.72 + (integrationReadinessScore / 100) * 0.35);
  const annualRevenueUpliftCents = scaleCentsByRatio(
    addressableRevenueCents,
    revenueCaptureRate
  );
  const revenueGrowthPct = centsRatioPct(annualRevenueUpliftCents, baselineRevenueCents, 1);

  const totalAnnualSynergyCents = annualCostSavingsCents + annualRevenueUpliftCents;

  const frictionFactor =
    readinessBand === 'High Readiness' ? 0.52 : readinessBand === 'Moderate Readiness' ? 0.68 : 0.86;
  const depthPenalty = 0.8 + Math.pow(depthPct / 100, 1.35) * 0.65;
  const oneTimeIntegrationCostCents = scaleCentsByRatio(
    totalAnnualSynergyCents,
    frictionFactor * depthPenalty
  );

  const horizonYears = BigInt(horizonMonths / 12);
  const annualizedIntegrationChargeCents = divRoundHalfUp(
    oneTimeIntegrationCostCents,
    horizonYears
  );
  const netAnnualSynergyCents = totalAnnualSynergyCents - annualizedIntegrationChargeCents;

  const operatingMarginPct = corporation.publicMarketData?.operatingMarginPct ?? 18;
  const marginConversion = 0.28 + clamp(operatingMarginPct / 100, 0.08, 0.45) * 0.45;
  const incrementalProfitCents =
    annualCostSavingsCents + scaleCentsByRatio(annualRevenueUpliftCents, marginConversion);
  const rawBps = Number(
    divRoundHalfUp(incrementalProfitCents * 10_000n, baselineRevenueCents)
  );
  const ebitdaMarginLiftBps = Math.round(clamp(rawBps, 35, 920));

  const monthlyRunRateBenefitCents = divRoundHalfUp(totalAnnualSynergyCents, 12n);
  const minRunRate = 10n * CENTS_PER_MILLION;
  const safeMonthlyRunRate =
    monthlyRunRateBenefitCents > minRunRate ? monthlyRunRateBenefitCents : minRunRate;
  const paybackMonths = Math.max(
    4,
    Number(divRoundHalfUp(oneTimeIntegrationCostCents, safeMonthlyRunRate)) + 3
  );

  const procCostCents = applyBpsToCents(annualCostSavingsCents, 4_200n);
  const sgaCostCents = applyBpsToCents(annualCostSavingsCents, 3_700n);
  const treasuryCostCents = annualCostSavingsCents - procCostCents - sgaCostCents;

  const costDrivers: SynergyDriverBreakdown[] = [
    {
      id: 'drv-procurement',
      label: 'Shared Procurement & Vendor Scale',
      kind: 'cost',
      annualValueCents: procCostCents,
      formattedValue: formatUsdCentsCompact(procCostCents),
      sharePct: 42,
      rationale: 'Volume rebates and consolidated supplier contracts across operating subsidiaries.',
    },
    {
      id: 'drv-sga',
      label: 'SG&A, ERP & Back-Office Unification',
      kind: 'cost',
      annualValueCents: sgaCostCents,
      formattedValue: formatUsdCentsCompact(sgaCostCents),
      sharePct: 37,
      rationale: 'Elimination of duplicate finance, compliance, and cloud infrastructure stacks.',
    },
    {
      id: 'drv-treasury',
      label: 'Treasury Pooling & Working Capital',
      kind: 'cost',
      annualValueCents: treasuryCostCents,
      formattedValue: formatUsdCentsCompact(treasuryCostCents),
      sharePct: 21,
      rationale: 'Intra-group liquidity sweeping and lower blended debt funding spreads.',
    },
  ];

  const crossSellRevCents = applyBpsToCents(annualRevenueUpliftCents, 5_600n);
  const geoRevCents = annualRevenueUpliftCents - crossSellRevCents;

  const revenueDrivers: SynergyDriverBreakdown[] = [
    {
      id: 'drv-crosssell',
      label: 'Cross-Subsidiary Channel Bundling',
      kind: 'revenue',
      annualValueCents: crossSellRevCents,
      formattedValue: formatUsdCentsCompact(crossSellRevCents),
      sharePct: 56,
      rationale: 'Selling flagship products into acquired distribution and enterprise accounts.',
    },
    {
      id: 'drv-geo',
      label: 'Geographic & Platform Monetization',
      kind: 'revenue',
      annualValueCents: geoRevCents,
      formattedValue: formatUsdCentsCompact(geoRevCents),
      sharePct: 44,
      rationale: 'Accelerating product rollouts across existing international regulatory footprints.',
    },
  ];

  const synergyDrivers = [...costDrivers, ...revenueDrivers];

  const quarterCount = horizonMonths / 3;
  const horizonCurve: SynergyQuarterPoint[] = [];
  let cumulativeNetCents = 0n;
  const quarterCostBaseCents = divRoundHalfUp(annualCostSavingsCents, 4n);
  const quarterRevBaseCents = divRoundHalfUp(annualRevenueUpliftCents, 4n);

  for (let q = 1; q <= quarterCount; q++) {
    const progress = q / quarterCount;
    const costRamp = Math.pow(progress, 0.72);
    const revRamp = Math.pow(progress, 1.38);
    const quarterCostSavingsCents = scaleCentsByRatio(quarterCostBaseCents, costRamp);
    const quarterRevenueUpliftCents = scaleCentsByRatio(quarterRevBaseCents, revRamp);

    const normalizedExpenseWeight =
      q <= Math.ceil(quarterCount / 2)
        ? 0.78 / Math.ceil(quarterCount / 2)
        : 0.22 / Math.max(1, quarterCount - Math.ceil(quarterCount / 2));

    const quarterIntegrationCostCents = scaleCentsByRatio(
      oneTimeIntegrationCostCents,
      normalizedExpenseWeight
    );
    const netSynergyCents =
      quarterCostSavingsCents + quarterRevenueUpliftCents - quarterIntegrationCostCents;
    cumulativeNetCents += netSynergyCents;

    horizonCurve.push({
      quarterLabel: `Q${q}`,
      quarterNumber: q,
      costSavingsCents: quarterCostSavingsCents,
      revenueUpliftCents: quarterRevenueUpliftCents,
      integrationCostCents: quarterIntegrationCostCents,
      netSynergyCents,
      cumulativeNetCents,
    });
  }

  void CENTS_PER_BILLION;

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    baselineRevenueCents,
    targetScopeLabel,
    integrationReadinessScore,
    readinessBand,
    executionConfidencePct,
    annualCostSavingsCents,
    formattedCostSavings: formatUsdCentsCompact(annualCostSavingsCents),
    costSavingsPctOfRevenue,
    annualRevenueUpliftCents,
    formattedRevenueUplift: formatUsdCentsCompact(annualRevenueUpliftCents),
    revenueGrowthPct,
    totalAnnualSynergyCents,
    formattedTotalSynergy: formatUsdCentsCompact(totalAnnualSynergyCents),
    oneTimeIntegrationCostCents,
    formattedIntegrationCost: formatUsdCentsCompact(oneTimeIntegrationCostCents),
    netAnnualSynergyCents,
    formattedNetAnnualSynergy: formatUsdCentsCompact(netAnnualSynergyCents),
    ebitdaMarginLiftBps,
    paybackMonths,
    historicalDeals,
    subsidiaryMetrics,
    synergyDrivers,
    horizonCurve,
  };
}
