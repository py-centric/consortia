import type { Corporation } from '../types/corporate.ts';
import {
  classifyNodeColor,
  computeJurisdictionRiskScore,
  computeSubsidiaryRiskProfiles,
  type ColorTierKey,
} from './graphColoring.ts';

export type AggregatedRiskBand = 'low' | 'moderate' | 'elevated';

export interface SubsidiaryRiskContribution {
  entityId: string;
  entityName: string;
  entityType: 'subsidiary' | 'partner';
  jurisdiction: string;
  individualRiskScore: number;
  tierKey: ColorTierKey;
  tierLabel: string;
  isHighRisk: boolean;
  effectiveOwnershipPct: number;
  /** Normalized weight percentage (0-100) summing to 100 across the corporation's units */
  weightPct: number;
  /** Weighted points contributed to the corporation's aggregated score */
  weightedContribution: number;
}

export interface AggregatedCorporationRisk {
  corporationId: string;
  aggregatedScore: number;
  band: AggregatedRiskBand;
  bandLabel: 'Low Risk' | 'Moderate Risk' | 'High Risk';
  unitCount: number;
  highRiskUnitCount: number;
  totalOwnershipWeight: number;
  topRiskDriver: SubsidiaryRiskContribution | null;
  contributions: SubsidiaryRiskContribution[];
}

export const AGGREGATED_RISK_HIGH_THRESHOLD = 70;
export const AGGREGATED_RISK_MODERATE_THRESHOLD = 40;
const FALLBACK_UNIT_WEIGHT = 50;

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export function classifyAggregatedRiskBand(score: number): {
  band: AggregatedRiskBand;
  bandLabel: 'Low Risk' | 'Moderate Risk' | 'High Risk';
} {
  if (score >= AGGREGATED_RISK_HIGH_THRESHOLD) {
    return { band: 'elevated', bandLabel: 'High Risk' };
  }
  if (score >= AGGREGATED_RISK_MODERATE_THRESHOLD) {
    return { band: 'moderate', bandLabel: 'Moderate Risk' };
  }
  return { band: 'low', bandLabel: 'Low Risk' };
}

/**
 * Calculates a corporation's Aggregated Jurisdiction Risk score (0-100) as the
 * effective-ownership-weighted sum of its subsidiaries' and downstream JVs' individual risk ratings.
 */
export function calculateAggregatedJurisdictionRisk(
  corporation: Corporation
): AggregatedCorporationRisk {
  const profiles = computeSubsidiaryRiskProfiles(corporation);

  // Fallback to parent entity score when a corporation has no mapped subsidiaries
  if (profiles.length === 0) {
    const rootEntity = corporation.entities.find((e) => e.id === corporation.rootEntityId);
    const fallbackScore = rootEntity
      ? computeJurisdictionRiskScore(rootEntity, corporation.edges, corporation.rootEntityId)
      : 0;
    const { band, bandLabel } = classifyAggregatedRiskBand(fallbackScore);
    return {
      corporationId: corporation.id,
      aggregatedScore: roundOne(fallbackScore),
      band,
      bandLabel,
      unitCount: 0,
      highRiskUnitCount: 0,
      totalOwnershipWeight: 0,
      topRiskDriver: null,
      contributions: [],
    };
  }

  const rawWeights = profiles.map((p) => {
    const stake = p.effectiveOwnershipPct ?? p.directOwnershipPct;
    return typeof stake === 'number' && Number.isFinite(stake) && stake > 0
      ? stake
      : FALLBACK_UNIT_WEIGHT;
  });

  const totalOwnershipWeight = rawWeights.reduce((sum, w) => sum + w, 0);

  let exactWeightedSum = 0;
  const contributions: SubsidiaryRiskContribution[] = profiles.map((profile, idx) => {
    const rawWeight = rawWeights[idx];
    const normalizedRatio = totalOwnershipWeight > 0 ? rawWeight / totalOwnershipWeight : 0;
    const exactContribution = normalizedRatio * profile.riskScore;
    exactWeightedSum += exactContribution;

    const classification = classifyNodeColor(
      profile.entity,
      corporation.edges,
      corporation.rootEntityId,
      'jurisdictional-risk'
    );

    return {
      entityId: profile.entity.id,
      entityName: profile.entity.name,
      entityType: profile.entity.type === 'subsidiary' ? 'subsidiary' : 'partner',
      jurisdiction: profile.entity.jurisdiction,
      individualRiskScore: profile.riskScore,
      tierKey: classification.tierKey,
      tierLabel: classification.tierLabel,
      isHighRisk: profile.isHighRisk,
      effectiveOwnershipPct: roundOne(rawWeight),
      weightPct: roundOne(normalizedRatio * 100),
      weightedContribution: roundOne(exactContribution),
    };
  });

  contributions.sort((a, b) => {
    if (b.weightedContribution !== a.weightedContribution) {
      return b.weightedContribution - a.weightedContribution;
    }
    return b.individualRiskScore - a.individualRiskScore;
  });

  const aggregatedScore = Math.max(0, Math.min(100, roundOne(exactWeightedSum)));
  const { band, bandLabel } = classifyAggregatedRiskBand(aggregatedScore);
  const highRiskUnitCount = contributions.filter((c) => c.isHighRisk).length;

  return {
    corporationId: corporation.id,
    aggregatedScore,
    band,
    bandLabel,
    unitCount: contributions.length,
    highRiskUnitCount,
    totalOwnershipWeight: roundOne(totalOwnershipWeight),
    topRiskDriver: contributions[0] ?? null,
    contributions,
  };
}

/**
 * Computes Aggregated Jurisdiction Risk records for all tracked corporations.
 */
export function calculateAllCorporationsRisk(
  corporations: Corporation[]
): Record<string, AggregatedCorporationRisk> {
  const result: Record<string, AggregatedCorporationRisk> = {};
  for (const corp of corporations) {
    result[corp.id] = calculateAggregatedJurisdictionRisk(corp);
  }
  return result;
}
