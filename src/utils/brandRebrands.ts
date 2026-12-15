import {
  BRAND_REBRAND_PROFILES,
  type BrandRebrandIndustry,
  type BrandRebrandMilestone,
  type BrandRebrandProfile,
} from '../data/brandRebrands';

export const CUSTOM_REBRANDS_STORAGE_KEY = 'consortia:custom-brand-rebrands:v1';

export type CustomRebrandsStore = Record<string, BrandRebrandMilestone[]>;

export function parseCustomRebrandsStore(raw: string | null): CustomRebrandsStore {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: CustomRebrandsStore = {};
    for (const [brandId, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      const valid = list.filter((item): item is BrandRebrandMilestone => {
        if (!item || typeof item !== 'object') return false;
        const m = item as Record<string, unknown>;
        return (
          typeof m.id === 'string' &&
          typeof m.year === 'number' &&
          typeof m.eraTitle === 'string' &&
          typeof m.wordmarkSample === 'string'
        );
      });
      if (valid.length > 0) {
        out[brandId] = valid;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function mergeBrandRebrandProfiles(
  customStore: CustomRebrandsStore = {}
): BrandRebrandProfile[] {
  return BRAND_REBRAND_PROFILES.map((profile) => {
    const extras = customStore[profile.id] ?? [];
    if (extras.length === 0) return profile;
    const mergedMilestones = [...profile.milestones, ...extras].sort(
      (a, b) => a.year - b.year
    );
    const latestRebrandYear = Math.max(
      profile.latestRebrandYear,
      ...mergedMilestones.map((m) => m.year)
    );
    return {
      ...profile,
      latestRebrandYear,
      milestones: mergedMilestones,
    };
  });
}

export function filterBrandRebrandProfiles(
  profiles: BrandRebrandProfile[],
  industry: 'ALL' | BrandRebrandIndustry,
  query: string
): BrandRebrandProfile[] {
  const q = query.trim().toLowerCase();
  return profiles.filter((p) => {
    if (industry !== 'ALL' && p.industry !== industry) return false;
    if (!q) return true;
    const handleText = p.socialHandles.map((s) => s.handle).join(' ');
    const milestoneText = p.milestones
      .map((m) => `${m.eraTitle} ${m.year} ${m.wordmarkSample} ${m.summary}`)
      .join(' ');
    const haystack =
      `${p.brandName} ${p.parentGroup} ${p.industry} ${p.taglineCurrent} ${handleText} ${milestoneText}`.toLowerCase();
    return haystack.includes(q);
  });
}

export function findBrandRebrandForCorporation(
  corporationId: string,
  profiles: BrandRebrandProfile[] = BRAND_REBRAND_PROFILES
): BrandRebrandProfile | null {
  return profiles.find((p) => p.linkedCorporationId === corporationId) ?? null;
}

export const BRAND_REBRAND_INDUSTRIES: Array<'ALL' | BrandRebrandIndustry> = [
  'ALL',
  'Automotive',
  'Food & Beverage',
  'Technology',
  'Luxury & Apparel',
  'Telecom & Aerospace',
];
