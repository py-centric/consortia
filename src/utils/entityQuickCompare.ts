import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import {
  classifyNodeColor,
  computeJurisdictionRiskScore,
  type ColorTierKey,
} from './graphColoring.ts';
import { analyzeOwnershipPath, findShortestPath } from './graphQueries.ts';
import { screenEntityAgainstSanctions } from './sanctionsScreening.ts';
import { classifyRoleOrSector } from './sectorClustering.ts';

export interface EntityCompareProfile {
  entity: CorporateEntity;
  riskScore: number;
  riskTierKey: ColorTierKey;
  riskTierLabel: string;
  riskRationale: string;
  directOwnershipPct: number | null;
  effectiveOwnershipPct: number | null;
  ownershipDisplay: string;
  ownershipDetail: string;
  jurisdiction: string;
  sectorSiloLabel: string;
  hopsFromParent: number | null;
  directConnectionCount: number;
  sanctionsStatusLabel: string;
  hasSanctionsAlert: boolean;
}

export interface EntityQuickCompareResult {
  primary: EntityCompareProfile;
  compared: EntityCompareProfile;
  /** primary.riskScore - compared.riskScore */
  riskDelta: number;
  riskDeltaSummary: string;
  /** primary effective/direct stake minus compared stake, when both have numeric stakes */
  ownershipDeltaPct: number | null;
  ownershipDeltaSummary: string;
  sameJurisdiction: boolean;
  jurisdictionComparisonLabel: string;
  sameSectorSilo: boolean;
  shortestPathHops: number | null;
  isDirectlyLinked: boolean;
}

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

function buildEntityProfile(
  corporation: Corporation,
  entity: CorporateEntity
): EntityCompareProfile {
  const riskScore = computeJurisdictionRiskScore(
    entity,
    corporation.edges,
    corporation.rootEntityId
  );
  const riskClass = classifyNodeColor(
    entity,
    corporation.edges,
    corporation.rootEntityId,
    'jurisdictional-risk'
  );
  const path = analyzeOwnershipPath(corporation, entity.id);
  const sanctions = screenEntityAgainstSanctions(entity);
  const silo = classifyRoleOrSector(entity);

  // Resolve direct ownership percentage from entity or incident edges
  let directOwnershipPct: number | null =
    typeof entity.ownershipPct === 'number' && Number.isFinite(entity.ownershipPct)
      ? roundOne(entity.ownershipPct)
      : null;

  if (directOwnershipPct === null) {
    const stakeEdge = corporation.edges.find(
      (e) =>
        (e.source === entity.id || e.target === entity.id) &&
        typeof e.ownershipPct === 'number' &&
        Number.isFinite(e.ownershipPct)
    );
    if (stakeEdge && typeof stakeEdge.ownershipPct === 'number') {
      directOwnershipPct = roundOne(stakeEdge.ownershipPct);
    }
  }

  const isRoot = entity.id === corporation.rootEntityId || entity.type === 'parent';
  const effectiveOwnershipPct = isRoot
    ? 100
    : path.effectiveOwnershipPct !== null
      ? roundOne(path.effectiveOwnershipPct)
      : directOwnershipPct;

  let ownershipDisplay: string;
  let ownershipDetail: string;
  if (isRoot) {
    ownershipDisplay = '100%';
    ownershipDetail = 'Parent Anchor';
  } else if (effectiveOwnershipPct !== null) {
    ownershipDisplay = `${effectiveOwnershipPct}%`;
    if (
      directOwnershipPct !== null &&
      Math.abs(directOwnershipPct - effectiveOwnershipPct) >= 0.1
    ) {
      ownershipDetail = `${directOwnershipPct}% direct · ${effectiveOwnershipPct}% eff.`;
    } else if (entity.type === 'board' || entity.type === 'partner') {
      ownershipDetail = entity.metricLabel ? entity.metricLabel : 'Disclosed Stake';
    } else {
      ownershipDetail = 'Parent Equity';
    }
  } else {
    ownershipDisplay = 'N/A';
    ownershipDetail =
      entity.type === 'executive' || entity.type === 'board'
        ? 'Governance Role'
        : 'Non-Equity Link';
  }

  const directConnectionCount = corporation.edges.filter(
    (e) => e.source === entity.id || e.target === entity.id
  ).length;

  return {
    entity,
    riskScore,
    riskTierKey: riskClass.tierKey,
    riskTierLabel: riskClass.tierLabel,
    riskRationale: riskClass.rationale,
    directOwnershipPct: isRoot ? 100 : directOwnershipPct,
    effectiveOwnershipPct,
    ownershipDisplay,
    ownershipDetail,
    jurisdiction: entity.jurisdiction,
    sectorSiloLabel: silo.label,
    hopsFromParent: path.hasPath ? path.hops : null,
    directConnectionCount,
    sanctionsStatusLabel: sanctions.hasPotentialMatch
      ? `Alert (${sanctions.highestConfidence}%)`
      : 'Clear',
    hasSanctionsAlert: sanctions.hasPotentialMatch,
  };
}

function normalizeJurisdiction(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Builds a deterministic side-by-side comparison between two entities in the active corporation graph,
 * covering risk scores, ownership percentages, jurisdictions, sector silos, and graph connectivity.
 */
export function buildEntityQuickCompare(
  corporation: Corporation,
  primaryEntity: CorporateEntity,
  comparedEntity: CorporateEntity
): EntityQuickCompareResult {
  const primary = buildEntityProfile(corporation, primaryEntity);
  const compared = buildEntityProfile(corporation, comparedEntity);

  const riskDelta = roundOne(primary.riskScore - compared.riskScore);
  const riskDeltaSummary =
    riskDelta === 0
      ? 'Equal risk rating'
      : riskDelta > 0
        ? `${primaryEntity.name} is +${riskDelta} pts higher risk`
        : `${comparedEntity.name} is +${Math.abs(riskDelta)} pts higher risk`;

  const pOwn = primary.effectiveOwnershipPct;
  const cOwn = compared.effectiveOwnershipPct;
  const ownershipDeltaPct =
    pOwn !== null && cOwn !== null ? roundOne(pOwn - cOwn) : null;

  let ownershipDeltaSummary: string;
  if (ownershipDeltaPct === null) {
    ownershipDeltaSummary = 'One or both entities hold non-equity governance roles';
  } else if (ownershipDeltaPct === 0) {
    ownershipDeltaSummary = 'Equal ownership stake';
  } else if (ownershipDeltaPct > 0) {
    ownershipDeltaSummary = `${primaryEntity.name} +${ownershipDeltaPct} pp stake`;
  } else {
    ownershipDeltaSummary = `${comparedEntity.name} +${Math.abs(ownershipDeltaPct)} pp stake`;
  }

  const sameJurisdiction =
    normalizeJurisdiction(primary.jurisdiction) ===
    normalizeJurisdiction(compared.jurisdiction);

  const jurisdictionComparisonLabel = sameJurisdiction
    ? 'Same Domicile'
    : 'Cross-Border Split';

  const sameSectorSilo = primary.sectorSiloLabel === compared.sectorSiloLabel;

  const shortestPath = findShortestPath(
    corporation.entities,
    corporation.edges,
    primaryEntity.id,
    comparedEntity.id
  );
  const shortestPathHops =
    shortestPath.length >= 2 ? shortestPath.length - 1 : null;
  const isDirectlyLinked = shortestPathHops === 1;

  return {
    primary,
    compared,
    riskDelta,
    riskDeltaSummary,
    ownershipDeltaPct,
    ownershipDeltaSummary,
    sameJurisdiction,
    jurisdictionComparisonLabel,
    sameSectorSilo,
    shortestPathHops,
    isDirectlyLinked,
  };
}

/**
 * Suggests up to 3 high-contrast peer entities from the active graph for 1-click quick comparison
 * (prioritizing different risk tier or subsidiary/partner diversity).
 */
export function suggestQuickComparePeers(
  corporation: Corporation,
  primaryEntity: CorporateEntity,
  limit = 3
): CorporateEntity[] {
  const candidates = corporation.entities.filter((e) => e.id !== primaryEntity.id);
  if (candidates.length === 0) return [];

  const primaryRisk = computeJurisdictionRiskScore(
    primaryEntity,
    corporation.edges,
    corporation.rootEntityId
  );

  const scored = candidates.map((entity) => {
    const risk = computeJurisdictionRiskScore(
      entity,
      corporation.edges,
      corporation.rootEntityId
    );
    const riskDiff = Math.abs(risk - primaryRisk);
    const hasStakeBonus = typeof entity.ownershipPct === 'number' ? 14 : 0;
    const typeBonus =
      entity.type === 'subsidiary' ? 12 : entity.type === 'partner' ? 10 : 4;
    const diffJurisdictionBonus =
      normalizeJurisdiction(entity.jurisdiction) !==
      normalizeJurisdiction(primaryEntity.jurisdiction)
        ? 10
        : 0;

    return {
      entity,
      score: riskDiff + hasStakeBonus + typeBonus + diffJurisdictionBonus,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.entity.name.localeCompare(b.entity.name);
  });

  return scored.slice(0, limit).map((s) => s.entity);
}
