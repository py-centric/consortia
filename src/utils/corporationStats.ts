import type { CorporationProducts } from '../data/products.ts';
import type { CorporateEntity, Corporation } from '../types/corporate.ts';

export interface OwnershipSunburstNode {
  name: string;
  value: number;
  fill: string;
  entityId?: string;
  divisionId?: string;
  ownershipPct?: number;
  tier: 'parent' | 'subsidiary' | 'sub-unit' | 'division';
  categoryLabel: string;
  pathLabel: string;
  children?: OwnershipSunburstNode[];
  [key: string]: unknown;
}

export interface OwnershipDatum {
  id: string;
  name: string;
  shortName: string;
  ownershipPct: number;
  category: 'Subsidiary' | 'Partner / Stake';
  fill: string;
}

export interface LeadershipBucket {
  key: string;
  name: string;
  count: number;
  sharePct: number;
  fill: string;
}

export interface EntityMixDatum {
  key: string;
  name: string;
  count: number;
  fill: string;
}

export interface JurisdictionDatum {
  region: string;
  count: number;
  sharePct: number;
}

export interface CorporationSummaryStats {
  totalEntities: number;
  totalSubsidiaries: number;
  whollyOwnedSubsidiaries: number;
  averageSubsidiaryOwnershipPct: number | null;
  averagePartnerStakePct: number | null;
  executiveCount: number;
  boardCount: number;
  partnerCount: number;
  leadershipTotal: number;
  boardSharePct: number;
  ownershipProfile: OwnershipDatum[];
  leadershipDistribution: LeadershipBucket[];
  entityMix: EntityMixDatum[];
  jurisdictionBreakdown: JurisdictionDatum[];
}

function shortenLabel(label: string, max = 18): string {
  if (label.length <= max) return label;
  return `${label.slice(0, max - 1)}…`;
}

function classifyLeadershipRole(entity: CorporateEntity): 'csuite' | 'division' | 'chair' | 'independent' {
  const role = entity.roleOrSector.toLowerCase();

  if (entity.type === 'executive') {
    if (
      role.includes(',') ||
      role.includes('division') ||
      role.includes('head of') ||
      role.includes('mobile') ||
      role.includes('digital') ||
      role.includes('commercial')
    ) {
      return 'division';
    }
    return 'csuite';
  }

  // Board members
  if (
    role.includes('chair') ||
    role.includes('co-founder') ||
    role.includes('controlling') ||
    role.includes('vice-chair') ||
    role.includes('deputy')
  ) {
    return 'chair';
  }
  return 'independent';
}

function normalizeRegion(jurisdiction: string): string {
  const parts = jurisdiction.split(',').map((s) => s.trim()).filter(Boolean);
  const country = parts.length > 1 ? parts[parts.length - 1] : parts[0] ?? 'Other';
  if (country === 'US' || country === 'United States') return 'United States';
  if (country.includes('/')) {
    return country.split('/')[0].trim();
  }
  return country;
}

export function computeCorporationSummary(corporation: Corporation): CorporationSummaryStats {
  const entities = corporation.entities;
  const subsidiaries = entities.filter((e) => e.type === 'subsidiary');
  const executives = entities.filter((e) => e.type === 'executive');
  const board = entities.filter((e) => e.type === 'board');
  const partners = entities.filter((e) => e.type === 'partner');

  const subStakes = subsidiaries
    .map((s) => s.ownershipPct)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const partnerStakes = partners
    .map((p) => p.ownershipPct)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  const averageSubsidiaryOwnershipPct =
    subStakes.length > 0
      ? Math.round((subStakes.reduce((a, b) => a + b, 0) / subStakes.length) * 10) / 10
      : null;

  const averagePartnerStakePct =
    partnerStakes.length > 0
      ? Math.round((partnerStakes.reduce((a, b) => a + b, 0) / partnerStakes.length) * 10) / 10
      : null;

  const whollyOwnedSubsidiaries = subsidiaries.filter((s) => s.ownershipPct === 100).length;

  // Ownership stake chart data (subsidiaries + partners with defined stakes, sorted high to low)
  const ownershipProfile: OwnershipDatum[] = [...subsidiaries, ...partners]
    .filter((e): e is CorporateEntity & { ownershipPct: number } => typeof e.ownershipPct === 'number')
    .sort((a, b) => b.ownershipPct - a.ownershipPct || a.name.localeCompare(b.name))
    .map((e) => ({
      id: e.id,
      name: e.name,
      shortName: shortenLabel(e.name, 19),
      ownershipPct: e.ownershipPct,
      category: e.type === 'subsidiary' ? 'Subsidiary' : 'Partner / Stake',
      fill: e.type === 'subsidiary' ? '#0369A1' : '#0F766E',
    }));

  // Executive & Governance distribution
  const leadershipCounts = {
    csuite: 0,
    division: 0,
    chair: 0,
    independent: 0,
  };

  for (const person of [...executives, ...board]) {
    leadershipCounts[classifyLeadershipRole(person)] += 1;
  }

  const leadershipTotal = executives.length + board.length;
  const rawLeadershipBuckets: Array<{ key: keyof typeof leadershipCounts; name: string; fill: string }> = [
    { key: 'csuite', name: 'Group C-Suite', fill: '#1D4ED8' },
    { key: 'division', name: 'Division Heads', fill: '#3B82F6' },
    { key: 'chair', name: 'Board Chairs & Officers', fill: '#B45309' },
    { key: 'independent', name: 'Independent Directors', fill: '#D97706' },
  ];

  const leadershipDistribution: LeadershipBucket[] = rawLeadershipBuckets
    .map((bucket) => {
      const count = leadershipCounts[bucket.key];
      return {
        key: bucket.key,
        name: bucket.name,
        count,
        sharePct: leadershipTotal > 0 ? Math.round((count / leadershipTotal) * 100) : 0,
        fill: bucket.fill,
      };
    })
    .filter((b) => b.count > 0);

  const entityMix: EntityMixDatum[] = [
    { key: 'subsidiary', name: 'Subsidiaries', count: subsidiaries.length, fill: '#0369A1' },
    { key: 'executive', name: 'Executives', count: executives.length, fill: '#1D4ED8' },
    { key: 'board', name: 'Board', count: board.length, fill: '#B45309' },
    { key: 'partner', name: 'Partners / JVs', count: partners.length, fill: '#0F766E' },
  ];

  // Jurisdiction regional footprint
  const regionMap = new Map<string, number>();
  for (const entity of entities) {
    const region = normalizeRegion(entity.jurisdiction);
    regionMap.set(region, (regionMap.get(region) ?? 0) + 1);
  }

  const jurisdictionBreakdown: JurisdictionDatum[] = Array.from(regionMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([region, count]) => ({
      region,
      count,
      sharePct: entities.length > 0 ? Math.round((count / entities.length) * 100) : 0,
    }));

  return {
    totalEntities: entities.length,
    totalSubsidiaries: subsidiaries.length,
    whollyOwnedSubsidiaries,
    averageSubsidiaryOwnershipPct,
    averagePartnerStakePct,
    executiveCount: executives.length,
    boardCount: board.length,
    partnerCount: partners.length,
    leadershipTotal,
    boardSharePct: leadershipTotal > 0 ? Math.round((board.length / leadershipTotal) * 100) : 0,
    ownershipProfile,
    leadershipDistribution,
    entityMix,
    jurisdictionBreakdown,
  };
}

const SUNBURST_BRANCH_PALETTE: Array<{ primary: string; child: string }> = [
  { primary: '#1D4ED8', child: '#60A5FA' },
  { primary: '#0369A1', child: '#38BDF8' },
  { primary: '#0F766E', child: '#2DD4BF' },
  { primary: '#2563EB', child: '#93C5FD' },
  { primary: '#0284C7', child: '#7DD3FC' },
  { primary: '#0D9488', child: '#5EEAD4' },
  { primary: '#334155', child: '#94A3B8' },
];

function distributeWeightAcrossChildren(
  totalWeight: number,
  rawWeights: number[]
): number[] {
  if (rawWeights.length === 0) return [];
  const sumRaw = rawWeights.reduce((acc, w) => acc + Math.max(1, w), 0);
  const scaled = rawWeights.map((w) =>
    Math.max(1, Math.round((totalWeight * Math.max(1, w)) / sumRaw))
  );
  // Adjust the largest entry so child values sum strictly to totalWeight
  const currentSum = scaled.reduce((acc, v) => acc + v, 0);
  const diff = totalWeight - currentSum;
  if (diff !== 0) {
    let adjustIdx = 0;
    for (let i = 1; i < scaled.length; i++) {
      if (scaled[i] > scaled[adjustIdx]) adjustIdx = i;
    }
    scaled[adjustIdx] = Math.max(1, scaled[adjustIdx] + diff);
  }
  return scaled;
}

export function buildOwnershipSunburstTree(
  corporation: Corporation,
  productCatalog?: CorporationProducts
): OwnershipSunburstNode {
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const rootEntity = entityMap.get(corporation.rootEntityId);
  const rootName = rootEntity?.name ?? corporation.name;

  // Build downstream ownership/JV adjacency (parent -> child subsidiaries & JVs)
  const downstreamMap = new Map<string, CorporateEntity[]>();
  const childEntityIds = new Set<string>();

  for (const edge of corporation.edges) {
    if (edge.kind !== 'owns' && edge.kind !== 'joint-venture') continue;
    if (edge.target === corporation.rootEntityId) continue;
    const child = entityMap.get(edge.target);
    if (!child) continue;
    if (child.type !== 'subsidiary' && child.type !== 'partner') continue;

    const list = downstreamMap.get(edge.source) ?? [];
    if (!list.some((existing) => existing.id === child.id)) {
      list.push(child);
      downstreamMap.set(edge.source, list);
      childEntityIds.add(child.id);
    }
  }

  // Ring 1: direct children of root + any unattached subsidiaries as fallback
  const ring1Entities: CorporateEntity[] = [...(downstreamMap.get(corporation.rootEntityId) ?? [])];
  for (const entity of corporation.entities) {
    if (entity.type === 'subsidiary' && !childEntityIds.has(entity.id)) {
      ring1Entities.push(entity);
    }
  }

  // Sort Ring 1 by ownership descending then name
  ring1Entities.sort(
    (a, b) => (b.ownershipPct ?? 50) - (a.ownershipPct ?? 50) || a.name.localeCompare(b.name)
  );

  const divisions = productCatalog?.divisions ?? [];

  const ring1Nodes: OwnershipSunburstNode[] = ring1Entities.map((entity, idx) => {
    const palette = SUNBURST_BRANCH_PALETTE[idx % SUNBURST_BRANCH_PALETTE.length];
    const parentWeight = Math.max(15, Math.round(entity.ownershipPct ?? 50));

    // Tier-2 child entities (sub-subsidiaries / JVs under this Ring 1 entity)
    const tier2Entities = (downstreamMap.get(entity.id) ?? []).filter(
      (c) => c.id !== corporation.rootEntityId && c.id !== entity.id
    );

    // Product divisions directly belonging to this Ring 1 entity
    const directDivisions = divisions.filter((d) => d.subsidiaryEntityId === entity.id);

    const rawChildDefs: Array<{
      name: string;
      rawWeight: number;
      entityId: string;
      divisionId?: string;
      ownershipPct?: number;
      tier: 'sub-unit' | 'division';
      categoryLabel: string;
      pathLabel: string;
    }> = [];

    for (const sub of tier2Entities) {
      rawChildDefs.push({
        name: sub.name,
        rawWeight: Math.max(20, sub.ownershipPct ?? 50),
        entityId: sub.id,
        ownershipPct: sub.ownershipPct,
        tier: 'sub-unit',
        categoryLabel: sub.type === 'subsidiary' ? 'Tier-2 Subsidiary' : 'Joint Venture',
        pathLabel: `${entity.name} › ${sub.name}`,
      });
    }

    for (const div of directDivisions) {
      rawChildDefs.push({
        name: div.divisionName,
        rawWeight: Math.max(20, div.offerings.length * 18),
        entityId: entity.id,
        divisionId: div.id,
        ownershipPct: entity.ownershipPct,
        tier: 'division',
        categoryLabel: `Operating Division (${div.offerings.length} offerings)`,
        pathLabel: `${entity.name} › ${div.divisionName}`,
      });
    }

    const allocatedWeights = distributeWeightAcrossChildren(
      parentWeight,
      rawChildDefs.map((c) => c.rawWeight)
    );

    const children: OwnershipSunburstNode[] | undefined =
      rawChildDefs.length > 0
        ? rawChildDefs.map((def, cIdx) => ({
            name: def.name,
            value: allocatedWeights[cIdx],
            fill: palette.child,
            entityId: def.entityId,
            divisionId: def.divisionId,
            ownershipPct: def.ownershipPct,
            tier: def.tier,
            categoryLabel: def.categoryLabel,
            pathLabel: def.pathLabel,
          }))
        : undefined;

    const exactBranchValue = children
      ? children.reduce((sum, c) => sum + c.value, 0)
      : parentWeight;

    return {
      name: entity.name,
      value: exactBranchValue,
      fill: palette.primary,
      entityId: entity.id,
      ownershipPct: entity.ownershipPct,
      tier: 'subsidiary',
      categoryLabel: entity.type === 'subsidiary' ? 'Direct Subsidiary' : 'Strategic JV / Stake',
      pathLabel: `${corporation.shortName} › ${entity.name}`,
      children,
    };
  });

  const totalRootValue = ring1Nodes.reduce((sum, n) => sum + n.value, 0);

  return {
    name: rootName,
    value: totalRootValue,
    fill: '#0F172A',
    entityId: corporation.rootEntityId,
    ownershipPct: 100,
    tier: 'parent',
    categoryLabel: 'Parent Holding',
    pathLabel: rootName,
    children: ring1Nodes,
  };
}

