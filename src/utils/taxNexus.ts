import type { CorporateEntity, Corporation } from '../types/corporate.ts';

export type TaxTierKey = 'haven-conduit' | 'moderate-tax' | 'high-tax';

export type TaxSubBandKey =
  | 'offshore-haven'
  | 'conduit-hub'
  | 'moderate-cit'
  | 'high-cit'
  | 'peak-cit';

export interface TaxJurisdictionRule {
  key: string;
  isoNumeric: string;
  isoAlpha2: string;
  jurisdictionName: string;
  countryName: string;
  coordinates: [number, number];
  statutoryRatePct: number;
  subBand: TaxSubBandKey;
  tier: TaxTierKey;
  /** 0 = pure zero-tax haven, 100 = peak statutory tax jurisdiction */
  intensityScore: number;
  regimeNote: string;
  isOffshorePin?: boolean;
  tokens: string[];
}

export interface TaxEntityRecord {
  corporationId: string;
  corporationName: string;
  corporationShortName: string;
  entity: CorporateEntity;
  jurisdictionKey: string;
  statutoryRatePct: number;
  tier: TaxTierKey;
  subBand: TaxSubBandKey;
}

export interface TaxJurisdictionBucket {
  key: string;
  isoNumeric: string;
  isoAlpha2: string;
  jurisdictionName: string;
  countryName: string;
  coordinates: [number, number];
  statutoryRatePct: number;
  subBand: TaxSubBandKey;
  tier: TaxTierKey;
  tierLabel: string;
  intensityScore: number;
  regimeNote: string;
  isOffshorePin: boolean;
  entityCount: number;
  sharePct: number;
  fillHex: string;
  strokeHex: string;
  haloHex: string;
  entities: TaxEntityRecord[];
}

export interface TaxNexusSummary {
  totalEntities: number;
  jurisdictionCount: number;
  havenConduitCount: number;
  havenConduitSharePct: number;
  moderateTaxCount: number;
  highTaxCount: number;
  highTaxSharePct: number;
  weightedAvgStatutoryRatePct: number;
  pillarTwoFlaggedCount: number;
  nexusPosture: 'Conduit-Heavy' | 'Balanced Footprint' | 'High-Tax Anchored';
  buckets: TaxJurisdictionBucket[];
  byIsoNumeric: Map<string, TaxJurisdictionBucket>;
  byKey: Map<string, TaxJurisdictionBucket>;
  tierTotals: Record<TaxTierKey, { jurisdictions: number; entities: number }>;
}

export const TAX_BAND_STYLE: Record<
  TaxSubBandKey,
  {
    label: string;
    shortLabel: string;
    fillHex: string;
    strokeHex: string;
    haloHex: string;
  }
> = {
  'offshore-haven': {
    label: 'Tax Haven (0-10%)',
    shortLabel: 'Tax Haven',
    fillHex: '#FDA4AF',
    strokeHex: '#BE123C',
    haloHex: '#E11D48',
  },
  'conduit-hub': {
    label: 'Conduit / Low-Tax Hub',
    shortLabel: 'Conduit Hub',
    fillHex: '#FDE68A',
    strokeHex: '#B45309',
    haloHex: '#D97706',
  },
  'moderate-cit': {
    label: 'Moderate CIT (20-25.5%)',
    shortLabel: 'Moderate CIT',
    fillHex: '#BAE6FD',
    strokeHex: '#0369A1',
    haloHex: '#0284C7',
  },
  'high-cit': {
    label: 'High-Tax (25.6-29.5%)',
    shortLabel: 'High-Tax',
    fillHex: '#99F6E4',
    strokeHex: '#0F766E',
    haloHex: '#0D9488',
  },
  'peak-cit': {
    label: 'Peak CIT (29.6%+)',
    shortLabel: 'Peak Tax',
    fillHex: '#BFDBFE',
    strokeHex: '#1E3A8A',
    haloHex: '#1D4ED8',
  },
};

export const TAX_TIER_META: Record<TaxTierKey, { label: string; shortLabel: string; colorHex: string }> = {
  'haven-conduit': {
    label: 'Tax Havens & Conduits',
    shortLabel: 'Haven / Conduit',
    colorHex: '#D97706',
  },
  'moderate-tax': {
    label: 'Moderate Tax (20-25.5%)',
    shortLabel: 'Moderate',
    colorHex: '#0284C7',
  },
  'high-tax': {
    label: 'High-Tax Jurisdictions (25.6%+)',
    shortLabel: 'High-Tax',
    colorHex: '#0F766E',
  },
};

const TAX_JURISDICTION_RULES: TaxJurisdictionRule[] = [
  // Pure Tax Havens & Zero-CIT Offshore Jurisdictions
  {
    key: 'cayman',
    isoNumeric: '136',
    isoAlpha2: 'KY',
    jurisdictionName: 'Cayman Islands',
    countryName: 'Cayman Islands',
    coordinates: [-81.25, 19.31],
    statutoryRatePct: 0.0,
    subBand: 'offshore-haven',
    tier: 'haven-conduit',
    intensityScore: 4,
    regimeNote: 'Zero corporate income tax; common offshore holding & fund SPV domicile.',
    isOffshorePin: true,
    tokens: ['cayman', 'grand cayman'],
  },
  {
    key: 'bermuda',
    isoNumeric: '060',
    isoAlpha2: 'BM',
    jurisdictionName: 'Bermuda',
    countryName: 'Bermuda',
    coordinates: [-64.75, 32.3],
    statutoryRatePct: 0.0,
    subBand: 'offshore-haven',
    tier: 'haven-conduit',
    intensityScore: 6,
    regimeNote: '0% baseline corporate rate prior to Pillar Two 15% MNE transition rules.',
    isOffshorePin: true,
    tokens: ['bermuda', 'hamilton'],
  },
  {
    key: 'bvi',
    isoNumeric: '092',
    isoAlpha2: 'VG',
    jurisdictionName: 'British Virgin Islands',
    countryName: 'British Virgin Islands',
    coordinates: [-64.64, 18.42],
    statutoryRatePct: 0.0,
    subBand: 'offshore-haven',
    tier: 'haven-conduit',
    intensityScore: 5,
    regimeNote: 'Zero corporate income tax holding vehicle jurisdiction.',
    isOffshorePin: true,
    tokens: ['british virgin islands', 'bvi', 'tortola'],
  },
  {
    key: 'jersey',
    isoNumeric: '832',
    isoAlpha2: 'JE',
    jurisdictionName: 'Jersey / Channel Islands',
    countryName: 'Jersey',
    coordinates: [-2.13, 49.21],
    statutoryRatePct: 0.0,
    subBand: 'offshore-haven',
    tier: 'haven-conduit',
    intensityScore: 8,
    regimeNote: '0% standard corporate rate outside regulated financial services.',
    isOffshorePin: true,
    tokens: ['jersey', 'guernsey', 'channel islands'],
  },
  {
    key: 'bahamas',
    isoNumeric: '044',
    isoAlpha2: 'BS',
    jurisdictionName: 'The Bahamas',
    countryName: 'Bahamas',
    coordinates: [-77.35, 25.03],
    statutoryRatePct: 0.0,
    subBand: 'offshore-haven',
    tier: 'haven-conduit',
    intensityScore: 5,
    regimeNote: 'No corporate income or capital gains tax regime.',
    isOffshorePin: true,
    tokens: ['bahamas', 'nassau'],
  },
  // Treaty, IP & Holding Conduit Hubs (Below 18% or Ring-Fenced Conduit Status)
  {
    key: 'ireland',
    isoNumeric: '372',
    isoAlpha2: 'IE',
    jurisdictionName: 'Ireland',
    countryName: 'Ireland',
    coordinates: [-8.2, 53.4],
    statutoryRatePct: 12.5,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 22,
    regimeNote: '12.5% trading rate & European IP headquarters hub (15% Pillar Two floor for large MNEs).',
    tokens: ['ireland', 'dublin', 'cork'],
  },
  {
    key: 'switzerland',
    isoNumeric: '756',
    isoAlpha2: 'CH',
    jurisdictionName: 'Switzerland',
    countryName: 'Switzerland',
    coordinates: [8.2, 46.8],
    statutoryRatePct: 14.9,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 26,
    regimeNote: 'Cantonal low-tax IP & commodity-trading hub (~12-15% effective CIT).',
    tokens: ['switzerland', 'zurich', 'geneva', 'zug', 'basel'],
  },
  {
    key: 'mauritius',
    isoNumeric: '480',
    isoAlpha2: 'MU',
    jurisdictionName: 'Mauritius',
    countryName: 'Mauritius',
    coordinates: [57.55, -20.28],
    statutoryRatePct: 15.0,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 25,
    regimeNote: 'Pan-African & Indian treaty-network holding hub with partial exemption rules.',
    isOffshorePin: true,
    tokens: ['mauritius', 'port louis', 'ebene'],
  },
  {
    key: 'hong-kong',
    isoNumeric: '344',
    isoAlpha2: 'HK',
    jurisdictionName: 'Hong Kong SAR',
    countryName: 'Hong Kong',
    coordinates: [114.17, 22.32],
    statutoryRatePct: 16.5,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 29,
    regimeNote: '16.5% territorial profits tax exempting qualifying offshore-sourced dividends.',
    isOffshorePin: true,
    tokens: ['hong kong'],
  },
  {
    key: 'singapore',
    isoNumeric: '702',
    isoAlpha2: 'SG',
    jurisdictionName: 'Singapore',
    countryName: 'Singapore',
    coordinates: [103.82, 1.35],
    statutoryRatePct: 17.0,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 30,
    regimeNote: '17% headline CIT with territorial exemptions and regional treasury incentives.',
    isOffshorePin: true,
    tokens: ['singapore'],
  },
  {
    key: 'luxembourg',
    isoNumeric: '442',
    isoAlpha2: 'LU',
    jurisdictionName: 'Luxembourg',
    countryName: 'Luxembourg',
    coordinates: [6.13, 49.61],
    statutoryRatePct: 17.0,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 28,
    regimeNote: 'EU intra-group financing and SOPARFI participation-exemption holding hub.',
    isOffshorePin: true,
    tokens: ['luxembourg'],
  },
  {
    key: 'netherlands',
    isoNumeric: '528',
    isoAlpha2: 'NL',
    jurisdictionName: 'Netherlands (Holding Conduit)',
    countryName: 'Netherlands',
    coordinates: [5.3, 52.2],
    statutoryRatePct: 18.2,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 32,
    regimeNote: '25.8% headline CIT offset by broad participation exemption & innovation-box treaty network (~18% ETR).',
    tokens: ['netherlands', 'amsterdam', 'hoofddorp', 'leiden', 'rotterdam'],
  },
  {
    key: 'us-delaware',
    isoNumeric: '840',
    isoAlpha2: 'US',
    jurisdictionName: 'U.S. Delaware Holding Nexus',
    countryName: 'United States',
    coordinates: [-75.53, 39.16],
    statutoryRatePct: 19.0,
    subBand: 'conduit-hub',
    tier: 'haven-conduit',
    intensityScore: 34,
    regimeNote: 'Domestic pass-through & intangible holding nexus (0% Delaware state CIT on non-DE IP royalties; 21% federal baseline).',
    tokens: ['delaware'],
  },
  // Moderate Statutory CIT (20% - 25.5%)
  {
    key: 'denmark',
    isoNumeric: '208',
    isoAlpha2: 'DK',
    jurisdictionName: 'Denmark',
    countryName: 'Denmark',
    coordinates: [9.5, 56.2],
    statutoryRatePct: 22.0,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 52,
    regimeNote: '22% Nordic statutory corporate income tax rate.',
    tokens: ['denmark', 'copenhagen'],
  },
  {
    key: 'botswana',
    isoNumeric: '072',
    isoAlpha2: 'BW',
    jurisdictionName: 'Botswana',
    countryName: 'Botswana',
    coordinates: [24.7, -22.3],
    statutoryRatePct: 22.0,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 53,
    regimeNote: '22% standard statutory CIT (IFSC financial incentives available).',
    tokens: ['botswana', 'gaborone'],
  },
  {
    key: 'united-kingdom',
    isoNumeric: '826',
    isoAlpha2: 'GB',
    jurisdictionName: 'United Kingdom',
    countryName: 'United Kingdom',
    coordinates: [-1.8, 53.4],
    statutoryRatePct: 25.0,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 60,
    regimeNote: '25% main corporation tax rate following 2023 statutory increase.',
    tokens: ['united kingdom', 'uk', 'london', 'england', 'scotland', 'britain'],
  },
  {
    key: 'china',
    isoNumeric: '156',
    isoAlpha2: 'CN',
    jurisdictionName: 'China',
    countryName: 'China',
    coordinates: [116.4, 34.5],
    statutoryRatePct: 25.0,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 61,
    regimeNote: '25% standard enterprise income tax (15% for qualifying high-tech hubs).',
    tokens: ['china', 'hangzhou', 'beijing', 'shanghai', 'shenzhen'],
  },
  {
    key: 'spain',
    isoNumeric: '724',
    isoAlpha2: 'ES',
    jurisdictionName: 'Spain',
    countryName: 'Spain',
    coordinates: [-3.7, 40.4],
    statutoryRatePct: 25.0,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 61,
    regimeNote: '25% general corporate tax rate under EU Anti-Tax Avoidance Directive.',
    tokens: ['spain', 'madrid', 'barcelona'],
  },
  {
    key: 'india',
    isoNumeric: '356',
    isoAlpha2: 'IN',
    jurisdictionName: 'India',
    countryName: 'India',
    coordinates: [78.9, 21.1],
    statutoryRatePct: 25.2,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 62,
    regimeNote: '25.17% effective corporate tax rate including surcharge and health cess.',
    tokens: ['india', 'mumbai', 'bengaluru', 'delhi'],
  },
  // High-Tax Jurisdictions (25.6% - 29.5%)
  {
    key: 'france',
    isoNumeric: '250',
    isoAlpha2: 'FR',
    jurisdictionName: 'France',
    countryName: 'France',
    coordinates: [2.4, 46.6],
    statutoryRatePct: 25.8,
    subBand: 'high-cit',
    tier: 'high-tax',
    intensityScore: 73,
    regimeNote: '25.83% effective CIT (25% standard + 3.3% social contribution).',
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
    key: 'south-korea',
    isoNumeric: '410',
    isoAlpha2: 'KR',
    jurisdictionName: 'South Korea',
    countryName: 'South Korea',
    coordinates: [127.5, 36.5],
    statutoryRatePct: 26.4,
    subBand: 'high-cit',
    tier: 'high-tax',
    intensityScore: 76,
    regimeNote: '26.4% top combined statutory CIT (24% national + 10% local income surtax).',
    tokens: ['south korea', 'korea', 'seoul', 'suwon', 'yongin'],
  },
  {
    key: 'canada',
    isoNumeric: '124',
    isoAlpha2: 'CA',
    jurisdictionName: 'Canada',
    countryName: 'Canada',
    coordinates: [-106.3, 56.1],
    statutoryRatePct: 26.5,
    subBand: 'high-cit',
    tier: 'high-tax',
    intensityScore: 76,
    regimeNote: '26.5% combined federal and provincial statutory corporate tax rate.',
    tokens: ['canada', 'toronto', 'montreal', 'vancouver'],
  },
  {
    key: 'south-africa',
    isoNumeric: '710',
    isoAlpha2: 'ZA',
    jurisdictionName: 'South Africa',
    countryName: 'South Africa',
    coordinates: [24.7, -29.0],
    statutoryRatePct: 27.0,
    subBand: 'high-cit',
    tier: 'high-tax',
    intensityScore: 79,
    regimeNote: '27% statutory CIT plus strict SARS transfer-pricing & CFC anti-avoidance rules.',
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
    key: 'italy',
    isoNumeric: '380',
    isoAlpha2: 'IT',
    jurisdictionName: 'Italy',
    countryName: 'Italy',
    coordinates: [12.5, 42.8],
    statutoryRatePct: 27.9,
    subBand: 'high-cit',
    tier: 'high-tax',
    intensityScore: 82,
    regimeNote: '27.9% combined IRES (24%) + IRAP regional production tax (3.9%).',
    tokens: ['italy', 'turin', 'modena', 'milan', 'rome'],
  },
  {
    key: 'us-california',
    isoNumeric: '840',
    isoAlpha2: 'US',
    jurisdictionName: 'United States (CA / NY High-Tax)',
    countryName: 'United States',
    coordinates: [-119.4, 36.7],
    statutoryRatePct: 29.8,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 89,
    regimeNote: '21% U.S. federal + 8.84% California / ~8.8% NY state combined corporate rate.',
    tokens: ['california', 'new york', 'connecticut', 'michigan', 'pennsylvania', 'oregon'],
  },
  {
    key: 'united-states',
    isoNumeric: '840',
    isoAlpha2: 'US',
    jurisdictionName: 'United States (Federal / Operating)',
    countryName: 'United States',
    coordinates: [-98.5, 39.8],
    statutoryRatePct: 25.8,
    subBand: 'high-cit',
    tier: 'high-tax',
    intensityScore: 74,
    regimeNote: '25.8% OECD-standard combined federal & state corporate income tax baseline.',
    tokens: ['united states', 'usa', 'maryland', 'texas', 'iowa', 'nebraska', 'florida', 'us'],
  },
  // Peak CIT Jurisdictions (29.6%+)
  {
    key: 'germany',
    isoNumeric: '276',
    isoAlpha2: 'DE',
    jurisdictionName: 'Germany',
    countryName: 'Germany',
    coordinates: [10.4, 51.1],
    statutoryRatePct: 29.9,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 90,
    regimeNote: '29.9% combined KSt, solidarity surcharge, and municipal trade tax (Gewerbesteuer).',
    tokens: ['germany', 'munich', 'frankfurt', 'erlangen', 'nuremberg', 'taufkirchen', 'berlin'],
  },
  {
    key: 'nigeria',
    isoNumeric: '566',
    isoAlpha2: 'NG',
    jurisdictionName: 'Nigeria',
    countryName: 'Nigeria',
    coordinates: [8.7, 9.1],
    statutoryRatePct: 30.0,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 91,
    regimeNote: '30% corporate income tax plus tertiary education & digital/telecom levies.',
    tokens: ['nigeria', 'lagos', 'abuja'],
  },
  {
    key: 'kenya',
    isoNumeric: '404',
    isoAlpha2: 'KE',
    jurisdictionName: 'Kenya',
    countryName: 'Kenya',
    coordinates: [37.9, 0.2],
    statutoryRatePct: 30.0,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 91,
    regimeNote: '30% resident corporate tax rate with active East African digital & excise taxes.',
    tokens: ['kenya', 'nairobi'],
  },
  {
    key: 'australia',
    isoNumeric: '036',
    isoAlpha2: 'AU',
    jurisdictionName: 'Australia',
    countryName: 'Australia',
    coordinates: [133.8, -25.3],
    statutoryRatePct: 30.0,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 91,
    regimeNote: '30% large-corporate tax rate with strict multinational thin-cap rules.',
    tokens: ['australia', 'sydney', 'melbourne'],
  },
  {
    key: 'japan',
    isoNumeric: '392',
    isoAlpha2: 'JP',
    jurisdictionName: 'Japan',
    countryName: 'Japan',
    coordinates: [138.2, 36.2],
    statutoryRatePct: 30.6,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 93,
    regimeNote: '30.62% combined national and local enterprise corporate tax rate.',
    tokens: ['japan', 'tokyo', 'aichi', 'osaka', 'kariya', 'nagoya'],
  },
  {
    key: 'egypt',
    isoNumeric: '818',
    isoAlpha2: 'EG',
    jurisdictionName: 'Egypt',
    countryName: 'Egypt',
    coordinates: [30.8, 26.8],
    statutoryRatePct: 22.5,
    subBand: 'moderate-cit',
    tier: 'moderate-tax',
    intensityScore: 54,
    regimeNote: '22.5% standard Egyptian corporate income tax rate.',
    tokens: ['egypt', 'cairo'],
  },
  {
    key: 'mozambique',
    isoNumeric: '508',
    isoAlpha2: 'MZ',
    jurisdictionName: 'Mozambique',
    countryName: 'Mozambique',
    coordinates: [35.5, -18.7],
    statutoryRatePct: 32.0,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 95,
    regimeNote: '32% headline IRPC rate plus upstream petroleum/gas production royalties.',
    tokens: ['mozambique', 'maputo', 'inhambane'],
  },
  {
    key: 'namibia',
    isoNumeric: '516',
    isoAlpha2: 'NA',
    jurisdictionName: 'Namibia',
    countryName: 'Namibia',
    coordinates: [18.5, -22.9],
    statutoryRatePct: 32.0,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 95,
    regimeNote: '32% non-mining corporate rate (higher 37.5%-55% for mining & diamonds).',
    tokens: ['namibia', 'windhoek'],
  },
  {
    key: 'brazil',
    isoNumeric: '076',
    isoAlpha2: 'BR',
    jurisdictionName: 'Brazil',
    countryName: 'Brazil',
    coordinates: [-51.9, -14.2],
    statutoryRatePct: 34.0,
    subBand: 'peak-cit',
    tier: 'high-tax',
    intensityScore: 98,
    regimeNote: '34% combined IRPJ (25%) and CSLL (9%) statutory corporate rate.',
    tokens: ['brazil', 'sao paulo', 'rio de janeiro'],
  },
];

export function resolveTaxJurisdiction(jurisdiction: string): TaxJurisdictionRule {
  const normalized = jurisdiction.trim().toLowerCase();

  for (const rule of TAX_JURISDICTION_RULES) {
    for (const token of rule.tokens) {
      if (token.length <= 3) {
        const regex = new RegExp(`(^|[^a-z])${token}([^a-z]|$)`, 'i');
        if (regex.test(normalized)) {
          return rule;
        }
      } else if (normalized.includes(token)) {
        return rule;
      }
    }
  }

  return TAX_JURISDICTION_RULES.find((r) => r.key === 'united-states')!;
}

export function computeTaxNexus(
  corporations: Corporation[],
  includeLeadershipAndPartners = false
): TaxNexusSummary {
  const bucketMap = new Map<
    string,
    {
      rule: TaxJurisdictionRule;
      entities: TaxEntityRecord[];
    }
  >();

  let totalEntities = 0;
  let rateSum = 0;
  let havenConduitCount = 0;
  let moderateTaxCount = 0;
  let highTaxCount = 0;
  let pillarTwoFlaggedCount = 0;

  for (const corp of corporations) {
    for (const entity of corp.entities) {
      const isCorporateUnit = entity.type === 'parent' || entity.type === 'subsidiary';
      if (!includeLeadershipAndPartners && !isCorporateUnit) {
        continue;
      }

      totalEntities += 1;
      const rule = resolveTaxJurisdiction(entity.jurisdiction);
      rateSum += rule.statutoryRatePct;

      if (rule.tier === 'haven-conduit') havenConduitCount += 1;
      else if (rule.tier === 'moderate-tax') moderateTaxCount += 1;
      else highTaxCount += 1;

      if (rule.statutoryRatePct < 15.0) {
        pillarTwoFlaggedCount += 1;
      }

      let bucket = bucketMap.get(rule.key);
      if (!bucket) {
        bucket = { rule, entities: [] };
        bucketMap.set(rule.key, bucket);
      }

      bucket.entities.push({
        corporationId: corp.id,
        corporationName: corp.name,
        corporationShortName: corp.shortName,
        entity,
        jurisdictionKey: rule.key,
        statutoryRatePct: rule.statutoryRatePct,
        tier: rule.tier,
        subBand: rule.subBand,
      });
    }
  }

  const tierTotals: Record<TaxTierKey, { jurisdictions: number; entities: number }> = {
    'haven-conduit': { jurisdictions: 0, entities: 0 },
    'moderate-tax': { jurisdictions: 0, entities: 0 },
    'high-tax': { jurisdictions: 0, entities: 0 },
  };

  const buckets: TaxJurisdictionBucket[] = Array.from(bucketMap.values())
    .map(({ rule, entities }) => {
      const style = TAX_BAND_STYLE[rule.subBand];
      const count = entities.length;
      const sharePct = totalEntities > 0 ? Math.round((count / totalEntities) * 100) : 0;

      tierTotals[rule.tier].jurisdictions += 1;
      tierTotals[rule.tier].entities += count;

      return {
        key: rule.key,
        isoNumeric: rule.isoNumeric,
        isoAlpha2: rule.isoAlpha2,
        jurisdictionName: rule.jurisdictionName,
        countryName: rule.countryName,
        coordinates: rule.coordinates,
        statutoryRatePct: rule.statutoryRatePct,
        subBand: rule.subBand,
        tier: rule.tier,
        tierLabel: TAX_TIER_META[rule.tier].shortLabel,
        intensityScore: rule.intensityScore,
        regimeNote: rule.regimeNote,
        isOffshorePin: Boolean(rule.isOffshorePin),
        entityCount: count,
        sharePct,
        fillHex: style.fillHex,
        strokeHex: style.strokeHex,
        haloHex: style.haloHex,
        entities,
      };
    })
    .sort((a, b) => b.entityCount - a.entityCount || a.statutoryRatePct - b.statutoryRatePct);

  // For ISO country polygon coloring, prioritize the bucket with the largest entity count (or lowest rate tie-breaker)
  const byIsoNumeric = new Map<string, TaxJurisdictionBucket>();
  for (const b of buckets) {
    const existing = byIsoNumeric.get(b.isoNumeric);
    if (!existing || b.entityCount > existing.entityCount) {
      byIsoNumeric.set(b.isoNumeric, b);
    }
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]));
  const weightedAvgStatutoryRatePct =
    totalEntities > 0 ? Math.round((rateSum / totalEntities) * 10) / 10 : 0;
  const havenConduitSharePct =
    totalEntities > 0 ? Math.round((havenConduitCount / totalEntities) * 100) : 0;
  const highTaxSharePct =
    totalEntities > 0 ? Math.round((highTaxCount / totalEntities) * 100) : 0;

  const nexusPosture: TaxNexusSummary['nexusPosture'] =
    havenConduitSharePct >= 40
      ? 'Conduit-Heavy'
      : highTaxSharePct >= 60
        ? 'High-Tax Anchored'
        : 'Balanced Footprint';

  return {
    totalEntities,
    jurisdictionCount: buckets.length,
    havenConduitCount,
    havenConduitSharePct,
    moderateTaxCount,
    highTaxCount,
    highTaxSharePct,
    weightedAvgStatutoryRatePct,
    pillarTwoFlaggedCount,
    nexusPosture,
    buckets,
    byIsoNumeric,
    byKey,
    tierTotals,
  };
}
