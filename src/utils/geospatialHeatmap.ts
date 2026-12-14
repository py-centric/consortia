import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import { classifyNodeColor } from './graphColoring.ts';

export type RiskLevelKey = 'risk-low' | 'risk-moderate' | 'risk-elevated';

export interface ResolvedCountry {
  isoNumeric: string;
  isoAlpha2: string;
  countryName: string;
  /** Mainland [longitude, latitude] hub for crisp heat-halo placement */
  coordinates: [number, number];
}

export interface HeatmapEntityRef {
  corporationId: string;
  corporationName: string;
  corporationShortName: string;
  entity: CorporateEntity;
  riskTier: RiskLevelKey;
  rationale: string;
}

export interface CountryRiskEntry {
  isoNumeric: string;
  isoAlpha2: string;
  countryName: string;
  coordinates: [number, number];
  entityCount: number;
  sharePct: number;
  /** Normalized concentration intensity in [0.25, 1.0] */
  intensity: number;
  dominantRisk: RiskLevelKey;
  riskLabel: string;
  rationale: string;
  fillHex: string;
  haloHex: string;
  strokeHex: string;
  textHex: string;
  riskBreakdown: Record<RiskLevelKey, number>;
  entities: HeatmapEntityRef[];
}

export interface GeospatialHeatmapData {
  countries: CountryRiskEntry[];
  byIsoNumeric: Map<string, CountryRiskEntry>;
  totalEntities: number;
  maxCountryCount: number;
  riskTotals: Record<RiskLevelKey, { countries: number; entities: number }>;
}

interface CountryRule extends ResolvedCountry {
  tokens: string[];
}

const COUNTRY_RULES: CountryRule[] = [
  {
    isoNumeric: '156',
    isoAlpha2: 'CN',
    countryName: 'China',
    coordinates: [116.4, 34.5],
    tokens: ['china', 'hangzhou', 'beijing', 'shanghai', 'shenzhen', 'hong kong'],
  },
  {
    isoNumeric: '410',
    isoAlpha2: 'KR',
    countryName: 'South Korea',
    coordinates: [127.5, 36.5],
    tokens: ['south korea', 'korea', 'seoul', 'suwon', 'yongin'],
  },
  {
    isoNumeric: '392',
    isoAlpha2: 'JP',
    countryName: 'Japan',
    coordinates: [138.2, 36.2],
    tokens: ['japan', 'tokyo', 'aichi', 'osaka', 'kariya', 'nagoya'],
  },
  {
    isoNumeric: '356',
    isoAlpha2: 'IN',
    countryName: 'India',
    coordinates: [78.9, 21.1],
    tokens: ['india', 'mumbai', 'bengaluru', 'delhi'],
  },
  {
    isoNumeric: '124',
    isoAlpha2: 'CA',
    countryName: 'Canada',
    coordinates: [-106.3, 56.1],
    tokens: ['canada', 'toronto', 'montreal', 'vancouver'],
  },
  {
    isoNumeric: '208',
    isoAlpha2: 'DK',
    countryName: 'Denmark',
    coordinates: [9.5, 56.2],
    tokens: ['denmark', 'copenhagen'],
  },
  {
    isoNumeric: '380',
    isoAlpha2: 'IT',
    countryName: 'Italy',
    coordinates: [12.5, 42.8],
    tokens: ['italy', 'turin', 'modena', 'milan', 'rome'],
  },
  {
    isoNumeric: '528',
    isoAlpha2: 'NL',
    countryName: 'Netherlands',
    coordinates: [5.3, 52.2],
    tokens: ['netherlands', 'amsterdam', 'hoofddorp', 'leiden', 'rotterdam'],
  },
  {
    isoNumeric: '250',
    isoAlpha2: 'FR',
    countryName: 'France',
    coordinates: [2.4, 46.6],
    tokens: [
      'france',
      'paris',
      'toulouse',
      'marignane',
      'poissy',
      'neuilly',
      'les mureaux',
      'plessis-robinson',
      'billy-berclau',
    ],
  },
  {
    isoNumeric: '276',
    isoAlpha2: 'DE',
    countryName: 'Germany',
    coordinates: [10.4, 51.1],
    tokens: ['germany', 'munich', 'frankfurt', 'erlangen', 'nuremberg', 'taufkirchen', 'berlin'],
  },
  {
    isoNumeric: '826',
    isoAlpha2: 'GB',
    countryName: 'United Kingdom',
    coordinates: [-1.8, 53.4],
    tokens: ['united kingdom', 'uk', 'london', 'england', 'scotland', 'britain'],
  },
  {
    isoNumeric: '756',
    isoAlpha2: 'CH',
    countryName: 'Switzerland',
    coordinates: [8.2, 46.8],
    tokens: ['switzerland', 'zurich', 'geneva', 'basel'],
  },
  {
    isoNumeric: '724',
    isoAlpha2: 'ES',
    countryName: 'Spain',
    coordinates: [-3.7, 40.4],
    tokens: ['spain', 'madrid', 'barcelona'],
  },
  {
    isoNumeric: '752',
    isoAlpha2: 'SE',
    countryName: 'Sweden',
    coordinates: [15.5, 62.0],
    tokens: ['sweden', 'stockholm'],
  },
  {
    isoNumeric: '578',
    isoAlpha2: 'NO',
    countryName: 'Norway',
    coordinates: [8.5, 61.5],
    tokens: ['norway', 'oslo'],
  },
  {
    isoNumeric: '372',
    isoAlpha2: 'IE',
    countryName: 'Ireland',
    coordinates: [-8.2, 53.4],
    tokens: ['ireland', 'dublin'],
  },
  {
    isoNumeric: '036',
    isoAlpha2: 'AU',
    countryName: 'Australia',
    coordinates: [133.8, -25.3],
    tokens: ['australia', 'sydney', 'melbourne'],
  },
  {
    isoNumeric: '076',
    isoAlpha2: 'BR',
    countryName: 'Brazil',
    coordinates: [-51.9, -14.2],
    tokens: ['brazil', 'sao paulo', 'rio de janeiro'],
  },
  {
    isoNumeric: '566',
    isoAlpha2: 'NG',
    countryName: 'Nigeria',
    coordinates: [8.7, 9.1],
    tokens: ['nigeria', 'lagos', 'abuja'],
  },
  {
    isoNumeric: '404',
    isoAlpha2: 'KE',
    countryName: 'Kenya',
    coordinates: [37.9, 0.2],
    tokens: ['kenya', 'nairobi'],
  },
  {
    isoNumeric: '288',
    isoAlpha2: 'GH',
    countryName: 'Ghana',
    coordinates: [-1.0, 7.9],
    tokens: ['ghana', 'accra'],
  },
  {
    isoNumeric: '508',
    isoAlpha2: 'MZ',
    countryName: 'Mozambique',
    coordinates: [35.5, -18.7],
    tokens: ['mozambique', 'maputo', 'inhambane'],
  },
  {
    isoNumeric: '818',
    isoAlpha2: 'EG',
    countryName: 'Egypt',
    coordinates: [30.8, 26.8],
    tokens: ['egypt', 'cairo'],
  },
  {
    isoNumeric: '516',
    isoAlpha2: 'NA',
    countryName: 'Namibia',
    coordinates: [18.5, -22.9],
    tokens: ['namibia', 'windhoek'],
  },
  {
    isoNumeric: '072',
    isoAlpha2: 'BW',
    countryName: 'Botswana',
    coordinates: [24.7, -22.3],
    tokens: ['botswana', 'gaborone'],
  },
  {
    isoNumeric: '710',
    isoAlpha2: 'ZA',
    countryName: 'South Africa',
    coordinates: [24.7, -29.0],
    tokens: [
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
      'sasolburg',
      'richards bay',
      'limpopo',
    ],
  },
  {
    isoNumeric: '840',
    isoAlpha2: 'US',
    countryName: 'United States',
    coordinates: [-98.5, 39.8],
    tokens: [
      'united states',
      'usa',
      'delaware',
      'california',
      'new york',
      'pennsylvania',
      'texas',
      'nebraska',
      'maryland',
      'iowa',
      'oregon',
      'connecticut',
      'michigan',
      'florida',
      'us',
    ],
  },
];

/**
 * Resolves a free-form entity jurisdiction string (including dual-domiciles like
 * "Amsterdam / Hangzhou" or "Canada / United States") to a canonical ISO country.
 */
export function resolveEntityCountry(jurisdiction: string): ResolvedCountry {
  const normalized = jurisdiction.trim().toLowerCase();

  // Check tokens using word/substring boundaries; non-US partners in dual domiciles
  // (e.g., "Canada / United States", "Amsterdam / Hangzhou") match earlier in COUNTRY_RULES.
  for (const rule of COUNTRY_RULES) {
    for (const token of rule.tokens) {
      if (token.length <= 2) {
        const regex = new RegExp(`(^|[^a-z])${token}([^a-z]|$)`, 'i');
        if (regex.test(normalized)) {
          return {
            isoNumeric: rule.isoNumeric,
            isoAlpha2: rule.isoAlpha2,
            countryName: rule.countryName,
            coordinates: rule.coordinates,
          };
        }
      } else if (normalized.includes(token)) {
        return {
          isoNumeric: rule.isoNumeric,
          isoAlpha2: rule.isoAlpha2,
          countryName: rule.countryName,
          coordinates: rule.coordinates,
        };
      }
    }
  }

  return {
    isoNumeric: '840',
    isoAlpha2: 'US',
    countryName: 'United States',
    coordinates: [-98.5, 39.8],
  };
}

export const RISK_HEAT_RAMP: Record<
  RiskLevelKey,
  {
    label: string;
    shortLabel: string;
    shades: [string, string, string, string];
    haloHex: string;
    strokeHex: string;
    textHex: string;
  }
> = {
  'risk-low': {
    label: 'Low Risk',
    shortLabel: 'Low',
    shades: ['#BBF7D0', '#86EFAC', '#4ADE80', '#16A34A'],
    haloHex: '#16A34A',
    strokeHex: '#15803D',
    textHex: '#14532D',
  },
  'risk-moderate': {
    label: 'Moderate Risk',
    shortLabel: 'Moderate',
    shades: ['#FDE68A', '#FCD34D', '#F59E0B', '#D97706'],
    haloHex: '#D97706',
    strokeHex: '#B45309',
    textHex: '#78350F',
  },
  'risk-elevated': {
    label: 'Elevated Risk',
    shortLabel: 'Elevated',
    shades: ['#FECACA', '#FCA5A5', '#EF4444', '#DC2626'],
    haloHex: '#DC2626',
    strokeHex: '#B91C1C',
    textHex: '#7F1D1D',
  },
};

function pickHeatShade(risk: RiskLevelKey, intensity: number): string {
  const shades = RISK_HEAT_RAMP[risk].shades;
  if (intensity >= 0.78) return shades[3];
  if (intensity >= 0.52) return shades[2];
  if (intensity >= 0.3) return shades[1];
  return shades[0];
}

function resolveDominantRisk(breakdown: Record<RiskLevelKey, number>): RiskLevelKey {
  const total =
    breakdown['risk-low'] + breakdown['risk-moderate'] + breakdown['risk-elevated'];
  if (total === 0) return 'risk-low';

  if (breakdown['risk-elevated'] / total >= 0.4) {
    return 'risk-elevated';
  }
  if ((breakdown['risk-moderate'] + breakdown['risk-elevated']) / total >= 0.5) {
    return 'risk-moderate';
  }
  return 'risk-low';
}

export function buildJurisdictionHeatmap(corporations: Corporation[]): GeospatialHeatmapData {
  const buckets = new Map<
    string,
    {
      resolved: ResolvedCountry;
      entities: HeatmapEntityRef[];
      riskBreakdown: Record<RiskLevelKey, number>;
      rationaleByRisk: Partial<Record<RiskLevelKey, string>>;
    }
  >();

  let totalEntities = 0;

  for (const corp of corporations) {
    for (const entity of corp.entities) {
      totalEntities += 1;
      const resolved = resolveEntityCountry(entity.jurisdiction);
      const classification = classifyNodeColor(
        entity,
        corp.edges,
        corp.rootEntityId,
        'jurisdictional-risk'
      );
      const riskTier: RiskLevelKey =
        classification.tierKey === 'risk-elevated' ||
        classification.tierKey === 'risk-moderate' ||
        classification.tierKey === 'risk-low'
          ? classification.tierKey
          : 'risk-low';

      let bucket = buckets.get(resolved.isoNumeric);
      if (!bucket) {
        bucket = {
          resolved,
          entities: [],
          riskBreakdown: { 'risk-low': 0, 'risk-moderate': 0, 'risk-elevated': 0 },
          rationaleByRisk: {},
        };
        buckets.set(resolved.isoNumeric, bucket);
      }

      bucket.entities.push({
        corporationId: corp.id,
        corporationName: corp.name,
        corporationShortName: corp.shortName,
        entity,
        riskTier,
        rationale: classification.rationale,
      });
      bucket.riskBreakdown[riskTier] += 1;
      if (!bucket.rationaleByRisk[riskTier]) {
        bucket.rationaleByRisk[riskTier] = classification.rationale;
      }
    }
  }

  let maxCountryCount = 0;
  for (const bucket of buckets.values()) {
    if (bucket.entities.length > maxCountryCount) {
      maxCountryCount = bucket.entities.length;
    }
  }

  const riskTotals: Record<RiskLevelKey, { countries: number; entities: number }> = {
    'risk-low': { countries: 0, entities: 0 },
    'risk-moderate': { countries: 0, entities: 0 },
    'risk-elevated': { countries: 0, entities: 0 },
  };

  const countries: CountryRiskEntry[] = Array.from(buckets.values())
    .map((bucket) => {
      const entityCount = bucket.entities.length;
      const sharePct = totalEntities > 0 ? Math.round((entityCount / totalEntities) * 100) : 0;
      const intensity =
        maxCountryCount > 0
          ? Math.max(0.25, Math.min(1, entityCount / maxCountryCount))
          : 0.25;
      const dominantRisk = resolveDominantRisk(bucket.riskBreakdown);
      const ramp = RISK_HEAT_RAMP[dominantRisk];

      riskTotals[dominantRisk].countries += 1;
      riskTotals[dominantRisk].entities += entityCount;

      return {
        isoNumeric: bucket.resolved.isoNumeric,
        isoAlpha2: bucket.resolved.isoAlpha2,
        countryName: bucket.resolved.countryName,
        coordinates: bucket.resolved.coordinates,
        entityCount,
        sharePct,
        intensity,
        dominantRisk,
        riskLabel: ramp.label,
        rationale:
          bucket.rationaleByRisk[dominantRisk] ??
          'Mapped corporate jurisdiction under active regulatory review.',
        fillHex: pickHeatShade(dominantRisk, intensity),
        haloHex: ramp.haloHex,
        strokeHex: ramp.strokeHex,
        textHex: ramp.textHex,
        riskBreakdown: bucket.riskBreakdown,
        entities: bucket.entities,
      };
    })
    .sort((a, b) => b.entityCount - a.entityCount || a.countryName.localeCompare(b.countryName));

  const byIsoNumeric = new Map(countries.map((c) => [c.isoNumeric, c]));

  return {
    countries,
    byIsoNumeric,
    totalEntities,
    maxCountryCount,
    riskTotals,
  };
}
