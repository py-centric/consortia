import { CORPORATION_PRODUCTS, type ProductDivision } from '../data/products.ts';
import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  PublicMarketData,
} from '../types/corporate.ts';
import {
  calculateAggregatedJurisdictionRisk,
  type AggregatedCorporationRisk,
  type SubsidiaryRiskContribution,
} from './aggregatedRisk.ts';
import { ENTITY_VISUALS } from './entityStyles.ts';
import {
  classifyNodeColor,
  computeJurisdictionRiskScore,
  HIGH_JURISDICTION_RISK_THRESHOLD,
  type ColorTierKey,
} from './graphColoring.ts';
import { analyzeOwnershipPath, type OwnershipPathAnalysis } from './graphQueries.ts';

export interface ReportConnectionItem {
  entityId: string;
  name: string;
  typeLabel: string;
  roleOrSector: string;
  jurisdiction: string;
  relationshipLabel: string;
  ownershipPct?: number;
}

export interface ReportLeaderItem {
  entityId: string;
  name: string;
  category: 'Executive' | 'Board';
  roleOrSector: string;
  jurisdiction: string;
  relationshipLabel: string;
  sinceYear?: number;
  scope: 'direct' | 'parent';
}

export interface EntityReportData {
  generatedAtIso: string;
  generatedDateLabel: string;
  corporation: {
    id: string;
    name: string;
    shortName: string;
    ticker: string;
    exchange: string;
    structureType: string;
    headquarters: string;
    annualRevenue: string;
    employees: string;
    isPublic: boolean;
    publicMarketData?: PublicMarketData;
  };
  entity: {
    id: string;
    name: string;
    type: CorporateEntity['type'];
    typeLabel: string;
    roleOrSector: string;
    jurisdiction: string;
    summary: string;
    ownershipPct?: number;
    revenue?: string;
    sinceYear?: number;
    metricLabel?: string;
    metricValue?: string;
    affiliations: string[];
    interlockOrg?: string;
  };
  hierarchy: {
    ownershipPath: OwnershipPathAnalysis;
    parentEntities: ReportConnectionItem[];
    childUnits: ReportConnectionItem[];
    otherConnections: ReportConnectionItem[];
    totalConnections: number;
  };
  leadership: {
    directLeaders: ReportLeaderItem[];
    parentLeaders: ReportLeaderItem[];
  };
  riskProfile: {
    entityRiskScore: number;
    entityRiskTier: ColorTierKey;
    entityRiskLabel: string;
    isHighRisk: boolean;
    entityRiskRationale: string;
    concentrationLabel: string;
    concentrationDetail: string;
    concentrationRationale: string;
    corporationAggregatedRisk: AggregatedCorporationRisk;
    unitContribution: SubsidiaryRiskContribution | null;
  };
  productDivisions: ProductDivision[];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function buildEntityReportFilename(
  corporation: Corporation,
  entity: CorporateEntity
): string {
  const corpSlug = slugify(corporation.shortName || corporation.id);
  const entitySlug = slugify(entity.name || entity.id);
  return `consortia-${corpSlug}-${entitySlug}-dossier.pdf`;
}

/**
 * Compiles a complete, structured dossier for a selected corporate entity  - 
 * encompassing hierarchy & ownership chain, key executives & board governance,
 * jurisdictional & concentration risk profile, and product divisions.
 */
export function buildEntityReportData(
  corporation: Corporation,
  entity: CorporateEntity,
  aggregatedRisk?: AggregatedCorporationRisk,
  now: Date = new Date()
): EntityReportData {
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const ownershipPath = analyzeOwnershipPath(corporation, entity.id);
  const corpRisk = aggregatedRisk ?? calculateAggregatedJurisdictionRisk(corporation);

  const parentEntities: ReportConnectionItem[] = [];
  const childUnits: ReportConnectionItem[] = [];
  const otherConnections: ReportConnectionItem[] = [];
  const directLeaders: ReportLeaderItem[] = [];

  for (const edge of corporation.edges) {
    if (edge.source !== entity.id && edge.target !== entity.id) continue;

    const isOutgoing = edge.source === entity.id;
    const peerId = isOutgoing ? edge.target : edge.source;
    const peer = entityMap.get(peerId);
    if (!peer) continue;

    if (peer.type === 'executive' || peer.type === 'board') {
      directLeaders.push({
        entityId: peer.id,
        name: peer.name,
        category: peer.type === 'executive' ? 'Executive' : 'Board',
        roleOrSector: peer.roleOrSector,
        jurisdiction: peer.jurisdiction,
        relationshipLabel: edge.label,
        sinceYear: peer.sinceYear,
        scope: 'direct',
      });
      continue;
    }

    const item: ReportConnectionItem = {
      entityId: peer.id,
      name: peer.name,
      typeLabel: ENTITY_VISUALS[peer.type].shortLabel,
      roleOrSector: peer.roleOrSector,
      jurisdiction: peer.jurisdiction,
      relationshipLabel: edge.label,
      ownershipPct: edge.ownershipPct ?? peer.ownershipPct,
    };

    if (isOutgoing && (edge.kind === 'owns' || edge.kind === 'joint-venture')) {
      childUnits.push(item);
    } else if (!isOutgoing && (edge.kind === 'owns' || edge.kind === 'joint-venture' || edge.kind === 'stakeholder')) {
      parentEntities.push(item);
    } else {
      otherConnections.push(item);
    }
  }

  // Gather global parent holding leadership & board oversight (excluding duplicates already in directLeaders)
  const directLeaderIds = new Set(directLeaders.map((l) => l.entityId));
  const parentLeaders: ReportLeaderItem[] = [];
  if (entity.id !== corporation.rootEntityId) {
    for (const edge of corporation.edges) {
      if (edge.target !== corporation.rootEntityId && edge.source !== corporation.rootEntityId) {
        continue;
      }
      const peerId = edge.source === corporation.rootEntityId ? edge.target : edge.source;
      if (peerId === entity.id || directLeaderIds.has(peerId)) continue;
      const peer = entityMap.get(peerId);
      if (!peer || (peer.type !== 'executive' && peer.type !== 'board')) continue;

      parentLeaders.push({
        entityId: peer.id,
        name: peer.name,
        category: peer.type === 'executive' ? 'Executive' : 'Board',
        roleOrSector: peer.roleOrSector,
        jurisdiction: peer.jurisdiction,
        relationshipLabel: edge.label,
        sinceYear: peer.sinceYear,
        scope: 'parent',
      });
    }
  }

  // Sort leaders cleanly: Executives before Board, alphabetical tie-breaker
  const sortLeaders = (a: ReportLeaderItem, b: ReportLeaderItem) => {
    if (a.category !== b.category) return a.category === 'Executive' ? -1 : 1;
    return a.name.localeCompare(b.name);
  };
  directLeaders.sort(sortLeaders);
  parentLeaders.sort(sortLeaders);

  // Risk Profile
  const riskClass = classifyNodeColor(
    entity,
    corporation.edges,
    corporation.rootEntityId,
    'jurisdictional-risk'
  );
  const concClass = classifyNodeColor(
    entity,
    corporation.edges,
    corporation.rootEntityId,
    'ownership-concentration'
  );
  const entityRiskScore = computeJurisdictionRiskScore(
    entity,
    corporation.edges,
    corporation.rootEntityId
  );
  const isHighRisk =
    riskClass.tierKey === 'risk-elevated' ||
    entityRiskScore >= HIGH_JURISDICTION_RISK_THRESHOLD;

  const unitContribution =
    corpRisk.contributions.find((c) => c.entityId === entity.id) ?? null;

  // Associated product divisions
  const catalog = CORPORATION_PRODUCTS[corporation.id];
  const productDivisions: ProductDivision[] = catalog
    ? entity.id === corporation.rootEntityId
      ? catalog.divisions
      : catalog.divisions.filter((d) => d.subsidiaryEntityId === entity.id)
    : [];

  const totalConnections =
    parentEntities.length +
    childUnits.length +
    otherConnections.length +
    directLeaders.length;

  return {
    generatedAtIso: now.toISOString(),
    generatedDateLabel: now.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    corporation: {
      id: corporation.id,
      name: corporation.name,
      shortName: corporation.shortName,
      ticker: corporation.ticker,
      exchange: corporation.exchange,
      structureType: corporation.structureType,
      headquarters: corporation.headquarters,
      annualRevenue: corporation.annualRevenue,
      employees: corporation.employees,
      isPublic: corporation.isPublic,
      publicMarketData: corporation.publicMarketData,
    },
    entity: {
      id: entity.id,
      name: entity.name,
      type: entity.type,
      typeLabel: ENTITY_VISUALS[entity.type].label,
      roleOrSector: entity.roleOrSector,
      jurisdiction: entity.jurisdiction,
      summary: entity.summary,
      ownershipPct: entity.ownershipPct,
      revenue: entity.revenue,
      sinceYear: entity.sinceYear,
      metricLabel: entity.metricLabel,
      metricValue: entity.metricValue,
      affiliations: entity.affiliations ?? [],
      interlockOrg: entity.interlockOrg,
    },
    hierarchy: {
      ownershipPath,
      parentEntities,
      childUnits,
      otherConnections,
      totalConnections,
    },
    leadership: {
      directLeaders,
      parentLeaders,
    },
    riskProfile: {
      entityRiskScore,
      entityRiskTier: riskClass.tierKey,
      entityRiskLabel: riskClass.tierLabel,
      isHighRisk,
      entityRiskRationale: riskClass.rationale,
      concentrationLabel: concClass.tierLabel,
      concentrationDetail: concClass.detailValue,
      concentrationRationale: concClass.rationale,
      corporationAggregatedRisk: corpRisk,
      unitContribution,
    },
    productDivisions,
  };
}
