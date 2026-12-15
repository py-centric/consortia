export type SocialPlatform = 'x' | 'instagram' | 'linkedin' | 'youtube' | 'tiktok';

export interface SocialMediaHandle {
  platform: SocialPlatform;
  handle: string;
  url: string;
  verified?: boolean;
}

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, { label: string; shortLabel: string }> = {
  x: { label: 'X (Twitter)', shortLabel: 'X' },
  instagram: { label: 'Instagram', shortLabel: 'IG' },
  linkedin: { label: 'LinkedIn', shortLabel: 'in' },
  youtube: { label: 'YouTube', shortLabel: 'YT' },
  tiktok: { label: 'TikTok', shortLabel: 'TT' },
};

/**
 * Official verified corporate social media handles keyed by Consortia corporation ID.
 */
export const CORPORATION_SOCIAL_HANDLES: Record<string, SocialMediaHandle[]> = {
  alphabet: [
    { platform: 'x', handle: '@Google', url: 'https://x.com/Google', verified: true },
    { platform: 'instagram', handle: '@google', url: 'https://instagram.com/google', verified: true },
    { platform: 'linkedin', handle: 'alphabet-inc', url: 'https://www.linkedin.com/company/alphabet-inc', verified: true },
    { platform: 'youtube', handle: '@Google', url: 'https://www.youtube.com/@Google', verified: true },
  ],
  lvmh: [
    { platform: 'x', handle: '@LVMH', url: 'https://x.com/LVMH', verified: true },
    { platform: 'instagram', handle: '@lvmh', url: 'https://instagram.com/lvmh', verified: true },
    { platform: 'linkedin', handle: 'lvmh', url: 'https://www.linkedin.com/company/lvmh', verified: true },
  ],
  toyota: [
    { platform: 'x', handle: '@ToyotaMotorCorp', url: 'https://x.com/ToyotaMotorCorp', verified: true },
    { platform: 'instagram', handle: '@toyota', url: 'https://instagram.com/toyota', verified: true },
    { platform: 'linkedin', handle: 'toyota', url: 'https://www.linkedin.com/company/toyota', verified: true },
    { platform: 'youtube', handle: '@toyotaglobal', url: 'https://www.youtube.com/@toyotaglobal', verified: true },
  ],
  airbus: [
    { platform: 'x', handle: '@Airbus', url: 'https://x.com/Airbus', verified: true },
    { platform: 'instagram', handle: '@airbus', url: 'https://instagram.com/airbus', verified: true },
    { platform: 'linkedin', handle: 'airbusgroup', url: 'https://www.linkedin.com/company/airbusgroup', verified: true },
  ],
  berkshire: [
    { platform: 'linkedin', handle: 'berkshire-hathaway', url: 'https://www.linkedin.com/company/berkshire-hathaway', verified: true },
  ],
  samsung: [
    { platform: 'x', handle: '@Samsung', url: 'https://x.com/Samsung', verified: true },
    { platform: 'instagram', handle: '@samsung', url: 'https://instagram.com/samsung', verified: true },
    { platform: 'linkedin', handle: 'samsung-electronics', url: 'https://www.linkedin.com/company/samsung-electronics', verified: true },
    { platform: 'youtube', handle: '@Samsung', url: 'https://www.youtube.com/@Samsung', verified: true },
  ],
  siemens: [
    { platform: 'x', handle: '@Siemens', url: 'https://x.com/Siemens', verified: true },
    { platform: 'instagram', handle: '@siemens', url: 'https://instagram.com/siemens', verified: true },
    { platform: 'linkedin', handle: 'siemens', url: 'https://www.linkedin.com/company/siemens', verified: true },
  ],
  microsoft: [
    { platform: 'x', handle: '@Microsoft', url: 'https://x.com/Microsoft', verified: true },
    { platform: 'instagram', handle: '@microsoft', url: 'https://instagram.com/microsoft', verified: true },
    { platform: 'linkedin', handle: 'microsoft', url: 'https://www.linkedin.com/company/microsoft', verified: true },
    { platform: 'youtube', handle: '@Microsoft', url: 'https://www.youtube.com/@Microsoft', verified: true },
  ],
  amazon: [
    { platform: 'x', handle: '@amazon', url: 'https://x.com/amazon', verified: true },
    { platform: 'instagram', handle: '@amazon', url: 'https://instagram.com/amazon', verified: true },
    { platform: 'linkedin', handle: 'amazon', url: 'https://www.linkedin.com/company/amazon', verified: true },
  ],
  bmw: [
    { platform: 'x', handle: '@BMW', url: 'https://x.com/BMW', verified: true },
    { platform: 'instagram', handle: '@bmw', url: 'https://instagram.com/bmw', verified: true },
    { platform: 'linkedin', handle: 'bmw-group', url: 'https://www.linkedin.com/company/bmw-group', verified: true },
    { platform: 'youtube', handle: '@BMW', url: 'https://www.youtube.com/@BMW', verified: true },
  ],
  tesla: [
    { platform: 'x', handle: '@Tesla', url: 'https://x.com/Tesla', verified: true },
    { platform: 'instagram', handle: '@teslamotors', url: 'https://instagram.com/teslamotors', verified: true },
    { platform: 'linkedin', handle: 'tesla-motors', url: 'https://www.linkedin.com/company/tesla-motors', verified: true },
  ],
  palantir: [
    { platform: 'x', handle: '@PalantirTech', url: 'https://x.com/PalantirTech', verified: true },
    { platform: 'linkedin', handle: 'palantir-technologies', url: 'https://www.linkedin.com/company/palantir-technologies', verified: true },
    { platform: 'youtube', handle: '@palantirtech', url: 'https://www.youtube.com/@palantirtech', verified: true },
  ],
  naspers: [
    { platform: 'x', handle: '@Naspers', url: 'https://x.com/Naspers', verified: true },
    { platform: 'linkedin', handle: 'naspers-limited', url: 'https://www.linkedin.com/company/naspers-limited', verified: true },
  ],
  'mtn-group': [
    { platform: 'x', handle: '@MTNGroup', url: 'https://x.com/MTNGroup', verified: true },
    { platform: 'instagram', handle: '@mtngroup', url: 'https://instagram.com/mtngroup', verified: true },
    { platform: 'linkedin', handle: 'mtn', url: 'https://www.linkedin.com/company/mtn', verified: true },
  ],
  sasol: [
    { platform: 'x', handle: '@SasolSA', url: 'https://x.com/SasolSA', verified: true },
    { platform: 'linkedin', handle: 'sasol', url: 'https://www.linkedin.com/company/sasol', verified: true },
  ],
  'standard-bank': [
    { platform: 'x', handle: '@StandardBankZA', url: 'https://x.com/StandardBankZA', verified: true },
    { platform: 'instagram', handle: '@standardbanksa', url: 'https://instagram.com/standardbanksa', verified: true },
    { platform: 'linkedin', handle: 'standard-bank-south-africa', url: 'https://www.linkedin.com/company/standard-bank-south-africa', verified: true },
  ],
  firstrand: [
    { platform: 'x', handle: '@FirstRandGroup', url: 'https://x.com/FirstRandGroup', verified: true },
    { platform: 'linkedin', handle: 'firstrand', url: 'https://www.linkedin.com/company/firstrand', verified: true },
  ],
  vodacom: [
    { platform: 'x', handle: '@Vodacom', url: 'https://x.com/Vodacom', verified: true },
    { platform: 'instagram', handle: '@vodacom', url: 'https://instagram.com/vodacom', verified: true },
    { platform: 'linkedin', handle: 'vodacom', url: 'https://www.linkedin.com/company/vodacom', verified: true },
  ],
  shoprite: [
    { platform: 'x', handle: '@Shoprite_SA', url: 'https://x.com/Shoprite_SA', verified: true },
    { platform: 'instagram', handle: '@shopritesa', url: 'https://instagram.com/shopritesa', verified: true },
    { platform: 'linkedin', handle: 'shoprite-checkers', url: 'https://www.linkedin.com/company/shoprite-checkers', verified: true },
  ],
  capitec: [
    { platform: 'x', handle: '@CapitecBankSA', url: 'https://x.com/CapitecBankSA', verified: true },
    { platform: 'instagram', handle: '@capitecbanksa', url: 'https://instagram.com/capitecbanksa', verified: true },
    { platform: 'linkedin', handle: 'capitec-bank', url: 'https://www.linkedin.com/company/capitec-bank', verified: true },
  ],
  sanlam: [
    { platform: 'x', handle: '@sanlam', url: 'https://x.com/sanlam', verified: true },
    { platform: 'linkedin', handle: 'sanlam', url: 'https://www.linkedin.com/company/sanlam', verified: true },
  ],
  discovery: [
    { platform: 'x', handle: '@Discovery_SA', url: 'https://x.com/Discovery_SA', verified: true },
    { platform: 'instagram', handle: '@discovery_sa', url: 'https://instagram.com/discovery_sa', verified: true },
    { platform: 'linkedin', handle: 'discovery-limited', url: 'https://www.linkedin.com/company/discovery-limited', verified: true },
  ],
  bidcorp: [
    { platform: 'linkedin', handle: 'bidcorp', url: 'https://www.linkedin.com/company/bidcorp', verified: true },
  ],
};

/**
 * Official / public executive, founder, and flagship subsidiary social media handles keyed by normalized name.
 */
export const ENTITY_NAME_SOCIAL_HANDLES: Record<string, SocialMediaHandle[]> = {
  'sundar pichai': [
    { platform: 'x', handle: '@sundarpichai', url: 'https://x.com/sundarpichai', verified: true },
    { platform: 'instagram', handle: '@sundarpichai', url: 'https://instagram.com/sundarpichai', verified: true },
    { platform: 'linkedin', handle: 'sundarpichai', url: 'https://www.linkedin.com/in/sundarpichai', verified: true },
  ],
  'demis hassabis': [
    { platform: 'x', handle: '@demishassabis', url: 'https://x.com/demishassabis', verified: true },
    { platform: 'linkedin', handle: 'demishassabis', url: 'https://www.linkedin.com/in/demishassabis', verified: true },
  ],
  'neal mohan': [
    { platform: 'x', handle: '@nealmohan', url: 'https://x.com/nealmohan', verified: true },
    { platform: 'linkedin', handle: 'nealmohan', url: 'https://www.linkedin.com/in/nealmohan', verified: true },
  ],
  'elon musk': [
    { platform: 'x', handle: '@elonmusk', url: 'https://x.com/elonmusk', verified: true },
  ],
  'satya nadella': [
    { platform: 'x', handle: '@satyanadella', url: 'https://x.com/satyanadella', verified: true },
    { platform: 'linkedin', handle: 'satyanadella', url: 'https://www.linkedin.com/in/satyanadella', verified: true },
  ],
  'andy jassy': [
    { platform: 'x', handle: '@ajassy', url: 'https://x.com/ajassy', verified: true },
    { platform: 'linkedin', handle: 'andy-jassy', url: 'https://www.linkedin.com/in/andy-jassy', verified: true },
  ],
  'jeff bezos': [
    { platform: 'x', handle: '@JeffBezos', url: 'https://x.com/JeffBezos', verified: true },
    { platform: 'instagram', handle: '@jeffbezos', url: 'https://instagram.com/jeffbezos', verified: true },
  ],
  'warren buffett': [
    { platform: 'x', handle: '@WarrenBuffett', url: 'https://x.com/WarrenBuffett', verified: true },
  ],
  'bernard arnault': [
    { platform: 'linkedin', handle: 'lvmh', url: 'https://www.linkedin.com/company/lvmh', verified: true },
  ],
  'ralph mupita': [
    { platform: 'linkedin', handle: 'ralph-mupita', url: 'https://www.linkedin.com/in/ralph-mupita', verified: true },
  ],
  'waymo llc': [
    { platform: 'x', handle: '@Waymo', url: 'https://x.com/Waymo', verified: true },
    { platform: 'instagram', handle: '@waymo', url: 'https://instagram.com/waymo', verified: true },
    { platform: 'youtube', handle: '@Waymo', url: 'https://www.youtube.com/@Waymo', verified: true },
  ],
  'google llc': [
    { platform: 'x', handle: '@Google', url: 'https://x.com/Google', verified: true },
    { platform: 'instagram', handle: '@google', url: 'https://instagram.com/google', verified: true },
    { platform: 'youtube', handle: '@Google', url: 'https://www.youtube.com/@Google', verified: true },
  ],
  'youtube': [
    { platform: 'x', handle: '@YouTube', url: 'https://x.com/YouTube', verified: true },
    { platform: 'instagram', handle: '@youtube', url: 'https://instagram.com/youtube', verified: true },
  ],
  'google deepmind': [
    { platform: 'x', handle: '@GoogleDeepMind', url: 'https://x.com/GoogleDeepMind', verified: true },
    { platform: 'youtube', handle: '@google_deepmind', url: 'https://www.youtube.com/@google_deepmind', verified: true },
  ],
  'louis vuitton': [
    { platform: 'x', handle: '@LouisVuitton', url: 'https://x.com/LouisVuitton', verified: true },
    { platform: 'instagram', handle: '@louisvuitton', url: 'https://instagram.com/louisvuitton', verified: true },
  ],
  'christian dior couture': [
    { platform: 'x', handle: '@Dior', url: 'https://x.com/Dior', verified: true },
    { platform: 'instagram', handle: '@dior', url: 'https://instagram.com/dior', verified: true },
  ],
  'tiffany & co.': [
    { platform: 'x', handle: '@TiffanyAndCo', url: 'https://x.com/TiffanyAndCo', verified: true },
    { platform: 'instagram', handle: '@tiffanyandco', url: 'https://instagram.com/tiffanyandco', verified: true },
  ],
  'sephora': [
    { platform: 'x', handle: '@Sephora', url: 'https://x.com/Sephora', verified: true },
    { platform: 'instagram', handle: '@sephora', url: 'https://instagram.com/sephora', verified: true },
    { platform: 'tiktok', handle: '@sephora', url: 'https://www.tiktok.com/@sephora', verified: true },
  ],
  'lexus': [
    { platform: 'x', handle: '@Lexus', url: 'https://x.com/Lexus', verified: true },
    { platform: 'instagram', handle: '@lexususa', url: 'https://instagram.com/lexususa', verified: true },
  ],
  'amazon web services (aws)': [
    { platform: 'x', handle: '@awscloud', url: 'https://x.com/awscloud', verified: true },
    { platform: 'linkedin', handle: 'amazon-web-services', url: 'https://www.linkedin.com/company/amazon-web-services', verified: true },
  ],
  'github': [
    { platform: 'x', handle: '@github', url: 'https://x.com/github', verified: true },
    { platform: 'linkedin', handle: 'github', url: 'https://www.linkedin.com/company/github', verified: true },
  ],
};

function normalizeHandleLookup(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Resolves official verified social media handles for an executive, board member,
 * subsidiary, or parent corporation when available.
 */
export function resolveSocialHandlesForEntity(
  entityName: string,
  corporationId?: string,
  isRootEntity = false
): SocialMediaHandle[] {
  const norm = normalizeHandleLookup(entityName);
  const direct = ENTITY_NAME_SOCIAL_HANDLES[norm];
  if (direct && direct.length > 0) {
    return direct;
  }

  // Partial match for known executives / flagship brands (e.g. "Google DeepMind" or "Waymo")
  for (const [key, handles] of Object.entries(ENTITY_NAME_SOCIAL_HANDLES)) {
    if (norm.includes(key) || key.includes(norm)) {
      if (norm.length >= 5) {
        return handles;
      }
    }
  }

  if (isRootEntity && corporationId && CORPORATION_SOCIAL_HANDLES[corporationId]) {
    return CORPORATION_SOCIAL_HANDLES[corporationId];
  }

  return [];
}

export function resolveSocialHandlesForPersonName(fullName: string): SocialMediaHandle[] {
  const norm = normalizeHandleLookup(fullName);
  return ENTITY_NAME_SOCIAL_HANDLES[norm] ?? [];
}
