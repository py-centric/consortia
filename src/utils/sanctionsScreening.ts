import type { CorporateEntity, Corporation } from '../types/corporate.ts';

export type SanctionsListAuthority = 'OFAC' | 'EU' | 'UK OFSI' | 'UNSC' | 'BIS';

export type SanctionsMatchStatus = 'clear' | 'potential-match' | 'high-confidence-match';

export interface SanctionsMatchDetail {
  entryId: string;
  listAuthority: SanctionsListAuthority;
  listProgram: string;
  matchedTerm: string;
  matchedField: 'name' | 'jurisdiction' | 'role' | 'summary' | 'interlock';
  confidenceScore: number;
  rationale: string;
  recommendedAction: string;
}

export interface EntitySanctionsResult {
  entityId: string;
  entityName: string;
  status: SanctionsMatchStatus;
  hasPotentialMatch: boolean;
  highestConfidence: number;
  authorities: SanctionsListAuthority[];
  matches: SanctionsMatchDetail[];
  screenedLists: SanctionsListAuthority[];
}

export interface CorporationSanctionsSummary {
  corporationId: string;
  totalScreened: number;
  flaggedCount: number;
  highConfidenceCount: number;
  flaggedEntities: EntitySanctionsResult[];
  resultsByEntityId: Record<string, EntitySanctionsResult>;
}

interface SanctionsRule {
  entryId: string;
  listAuthority: SanctionsListAuthority;
  listProgram: string;
  keywords: string[];
  /** Optional entity IDs from tracked library that carry documented screening nexus */
  entityIdMatches?: string[];
  matchStrength: 'potential-match' | 'high-confidence-match';
  confidenceScore: number;
  rationale: string;
  recommendedAction: string;
}

const SCREENED_LISTS: SanctionsListAuthority[] = ['OFAC', 'EU', 'UK OFSI', 'UNSC', 'BIS'];

const GLOBAL_SANCTIONS_RULES: SanctionsRule[] = [
  {
    entryId: 'ofac-sdn-ru-jurisdiction',
    listAuthority: 'OFAC',
    listProgram: 'OFAC SDN & Executive Order 14024 (Russia / Belarus)',
    keywords: [
      'russia',
      'russian',
      'moscow',
      'st. petersburg',
      'belarus',
      'minsk',
      'crimea',
      'sevastopol',
      'donetsk',
      'luhansk',
    ],
    matchStrength: 'high-confidence-match',
    confidenceScore: 92,
    rationale:
      'Jurisdiction or domicile matches comprehensive OFAC / EU Russian & Belarusian restrictive-measures territory.',
    recommendedAction:
      'Escalate for full beneficial-ownership (50% Rule) verification and payment-rail blocking review.',
  },
  {
    entryId: 'eu-consolidated-high-risk-regimes',
    listAuthority: 'EU',
    listProgram: 'EU Consolidated Financial Sanctions & UNSC Embargoed Regimes',
    keywords: [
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
      'caracas',
      'venezuela',
    ],
    matchStrength: 'high-confidence-match',
    confidenceScore: 94,
    rationale:
      'Entity metadata references a jurisdiction subject to comprehensive EU, UNSC, and OFAC asset-freeze or trade embargoes.',
    recommendedAction:
      'Freeze onboarding immediately pending OFAC / EU derogation license verification.',
  },
  {
    entryId: 'ofac-sdn-entity-aliases',
    listAuthority: 'OFAC',
    listProgram: 'OFAC Specially Designated Nationals (SDN) & SSI Watchlist',
    keywords: [
      'gazprom',
      'rosneft',
      'sberbank',
      'vtb bank',
      'alrosa',
      'rosoboron',
      'rostec',
      'lukoil',
      'novatek',
      'wagner',
      'petroleos de venezuela',
      'pdvsa',
      'bank melli',
      'mahan air',
      'norinco',
      'avic',
    ],
    matchStrength: 'high-confidence-match',
    confidenceScore: 96,
    rationale:
      'Entity name or counterparty reference matches a designated entity/alias on OFAC SDN, SSI, or EU restrictive lists.',
    recommendedAction:
      'Confirm exact legal identifier (LEI / registration) against OFAC SDN and EU Consolidated List.',
  },
  {
    entryId: 'bis-ofac-china-tech-watch',
    listAuthority: 'OFAC',
    listProgram: 'OFAC NS-CMIC & U.S. BIS / DoD Dual-Use Screening',
    keywords: ['huawei', 'smic', 'hikvision', 'sensetime', 'dji', 'zte'],
    entityIdMatches: ['npn-tencent'],
    matchStrength: 'potential-match',
    confidenceScore: 71,
    rationale:
      'Cross-border technology equity holding overlaps with U.S. NS-CMIC / DoD 1260H and advanced-compute export-control watchlists.',
    recommendedAction:
      'Perform secondary U.S. person investment and cloud-compute export-control compliance check.',
  },
  {
    entryId: 'eu-dual-use-defense-export',
    listAuthority: 'EU',
    listProgram: 'EU Dual-Use Regulation (2021/821) & Defence Export Screening',
    keywords: ['missile', 'defense systems', 'defence & space', 'weapons', 'ordinance', 'munitions'],
    entityIdMatches: ['air-mbda', 'air-defence'],
    matchStrength: 'potential-match',
    confidenceScore: 68,
    rationale:
      'Controlled defense, missile, or dual-use aerospace entity requiring end-user and EU/OFAC re-export license verification.',
    recommendedAction:
      'Verify EU export licenses, ITAR/EAR re-export clearances, and sovereign end-user certificates.',
  },
  {
    entryId: 'eu-aml-fatf-correspondent-watch',
    listAuthority: 'EU',
    listProgram: 'EU High-Risk Third-Country AML & OFAC Correspondent Screening',
    keywords: ['cayman', 'british virgin', 'panama', 'bahamas', 'maputo', 'mozambique'],
    entityIdMatches: ['mtn-nigeria', 'sbk-nigeria', 'sol-mozambique'],
    matchStrength: 'potential-match',
    confidenceScore: 64,
    rationale:
      'Operating subsidiary sits in an FATF/EU enhanced due-diligence corridor requiring ongoing OFAC/EU correspondent-banking and beneficial-ownership checks.',
    recommendedAction:
      'Apply enhanced AML/CDD screening on upstream suppliers, FX repatriation, and PEPs.',
  },
  {
    entryId: 'uk-ofsi-ev-battery-supply',
    listAuthority: 'UK OFSI',
    listProgram: 'OFAC UFLPA & UK OFSI Supply-Chain Sanctions Screening',
    keywords: ['xinjiang', 'urumqi', 'forced labor'],
    entityIdMatches: ['stla-leapmotor'],
    matchStrength: 'potential-match',
    confidenceScore: 61,
    rationale:
      'Cross-border EV joint venture and battery-minerals supply chain subject to U.S. / EU connected-vehicle and origin-tracing scrutiny.',
    recommendedAction:
      'Audit connected-vehicle software origin and critical-mineral traceability records.',
  },
];

function findKeywordMatch(
  entity: CorporateEntity,
  keywords: string[]
): { term: string; field: SanctionsMatchDetail['matchedField'] } | null {
  const fields: Array<{ field: SanctionsMatchDetail['matchedField']; value: string }> = [
    { field: 'name', value: entity.name.toLowerCase() },
    { field: 'jurisdiction', value: entity.jurisdiction.toLowerCase() },
    { field: 'role', value: entity.roleOrSector.toLowerCase() },
    { field: 'interlock', value: (entity.interlockOrg ?? '').toLowerCase() },
    { field: 'summary', value: entity.summary.toLowerCase() },
  ];

  for (const keyword of keywords) {
    const kw = keyword.toLowerCase();
    for (const entry of fields) {
      if (entry.value.includes(kw)) {
        return { term: keyword, field: entry.field };
      }
    }
  }
  return null;
}

/**
 * Automatically cross-references a single corporate entity against curated
 * global sanctions, export-control, and watchlist registries (OFAC, EU, UK OFSI, UNSC, BIS).
 */
export function screenEntityAgainstSanctions(entity: CorporateEntity): EntitySanctionsResult {
  const matches: SanctionsMatchDetail[] = [];

  for (const rule of GLOBAL_SANCTIONS_RULES) {
    const idHit = rule.entityIdMatches?.includes(entity.id) ?? false;
    const kwHit = findKeywordMatch(entity, rule.keywords);

    if (idHit || kwHit) {
      matches.push({
        entryId: rule.entryId,
        listAuthority: rule.listAuthority,
        listProgram: rule.listProgram,
        matchedTerm: kwHit ? kwHit.term : entity.name,
        matchedField: kwHit ? kwHit.field : 'name',
        confidenceScore: kwHit ? rule.confidenceScore : Math.max(58, rule.confidenceScore - 4),
        rationale: rule.rationale,
        recommendedAction: rule.recommendedAction,
      });
    }
  }

  matches.sort((a, b) => b.confidenceScore - a.confidenceScore);

  const highestConfidence = matches[0]?.confidenceScore ?? 0;
  const hasHighConfidence = matches.some((m) => m.confidenceScore >= 85);
  const status: SanctionsMatchStatus =
    matches.length === 0
      ? 'clear'
      : hasHighConfidence
        ? 'high-confidence-match'
        : 'potential-match';

  const authorities = Array.from(new Set(matches.map((m) => m.listAuthority)));

  return {
    entityId: entity.id,
    entityName: entity.name,
    status,
    hasPotentialMatch: matches.length > 0,
    highestConfidence,
    authorities,
    matches,
    screenedLists: SCREENED_LISTS,
  };
}

/**
 * Screens every entity in a corporation against global sanctions lists and
 * returns per-entity lookup results alongside corporation-level totals.
 */
export function screenCorporationSanctions(
  corporation: Corporation
): CorporationSanctionsSummary {
  const resultsByEntityId: Record<string, EntitySanctionsResult> = {};
  const flaggedEntities: EntitySanctionsResult[] = [];

  for (const entity of corporation.entities) {
    const result = screenEntityAgainstSanctions(entity);
    resultsByEntityId[entity.id] = result;
    if (result.hasPotentialMatch) {
      flaggedEntities.push(result);
    }
  }

  flaggedEntities.sort((a, b) => b.highestConfidence - a.highestConfidence);

  return {
    corporationId: corporation.id,
    totalScreened: corporation.entities.length,
    flaggedCount: flaggedEntities.length,
    highConfidenceCount: flaggedEntities.filter((e) => e.status === 'high-confidence-match').length,
    flaggedEntities,
    resultsByEntityId,
  };
}
