import type { CorporateEdge, CorporateEntity, Corporation } from '../types/corporate.ts';

export type GraphColorLens = 'jurisdictional-risk' | 'ownership-concentration';

export type ColorTierKey =
  | 'risk-low'
  | 'risk-moderate'
  | 'risk-elevated'
  | 'own-high'
  | 'own-shared'
  | 'own-minority'
  | 'own-nonequity';

export interface NodeColorClassification {
  tierKey: ColorTierKey;
  tierLabel: string;
  shortTag: string;
  detailValue: string;
  rationale: string;
  fillHex: string;
  strokeHex: string;
  accentHex: string;
  textHex: string;
}

export interface ColorTierSummary {
  tierKey: ColorTierKey;
  label: string;
  accentHex: string;
  fillHex: string;
  strokeHex: string;
  count: number;
  sharePct: number;
}

const ELEVATED_JURISDICTION_TOKENS = [
  'south korea',
  'suwon',
  'seoul',
  'yongin',
  'european union',
  'taufkirchen',
  'les mureaux',
  'le plessis-robinson',
  'cayman',
  'bermuda',
  'british virgin',
  'bvi',
  'panama',
  'bahamas',
  'jersey',
  'guernsey',
  'mauritius',
  'china',
  'hong kong',
  'nigeria',
  'lagos',
  'mozambique',
  'maputo',
  'egypt',
  'cairo',
  'ghana',
  'accra',
  'russia',
  'russian',
  'moscow',
  'st. petersburg',
  'belarus',
  'minsk',
  'crimea',
  'iran',
  'tehran',
  'north korea',
  'pyongyang',
  'dprk',
  'syria',
  'damascus',
  'myanmar',
  'yangon',
  'sudan',
  'khartoum',
  'cuba',
  'havana',
  'venezuela',
  'caracas',
];

const SANCTIONED_JURISDICTION_TOKENS = [
  'russia',
  'russian',
  'moscow',
  'st. petersburg',
  'belarus',
  'minsk',
  'crimea',
  'iran',
  'tehran',
  'north korea',
  'pyongyang',
  'dprk',
  'syria',
  'damascus',
  'myanmar',
  'yangon',
  'sudan',
  'khartoum',
  'cuba',
  'havana',
  'venezuela',
  'caracas',
];

const OFFSHORE_TOKENS = [
  'cayman',
  'bermuda',
  'british virgin',
  'bvi',
  'panama',
  'bahamas',
  'jersey',
  'guernsey',
  'mauritius',
];

const MODERATE_JURISDICTION_TOKENS = [
  'delaware',
  'california',
  'new york',
  'paris',
  'toulouse',
  'marignane',
  'leiden',
  'netherlands',
  'italy',
  'united states',
  'france',
  'south africa',
  'johannesburg',
  'sandton',
  'cape town',
  'pretoria',
  'midrand',
  'secunda',
  'centurion',
  'durban',
  'stellenbosch',
  'brackenfell',
  'kenya',
  'nairobi',
  'namibia',
  'windhoek',
  'botswana',
  'gaborone',
];

function classifyJurisdictionalRisk(entity: CorporateEntity): NodeColorClassification {
  const raw = entity.jurisdiction.trim();
  const normalized = raw.toLowerCase();

  const isDualDomicile = raw.includes('/');
  const matchesElevated = ELEVATED_JURISDICTION_TOKENS.some((token) =>
    normalized.includes(token)
  );

  if (isDualDomicile || matchesElevated) {
    const rationale = isDualDomicile
      ? 'Cross-border dual jurisdiction subject to multi-regime tax, governance, or export compliance.'
      : SANCTIONED_JURISDICTION_TOKENS.some((t) => normalized.includes(t))
        ? 'Comprehensive OFAC, EU, UK OFSI, or UNSC sanctions jurisdiction subject to asset-freeze and payment restrictions.'
        : OFFSHORE_TOKENS.some((t) => normalized.includes(t))
          ? 'Offshore holding or treasury domicile subject to enhanced cross-border tax and beneficial ownership scrutiny.'
          : normalized.includes('china') || normalized.includes('hong kong')
          ? 'Strategic technology export controls, foreign investment screening, and cross-border regulatory oversight.'
          : normalized.includes('nigeria') ||
              normalized.includes('lagos') ||
              normalized.includes('mozambique') ||
              normalized.includes('maputo') ||
              normalized.includes('egypt') ||
              normalized.includes('cairo') ||
              normalized.includes('ghana') ||
              normalized.includes('accra')
            ? 'Emerging-market FX convertibility, sovereign macro volatility, and telecom/resource regulatory oversight.'
            : normalized.includes('korea') ||
                normalized.includes('suwon') ||
                normalized.includes('seoul') ||
                normalized.includes('yongin')
              ? 'Chaebol cross-shareholding disclosure rules and strategic semiconductor export controls.'
              : 'Multinational sovereign pact or defense-export regulatory oversight.';

    return {
      tierKey: 'risk-elevated',
      tierLabel: 'Elevated Risk',
      shortTag: 'ELEVATED',
      detailValue: raw,
      rationale,
      fillHex: '#FEF2F2',
      strokeHex: '#DC2626',
      accentHex: '#B91C1C',
      textHex: '#7F1D1D',
    };
  }

  const matchesModerate = MODERATE_JURISDICTION_TOKENS.some((token) =>
    normalized.includes(token)
  );

  if (matchesModerate) {
    const isSouthAfrica =
      normalized.includes('south africa') ||
      normalized.includes('johannesburg') ||
      normalized.includes('sandton') ||
      normalized.includes('cape town') ||
      normalized.includes('pretoria') ||
      normalized.includes('midrand') ||
      normalized.includes('secunda') ||
      normalized.includes('centurion') ||
      normalized.includes('durban') ||
      normalized.includes('stellenbosch') ||
      normalized.includes('brackenfell');

    return {
      tierKey: 'risk-moderate',
      tierLabel: 'Moderate Risk',
      shortTag: 'MODERATE',
      detailValue: raw,
      rationale: isSouthAfrica
        ? 'JSE/SARB exchange-control, B-BBEE governance, and South African power/logistics regulatory environment.'
        : 'Major holding-company or antitrust regulatory hub with heightened competition and disclosure review.',
      fillHex: '#FFFBEB',
      strokeHex: '#D97706',
      accentHex: '#B45309',
      textHex: '#78350F',
    };
  }

  return {
    tierKey: 'risk-low',
    tierLabel: 'Low Risk',
    shortTag: 'LOW RISK',
    detailValue: raw,
    rationale:
      'Stable single-regime domestic jurisdiction with predictable statutory corporate governance.',
    fillHex: '#F0FDF4',
    strokeHex: '#16A34A',
    accentHex: '#15803D',
    textHex: '#14532D',
  };
}

function resolveEffectiveOwnershipPct(
  entity: CorporateEntity,
  edges: CorporateEdge[]
): number | undefined {
  if (typeof entity.ownershipPct === 'number' && Number.isFinite(entity.ownershipPct)) {
    return entity.ownershipPct;
  }
  const incident = edges.find(
    (e) =>
      (e.source === entity.id || e.target === entity.id) &&
      typeof e.ownershipPct === 'number' &&
      Number.isFinite(e.ownershipPct)
  );
  return incident?.ownershipPct;
}

function classifyOwnershipConcentration(
  entity: CorporateEntity,
  edges: CorporateEdge[],
  rootEntityId: string
): NodeColorClassification {
  if (entity.id === rootEntityId || entity.type === 'parent') {
    return {
      tierKey: 'own-high',
      tierLabel: 'High Control (75-100%)',
      shortTag: 'ANCHOR',
      detailValue: 'Parent Holding',
      rationale: 'Top-level parent entity consolidating group control and capital allocation.',
      fillHex: '#E0F2FE',
      strokeHex: '#0369A1',
      accentHex: '#0369A1',
      textHex: '#0C4A6E',
    };
  }

  const stake = resolveEffectiveOwnershipPct(entity, edges);

  if (stake === undefined) {
    return {
      tierKey: 'own-nonequity',
      tierLabel: 'Non-Equity Governance',
      shortTag: 'GOVERNANCE',
      detailValue: 'No disclosed stake',
      rationale:
        'Executive officer or board director exercising fiduciary governance without a mapped equity stake.',
      fillHex: '#F8FAFC',
      strokeHex: '#94A3B8',
      accentHex: '#475569',
      textHex: '#334155',
    };
  }

  if (stake >= 75) {
    return {
      tierKey: 'own-high',
      tierLabel: 'High Control (75-100%)',
      shortTag: `${stake}% CTRL`,
      detailValue: `${stake}% equity`,
      rationale: 'Wholly or supermajority-owned subsidiary consolidated directly under parent control.',
      fillHex: '#E0F2FE',
      strokeHex: '#0369A1',
      accentHex: '#0369A1',
      textHex: '#0C4A6E',
    };
  }

  if (stake >= 25) {
    return {
      tierKey: 'own-shared',
      tierLabel: 'Shared / Majority (25-74%)',
      shortTag: `${stake}% BLOCK`,
      detailValue: `${stake}% stake`,
      rationale:
        'Majority control, joint venture, or anchor voting bloc requiring shared governance alignment.',
      fillHex: '#FFFBEB',
      strokeHex: '#D97706',
      accentHex: '#B45309',
      textHex: '#78350F',
    };
  }

  return {
    tierKey: 'own-minority',
    tierLabel: 'Minority Stake (<25%)',
    shortTag: `${stake}% MINOR`,
    detailValue: `${stake}% stake`,
    rationale:
      'Dispersed institutional, sovereign, or cross-held minority equity stake without unilateral control.',
    fillHex: '#FEF2F2',
    strokeHex: '#DC2626',
    accentHex: '#B91C1C',
    textHex: '#7F1D1D',
  };
}

export function classifyNodeColor(
  entity: CorporateEntity,
  edges: CorporateEdge[],
  rootEntityId: string,
  lens: GraphColorLens
): NodeColorClassification {
  if (lens === 'jurisdictional-risk') {
    return classifyJurisdictionalRisk(entity);
  }
  return classifyOwnershipConcentration(entity, edges, rootEntityId);
}

const TIER_DEFINITIONS: Record<
  GraphColorLens,
  Array<{ tierKey: ColorTierKey; label: string; accentHex: string; fillHex: string; strokeHex: string }>
> = {
  'jurisdictional-risk': [
    {
      tierKey: 'risk-low',
      label: 'Low Risk',
      accentHex: '#15803D',
      fillHex: '#F0FDF4',
      strokeHex: '#16A34A',
    },
    {
      tierKey: 'risk-moderate',
      label: 'Moderate Risk',
      accentHex: '#B45309',
      fillHex: '#FFFBEB',
      strokeHex: '#D97706',
    },
    {
      tierKey: 'risk-elevated',
      label: 'Elevated Risk',
      accentHex: '#B91C1C',
      fillHex: '#FEF2F2',
      strokeHex: '#DC2626',
    },
  ],
  'ownership-concentration': [
    {
      tierKey: 'own-high',
      label: 'High Control (75-100%)',
      accentHex: '#0369A1',
      fillHex: '#E0F2FE',
      strokeHex: '#0369A1',
    },
    {
      tierKey: 'own-shared',
      label: 'Shared / Majority (25-74%)',
      accentHex: '#B45309',
      fillHex: '#FFFBEB',
      strokeHex: '#D97706',
    },
    {
      tierKey: 'own-minority',
      label: 'Minority Stake (<25%)',
      accentHex: '#B91C1C',
      fillHex: '#FEF2F2',
      strokeHex: '#DC2626',
    },
    {
      tierKey: 'own-nonequity',
      label: 'Non-Equity Governance',
      accentHex: '#475569',
      fillHex: '#F8FAFC',
      strokeHex: '#94A3B8',
    },
  ],
};

export function summarizeGraphColorLens(
  corporation: Corporation,
  lens: GraphColorLens
): {
  nodeMap: Map<string, NodeColorClassification>;
  tiers: ColorTierSummary[];
} {
  const nodeMap = new Map<string, NodeColorClassification>();
  const counts = new Map<ColorTierKey, number>();

  for (const entity of corporation.entities) {
    const info = classifyNodeColor(entity, corporation.edges, corporation.rootEntityId, lens);
    nodeMap.set(entity.id, info);
    counts.set(info.tierKey, (counts.get(info.tierKey) ?? 0) + 1);
  }

  const total = corporation.entities.length;
  const tiers: ColorTierSummary[] = TIER_DEFINITIONS[lens].map((def) => {
    const count = counts.get(def.tierKey) ?? 0;
    return {
      ...def,
      count,
      sharePct: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });

  return { nodeMap, tiers };
}

export const HIGH_JURISDICTION_RISK_THRESHOLD = 75;

/**
 * Computes a deterministic 0-100 jurisdiction risk score aligned with classifyNodeColor(..., 'jurisdictional-risk').
 */
export function computeJurisdictionRiskScore(
  entity: CorporateEntity,
  edges: CorporateEdge[],
  rootEntityId: string
): number {
  const classification = classifyNodeColor(entity, edges, rootEntityId, 'jurisdictional-risk');
  const raw = entity.jurisdiction.trim();
  const normalized = raw.toLowerCase();

  if (classification.tierKey === 'risk-elevated') {
    if (SANCTIONED_JURISDICTION_TOKENS.some((t) => normalized.includes(t))) return 95;
    if (OFFSHORE_TOKENS.some((t) => normalized.includes(t))) return 91;
    if (raw.includes('/')) return 89;
    if (normalized.includes('china') || normalized.includes('hong kong')) return 86;
    if (
      normalized.includes('korea') ||
      normalized.includes('suwon') ||
      normalized.includes('seoul') ||
      normalized.includes('yongin')
    ) {
      return 84;
    }
    if (
      normalized.includes('nigeria') ||
      normalized.includes('lagos') ||
      normalized.includes('mozambique') ||
      normalized.includes('maputo')
    ) {
      return 85;
    }
    if (
      normalized.includes('egypt') ||
      normalized.includes('cairo') ||
      normalized.includes('ghana') ||
      normalized.includes('accra')
    ) {
      return 81;
    }
    if (
      normalized.includes('taufkirchen') ||
      normalized.includes('les mureaux') ||
      normalized.includes('le plessis-robinson') ||
      normalized.includes('european union')
    ) {
      return 82;
    }
    return 80;
  }

  if (classification.tierKey === 'risk-moderate') {
    if (
      normalized.includes('delaware') ||
      normalized.includes('netherlands') ||
      normalized.includes('leiden') ||
      normalized.includes('hoofddorp') ||
      normalized.includes('amsterdam')
    ) {
      return 58;
    }
    if (
      normalized.includes('south africa') ||
      normalized.includes('johannesburg') ||
      normalized.includes('sandton') ||
      normalized.includes('cape town') ||
      normalized.includes('pretoria') ||
      normalized.includes('midrand') ||
      normalized.includes('secunda') ||
      normalized.includes('centurion') ||
      normalized.includes('durban') ||
      normalized.includes('stellenbosch') ||
      normalized.includes('brackenfell')
    ) {
      return 55;
    }
    if (
      normalized.includes('kenya') ||
      normalized.includes('nairobi') ||
      normalized.includes('namibia') ||
      normalized.includes('windhoek') ||
      normalized.includes('botswana') ||
      normalized.includes('gaborone')
    ) {
      return 53;
    }
    if (
      normalized.includes('california') ||
      normalized.includes('new york') ||
      normalized.includes('united states')
    ) {
      return 54;
    }
    if (
      normalized.includes('paris') ||
      normalized.includes('toulouse') ||
      normalized.includes('france') ||
      normalized.includes('italy')
    ) {
      return 52;
    }
    return 50;
  }

  if (
    normalized.includes('united kingdom') ||
    normalized.includes('london')
  ) {
    return 26;
  }
  if (
    normalized.includes('japan') ||
    normalized.includes('tokyo') ||
    normalized.includes('osaka') ||
    normalized.includes('aichi')
  ) {
    return 24;
  }
  return 22;
}

export interface SubsidiaryRiskProfile {
  entity: CorporateEntity;
  classification: NodeColorClassification;
  riskScore: number;
  isHighRisk: boolean;
  directOwnershipPct: number | null;
  effectiveOwnershipPct: number | null;
  hopsFromParent: number;
  chainLabel: string;
}

/**
 * Returns jurisdiction risk profiles for all subsidiaries and downstream operating joint ventures,
 * sorted with high-jurisdiction-risk entities surfaced first.
 */
export function computeSubsidiaryRiskProfiles(
  corporation: Corporation
): SubsidiaryRiskProfile[] {
  const downstreamTargets = new Set<string>();
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));

  for (const edge of corporation.edges) {
    if (edge.kind === 'owns' || edge.kind === 'joint-venture') {
      downstreamTargets.add(edge.target);
    }
  }

  const candidateEntities = corporation.entities.filter(
    (e) =>
      e.id !== corporation.rootEntityId &&
      (e.type === 'subsidiary' || downstreamTargets.has(e.id))
  );

  // Build parent lookup along directed owns / joint-venture edges
  const incomingOwnerEdge = new Map<string, CorporateEdge>();
  for (const edge of corporation.edges) {
    if (edge.kind === 'owns' || edge.kind === 'joint-venture') {
      if (!incomingOwnerEdge.has(edge.target)) {
        incomingOwnerEdge.set(edge.target, edge);
      }
    }
  }

  const profiles: SubsidiaryRiskProfile[] = candidateEntities.map((entity) => {
    const classification = classifyNodeColor(
      entity,
      corporation.edges,
      corporation.rootEntityId,
      'jurisdictional-risk'
    );
    const riskScore = computeJurisdictionRiskScore(
      entity,
      corporation.edges,
      corporation.rootEntityId
    );
    const isHighRisk =
      classification.tierKey === 'risk-elevated' ||
      riskScore >= HIGH_JURISDICTION_RISK_THRESHOLD;

    // Trace upstream to root to compute hop depth, chain label, and effective ownership
    const visited = new Set<string>([entity.id]);
    let cursorId = entity.id;
    let hops = 0;
    let effectiveRatio = 1;
    let hasAllStakes = true;
    let immediateParentName: string | null = null;
    const directEdge = incomingOwnerEdge.get(entity.id);
    const directOwnershipPct =
      typeof entity.ownershipPct === 'number'
        ? entity.ownershipPct
        : typeof directEdge?.ownershipPct === 'number'
          ? directEdge.ownershipPct
          : null;

    while (cursorId !== corporation.rootEntityId) {
      const edge = incomingOwnerEdge.get(cursorId);
      if (!edge || visited.has(edge.source)) {
        hasAllStakes = false;
        break;
      }
      visited.add(edge.source);
      const currEntity = entityMap.get(cursorId);
      const hopStake =
        typeof edge.ownershipPct === 'number'
          ? edge.ownershipPct
          : typeof currEntity?.ownershipPct === 'number'
            ? currEntity.ownershipPct
            : undefined;
      if (hopStake === undefined) {
        hasAllStakes = false;
      } else {
        effectiveRatio *= hopStake / 100;
      }
      if (hops === 0 && edge.source !== corporation.rootEntityId) {
        immediateParentName = entityMap.get(edge.source)?.name ?? null;
      }
      hops += 1;
      cursorId = edge.source;
    }

    const effectiveOwnershipPct =
      hops > 0 && hasAllStakes ? Math.round(effectiveRatio * 1000) / 10 : directOwnershipPct;

    const chainLabel =
      hops <= 1
        ? 'Direct from Parent'
        : immediateParentName
          ? `Via ${immediateParentName} (${hops} hops)`
          : `${hops} tiers from Parent`;

    return {
      entity,
      classification,
      riskScore,
      isHighRisk,
      directOwnershipPct,
      effectiveOwnershipPct,
      hopsFromParent: Math.max(1, hops),
      chainLabel,
    };
  });

  profiles.sort((a, b) => {
    if (a.isHighRisk !== b.isHighRisk) return a.isHighRisk ? -1 : 1;
    if (b.riskScore !== a.riskScore) return b.riskScore - a.riskScore;
    const aOwn = a.effectiveOwnershipPct ?? -1;
    const bOwn = b.effectiveOwnershipPct ?? -1;
    if (bOwn !== aOwn) return bOwn - aOwn;
    return a.entity.name.localeCompare(b.entity.name);
  });

  return profiles;
}

export interface JurisdictionHeatNodeData {
  entityId: string;
  riskScore: number;
  /** Normalized thermal heat intensity in [0, 1] */
  heatIntensity: number;
  heatBand: 'cool' | 'warm' | 'hot' | 'critical';
  heatLabel: string;
  /** SVG radial bloom radius multiplier */
  haloRadius: number;
  haloOpacity: number;
  /** Thermal gradient color stops and node card fills */
  haloCoreHex: string;
  haloMidHex: string;
  cardFillHex: string;
  cardStrokeHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
}

export interface JurisdictionHeatSummary {
  byEntityId: Map<string, JurisdictionHeatNodeData>;
  averageHeat: number;
  peakHeat: number;
  peakEntityName: string;
  hotNodeCount: number;
}

/**
 * Computes continuous thermal intensity overlays (0-100) for every node in a corporation's
 * structure network graph so the Jurisdiction Heat toggle can paint radial heat blooms and
 * risk-coded thermal surfaces.
 */
export function computeJurisdictionHeatMap(
  corporation: Corporation
): JurisdictionHeatSummary {
  const byEntityId = new Map<string, JurisdictionHeatNodeData>();
  let totalScore = 0;
  let peakHeat = 0;
  let peakEntityName = '';
  let hotNodeCount = 0;

  for (const entity of corporation.entities) {
    const riskScore = computeJurisdictionRiskScore(
      entity,
      corporation.edges,
      corporation.rootEntityId
    );
    const heatIntensity = Math.max(0.15, Math.min(1, riskScore / 100));
    totalScore += riskScore;

    if (riskScore >= peakHeat) {
      peakHeat = riskScore;
      peakEntityName = entity.name;
    }
    if (riskScore >= HIGH_JURISDICTION_RISK_THRESHOLD) {
      hotNodeCount += 1;
    }

    let heatBand: JurisdictionHeatNodeData['heatBand'];
    let heatLabel: string;
    let haloCoreHex: string;
    let haloMidHex: string;
    let cardFillHex: string;
    let cardStrokeHex: string;
    let badgeBgHex: string;
    let badgeTextHex: string;

    if (riskScore >= 85) {
      heatBand = 'critical';
      heatLabel = 'Critical Heat';
      haloCoreHex = '#DC2626';
      haloMidHex = '#F97316';
      cardFillHex = '#FEE2E2';
      cardStrokeHex = '#B91C1C';
      badgeBgHex = '#B91C1C';
      badgeTextHex = '#FFFFFF';
    } else if (riskScore >= 75) {
      heatBand = 'hot';
      heatLabel = 'Elevated Heat';
      haloCoreHex = '#EF4444';
      haloMidHex = '#FB923C';
      cardFillHex = '#FFEDD5';
      cardStrokeHex = '#DC2626';
      badgeBgHex = '#DC2626';
      badgeTextHex = '#FFFFFF';
    } else if (riskScore >= 40) {
      heatBand = 'warm';
      heatLabel = 'Moderate Heat';
      haloCoreHex = '#F59E0B';
      haloMidHex = '#FDE047';
      cardFillHex = '#FEF3C7';
      cardStrokeHex = '#D97706';
      badgeBgHex = '#D97706';
      badgeTextHex = '#FFFFFF';
    } else {
      heatBand = 'cool';
      heatLabel = 'Low Heat';
      haloCoreHex = '#10B981';
      haloMidHex = '#6EE7B7';
      cardFillHex = '#DCFCE7';
      cardStrokeHex = '#15803D';
      badgeBgHex = '#15803D';
      badgeTextHex = '#FFFFFF';
    }

    const haloRadius = Math.round(78 + heatIntensity * 76);
    const haloOpacity = Math.round((0.24 + heatIntensity * 0.42) * 100) / 100;

    byEntityId.set(entity.id, {
      entityId: entity.id,
      riskScore,
      heatIntensity,
      heatBand,
      heatLabel,
      haloRadius,
      haloOpacity,
      haloCoreHex,
      haloMidHex,
      cardFillHex,
      cardStrokeHex,
      badgeBgHex,
      badgeTextHex,
    });
  }

  const count = Math.max(1, corporation.entities.length);
  return {
    byEntityId,
    averageHeat: Math.round((totalScore / count) * 10) / 10,
    peakHeat,
    peakEntityName,
    hotNodeCount,
  };
}

