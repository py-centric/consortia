import { getAllTimelineEvents } from '../data/timelines';
import type { CorporateEntity, CorporateTimelineEvent, Corporation } from '../types/corporate';
import { computeCorporationSummary } from './corporationStats';
import { parseMoneyToUsdBillions } from './portfolioComparison';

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
  dealValueUsdB: number;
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
  costSavingsUsdB: number;
  revenueUpliftUsdB: number;
  integrationCostUsdB: number;
  netSynergyUsdB: number;
  cumulativeNetUsdB: number;
}

export interface SynergyDriverBreakdown {
  id: string;
  label: string;
  kind: 'cost' | 'revenue';
  annualValueUsdB: number;
  formattedValue: string;
  sharePct: number;
  rationale: string;
}

export interface MaSynergySimulationResult {
  corporationId: string;
  corporationName: string;
  baselineRevenueUsdB: number;
  targetScopeLabel: string;
  integrationReadinessScore: number;
  readinessBand: 'High Readiness' | 'Moderate Readiness' | 'Complex Integration';
  executionConfidencePct: number;
  annualCostSavingsUsdB: number;
  formattedCostSavings: string;
  costSavingsPctOfRevenue: number;
  annualRevenueUpliftUsdB: number;
  formattedRevenueUplift: string;
  revenueGrowthPct: number;
  totalAnnualSynergyUsdB: number;
  formattedTotalSynergy: string;
  oneTimeIntegrationCostUsdB: number;
  formattedIntegrationCost: string;
  netAnnualSynergyUsdB: number;
  formattedNetAnnualSynergy: string;
  ebitdaMarginLiftBps: number;
  paybackMonths: number;
  historicalDeals: HistoricalDealSummary[];
  subsidiaryMetrics: SubsidiaryIntegrationMetric[];
  synergyDrivers: SynergyDriverBreakdown[];
  horizonCurve: SynergyQuarterPoint[];
}

const REFERENCE_YEAR = 2026;

export function formatUsdBillionsCompact(valueUsdB: number): string {
  const abs = Math.abs(valueUsdB);
  const sign = valueUsdB < 0 ? '-' : '';
  if (abs >= 100) {
    return `${sign}$${abs.toFixed(1)}B`;
  }
  if (abs >= 1) {
    return `${sign}$${abs.toFixed(2)}B`;
  }
  const millions = Math.round(abs * 1000);
  return `${sign}$${millions}M`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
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
      dealValueUsdB: parseMoneyToUsdBillions(ev.dealValue),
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
  const baselineRevenueUsdB = Math.max(2.5, parseMoneyToUsdBillions(corporation.annualRevenue));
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
    const readiness = Math.round(clamp(48 + ownership * 0.42 + tenureBonus - frictionPenalty, 34, 98));
    const parsedRev = parseMoneyToUsdBillions(entity.revenue);
    const weight = parsedRev > 0 ? parsedRev : Math.max(1, ownership / 20);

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
    clamp(integrationReadinessScore * 0.78 + 16 + horizonConfidenceBoost - (depthPct > 85 ? 5 : 0), 42, 96)
  );

  // Scope multiplier: single subsidiary models ~28%-55% of group addressable revenue depending on size
  let addressableRevenueUsdB = baselineRevenueUsdB;
  if (selectedTarget) {
    const targetRev = parseMoneyToUsdBillions(selectedTarget.revenue);
    if (targetRev > 0) {
      addressableRevenueUsdB = clamp(targetRev, 0.4, baselineRevenueUsdB);
    } else {
      const shareFraction =
        selectedMetric ? clamp(selectedMetric.estimatedSynergySharePct / 100, 0.16, 0.6) : 0.28;
      addressableRevenueUsdB = Math.max(0.5, baselineRevenueUsdB * shareFraction);
    }
  }

  // Cost savings: SG&A, shared IT/ERP, procurement & treasury consolidation (1.8% to ~6.5% of addressable revenue)
  const readinessMultiplier = 0.65 + (integrationReadinessScore / 100) * 0.45;
  const maTrackRecordBoost = 1 + Math.min(0.22, historicalDeals.length * 0.045);
  const costCaptureRate =
    (0.018 + (depthPct / 100) * 0.036) * readinessMultiplier * (0.95 + whollyOwnedShare * 0.18);
  const annualCostSavingsUsdB = roundTwo(addressableRevenueUsdB * costCaptureRate);
  const costSavingsPctOfRevenue = roundOne((annualCostSavingsUsdB / baselineRevenueUsdB) * 100);

  // Revenue uplift: cross-subsidiary bundling, channel expansion & R&D commercialization (1.2% to ~6.2%)
  const partnerNetworkBonus = 1 + Math.min(0.18, stats.partnerCount * 0.04);
  const revenueCaptureRate =
    (0.011 + (crossSellPct / 100) * 0.042) *
    maTrackRecordBoost *
    partnerNetworkBonus *
    (0.72 + (integrationReadinessScore / 100) * 0.35);
  const annualRevenueUpliftUsdB = roundTwo(addressableRevenueUsdB * revenueCaptureRate);
  const revenueGrowthPct = roundOne((annualRevenueUpliftUsdB / baselineRevenueUsdB) * 100);

  const totalAnnualSynergyUsdB = roundTwo(annualCostSavingsUsdB + annualRevenueUpliftUsdB);

  // One-time restructuring & IT systems unification cost scales nonlinearly with integration depth
  const frictionFactor =
    readinessBand === 'High Readiness' ? 0.52 : readinessBand === 'Moderate Readiness' ? 0.68 : 0.86;
  const depthPenalty = 0.8 + Math.pow(depthPct / 100, 1.35) * 0.65;
  const oneTimeIntegrationCostUsdB = roundTwo(
    totalAnnualSynergyUsdB * frictionFactor * depthPenalty
  );

  const annualizedIntegrationCharge = oneTimeIntegrationCostUsdB / (horizonMonths / 12);
  const netAnnualSynergyUsdB = roundTwo(totalAnnualSynergyUsdB - annualizedIntegrationCharge);

  // EBITDA margin lift in basis points
  const operatingMarginPct = corporation.publicMarketData?.operatingMarginPct ?? 18;
  const marginConversion = 0.28 + clamp(operatingMarginPct / 100, 0.08, 0.45) * 0.45;
  const incrementalProfitUsdB = annualCostSavingsUsdB + annualRevenueUpliftUsdB * marginConversion;
  const ebitdaMarginLiftBps = Math.round(
    clamp((incrementalProfitUsdB / baselineRevenueUsdB) * 10000, 35, 920)
  );

  const monthlyRunRateBenefit = totalAnnualSynergyUsdB / 12;
  const paybackMonths = Math.max(
    4,
    Math.round(oneTimeIntegrationCostUsdB / Math.max(0.01, monthlyRunRateBenefit) + 3)
  );

  const costDrivers: SynergyDriverBreakdown[] = [
    {
      id: 'drv-procurement',
      label: 'Shared Procurement & Vendor Scale',
      kind: 'cost',
      annualValueUsdB: roundTwo(annualCostSavingsUsdB * 0.42),
      formattedValue: formatUsdBillionsCompact(annualCostSavingsUsdB * 0.42),
      sharePct: 42,
      rationale: 'Volume rebates and consolidated supplier contracts across operating subsidiaries.',
    },
    {
      id: 'drv-sga',
      label: 'SG&A, ERP & Back-Office Unification',
      kind: 'cost',
      annualValueUsdB: roundTwo(annualCostSavingsUsdB * 0.37),
      formattedValue: formatUsdBillionsCompact(annualCostSavingsUsdB * 0.37),
      sharePct: 37,
      rationale: 'Elimination of duplicate finance, compliance, and cloud infrastructure stacks.',
    },
    {
      id: 'drv-treasury',
      label: 'Treasury Pooling & Working Capital',
      kind: 'cost',
      annualValueUsdB: roundTwo(annualCostSavingsUsdB * 0.21),
      formattedValue: formatUsdBillionsCompact(annualCostSavingsUsdB * 0.21),
      sharePct: 21,
      rationale: 'Intra-group liquidity sweeping and lower blended debt funding spreads.',
    },
  ];

  const revenueDrivers: SynergyDriverBreakdown[] = [
    {
      id: 'drv-crosssell',
      label: 'Cross-Subsidiary Channel Bundling',
      kind: 'revenue',
      annualValueUsdB: roundTwo(annualRevenueUpliftUsdB * 0.56),
      formattedValue: formatUsdBillionsCompact(annualRevenueUpliftUsdB * 0.56),
      sharePct: 56,
      rationale: 'Selling flagship products into acquired distribution and enterprise accounts.',
    },
    {
      id: 'drv-geo',
      label: 'Geographic & Platform Monetization',
      kind: 'revenue',
      annualValueUsdB: roundTwo(annualRevenueUpliftUsdB * 0.44),
      formattedValue: formatUsdBillionsCompact(annualRevenueUpliftUsdB * 0.44),
      sharePct: 44,
      rationale: 'Accelerating product rollouts across existing international regulatory footprints.',
    },
  ];

  const synergyDrivers = [...costDrivers, ...revenueDrivers];

  const quarterCount = horizonMonths / 3;
  const horizonCurve: SynergyQuarterPoint[] = [];
  let cumulativeNet = 0;

  for (let q = 1; q <= quarterCount; q++) {
    const progress = q / quarterCount;
    // Cost savings ramp earlier (concave curve); revenue synergies follow an S-curve
    const costRamp = Math.pow(progress, 0.72);
    const revRamp = Math.pow(progress, 1.38);
    const quarterCostSavings = roundTwo((annualCostSavingsUsdB / 4) * costRamp);
    const quarterRevenueUplift = roundTwo((annualRevenueUpliftUsdB / 4) * revRamp);

    // One-time integration expense front-loaded into first 50% of quarters
    const normalizedExpenseWeight =
      q <= Math.ceil(quarterCount / 2)
        ? 0.78 / Math.ceil(quarterCount / 2)
        : 0.22 / Math.max(1, quarterCount - Math.ceil(quarterCount / 2));

    const quarterIntegrationCost = roundTwo(oneTimeIntegrationCostUsdB * normalizedExpenseWeight);
    const netSynergy = roundTwo(
      quarterCostSavings + quarterRevenueUplift - quarterIntegrationCost
    );
    cumulativeNet = roundTwo(cumulativeNet + netSynergy);

    horizonCurve.push({
      quarterLabel: `Q${q}`,
      quarterNumber: q,
      costSavingsUsdB: quarterCostSavings,
      revenueUpliftUsdB: quarterRevenueUplift,
      integrationCostUsdB: quarterIntegrationCost,
      netSynergyUsdB: netSynergy,
      cumulativeNetUsdB: cumulativeNet,
    });
  }

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    baselineRevenueUsdB: roundTwo(baselineRevenueUsdB),
    targetScopeLabel,
    integrationReadinessScore,
    readinessBand,
    executionConfidencePct,
    annualCostSavingsUsdB,
    formattedCostSavings: formatUsdBillionsCompact(annualCostSavingsUsdB),
    costSavingsPctOfRevenue,
    annualRevenueUpliftUsdB,
    formattedRevenueUplift: formatUsdBillionsCompact(annualRevenueUpliftUsdB),
    revenueGrowthPct,
    totalAnnualSynergyUsdB,
    formattedTotalSynergy: formatUsdBillionsCompact(totalAnnualSynergyUsdB),
    oneTimeIntegrationCostUsdB,
    formattedIntegrationCost: formatUsdBillionsCompact(oneTimeIntegrationCostUsdB),
    netAnnualSynergyUsdB,
    formattedNetAnnualSynergy: formatUsdBillionsCompact(netAnnualSynergyUsdB),
    ebitdaMarginLiftBps,
    paybackMonths,
    historicalDeals,
    subsidiaryMetrics,
    synergyDrivers,
    horizonCurve,
  };
}
