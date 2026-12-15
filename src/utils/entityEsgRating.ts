import type { CorporateEntity, Corporation } from '../types/corporate';
import { computeEsgPerformance } from './esgPerformance';
import { screenEntityAgainstSanctions } from './sanctionsScreening';

export type EntityEsgGrade = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B';
export type EntityEsgTier = 'Leader' | 'Strong' | 'Average' | 'Laggard';

export interface EntityEsgRating {
  entityId: string;
  entityName: string;
  entityType: 'subsidiary' | 'partner';
  score: number;
  grade: EntityEsgGrade;
  tier: EntityEsgTier;
  eScore: number;
  sScore: number;
  gScore: number;
  primaryDriver: string;
  badgeBgHex: string;
  badgeTextHex: string;
  badgeBorderHex: string;
  surfaceClass: string;
  textClass: string;
}

export const ESG_GRADE_ORDER: Record<EntityEsgGrade, number> = {
  AAA: 6,
  AA: 5,
  A: 4,
  BBB: 3,
  BB: 2,
  B: 1,
};

function clamp(value: number, min = 18, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function stableEntityOffset(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return (hash % 9) - 4; // -4..+4 deterministic variance
}

export function scoreToEntityEsgGrade(score: number): EntityEsgGrade {
  if (score >= 86) return 'AAA';
  if (score >= 78) return 'AA';
  if (score >= 68) return 'A';
  if (score >= 56) return 'BBB';
  if (score >= 44) return 'BB';
  return 'B';
}

export function gradeToEntityEsgTier(grade: EntityEsgGrade): EntityEsgTier {
  if (grade === 'AAA' || grade === 'AA') return 'Leader';
  if (grade === 'A') return 'Strong';
  if (grade === 'BBB') return 'Average';
  return 'Laggard';
}

function paletteForGrade(grade: EntityEsgGrade): {
  badgeBgHex: string;
  badgeTextHex: string;
  badgeBorderHex: string;
  surfaceClass: string;
  textClass: string;
} {
  if (grade === 'AAA' || grade === 'AA') {
    return {
      badgeBgHex: '#047857',
      badgeTextHex: '#FFFFFF',
      badgeBorderHex: '#10B981',
      surfaceClass: 'bg-emerald-50/90 border-emerald-300/80',
      textClass: 'text-emerald-800',
    };
  }
  if (grade === 'A') {
    return {
      badgeBgHex: '#0F766E',
      badgeTextHex: '#FFFFFF',
      badgeBorderHex: '#14B8A6',
      surfaceClass: 'bg-teal-50/90 border-teal-300/80',
      textClass: 'text-teal-800',
    };
  }
  if (grade === 'BBB') {
    return {
      badgeBgHex: '#B45309',
      badgeTextHex: '#FFFFFF',
      badgeBorderHex: '#F59E0B',
      surfaceClass: 'bg-amber-50/90 border-amber-300/80',
      textClass: 'text-amber-800',
    };
  }
  return {
    badgeBgHex: '#BE123C',
    badgeTextHex: '#FFFFFF',
    badgeBorderHex: '#F43F5E',
    surfaceClass: 'bg-rose-50/90 border-rose-300/80',
    textClass: 'text-rose-800',
  };
}

export function isEsgBadgeEligibleEntity(
  entity: Pick<CorporateEntity, 'type'>
): entity is Pick<CorporateEntity, 'type'> & { type: 'subsidiary' | 'partner' } {
  return entity.type === 'subsidiary' || entity.type === 'partner';
}

/**
 * Computes deterministic ESG sustainability ratings (AAA-B, 0-100, plus E/S/G pillar scores)
 * for every subsidiary and joint venture/partner in a corporation, anchored to the parent
 * corporation's live ESG baseline and refined by operating sector, jurisdiction, and sanctions posture.
 */
export function computeCorporationEntityEsgMap(
  corporation: Corporation
): Map<string, EntityEsgRating> {
  const parentEsg = computeEsgPerformance(corporation);
  const envBase =
    parentEsg.pillars.find((p) => p.key === 'environmental')?.score ?? parentEsg.compositeScore;
  const socBase =
    parentEsg.pillars.find((p) => p.key === 'social')?.score ?? parentEsg.compositeScore;
  const govBase =
    parentEsg.pillars.find((p) => p.key === 'governance')?.score ?? parentEsg.compositeScore;

  const map = new Map<string, EntityEsgRating>();

  for (const entity of corporation.entities) {
    if (!isEsgBadgeEligibleEntity(entity)) continue;

    const text = `${entity.name} ${entity.roleOrSector} ${entity.summary}`.toLowerCase();
    const juris = entity.jurisdiction.toLowerCase();
    const offset = stableEntityOffset(`${corporation.id}:${entity.id}`);

    let eDelta = offset;
    let sDelta = Math.round(offset * 0.6);
    let gDelta = Math.round(offset * 0.4);
    let primaryDriver = `${corporation.shortName} group ESG alignment`;

    // Positive sustainability drivers
    if (
      /renewable|solar|wind|hydro|clean|battery|ev\b|electrif|sustain|recycl|circular|zero|green|envusa|energy transition/.test(
        text
      )
    ) {
      eDelta += 13;
      sDelta += 4;
      primaryDriver = 'Clean transition & low-carbon operations';
    } else if (
      /health|vitality|medical|pharma|life sciences|biotech|diagnostics|wellness/.test(text)
    ) {
      eDelta += 5;
      sDelta += 11;
      primaryDriver = 'Healthcare access & social impact profile';
    } else if (
      /cloud|software|ai\b|digital|deepmind|waymo|autonom|fintech|payments|mobile money|momo|m-pesa|vodapay/.test(
        text
      )
    ) {
      eDelta += 4;
      sDelta += 6;
      primaryDriver = 'Low Scope-1 footprint & digital inclusion';
    } else if (
      /coal|oil|gas|petrochem|refin|liquids|fossil|thermal|mining|iron ore|platinum|rail|freight|aviation|airline|commercial aircraft/.test(
        text
      )
    ) {
      eDelta -= 15;
      primaryDriver = 'Elevated Scope 1-3 carbon intensity';
    } else if (/defense|defence|weapons|military|arms|missiles/.test(text)) {
      eDelta -= 6;
      sDelta -= 12;
      gDelta -= 4;
      primaryDriver = 'Defense sector & export-control scrutiny';
    } else if (
      /bank|insurance|asset management|capital|wealth|investment|vanguard|blackrock|state street|berkshire/.test(
        text
      )
    ) {
      eDelta += 2;
      gDelta += 5;
      primaryDriver = 'Prudential stewardship & ESG disclosure';
    } else if (/luxury|couture|fashion|watch|jewelry|maison|cosmetics|wine|spirits/.test(text)) {
      eDelta += 3;
      sDelta += 5;
      primaryDriver = 'Supply-chain traceability & artisan standards';
    } else if (/automotive|motors|vehicle|peugeot|citro|jeep|ram|fiat|opel|maserati|lexus/.test(text)) {
      eDelta -= 4;
      sDelta += 2;
      primaryDriver = 'Fleet electrification transition pacing';
    }

    // Jurisdictional ESG disclosure rigor
    if (
      /germany|france|netherlands|sweden|norway|denmark|finland|switzerland|eu\b|european|united kingdom|uk\b|japan|canada/.test(
        juris
      )
    ) {
      gDelta += 4;
      eDelta += 2;
    } else if (/south africa|johannesburg|cape town/.test(juris)) {
      sDelta += 3;
      gDelta += 3;
    } else if (/cayman|bermuda|virgin islands|jersey|guernsey|offshore|delaware/.test(juris)) {
      gDelta -= 5;
    } else if (/china|nigeria|iran|russia|mozambique/.test(juris)) {
      gDelta -= 7;
      eDelta -= 4;
    }

    // Joint-venture / partner governance nuance
    if (entity.type === 'partner') {
      if (entity.ownershipPct !== undefined && entity.ownershipPct < 35) {
        gDelta -= 2;
      }
      if (primaryDriver === `${corporation.shortName} group ESG alignment`) {
        primaryDriver = 'Joint-venture sustainability & shared governance';
      }
    }

    // Sanctions screening penalty
    const sanctions = screenEntityAgainstSanctions(entity);
    if (sanctions.hasPotentialMatch) {
      const pen = sanctions.status === 'high-confidence-match' ? 24 : 14;
      gDelta -= pen;
      sDelta -= Math.round(pen * 0.6);
      primaryDriver = `Governance review (${sanctions.authorities.join(', ')})`;
    }

    const eScore = clamp(envBase + eDelta);
    const sScore = clamp(socBase + sDelta);
    const gScore = clamp(govBase + gDelta);
    const composite = clamp(eScore * 0.4 + sScore * 0.3 + gScore * 0.3);
    const grade = scoreToEntityEsgGrade(composite);
    const tier = gradeToEntityEsgTier(grade);
    const palette = paletteForGrade(grade);

    map.set(entity.id, {
      entityId: entity.id,
      entityName: entity.name,
      entityType: entity.type,
      score: composite,
      grade,
      tier,
      eScore,
      sScore,
      gScore,
      primaryDriver,
      ...palette,
    });
  }

  return map;
}

export function summarizeEntityEsgDistribution(
  ratings: Map<string, EntityEsgRating>
): {
  totalRated: number;
  averageScore: number;
  leadersCount: number;
  laggardsCount: number;
  countsByGrade: Record<EntityEsgGrade, number>;
} {
  const countsByGrade: Record<EntityEsgGrade, number> = {
    AAA: 0,
    AA: 0,
    A: 0,
    BBB: 0,
    BB: 0,
    B: 0,
  };
  let sum = 0;
  let leadersCount = 0;
  let laggardsCount = 0;

  for (const rating of ratings.values()) {
    countsByGrade[rating.grade] += 1;
    sum += rating.score;
    if (rating.tier === 'Leader') leadersCount += 1;
    if (rating.tier === 'Laggard') laggardsCount += 1;
  }

  const totalRated = ratings.size;
  return {
    totalRated,
    averageScore: totalRated > 0 ? Math.round((sum / totalRated) * 10) / 10 : 0,
    leadersCount,
    laggardsCount,
    countsByGrade,
  };
}
