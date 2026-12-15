import type { CorporateEdge, CorporateEntity, Corporation } from '../types/corporate';
import type { ExposureSeverity, GraphRiskHeatmapSummary } from './riskHeatmap';

export interface RiskScoreRange {
  min: number;
  max: number;
}

export const DEFAULT_RISK_SCORE_RANGE: RiskScoreRange = { min: 0, max: 100 };

/**
 * Matches Elevated + Critical exposure tiers from riskHeatmap.ts
 * (complianceScore < 65 => exposureScore >= 36).
 */
export const HIGH_RISK_ISOLATION_THRESHOLD = 36;
export const CRITICAL_RISK_ISOLATION_THRESHOLD = 56;

export function clampRiskRange(min: number, max: number): RiskScoreRange {
  const safeMin = Math.max(0, Math.min(100, Math.round(Number.isFinite(min) ? min : 0)));
  const safeMax = Math.max(0, Math.min(100, Math.round(Number.isFinite(max) ? max : 100)));
  return safeMin <= safeMax
    ? { min: safeMin, max: safeMax }
    : { min: safeMax, max: safeMin };
}

export function isRiskRangeActive(range: RiskScoreRange): boolean {
  return range.min > 0 || range.max < 100;
}

export function isHighRiskPresetActive(range: RiskScoreRange): boolean {
  return range.min === HIGH_RISK_ISOLATION_THRESHOLD && range.max === 100;
}

export interface RiskRangeFilterResult {
  entities: CorporateEntity[];
  edges: CorporateEdge[];
  matchingEntityIds: Set<string>;
  matchedCount: number;
  highestExposureInView: number;
  isFiltered: boolean;
}

/**
 * Isolates entities whose exposureScore (0-100) falls within [range.min, range.max].
 * When inactive (0-100), returns the input entities and edges untouched.
 */
export function filterGraphByRiskScoreRange(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  riskHeatmap: GraphRiskHeatmapSummary,
  range: RiskScoreRange
): RiskRangeFilterResult {
  const normalized = clampRiskRange(range.min, range.max);

  if (!isRiskRangeActive(normalized)) {
    let peak = 0;
    for (const entity of entities) {
      const score = riskHeatmap.byEntityId.get(entity.id)?.exposureScore ?? 0;
      if (score > peak) peak = score;
    }
    return {
      entities,
      edges,
      matchingEntityIds: new Set(entities.map((e) => e.id)),
      matchedCount: entities.length,
      highestExposureInView: peak,
      isFiltered: false,
    };
  }

  const matchedEntities: CorporateEntity[] = [];
  const matchingEntityIds = new Set<string>();
  let peak = 0;

  for (const entity of entities) {
    const node = riskHeatmap.byEntityId.get(entity.id);
    const exposure = node?.exposureScore ?? 0;
    if (exposure >= normalized.min && exposure <= normalized.max) {
      matchedEntities.push(entity);
      matchingEntityIds.add(entity.id);
      if (exposure > peak) peak = exposure;
    }
  }

  const matchedEdges = edges.filter(
    (edge) => matchingEntityIds.has(edge.source) && matchingEntityIds.has(edge.target)
  );

  return {
    entities: matchedEntities,
    edges: matchedEdges,
    matchingEntityIds,
    matchedCount: matchedEntities.length,
    highestExposureInView: peak,
    isFiltered: true,
  };
}

/**
 * Finds all entities across the corporation (including collapsed nested subsidiaries)
 * that satisfy an active risk range so high-risk nested entities are auto-revealed.
 */
export function findRiskMatchingEntityIds(
  corporation: Corporation,
  riskHeatmap: GraphRiskHeatmapSummary,
  range: RiskScoreRange
): string[] {
  const normalized = clampRiskRange(range.min, range.max);
  if (!isRiskRangeActive(normalized)) return [];

  const matched: string[] = [];
  for (const entity of corporation.entities) {
    const exposure = riskHeatmap.byEntityId.get(entity.id)?.exposureScore ?? 0;
    if (exposure >= normalized.min && exposure <= normalized.max) {
      matched.push(entity.id);
    }
  }
  return matched;
}

export function summarizeRiskRangeStats(
  corporation: Corporation,
  riskHeatmap: GraphRiskHeatmapSummary
): {
  minExposure: number;
  maxExposure: number;
  elevatedAndCriticalCount: number;
  criticalCount: number;
  recommendedHighRiskThreshold: number;
  recommendedHighRiskCount: number;
  countsBySeverity: Record<ExposureSeverity, number>;
} {
  let minExposure = 100;
  let maxExposure = 0;
  let elevatedAndCriticalCount = 0;
  let criticalCount = 0;
  const scores: number[] = [];
  const countsBySeverity: Record<ExposureSeverity, number> = {
    low: 0,
    moderate: 0,
    elevated: 0,
    critical: 0,
  };

  for (const entity of corporation.entities) {
    const node = riskHeatmap.byEntityId.get(entity.id);
    if (!node) continue;
    scores.push(node.exposureScore);
    if (node.exposureScore < minExposure) minExposure = node.exposureScore;
    if (node.exposureScore > maxExposure) maxExposure = node.exposureScore;
    countsBySeverity[node.severity] += 1;
    if (node.exposureScore >= HIGH_RISK_ISOLATION_THRESHOLD) {
      elevatedAndCriticalCount += 1;
    }
    if (node.exposureScore >= CRITICAL_RISK_ISOLATION_THRESHOLD) {
      criticalCount += 1;
    }
  }

  const safeMin = scores.length > 0 ? minExposure : 0;
  let recommendedHighRiskThreshold = HIGH_RISK_ISOLATION_THRESHOLD;

  if (scores.length > 0 && maxExposure > safeMin) {
    if (
      elevatedAndCriticalCount > 0 &&
      elevatedAndCriticalCount < scores.length
    ) {
      recommendedHighRiskThreshold = HIGH_RISK_ISOLATION_THRESHOLD;
    } else if (criticalCount > 0 && criticalCount < scores.length) {
      recommendedHighRiskThreshold = CRITICAL_RISK_ISOLATION_THRESHOLD;
    } else {
      // Pick the 75th-percentile threshold so High Risk isolates the peak-exposure subset
      const sorted = [...scores].sort((a, b) => a - b);
      const p75 = sorted[Math.floor(sorted.length * 0.75)];
      recommendedHighRiskThreshold = p75 > safeMin ? p75 : maxExposure;
    }
  }

  const recommendedHighRiskCount = scores.filter(
    (s) => s >= recommendedHighRiskThreshold
  ).length;

  return {
    minExposure: safeMin,
    maxExposure,
    elevatedAndCriticalCount,
    criticalCount,
    recommendedHighRiskThreshold,
    recommendedHighRiskCount,
    countsBySeverity,
  };
}

export interface RiskTierBand {
  id: 'all' | 'low' | 'moderate' | 'elevated' | 'critical';
  label: string;
  shortLabel: string;
  min: number;
  max: number;
  description: string;
}

export const RISK_TIER_BANDS: RiskTierBand[] = [
  {
    id: 'all',
    label: 'All Risks',
    shortLabel: 'All',
    min: 0,
    max: 100,
    description: 'Show every entity regardless of regulatory or jurisdictional exposure.',
  },
  {
    id: 'low',
    label: 'Low (0-20)',
    shortLabel: 'Low',
    min: 0,
    max: 20,
    description: 'Strong compliance posture and low-exposure jurisdictions (score 0-20).',
  },
  {
    id: 'moderate',
    label: 'Moderate (21-35)',
    shortLabel: 'Moderate',
    min: 21,
    max: 35,
    description: 'Standard cross-border regulatory monitoring required (score 21-35).',
  },
  {
    id: 'elevated',
    label: 'Elevated (36-55)',
    shortLabel: 'Elevated',
    min: 36,
    max: 55,
    description: 'Heightened antitrust, tax, or jurisdictional scrutiny (score 36-55).',
  },
  {
    id: 'critical',
    label: 'Critical (56+)',
    shortLabel: 'Critical',
    min: 56,
    max: 100,
    description: 'Highest compliance, sanctions proximity, or structural risk exposure (56-100).',
  },
];

export interface RiskHistogramBucket {
  min: number;
  max: number;
  count: number;
  severity: ExposureSeverity;
}

/**
 * Buckets every entity in the corporation into 10 equal-width exposure intervals (0-9 ... 90-100)
 * so the Risk Score control displays an intuitive distribution sparkbar right behind the slider.
 */
export function computeRiskHistogramBuckets(
  corporation: Corporation,
  riskHeatmap: GraphRiskHeatmapSummary,
  bucketCount = 10
): RiskHistogramBucket[] {
  const safeBuckets = Math.max(4, Math.min(20, Math.round(bucketCount)));
  const step = 100 / safeBuckets;
  const buckets: RiskHistogramBucket[] = Array.from({ length: safeBuckets }, (_, i) => {
    const min = Math.round(i * step);
    const max = i === safeBuckets - 1 ? 100 : Math.round((i + 1) * step) - 1;
    const mid = (min + max) / 2;
    const severity: ExposureSeverity =
      mid >= CRITICAL_RISK_ISOLATION_THRESHOLD
        ? 'critical'
        : mid >= HIGH_RISK_ISOLATION_THRESHOLD
          ? 'elevated'
          : mid >= 21
            ? 'moderate'
            : 'low';
    return { min, max, count: 0, severity };
  });

  for (const entity of corporation.entities) {
    const exposure = riskHeatmap.byEntityId.get(entity.id)?.exposureScore ?? 0;
    const clamped = Math.max(0, Math.min(100, exposure));
    const idx = Math.min(safeBuckets - 1, Math.floor(clamped / step));
    buckets[idx].count += 1;
  }

  return buckets;
}

export function describeRiskRangeLabel(range: RiskScoreRange): {
  tierName: string;
  tone: 'neutral' | 'low' | 'moderate' | 'elevated' | 'critical';
} {
  const normalized = clampRiskRange(range.min, range.max);
  if (!isRiskRangeActive(normalized)) {
    return { tierName: 'All Levels', tone: 'neutral' };
  }
  const exact = RISK_TIER_BANDS.find(
    (b) => b.id !== 'all' && b.min === normalized.min && b.max === normalized.max
  );
  if (exact && exact.id !== 'all') {
    return { tierName: exact.shortLabel, tone: exact.id };
  }
  if (normalized.min >= CRITICAL_RISK_ISOLATION_THRESHOLD) {
    return { tierName: 'Critical Focus', tone: 'critical' };
  }
  if (normalized.min >= HIGH_RISK_ISOLATION_THRESHOLD) {
    return { tierName: 'Elevated-Critical', tone: 'elevated' };
  }
  if (normalized.max <= 20) {
    return { tierName: 'Low Exposure', tone: 'low' };
  }
  if (normalized.max <= 35) {
    return { tierName: 'Low-Moderate', tone: 'moderate' };
  }
  return { tierName: 'Custom Band', tone: 'elevated' };
}
