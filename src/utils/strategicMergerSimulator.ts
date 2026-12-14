import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import {
  calculateAggregatedJurisdictionRisk,
  classifyAggregatedRiskBand,
} from './aggregatedRisk.ts';
import {
  classifyMaturityTier,
  computeGovernanceMaturity,
  type GovernanceIndicatorKey,
  type GovernanceMaturityTier,
} from './governanceMaturity.ts';
import { computeJurisdictionRiskScore } from './graphColoring.ts';
import {
  CENTS_PER_MILLION,
  centsRatioPct,
  formatUsdCentsTrillionOrBillion,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';
import {
  resolveCanonicalSector,
  type CanonicalSectorMeta,
} from './pinnedWatchlist.ts';
import { parseMoneyToUsdCents } from './portfolioComparison.ts';
import { resolveEffectiveValuationCents } from './sectorPerformanceTrend.ts';

export type MergerStructureKind =
  | 'full-acquisition'
  | 'merger-of-equals'
  | 'majority-control';

export interface MergerSimulationOptions {
  structureKind: MergerStructureKind;
  harmonizeBestGovernance: boolean;
  divestHighRiskOverlap: boolean;
}

export type AntitrustScrutinyLevel =
  | 'Standard Clearance'
  | 'Conditional Remedies'
  | 'Phase II In-Depth Review';

export interface CombinedGovernanceAxisRow {
  key: GovernanceIndicatorKey;
  indicator: string;
  shortLabel: string;
  acquirerScore: number;
  targetScore: number;
  combinedScore: number;
  deltaVsAcquirer: number;
  targetBenchmark: number;
}

export type MergerNodeIntegrationStatus =
  | 'Retained Core'
  | 'Wholly Absorbed'
  | 'Controlled (65%)'
  | 'Unified Leadership'
  | 'Shared Interlock'
  | 'Divested / Carve-Out';

export interface ProjectedMergerNode {
  id: string;
  name: string;
  originCorpId: string;
  originShortName: string;
  entityId: string;
  type: 'subsidiary' | 'executive' | 'board' | 'partner';
  roleOrSector: string;
  jurisdiction: string;
  postMergerOwnershipPct?: number;
  riskScore: number;
  integrationStatus: MergerNodeIntegrationStatus;
  isSharedInterlock: boolean;
}

export interface MergerPartySnapshot {
  id: string;
  name: string;
  shortName: string;
  ticker: string;
  sector: CanonicalSectorMeta;
  marketCapCents: bigint;
  valuationLabel: string;
  revenueCents: bigint;
  revenueLabel: string;
  marketSharePct: number;
  marketShareSegment: string;
  governanceScore: number;
  governanceTier: GovernanceMaturityTier;
  riskScore: number;
}

export interface ProjectedMergerStructure {
  parentTitle: string;
  parentSubtitle: string;
  legalArchitectureNote: string;
  totalConsolidatedEntities: number;
  activeSubsidiaryCount: number;
  divestedUnitCount: number;
  unifiedBoardSeats: number;
  executiveBenchCount: number;
  partnerAndInvestorCount: number;
  sharedInterlockCount: number;
  sharedInterlockNames: string[];
  nodes: ProjectedMergerNode[];
}

export interface StrategicMergerResult {
  acquirer: MergerPartySnapshot;
  target: MergerPartySnapshot;
  structureKind: MergerStructureKind;
  structureLabel: string;
  combinedEntityName: string;
  isSameSector: boolean;
  consolidationTypeLabel: string;
  postMergerMarketSharePct: number;
  marketShareDeltaPct: number;
  addressableSegmentLabel: string;
  hhiDeltaPoints: number;
  antitrustScrutiny: AntitrustScrutinyLevel;
  antitrustSummary: string;
  combinedGovernanceScore: number;
  governanceDeltaVsAcquirer: number;
  combinedGovernanceTier: GovernanceMaturityTier;
  governanceAxes: CombinedGovernanceAxisRow[];
  combinedRiskScore: number;
  combinedRiskBandLabel: 'Low Risk' | 'Moderate Risk' | 'High Risk';
  riskDeltaVsAcquirer: number;
  combinedMarketCapCents: bigint;
  formattedCombinedMarketCap: string;
  combinedRevenueCents: bigint;
  formattedCombinedRevenue: string;
  acquirerEquityWeightPct: number;
  targetEquityWeightPct: number;
  projectedStructure: ProjectedMergerStructure;
}

export const DEFAULT_MERGER_OPTIONS: MergerSimulationOptions = {
  structureKind: 'full-acquisition',
  harmonizeBestGovernance: true,
  divestHighRiskOverlap: false,
};

export const MERGER_STRUCTURE_METADATA: Record<
  MergerStructureKind,
  { label: string; shortLabel: string; description: string }
> = {
  'full-acquisition': {
    label: 'Full Acquisition (100% Buyout)',
    shortLabel: '100% Acquisition',
    description:
      'Acquirer absorbs 100% of Target equity, folding Target subsidiaries under the Acquirer parent holding.',
  },
  'merger-of-equals': {
    label: 'Merger of Equals (Dual-Root NewCo)',
    shortLabel: 'Merger of Equals',
    description:
      'Forms a unified Dual-Root Holding Company with balanced board representation and shared governance charter.',
  },
  'majority-control': {
    label: 'Majority Control Stake (65% Subsidiary)',
    shortLabel: '65% Control Stake',
    description:
      'Acquirer takes a 65% controlling block in Target while keeping Target ring-fenced as an operating group.',
  },
};

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function formatUsdCentsLabel(cents: bigint): string {
  return formatUsdCentsTrillionOrBillion(cents);
}

function normalizeInterlockToken(entity: CorporateEntity): string {
  if (entity.interlockKey && entity.interlockKey.trim().length > 0) {
    return `key:${entity.interlockKey.trim().toLowerCase()}`;
  }
  return `name:${entity.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`;
}

/**
 * Selects a sensible default merger partner for an active corporation, preferring
 * a primary same-sector peer first and falling back to the first distinct corporation.
 */
export function pickDefaultTargetCorporationId(
  acquirer: Corporation,
  allCorporations: Corporation[]
): string {
  const acqSector = resolveCanonicalSector(acquirer.sector).key;
  const sameSectorPeer = allCorporations.find(
    (c) => c.id !== acquirer.id && resolveCanonicalSector(c.sector).key === acqSector
  );
  if (sameSectorPeer) return sameSectorPeer.id;
  const fallback = allCorporations.find((c) => c.id !== acquirer.id);
  return fallback ? fallback.id : acquirer.id;
}

/**
 * Models a hypothetical merger or controlling acquisition between two corporations,
 * computing post-merger market share & HHI antitrust scrutiny, combined 6-axis
 * governance scores, jurisdiction risk consolidation, and projected entity hierarchy.
 */
export function simulateStrategicMerger(
  acquirer: Corporation,
  rawTarget: Corporation,
  allCorporations: Corporation[],
  options: MergerSimulationOptions = DEFAULT_MERGER_OPTIONS
): StrategicMergerResult {
  // Guard against accidental identical selection by resolving a distinct target if available
  const target =
    rawTarget.id === acquirer.id
      ? allCorporations.find((c) => c.id !== acquirer.id) ?? rawTarget
      : rawTarget;

  const acqSector = resolveCanonicalSector(acquirer.sector);
  const tgtSector = resolveCanonicalSector(target.sector);
  const isSameSector = acqSector.key === tgtSector.key;

  const acqVal = resolveEffectiveValuationCents(acquirer);
  const tgtVal = resolveEffectiveValuationCents(target);
  const minRevCents = 500n * CENTS_PER_MILLION; // $0.5B
  const parsedAcqRev = parseMoneyToUsdCents(acquirer.annualRevenue);
  const parsedTgtRev = parseMoneyToUsdCents(target.annualRevenue);
  const acqRevCents = parsedAcqRev > minRevCents ? parsedAcqRev : minRevCents;
  const tgtRevCents = parsedTgtRev > minRevCents ? parsedTgtRev : minRevCents;

  const acqGov = computeGovernanceMaturity(acquirer, allCorporations);
  const tgtGov = computeGovernanceMaturity(target, allCorporations);
  const acqRisk = calculateAggregatedJurisdictionRisk(acquirer);
  const tgtRisk = calculateAggregatedJurisdictionRisk(target);

  const acquirerSnap: MergerPartySnapshot = {
    id: acquirer.id,
    name: acquirer.name,
    shortName: acquirer.shortName,
    ticker: acquirer.ticker,
    sector: acqSector,
    marketCapCents: acqVal.valuationCents,
    valuationLabel: acqVal.valuationLabel,
    revenueCents: acqRevCents,
    revenueLabel: acquirer.annualRevenue,
    marketSharePct: acquirer.marketSharePct,
    marketShareSegment: acquirer.marketShareSegment,
    governanceScore: acqGov.overallScore,
    governanceTier: acqGov.maturityTier,
    riskScore: acqRisk.aggregatedScore,
  };

  const targetSnap: MergerPartySnapshot = {
    id: target.id,
    name: target.name,
    shortName: target.shortName,
    ticker: target.ticker,
    sector: tgtSector,
    marketCapCents: tgtVal.valuationCents,
    valuationLabel: tgtVal.valuationLabel,
    revenueCents: tgtRevCents,
    revenueLabel: target.annualRevenue,
    marketSharePct: target.marketSharePct,
    marketShareSegment: target.marketShareSegment,
    governanceScore: tgtGov.overallScore,
    governanceTier: tgtGov.maturityTier,
    riskScore: tgtRisk.aggregatedScore,
  };

  // Consolidation stake factor based on deal structure
  const targetConsolidationFactor =
    options.structureKind === 'majority-control' ? 0.65 : 1.0;
  const consolidatedTgtValCents = scaleCentsByRatio(
    tgtVal.valuationCents,
    targetConsolidationFactor
  );
  const totalScaleCents = acqVal.valuationCents + consolidatedTgtValCents;
  const rawScaleWeightAcq =
    totalScaleCents > 0n
      ? centsRatioPct(acqVal.valuationCents, totalScaleCents, 2) / 100
      : 0.5;

  const acquirerGovernanceWeight =
    options.structureKind === 'merger-of-equals'
      ? 0.5 * 0.65 + rawScaleWeightAcq * 0.35
      : options.structureKind === 'majority-control'
        ? clamp(rawScaleWeightAcq * 0.5 + 0.38, 0.55, 0.85)
        : clamp(rawScaleWeightAcq * 0.55 + 0.35, 0.52, 0.88);
  const targetGovernanceWeight = 1 - acquirerGovernanceWeight;

  // 1. Post-Merger Market Share & Antitrust HHI Calculation
  const divestitureShareHaircut = options.divestHighRiskOverlap ? 0.94 : 1.0;
  let postMergerMarketSharePct: number;
  let hhiDeltaPoints: number;
  let addressableSegmentLabel: string;

  if (isSameSector) {
    // Horizontal overlap: customer deduplication + structural stake factor
    const effectiveTargetContribution =
      target.marketSharePct * targetConsolidationFactor * 0.88;
    postMergerMarketSharePct = clamp(
      roundOne((acquirer.marketSharePct + effectiveTargetContribution) * divestitureShareHaircut),
      1,
      95.0
    );
    hhiDeltaPoints = Math.round(
      2 *
        acquirer.marketSharePct *
        (target.marketSharePct * targetConsolidationFactor) *
        (options.divestHighRiskOverlap ? 0.82 : 1.0)
    );
    addressableSegmentLabel = `${acqSector.shortLabel} Consolidated Segment`;
  } else {
    // Cross-sector vertical/conglomerate merger: Acquirer retains primary segment share + cross-sell halo
    const crossSellHalo = Math.min(
      6.5,
      target.marketSharePct * 0.14 * targetConsolidationFactor
    );
    postMergerMarketSharePct = clamp(
      roundOne((acquirer.marketSharePct + crossSellHalo) * divestitureShareHaircut),
      1,
      95.0
    );
    hhiDeltaPoints = Math.round(
      0.35 * acquirer.marketSharePct * target.marketSharePct * targetConsolidationFactor
    );
    addressableSegmentLabel = `${acquirer.marketShareSegment} (+ ${tgtSector.shortLabel} Expansion)`;
  }

  const marketShareDeltaPct = roundOne(postMergerMarketSharePct - acquirer.marketSharePct);

  let antitrustScrutiny: AntitrustScrutinyLevel = 'Standard Clearance';
  let antitrustSummary =
    'Complementary market footprint stays below horizontal concentration thresholds (+200 HHI).';

  if ((isSameSector && (hhiDeltaPoints >= 400 || postMergerMarketSharePct >= 42)) || hhiDeltaPoints >= 650) {
    antitrustScrutiny = 'Phase II In-Depth Review';
    antitrustSummary = `Horizontal concentration (+${hhiDeltaPoints} HHI pts, ${postMergerMarketSharePct.toFixed(1)}% combined share) triggers DOJ/FTC & EC Phase II structural remedies review.`;
  } else if (hhiDeltaPoints >= 180 || postMergerMarketSharePct >= 32) {
    antitrustScrutiny = 'Conditional Remedies';
    antitrustSummary = `Moderate segment overlap (+${hhiDeltaPoints} HHI pts) likely requires behavioral interoperability commitments or targeted carve-outs.`;
  }

  // 2. Combined 6-Axis Governance Maturity Calculation
  const governanceAxes: CombinedGovernanceAxisRow[] = acqGov.axes.map((acqAxis) => {
    const tgtAxis =
      tgtGov.axes.find((a) => a.key === acqAxis.key) ?? acqAxis;
    const weightedBase =
      acqAxis.score * acquirerGovernanceWeight + tgtAxis.score * targetGovernanceWeight;

    let adjustment = 0;
    if (options.harmonizeBestGovernance) {
      const bestOfPair = Math.max(acqAxis.score, tgtAxis.score);
      // Adopting the stronger party's charter/committee standard lifts lagging governance axes
      adjustment += (bestOfPair - weightedBase) * 0.55 + 1.8;
    } else {
      // Integration complexity slightly dampens board alignment if unharmonized
      adjustment -= 1.5;
    }

    if (options.structureKind === 'merger-of-equals' && acqAxis.key === 'shareholderRights') {
      // Dual-root mergers frequently equalize multi-class voting toward one-share-one-vote
      adjustment += 4.0;
    }
    if (options.divestHighRiskOverlap && acqAxis.key === 'auditRiskOversight') {
      adjustment += 2.5;
    }

    const combinedScore = clamp(Math.round(weightedBase + adjustment), 15, 98);
    return {
      key: acqAxis.key,
      indicator: acqAxis.indicator,
      shortLabel: acqAxis.shortLabel,
      acquirerScore: acqAxis.score,
      targetScore: tgtAxis.score,
      combinedScore,
      deltaVsAcquirer: combinedScore - acqAxis.score,
      targetBenchmark: acqAxis.targetBenchmark,
    };
  });

  const combinedGovernanceScore = roundOne(
    governanceAxes.reduce((sum, ax) => sum + ax.combinedScore, 0) / governanceAxes.length
  );
  const governanceDeltaVsAcquirer = roundOne(
    combinedGovernanceScore - acqGov.overallScore
  );
  const combinedTierMeta = classifyMaturityTier(combinedGovernanceScore);

  // 3. Projected Entity Structure & Shared Interlock Deduplication
  const acqNonParent = acquirer.entities.filter((e) => e.type !== 'parent');
  const tgtNonParent = target.entities.filter((e) => e.type !== 'parent');

  const acqInterlockTokens = new Set(acqNonParent.map(normalizeInterlockToken));
  const sharedInterlockNamesSet = new Set<string>();
  const seenSharedTokens = new Set<string>();

  const nodes: ProjectedMergerNode[] = [];
  let divestedUnitCount = 0;

  for (const entity of acqNonParent) {
    const token = normalizeInterlockToken(entity);
    const matchesTarget = tgtNonParent.some((te) => normalizeInterlockToken(te) === token);
    const unitRisk = computeJurisdictionRiskScore(
      entity,
      acquirer.edges,
      acquirer.rootEntityId
    );

    const shouldDivest =
      options.divestHighRiskOverlap &&
      entity.type === 'subsidiary' &&
      unitRisk >= 70;

    if (shouldDivest) {
      divestedUnitCount += 1;
    }
    if (matchesTarget) {
      sharedInterlockNamesSet.add(entity.interlockOrg || entity.name);
      seenSharedTokens.add(token);
    }

    const status: MergerNodeIntegrationStatus = shouldDivest
      ? 'Divested / Carve-Out'
      : matchesTarget
        ? 'Shared Interlock'
        : entity.type === 'board' || entity.type === 'executive'
          ? 'Unified Leadership'
          : 'Retained Core';

    nodes.push({
      id: `acq-${entity.id}`,
      name: entity.name,
      originCorpId: acquirer.id,
      originShortName: acquirer.shortName,
      entityId: entity.id,
      type: entity.type as ProjectedMergerNode['type'],
      roleOrSector: entity.roleOrSector,
      jurisdiction: entity.jurisdiction,
      postMergerOwnershipPct: entity.ownershipPct,
      riskScore: unitRisk,
      integrationStatus: status,
      isSharedInterlock: matchesTarget,
    });
  }

  for (const entity of tgtNonParent) {
    const token = normalizeInterlockToken(entity);
    if (seenSharedTokens.has(token)) {
      // Deduplicate shared institutional / board interlock into a single consolidated relationship
      sharedInterlockNamesSet.add(entity.interlockOrg || entity.name);
      continue;
    }

    // In a full buyout, only select top leadership transitions rather than duplicating full target board
    if (
      options.structureKind === 'full-acquisition' &&
      entity.type === 'board' &&
      !entity.interlockKey
    ) {
      continue;
    }

    const unitRisk = computeJurisdictionRiskScore(
      entity,
      target.edges,
      target.rootEntityId
    );

    const shouldDivest =
      options.divestHighRiskOverlap &&
      (entity.type === 'subsidiary' || entity.type === 'partner') &&
      unitRisk >= 70;

    if (shouldDivest) {
      divestedUnitCount += 1;
    }

    const effectiveStake =
      entity.ownershipPct !== undefined
        ? roundOne(entity.ownershipPct * targetConsolidationFactor)
        : options.structureKind === 'majority-control' && entity.type === 'subsidiary'
          ? 65
          : undefined;

    const status: MergerNodeIntegrationStatus = shouldDivest
      ? 'Divested / Carve-Out'
      : entity.type === 'board' || entity.type === 'executive'
        ? 'Unified Leadership'
        : options.structureKind === 'majority-control'
          ? 'Controlled (65%)'
          : 'Wholly Absorbed';

    nodes.push({
      id: `tgt-${entity.id}`,
      name: entity.name,
      originCorpId: target.id,
      originShortName: target.shortName,
      entityId: entity.id,
      type: entity.type as ProjectedMergerNode['type'],
      roleOrSector: entity.roleOrSector,
      jurisdiction: entity.jurisdiction,
      postMergerOwnershipPct: effectiveStake,
      riskScore: unitRisk,
      integrationStatus: status,
      isSharedInterlock: acqInterlockTokens.has(token),
    });
  }

  // 4. Combined Jurisdiction Risk Score
  const acqRiskWeight = Number(acqRevCents / CENTS_PER_MILLION);
  const tgtRiskWeight = Number(tgtRevCents / CENTS_PER_MILLION) * targetConsolidationFactor;
  const rawCombinedRisk =
    (acqRisk.aggregatedScore * acqRiskWeight + tgtRisk.aggregatedScore * tgtRiskWeight) /
    (acqRiskWeight + tgtRiskWeight);
  const divestRiskRelief =
    options.divestHighRiskOverlap && divestedUnitCount > 0
      ? Math.min(11.5, divestedUnitCount * 3.2)
      : 0;
  const govHarmonizationRelief = options.harmonizeBestGovernance ? 1.4 : -0.8;

  const combinedRiskScore = clamp(
    roundOne(rawCombinedRisk - divestRiskRelief - govHarmonizationRelief),
    6,
    95
  );
  const combinedRiskBand = classifyAggregatedRiskBand(combinedRiskScore);
  const riskDeltaVsAcquirer = roundOne(combinedRiskScore - acqRisk.aggregatedScore);

  // 5. Combined Scale & Equity Split (bigint minor units)
  const combinedMarketCapCents =
    acqVal.valuationCents +
    scaleCentsByRatio(tgtVal.valuationCents, targetConsolidationFactor);
  const combinedRevenueCents =
    acqRevCents + scaleCentsByRatio(tgtRevCents, targetConsolidationFactor);

  const acquirerEquityWeightPct =
    options.structureKind === 'full-acquisition'
      ? 100
      : options.structureKind === 'majority-control'
        ? 65
        : centsRatioPct(
            acqVal.valuationCents,
            acqVal.valuationCents + tgtVal.valuationCents,
            1
          );
  const targetEquityWeightPct = roundOne(100 - acquirerEquityWeightPct);

  const combinedEntityName =
    options.structureKind === 'merger-of-equals'
      ? `${acquirer.shortName} · ${target.shortName} Group`
      : options.structureKind === 'majority-control'
        ? `${acquirer.name} (65% Control of ${target.shortName})`
        : `${acquirer.name} (Consolidated)`;

  const parentSubtitle =
    options.structureKind === 'merger-of-equals'
      ? `Dual-Root Holding · ${acquirerEquityWeightPct.toFixed(0)}% / ${targetEquityWeightPct.toFixed(0)}% Pro-Forma Equity Split`
      : options.structureKind === 'majority-control'
        ? `Parent Holding · 65% Controlling Block & Ring-Fenced ${target.shortName} Operating Group`
        : `Surviving Parent Holding · 100% Wholly-Owned Absorption of ${target.name}`;

  const legalArchitectureNote =
    options.structureKind === 'merger-of-equals'
      ? `Both ${acquirer.shortName} (${acquirer.country}) and ${target.shortName} (${target.country}) contribute operating subsidiaries under a unified parent charter with co-chaired audit and risk committees.`
      : options.structureKind === 'majority-control'
        ? `${acquirer.shortName} consolidates ${target.shortName} financials while preserving minority public/consortium float (35%) and separate debt covenants.`
        : `${target.shortName} delists/folds into ${acquirer.shortName} as a wholly owned intermediate subsidiary tier, eliminating duplicate board seats.`;

  const activeNodes = nodes.filter((n) => n.integrationStatus !== 'Divested / Carve-Out');
  const activeSubsidiaryCount = activeNodes.filter((n) => n.type === 'subsidiary').length;
  const unifiedBoardSeats = activeNodes.filter((n) => n.type === 'board').length;
  const executiveBenchCount = activeNodes.filter((n) => n.type === 'executive').length;
  const partnerAndInvestorCount = activeNodes.filter((n) => n.type === 'partner').length;
  const sharedInterlockNames = Array.from(sharedInterlockNamesSet);

  return {
    acquirer: acquirerSnap,
    target: targetSnap,
    structureKind: options.structureKind,
    structureLabel: MERGER_STRUCTURE_METADATA[options.structureKind].label,
    combinedEntityName,
    isSameSector,
    consolidationTypeLabel: isSameSector
      ? 'Horizontal Sector Consolidation'
      : 'Cross-Sector Strategic Expansion',
    postMergerMarketSharePct,
    marketShareDeltaPct,
    addressableSegmentLabel,
    hhiDeltaPoints,
    antitrustScrutiny,
    antitrustSummary,
    combinedGovernanceScore,
    governanceDeltaVsAcquirer,
    combinedGovernanceTier: combinedTierMeta.tier,
    governanceAxes,
    combinedRiskScore,
    combinedRiskBandLabel: combinedRiskBand.bandLabel,
    riskDeltaVsAcquirer,
    combinedMarketCapCents,
    formattedCombinedMarketCap: formatUsdCentsLabel(combinedMarketCapCents),
    combinedRevenueCents,
    formattedCombinedRevenue: formatUsdCentsLabel(combinedRevenueCents),
    acquirerEquityWeightPct,
    targetEquityWeightPct,
    projectedStructure: {
      parentTitle: combinedEntityName,
      parentSubtitle,
      legalArchitectureNote,
      totalConsolidatedEntities: activeNodes.length + 1,
      activeSubsidiaryCount,
      divestedUnitCount,
      unifiedBoardSeats,
      executiveBenchCount,
      partnerAndInvestorCount,
      sharedInterlockCount: sharedInterlockNames.length,
      sharedInterlockNames,
      nodes,
    },
  };
}
