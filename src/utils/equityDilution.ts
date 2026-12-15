import type {
  CorporateEntity,
  Corporation,
  RelationshipKind,
} from '../types/corporate';
import { analyzeOwnershipPath } from './graphQueries';

export interface OwnershipTierLink {
  tierIndex: number;
  parentId: string;
  parentName: string;
  entityId: string;
  entityName: string;
  edgeKind: RelationshipKind;
  baselineStakePct: number;
  simulatedStakePct: number;
  cumulativePreDilutionPct: number;
  cumulativePostDilutionPct: number;
}

export type ControlPosture =
  | 'wholly-owned'
  | 'supermajority'
  | 'majority'
  | 'blocking-minority'
  | 'minority'
  | 'non-equity';

export interface ControlPostureMeta {
  key: ControlPosture;
  label: string;
  textClass: string;
}

export interface EquityDilutionInputs {
  /** New equity issued at the target subsidiary/JV as % of post-money equity (0-75) */
  newIssuancePct: number;
  /** Immediate parent's pro-rata participation in the new issuance (0-100) */
  parentProRataParticipationPct: number;
  /** Pre-money valuation of the target subsidiary/JV in $ billions */
  preMoneyValuationBn: number;
  /** Optional simulated overrides for any tier's ownership percentage, keyed by entityId */
  tierStakeOverrides?: Record<string, number>;
}

export interface EquityDilutionCalculation {
  isEligible: boolean;
  entityId: string;
  entityName: string;
  entityType: CorporateEntity['type'];
  tierCount: number;
  tiers: OwnershipTierLink[];
  /** Immediate parent's direct stake before dilution */
  preDilutionDirectStakePct: number;
  /** Immediate parent's direct stake after new issuance + pro-rata participation */
  postDilutionDirectStakePct: number;
  /** Parent holding's effective multi-tier stake before dilution */
  preDilutionEffectivePct: number;
  /** Parent holding's effective multi-tier stake after dilution */
  postDilutionEffectivePct: number;
  /** Percentage-point change in effective multi-tier ownership (negative = diluted) */
  effectiveDeltaPct: number;
  /** Change in basis points (1% = 100 bps) */
  effectiveDeltaBps: number;
  /** Relative dilution percentage of parent's stake */
  relativeDilutionPct: number;
  /** Post-money share held by new external / incoming JV investor(s) */
  newInvestorPostStakePct: number;
  /** Post-money share held by pre-existing co-owners / minorities */
  existingMinorityPostStakePct: number;
  /** Valuation & capital contribution figures in $ billions */
  preMoneyValuationBn: number;
  newCapitalRaisedBn: number;
  postMoneyValuationBn: number;
  parentCapitalContributionBn: number;
  parentPreEconomicValueBn: number;
  parentPostEconomicValueBn: number;
  preControlPosture: ControlPostureMeta;
  postControlPosture: ControlPostureMeta;
  controlThresholdCrossed: boolean;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function classifyControlPosture(stakePct: number): ControlPostureMeta {
  if (stakePct >= 95) {
    return {
      key: 'wholly-owned',
      label: 'Wholly Owned',
      textClass: 'text-indigo-800',
    };
  }
  if (stakePct >= 66.7) {
    return {
      key: 'supermajority',
      label: 'Supermajority (≥66.7%)',
      textClass: 'text-sky-800',
    };
  }
  if (stakePct > 50) {
    return {
      key: 'majority',
      label: 'Majority Control (>50%)',
      textClass: 'text-emerald-800',
    };
  }
  if (stakePct >= 25) {
    return {
      key: 'blocking-minority',
      label: 'Blocking Minority / JV',
      textClass: 'text-amber-800',
    };
  }
  if (stakePct > 0) {
    return {
      key: 'minority',
      label: 'Minority Stake (<25%)',
      textClass: 'text-orange-800',
    };
  }
  return {
    key: 'non-equity',
    label: 'Non-Equity',
    textClass: 'text-slate-600',
  };
}

/**
 * Estimates a sensible default pre-money valuation (in $B) for a subsidiary or JV
 * based on its disclosed revenue string (if available) or a realistic fallback.
 */
export function estimateDefaultPreMoneyValuationBn(entity: CorporateEntity): number {
  if (entity.revenue) {
    const match = entity.revenue.match(/([\d.]+)\s*([TBMK])/i);
    if (match) {
      const numeric = Number(match[1]);
      const unit = match[2].toUpperCase();
      if (Number.isFinite(numeric) && numeric > 0) {
        let revBn = numeric;
        if (unit === 'T') revBn = numeric * 1000;
        else if (unit === 'M') revBn = numeric / 1000;
        else if (unit === 'K') revBn = numeric / 1_000_000;
        // Apply conservative 2.2x revenue multiple, clamped to clean interactive bounds
        return roundOne(clamp(revBn * 2.2, 0.5, 500));
      }
    }
  }
  return entity.type === 'partner' ? 4.0 : 8.5;
}

export function isDilutionEligibleEntity(entity: CorporateEntity): boolean {
  return entity.type === 'subsidiary' || entity.type === 'partner';
}

/**
 * Builds the baseline multi-tier ownership chain from the parent holding down to
 * the target subsidiary or joint venture.
 */
export function extractBaselineOwnershipTiers(
  corporation: Corporation,
  entity: CorporateEntity
): Array<{
  tierIndex: number;
  parentId: string;
  parentName: string;
  entityId: string;
  entityName: string;
  edgeKind: RelationshipKind;
  baselineStakePct: number;
}> {
  const pathAnalysis = analyzeOwnershipPath(corporation, entity.id);
  const tiers: Array<{
    tierIndex: number;
    parentId: string;
    parentName: string;
    entityId: string;
    entityName: string;
    edgeKind: RelationshipKind;
    baselineStakePct: number;
  }> = [];

  if (pathAnalysis.isDirectOwnershipChain && pathAnalysis.steps.length > 1) {
    for (let i = 1; i < pathAnalysis.steps.length; i += 1) {
      const prev = pathAnalysis.steps[i - 1];
      const curr = pathAnalysis.steps[i];
      const stake =
        typeof curr.hopOwnershipPct === 'number'
          ? curr.hopOwnershipPct
          : typeof curr.entity.ownershipPct === 'number'
            ? curr.entity.ownershipPct
            : 100;
      tiers.push({
        tierIndex: i,
        parentId: prev.entity.id,
        parentName: prev.entity.name,
        entityId: curr.entity.id,
        entityName: curr.entity.name,
        edgeKind: curr.incomingEdge?.kind ?? 'owns',
        baselineStakePct: clamp(stake, 0, 100),
      });
    }
    return tiers;
  }

  // Fallback for partners / JVs connected via upstream stakeholder or direct edge
  const rootEntity = corporation.entities.find((e) => e.id === corporation.rootEntityId);
  const incidentEdge = corporation.edges.find(
    (e) =>
      (e.source === entity.id || e.target === entity.id) &&
      (e.kind === 'joint-venture' || e.kind === 'owns' || e.kind === 'stakeholder')
  );
  const directStake =
    typeof entity.ownershipPct === 'number'
      ? entity.ownershipPct
      : typeof incidentEdge?.ownershipPct === 'number'
        ? incidentEdge.ownershipPct
        : 50;

  tiers.push({
    tierIndex: 1,
    parentId: rootEntity?.id ?? corporation.rootEntityId,
    parentName: rootEntity?.name ?? corporation.shortName,
    entityId: entity.id,
    entityName: entity.name,
    edgeKind: incidentEdge?.kind ?? 'joint-venture',
    baselineStakePct: clamp(directStake, 0, 100),
  });

  return tiers;
}

/**
 * Calculates pre- and post-dilution direct & multi-tier effective equity stakes,
 * ownership conservation split (parent / existing minority / new investor),
 * implied capital raised, and control threshold shifts.
 */
export function calculateEquityDilution(
  corporation: Corporation,
  entity: CorporateEntity,
  inputs: EquityDilutionInputs
): EquityDilutionCalculation {
  const isEligible = isDilutionEligibleEntity(entity);
  const newIssuancePct = clamp(inputs.newIssuancePct, 0, 75);
  const parentProRataParticipationPct = clamp(inputs.parentProRataParticipationPct, 0, 100);
  const preMoneyValuationBn = Math.max(0.1, Number.isFinite(inputs.preMoneyValuationBn) ? inputs.preMoneyValuationBn : 1);

  if (!isEligible) {
    const nonEq = classifyControlPosture(0);
    return {
      isEligible: false,
      entityId: entity.id,
      entityName: entity.name,
      entityType: entity.type,
      tierCount: 0,
      tiers: [],
      preDilutionDirectStakePct: 0,
      postDilutionDirectStakePct: 0,
      preDilutionEffectivePct: 0,
      postDilutionEffectivePct: 0,
      effectiveDeltaPct: 0,
      effectiveDeltaBps: 0,
      relativeDilutionPct: 0,
      newInvestorPostStakePct: 0,
      existingMinorityPostStakePct: 0,
      preMoneyValuationBn,
      newCapitalRaisedBn: 0,
      postMoneyValuationBn: preMoneyValuationBn,
      parentCapitalContributionBn: 0,
      parentPreEconomicValueBn: 0,
      parentPostEconomicValueBn: 0,
      preControlPosture: nonEq,
      postControlPosture: nonEq,
      controlThresholdCrossed: false,
    };
  }

  const baseTiers = extractBaselineOwnershipTiers(corporation, entity);
  const overrides = inputs.tierStakeOverrides ?? {};

  const d = newIssuancePct / 100;
  const p = parentProRataParticipationPct / 100;

  // Compute simulated stakes across all tiers, applying dilution at the final target tier
  let runningPre = 100;
  let runningPost = 100;
  let preDirectStake = 0;
  let postDirectStake = 0;

  const tiers: OwnershipTierLink[] = baseTiers.map((tier, idx) => {
    const isFinalTier = idx === baseTiers.length - 1;
    const simulatedStakePct =
      tier.entityId in overrides
        ? clamp(overrides[tier.entityId], 0, 100)
        : tier.baselineStakePct;

    runningPre = (runningPre * simulatedStakePct) / 100;

    let effectiveTierPostStake = simulatedStakePct;
    if (isFinalTier) {
      preDirectStake = simulatedStakePct;
      // Standard pro-rata dilution: S_post = S_0 * (1 - d * (1 - p))
      effectiveTierPostStake = simulatedStakePct * (1 - d * (1 - p));
      postDirectStake = effectiveTierPostStake;
    }

    runningPost = (runningPost * effectiveTierPostStake) / 100;

    return {
      ...tier,
      simulatedStakePct: roundTwo(simulatedStakePct),
      cumulativePreDilutionPct: roundTwo(runningPre),
      cumulativePostDilutionPct: roundTwo(runningPost),
    };
  });

  const preDilutionEffectivePct = roundTwo(runningPre);
  const postDilutionEffectivePct = roundTwo(runningPost);
  const effectiveDeltaPct = roundTwo(postDilutionEffectivePct - preDilutionEffectivePct);
  const effectiveDeltaBps = Math.round(effectiveDeltaPct * 100);
  const relativeDilutionPct =
    preDilutionEffectivePct > 0
      ? roundOne(((postDilutionEffectivePct - preDilutionEffectivePct) / preDilutionEffectivePct) * 100)
      : 0;

  // Target-entity post-money cap table conservation (sums strictly to 100%)
  const postDilutionDirectStakePct = roundTwo(postDirectStake);
  const existingMinorityPostStakePct = roundTwo((100 - preDirectStake) * (1 - d));
  const newInvestorPostStakePct = roundTwo(
    Math.max(0, 100 - postDilutionDirectStakePct - existingMinorityPostStakePct)
  );

  // Valuation & capital raise math
  const postMoneyValuationBn = roundTwo(preMoneyValuationBn / Math.max(0.01, 1 - d));
  const newCapitalRaisedBn = roundTwo(postMoneyValuationBn - preMoneyValuationBn);
  const parentCapitalContributionBn = roundTwo(
    newCapitalRaisedBn * (preDirectStake / 100) * p
  );
  const parentPreEconomicValueBn = roundTwo(
    preMoneyValuationBn * (preDilutionEffectivePct / 100)
  );
  const parentPostEconomicValueBn = roundTwo(
    postMoneyValuationBn * (postDilutionEffectivePct / 100)
  );

  const preControlPosture = classifyControlPosture(preDilutionEffectivePct);
  const postControlPosture = classifyControlPosture(postDilutionEffectivePct);

  return {
    isEligible: true,
    entityId: entity.id,
    entityName: entity.name,
    entityType: entity.type,
    tierCount: tiers.length,
    tiers,
    preDilutionDirectStakePct: roundTwo(preDirectStake),
    postDilutionDirectStakePct,
    preDilutionEffectivePct,
    postDilutionEffectivePct,
    effectiveDeltaPct,
    effectiveDeltaBps,
    relativeDilutionPct,
    newInvestorPostStakePct,
    existingMinorityPostStakePct,
    preMoneyValuationBn: roundTwo(preMoneyValuationBn),
    newCapitalRaisedBn,
    postMoneyValuationBn,
    parentCapitalContributionBn,
    parentPreEconomicValueBn,
    parentPostEconomicValueBn,
    preControlPosture,
    postControlPosture,
    controlThresholdCrossed: preControlPosture.key !== postControlPosture.key,
  };
}
