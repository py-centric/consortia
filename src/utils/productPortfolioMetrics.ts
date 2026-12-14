import type { CorporationProducts, ProductDivision, ProductOffering } from '../data/products.ts';
import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import {
  CENTS_PER_BILLION,
  CENTS_PER_MILLION,
  centsRatio,
  centsRatioPct,
  divRoundHalfUp,
  parseMoneyStringToUsdCents,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';

export type ProductMacroCategory = 'Software' | 'Hardware' | 'Services';

export type TreemapMetricMode = 'revenue' | 'market-share';

export interface ProductTreemapItem {
  id: string;
  name: string;
  shortName: string;
  divisionId: string;
  divisionName: string;
  subsidiaryEntityId: string;
  subsidiaryName: string;
  macroCategory: ProductMacroCategory;
  categoryLabel: string;
  scaleMetric: string;
  summary: string;
  launched?: number;
  revenueCents: bigint;
  revenueSharePct: number;
  marketShareContributionPct: number;
  segmentMarketSharePct: number;
  /** Active chart weight for Recharts Treemap `dataKey="value"` */
  value: number;
  fill: string;
  [key: string]: unknown;
}

export interface ProductTreemapSummary {
  corporationId: string;
  metricMode: TreemapMetricMode;
  totalTrackedRevenueCents: bigint;
  corporateMarketSharePct: number;
  items: ProductTreemapItem[];
  categoryTotals: Array<{
    category: ProductMacroCategory;
    count: number;
    revenueSharePct: number;
    marketShareContributionPct: number;
    color: string;
  }>;
}

export interface EntityOfferingDivisionGroup {
  divisionId: string;
  divisionName: string;
  subsidiaryEntityId: string;
  subsidiaryName: string;
  segmentRevenue?: string;
  offerings: Array<{
    offering: ProductOffering;
    macroCategory: ProductMacroCategory;
    revenueSharePct: number;
    revenueCents: bigint;
  }>;
}

export interface EntityOfferingsMacroGroup {
  category: ProductMacroCategory;
  offeringCount: number;
  totalRevenueSharePct: number;
  divisions: EntityOfferingDivisionGroup[];
}

export interface EntityOfferingsTreeResult {
  scopeLabel: string;
  totalOfferings: number;
  categories: EntityOfferingsMacroGroup[];
}

const MACRO_CATEGORY_COLORS: Record<ProductMacroCategory, string> = {
  Software: '#4F46E5',
  Hardware: '#0284C7',
  Services: '#0D9488',
};

const DIVISION_PALETTES: Record<ProductMacroCategory, string[]> = {
  Software: ['#4338CA', '#4F46E5', '#6366F1', '#7C3AED'],
  Hardware: ['#0369A1', '#0284C7', '#0EA5E9', '#2563EB'],
  Services: ['#0F766E', '#0D9488', '#14B8A6', '#059669'],
};

/**
 * Parses monetary figures like "$206.4B", "€63.5B", "¥41.2T", "₩111.1T", "$790M", "R140B"
 * into normalized USD minor-unit cents (`bigint`) per [INV-ZAR-CENTS].
 */
export function parseRevenueToUsdCents(raw?: string): bigint | null {
  const cents = parseMoneyStringToUsdCents(raw);
  return cents > 0n ? cents : null;
}

export function classifyOfferingMacroCategory(offering: ProductOffering): ProductMacroCategory {
  const cat = offering.category.toLowerCase();
  const name = offering.name.toLowerCase();
  const combined = `${cat} ${name} ${offering.summary.toLowerCase()}`;

  if (
    /\b(hardware|device|devices|smartphone|phone|pixel|tensor|console|playstation 5|handset|silicon|semiconductor|dram|hbm|oled|display|sensor|cmos|wearable|watch|lidar|suv|pickup|truck|vehicle|vehicles|airliner|widebody|rocket|launch system|mri|ct scanner|plc|ore|platinum|palladium|diamond|equipment)\b/i.test(
      `${cat} ${name}`
    ) ||
    cat.includes('hardware') ||
    cat.includes('automotive') ||
    cat.includes('suv') ||
    cat.includes('airliner') ||
    cat.includes('semiconductor') ||
    cat.includes('display') ||
    cat.includes('minerals') ||
    cat.includes('diagnostic imaging')
  ) {
    if (
      /\b(os|operating system|architecture|ip|software|xcelerator|plm)\b/i.test(`${cat} ${name}`) &&
      !cat.includes('hardware') &&
      !name.includes('pixel') &&
      !name.includes('io ai companion') &&
      !name.includes('study watch')
    ) {
      return 'Software';
    }
    return 'Hardware';
  }

  if (
    /\b(software|os|browser|operating system|cloud infrastructure|ai platform|foundation model|multimodal ai|ai assistant|developer ai|generative video|generative media|computational biology|retrieval|vector|search|productivity suite|platform|app|super-app|digital banking|fintech|wallet|xcelerator|plm|arene)\b/i.test(
      `${cat} ${name}`
    ) ||
    combined.includes('operating system') ||
    combined.includes('foundation model')
  ) {
    if (
      cat.includes('advertising') ||
      cat.includes('streaming') ||
      cat.includes('pay-tv') ||
      cat.includes('subscription media') ||
      cat.includes('ride-hailing') ||
      cat.includes('autonomous mobility') ||
      cat.includes('insurance') ||
      cat.includes('banking') ||
      cat.includes('asset finance') ||
      cat.includes('asset management')
    ) {
      return 'Services';
    }
    return 'Software';
  }

  return 'Services';
}

const OFFERING_WEIGHT_OVERRIDES: Record<string, number> = {
  'prod-gads': 0.72,
  'prod-gsearch': 0.21,
  'prod-gmaps': 0.07,
  'prod-gcp': 0.54,
  'prod-workspace': 0.28,
  'prod-vertex': 0.18,
  'prod-android': 0.58,
  'prod-pixel': 0.27,
  'prod-chrome': 0.15,
  'prod-yt-core': 0.64,
  'prod-yt-tv': 0.19,
  'prod-yt-music': 0.17,
  'prod-gemini': 0.62,
  'prod-veo': 0.24,
  'prod-alphafold': 0.14,
  'prod-waymo-one': 0.68,
  'prod-waymo-driver': 0.32,
  'prod-verily-viewpoint': 0.72,
  'prod-verily-watch': 0.28,
  'prod-chatgpt': 0.84,
  'prod-sora': 0.16,
  'prod-openai-api': 0.56,
  'prod-gpt4o': 0.44,
  'prod-io-hardware': 1.0,
  'prod-rockset-rag': 1.0,
};

function getOfferingIntraDivisionWeights(offerings: ProductOffering[]): number[] {
  if (offerings.length === 0) return [];
  const raw = offerings.map((o, idx) => {
    if (OFFERING_WEIGHT_OVERRIDES[o.id] !== undefined) {
      return OFFERING_WEIGHT_OVERRIDES[o.id];
    }
    return Math.max(0.22, 1 - idx * 0.26);
  });
  const sum = raw.reduce((acc, w) => acc + w, 0) || 1;
  return raw.map((w) => w / sum);
}

function getDivisionRevenueCents(
  division: ProductDivision,
  corporation: Corporation,
  totalDivisions: number
): bigint {
  const parsedSeg = parseRevenueToUsdCents(division.segmentRevenue);
  if (parsedSeg !== null && parsedSeg > 0n) {
    return parsedSeg;
  }

  const subEntity = corporation.entities.find((e) => e.id === division.subsidiaryEntityId);
  const parsedEntity = parseRevenueToUsdCents(subEntity?.revenue);
  if (parsedEntity !== null && parsedEntity > 0n) {
    return parsedEntity;
  }

  const corpRevCents =
    parseRevenueToUsdCents(corporation.annualRevenue) ?? 20n * CENTS_PER_BILLION;
  const denomScaled = BigInt(Math.max(10, Math.round(totalDivisions * 2.4 * 10)));
  return divRoundHalfUp(corpRevCents * 10n, denomScaled);
}

function shortenOfferingName(name: string): string {
  const withoutParens = name.replace(/\s*\([^)]*\)/g, '').trim();
  if (withoutParens.length <= 28) return withoutParens;
  return `${withoutParens.slice(0, 26).trim()}...`;
}

export function buildProductTreemapData(
  corporation: Corporation,
  catalog: CorporationProducts | undefined,
  metricMode: TreemapMetricMode
): ProductTreemapSummary {
  const divisions = catalog?.divisions ?? [];
  if (divisions.length === 0) {
    return {
      corporationId: corporation.id,
      metricMode,
      totalTrackedRevenueCents: 0n,
      corporateMarketSharePct: corporation.marketSharePct,
      items: [],
      categoryTotals: [],
    };
  }

  const divisionRevenuesCents = divisions.map((div) =>
    getDivisionRevenueCents(div, corporation, divisions.length)
  );
  const totalTrackedRevenueCents = divisionRevenuesCents.reduce((sum, v) => sum + v, 0n);

  const rawItems: Array<{
    offering: ProductOffering;
    division: ProductDivision;
    divIndex: number;
    macroCategory: ProductMacroCategory;
    revenueCents: bigint;
    marketWeight: number;
  }> = [];

  const minOfferingRevCents = 50n * CENTS_PER_MILLION; // $50M

  divisions.forEach((division, divIndex) => {
    const divRevCents = divisionRevenuesCents[divIndex];
    const weights = getOfferingIntraDivisionWeights(division.offerings);

    division.offerings.forEach((offering, offIndex) => {
      const macroCategory = classifyOfferingMacroCategory(offering);
      const scaledCents = scaleCentsByRatio(divRevCents, weights[offIndex] ?? 1);
      const revCents =
        scaledCents > minOfferingRevCents ? scaledCents : minOfferingRevCents;

      const scaleText = offering.scaleMetric.toLowerCase();
      const leadershipBoost =
        scaleText.includes('#1') ||
        scaleText.includes('3b+') ||
        scaleText.includes('8.5b+') ||
        scaleText.includes('400m+') ||
        scaleText.includes('~65%') ||
        scaleText.includes('92%+') ||
        scaleText.includes('>45%')
          ? 1.38
          : scaleText.includes('2b+') || scaleText.includes('1b+') || scaleText.includes('100m+')
            ? 1.18
            : 1.0;

      const revScalarBillions = centsRatio(revCents, CENTS_PER_BILLION, 2);
      const marketWeight = Math.pow(Math.max(0.05, revScalarBillions), 0.72) * leadershipBoost;

      rawItems.push({
        offering,
        division,
        divIndex,
        macroCategory,
        revenueCents: revCents,
        marketWeight,
      });
    });
  });

  const totalRevCents = rawItems.reduce((s, r) => s + r.revenueCents, 0n);
  const safeTotalRevCents = totalRevCents > 0n ? totalRevCents : 1n;
  const totalMarketWeight = rawItems.reduce((s, r) => s + r.marketWeight, 0) || 1;

  const items: ProductTreemapItem[] = rawItems
    .map((entry) => {
      const revenueSharePct = centsRatioPct(entry.revenueCents, safeTotalRevCents, 1);
      const marketShareContributionPct = Number(
        ((entry.marketWeight / totalMarketWeight) * 100).toFixed(1)
      );
      const segmentMarketSharePct = Number(
        Math.min(
          94.0,
          Math.max(
            2.4,
            corporation.marketSharePct * (0.45 + (marketShareContributionPct / 100) * 1.35)
          )
        ).toFixed(1)
      );

      const palette = DIVISION_PALETTES[entry.macroCategory];
      const fill = palette[entry.divIndex % palette.length];

      const value =
        metricMode === 'revenue'
          ? centsRatio(entry.revenueCents, CENTS_PER_BILLION, 2)
          : marketShareContributionPct;

      return {
        id: entry.offering.id,
        name: entry.offering.name,
        shortName: shortenOfferingName(entry.offering.name),
        divisionId: entry.division.id,
        divisionName: entry.division.divisionName,
        subsidiaryEntityId: entry.division.subsidiaryEntityId,
        subsidiaryName: entry.division.subsidiaryName,
        macroCategory: entry.macroCategory,
        categoryLabel: entry.offering.category,
        scaleMetric: entry.offering.scaleMetric,
        summary: entry.offering.summary,
        launched: entry.offering.launched,
        revenueCents: entry.revenueCents,
        revenueSharePct,
        marketShareContributionPct,
        segmentMarketSharePct,
        value: Number(Math.max(0.1, value).toFixed(2)),
        fill,
      };
    })
    .sort((a, b) => b.value - a.value);

  const macroOrder: ProductMacroCategory[] = ['Software', 'Hardware', 'Services'];
  const categoryTotals = macroOrder
    .map((cat) => {
      const catItems = items.filter((i) => i.macroCategory === cat);
      return {
        category: cat,
        count: catItems.length,
        revenueSharePct: Number(
          catItems.reduce((s, i) => s + i.revenueSharePct, 0).toFixed(1)
        ),
        marketShareContributionPct: Number(
          catItems.reduce((s, i) => s + i.marketShareContributionPct, 0).toFixed(1)
        ),
        color: MACRO_CATEGORY_COLORS[cat],
      };
    })
    .filter((c) => c.count > 0);

  return {
    corporationId: corporation.id,
    metricMode,
    totalTrackedRevenueCents,
    corporateMarketSharePct: corporation.marketSharePct,
    items,
    categoryTotals,
  };
}

export function buildEntityOfferingsTree(
  corporation: Corporation,
  entity: CorporateEntity,
  catalog: CorporationProducts | undefined
): EntityOfferingsTreeResult {
  const divisions = catalog?.divisions ?? [];
  if (divisions.length === 0) {
    return {
      scopeLabel: 'No Catalog Recorded',
      totalOfferings: 0,
      categories: [],
    };
  }

  let matchedDivisions: ProductDivision[] = [];
  let scopeLabel = 'Direct Operating Portfolio';

  if (entity.id === corporation.rootEntityId) {
    matchedDivisions = divisions;
    scopeLabel = 'Consolidated Group Portfolio';
  } else {
    const direct = divisions.filter((d) => d.subsidiaryEntityId === entity.id);
    if (direct.length > 0) {
      matchedDivisions = direct;
      scopeLabel = 'Direct Subsidiary Offerings';
    } else {
      const childIds = new Set(
        corporation.edges
          .filter(
            (e) => e.source === entity.id && (e.kind === 'owns' || e.kind === 'joint-venture')
          )
          .map((e) => e.target)
      );
      const nested = divisions.filter((d) => childIds.has(d.subsidiaryEntityId));
      if (nested.length > 0) {
        matchedDivisions = nested;
        scopeLabel = 'Sub-Unit Offerings';
      } else {
        const targetEntityIds = corporation.edges
          .filter((e) => e.source === entity.id)
          .map((e) => e.target);
        const ledDivs = divisions.filter((d) => targetEntityIds.includes(d.subsidiaryEntityId));
        if (ledDivs.length > 0) {
          matchedDivisions = ledDivs;
          scopeLabel =
            entity.type === 'partner'
              ? 'Partnered Operating Units'
              : `Overseen via ${ledDivs[0].subsidiaryName}`;
        } else {
          matchedDivisions = divisions;
          scopeLabel =
            entity.type === 'board' || entity.type === 'executive'
              ? 'Group Executive Oversight'
              : 'Group-Level Exposure';
        }
      }
    }
  }

  return groupDivisionsIntoMacroTree(corporation, catalog, matchedDivisions, scopeLabel);
}

export function groupDivisionsIntoMacroTree(
  corporation: Corporation,
  catalog: CorporationProducts | undefined,
  divisions: ProductDivision[],
  scopeLabel = 'Operating Portfolio'
): EntityOfferingsTreeResult {
  const treemapSummary = buildProductTreemapData(corporation, catalog, 'revenue');
  const itemById = new Map(treemapSummary.items.map((item) => [item.id, item]));

  const macroOrder: ProductMacroCategory[] = ['Software', 'Hardware', 'Services'];
  const categories: EntityOfferingsMacroGroup[] = [];

  for (const macroCategory of macroOrder) {
    const divGroups: EntityOfferingDivisionGroup[] = [];

    for (const div of divisions) {
      const matchingOfferings = div.offerings
        .filter((off) => classifyOfferingMacroCategory(off) === macroCategory)
        .map((off) => {
          const metric = itemById.get(off.id);
          return {
            offering: off,
            macroCategory,
            revenueSharePct: metric?.revenueSharePct ?? 0,
            revenueCents: metric?.revenueCents ?? 0n,
          };
        });

      if (matchingOfferings.length > 0) {
        divGroups.push({
          divisionId: div.id,
          divisionName: div.divisionName,
          subsidiaryEntityId: div.subsidiaryEntityId,
          subsidiaryName: div.subsidiaryName,
          segmentRevenue: div.segmentRevenue,
          offerings: matchingOfferings,
        });
      }
    }

    if (divGroups.length > 0) {
      const offeringCount = divGroups.reduce((s, d) => s + d.offerings.length, 0);
      const totalRevenueSharePct = Number(
        divGroups
          .flatMap((d) => d.offerings)
          .reduce((s, o) => s + o.revenueSharePct, 0)
          .toFixed(1)
      );

      categories.push({
        category: macroCategory,
        offeringCount,
        totalRevenueSharePct,
        divisions: divGroups,
      });
    }
  }

  const totalOfferings = categories.reduce((s, c) => s + c.offeringCount, 0);

  return {
    scopeLabel,
    totalOfferings,
    categories,
  };
}
