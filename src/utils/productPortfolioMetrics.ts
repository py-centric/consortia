import type { CorporationProducts, ProductDivision, ProductOffering } from '../data/products';
import type { CorporateEntity, Corporation } from '../types/corporate';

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
  revenueUsdB: number;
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
  totalTrackedRevenueUsdB: number;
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
    revenueUsdB: number;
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
  Software: '#4F46E5', // Indigo 600
  Hardware: '#0284C7', // Sky 600
  Services: '#0D9488', // Teal 600
};

const DIVISION_PALETTES: Record<ProductMacroCategory, string[]> = {
  Software: ['#4338CA', '#4F46E5', '#6366F1', '#7C3AED'],
  Hardware: ['#0369A1', '#0284C7', '#0EA5E9', '#2563EB'],
  Services: ['#0F766E', '#0D9488', '#14B8A6', '#059669'],
};

/**
 * Parses monetary figures like "$206.4B", "€63.5B", "¥41.2T", "₩111.1T", "$790M", "R140B"
 * into an approximate USD Billions scalar for consistent treemap area sizing.
 */
export function parseRevenueToUsdBillions(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '').trim();
  const match = cleaned.match(/([$€£¥₩R])?\s*([0-9]+(?:\.[0-9]+)?)\s*([TBMK])?/i);
  if (!match) return null;

  const currency = (match[1] ?? '$').toUpperCase();
  const num = Number(match[2]);
  if (!Number.isFinite(num) || num <= 0) return null;

  const unit = (match[3] ?? 'B').toUpperCase();
  let inLocalBillions = num;
  if (unit === 'T') inLocalBillions = num * 1000;
  else if (unit === 'M') inLocalBillions = num / 1000;
  else if (unit === 'K') inLocalBillions = num / 1_000_000;

  // Approximate stable FX conversion to USD Billions so multi-currency groups size consistently
  const fxToUsd: Record<string, number> = {
    $: 1,
    '€': 1.08,
    '£': 1.27,
    '¥': 0.0067,
    '₩': 0.00073,
    R: 0.055,
  };

  return Number((inLocalBillions * (fxToUsd[currency] ?? 1)).toFixed(3));
}

/**
 * Classifies a product or service offering into one of three multi-level macro categories:
 * Software, Hardware, or Services.
 */
export function classifyOfferingMacroCategory(offering: ProductOffering): ProductMacroCategory {
  const cat = offering.category.toLowerCase();
  const name = offering.name.toLowerCase();
  const combined = `${cat} ${name} ${offering.summary.toLowerCase()}`;

  // Explicit hardware signals first (so "Hardware/SW" or silicon/devices land under Hardware)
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
    // Keep Arm IP architecture & Arene OS under Software unless physical device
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

  // Explicit software & AI model / platform signals
  if (
    /\b(software|os|browser|operating system|cloud infrastructure|ai platform|foundation model|multimodal ai|ai assistant|developer ai|generative video|generative media|computational biology|retrieval|vector|search|productivity suite|platform|app|super-app|digital banking|fintech|wallet|xcelerator|plm|arene)\b/i.test(
      `${cat} ${name}`
    ) ||
    combined.includes('operating system') ||
    combined.includes('foundation model')
  ) {
    // Distinguish transaction/advertising/media/banking services when category is clearly service-led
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

  // Default to Services for commerce, media, banking, insurance, logistics, telecom, healthcare, energy
  return 'Services';
}

const OFFERING_WEIGHT_OVERRIDES: Record<string, number> = {
  // Alphabet realistic revenue weights within divisions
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
  // OpenAI weights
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
    // Deterministic descending decay by flagship order (1st offering is flagship)
    return Math.max(0.22, 1 - idx * 0.26);
  });
  const sum = raw.reduce((acc, w) => acc + w, 0) || 1;
  return raw.map((w) => w / sum);
}

function getDivisionRevenueUsdB(
  division: ProductDivision,
  corporation: Corporation,
  totalDivisions: number
): number {
  const parsedSeg = parseRevenueToUsdBillions(division.segmentRevenue);
  if (parsedSeg !== null && parsedSeg > 0) {
    return parsedSeg;
  }

  const subEntity = corporation.entities.find((e) => e.id === division.subsidiaryEntityId);
  const parsedEntity = parseRevenueToUsdBillions(subEntity?.revenue);
  if (parsedEntity !== null && parsedEntity > 0) {
    return parsedEntity;
  }

  const corpRev = parseRevenueToUsdBillions(corporation.annualRevenue) ?? 20;
  return Number((corpRev / Math.max(1, totalDivisions * 2.4)).toFixed(2));
}

function shortenOfferingName(name: string): string {
  const withoutParens = name.replace(/\s*\([^)]*\)/g, '').trim();
  if (withoutParens.length <= 28) return withoutParens;
  return `${withoutParens.slice(0, 26).trim()}…`;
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
      totalTrackedRevenueUsdB: 0,
      corporateMarketSharePct: corporation.marketSharePct,
      items: [],
      categoryTotals: [],
    };
  }

  const divisionRevenues = divisions.map((div) =>
    getDivisionRevenueUsdB(div, corporation, divisions.length)
  );
  const totalTrackedRevenueUsdB = Number(
    divisionRevenues.reduce((sum, v) => sum + v, 0).toFixed(2)
  );

  // Market share multipliers reward high-share consumer/category-defining platforms
  const rawItems: Array<{
    offering: ProductOffering;
    division: ProductDivision;
    divIndex: number;
    macroCategory: ProductMacroCategory;
    revenueUsdB: number;
    marketWeight: number;
  }> = [];

  divisions.forEach((division, divIndex) => {
    const divRev = divisionRevenues[divIndex];
    const weights = getOfferingIntraDivisionWeights(division.offerings);

    division.offerings.forEach((offering, offIndex) => {
      const macroCategory = classifyOfferingMacroCategory(offering);
      const revUsdB = Number(Math.max(0.05, divRev * (weights[offIndex] ?? 1)).toFixed(2));

      // Market share footprint weight blends revenue scale + flagship market leadership signals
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

      // Ensure smaller strategic/growth units still get meaningful visibility in market-share mode
      const marketWeight = Math.pow(revUsdB, 0.72) * leadershipBoost;

      rawItems.push({
        offering,
        division,
        divIndex,
        macroCategory,
        revenueUsdB: revUsdB,
        marketWeight,
      });
    });
  });

  const totalRev = rawItems.reduce((s, r) => s + r.revenueUsdB, 0) || 1;
  const totalMarketWeight = rawItems.reduce((s, r) => s + r.marketWeight, 0) || 1;

  const items: ProductTreemapItem[] = rawItems
    .map((entry) => {
      const revenueSharePct = Number(((entry.revenueUsdB / totalRev) * 100).toFixed(1));
      const marketShareContributionPct = Number(
        ((entry.marketWeight / totalMarketWeight) * 100).toFixed(1)
      );
      const segmentMarketSharePct = Number(
        Math.min(
          94.0,
          Math.max(2.4, corporation.marketSharePct * (0.45 + (marketShareContributionPct / 100) * 1.35))
        ).toFixed(1)
      );

      const palette = DIVISION_PALETTES[entry.macroCategory];
      const fill = palette[entry.divIndex % palette.length];

      const value =
        metricMode === 'revenue' ? entry.revenueUsdB : marketShareContributionPct;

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
        revenueUsdB: entry.revenueUsdB,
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
    totalTrackedRevenueUsdB,
    corporateMarketSharePct: corporation.marketSharePct,
    items,
    categoryTotals,
  };
}

/**
 * Resolves the relevant product & service divisions for ANY selected entity on the map
 * (Parent Holding, Subsidiary, Executive, Board Member, or Partner/JV), then organizes
 * them into a 3-level drill-down tree:
 *   Level 1: Macro Category (Software, Hardware, Services)
 *   Level 2: Operating Division / Business Unit
 *   Level 3: Individual Product or Service Line
 */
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
    // 1. Direct match on subsidiaryEntityId
    const direct = divisions.filter((d) => d.subsidiaryEntityId === entity.id);
    if (direct.length > 0) {
      matchedDivisions = direct;
      scopeLabel = 'Direct Subsidiary Offerings';
    } else {
      // 2. Child subsidiaries owned/JV'd by this entity
      const childIds = new Set(
        corporation.edges
          .filter((e) => e.source === entity.id && (e.kind === 'owns' || e.kind === 'joint-venture'))
          .map((e) => e.target)
      );
      const nested = divisions.filter((d) => childIds.has(d.subsidiaryEntityId));
      if (nested.length > 0) {
        matchedDivisions = nested;
        scopeLabel = 'Sub-Unit Offerings';
      } else {
        // 3. Executives, board members, or partners connected to subsidiaries or parent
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
          // Top-level group CEO / Chair / Institutional shareholder governs consolidated group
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
            revenueUsdB: metric?.revenueUsdB ?? 0,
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
