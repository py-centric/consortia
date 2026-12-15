import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  getEntityComplianceTag,
  type BatchComplianceTagStore,
  type BatchRiskCategory,
} from './batchComplianceTagging';
import { computeComplianceScorecard } from './complianceScorecard';
import { computeJurisdictionRiskScore } from './graphColoring';
import { screenEntityAgainstSanctions } from './sanctionsScreening';

export type ExposureSeverity = 'low' | 'moderate' | 'elevated' | 'critical';

export interface EntityRiskHeatmapNode {
  entityId: string;
  entityName: string;
  entityType: CorporateEntity['type'];
  /** Composite compliance score (0-100, higher = stronger compliance posture) */
  complianceScore: number;
  /** Exposure severity score (0-100, higher = greater regulatory/jurisdiction exposure) */
  exposureScore: number;
  severity: ExposureSeverity;
  severityLabel: 'Low Exposure' | 'Moderate' | 'Elevated' | 'Critical';
  shortTag: string;
  cardFillHex: string;
  cardStrokeHex: string;
  accentHex: string;
  textHex: string;
  haloHex: string;
  haloOpacity: number;
  badgeBgHex: string;
  badgeTextHex: string;
  batchRiskCategory?: BatchRiskCategory;
  taggedFrameworkCount: number;
  hasSanctionsFlag: boolean;
  drivers: string[];
}

export interface RiskHeatmapLegendTier {
  severity: ExposureSeverity;
  label: string;
  scoreRange: string;
  fillHex: string;
  strokeHex: string;
  badgeBgHex: string;
}

export interface GraphRiskHeatmapSummary {
  corporationId: string;
  byEntityId: Map<string, EntityRiskHeatmapNode>;
  subsidiaryCount: number;
  averageSubsidiaryCompliance: number;
  averageSubsidiaryExposure: number;
  countsBySeverity: Record<ExposureSeverity, number>;
  highestExposureSubsidiary: EntityRiskHeatmapNode | null;
}

export const RISK_HEATMAP_LEGEND_TIERS: RiskHeatmapLegendTier[] = [
  {
    severity: 'low',
    label: 'Low Exposure',
    scoreRange: '80-100',
    fillHex: '#ECFDF5',
    strokeHex: '#059669',
    badgeBgHex: '#047857',
  },
  {
    severity: 'moderate',
    label: 'Moderate',
    scoreRange: '65-79',
    fillHex: '#FFFBEB',
    strokeHex: '#D97706',
    badgeBgHex: '#B45309',
  },
  {
    severity: 'elevated',
    label: 'Elevated',
    scoreRange: '45-64',
    fillHex: '#FFF7ED',
    strokeHex: '#EA580C',
    badgeBgHex: '#C2410C',
  },
  {
    severity: 'critical',
    label: 'Critical',
    scoreRange: '<45',
    fillHex: '#FEF2F2',
    strokeHex: '#DC2626',
    badgeBgHex: '#B91C1C',
  },
];

const SEVERITY_PALETTE: Record<
  ExposureSeverity,
  {
    severityLabel: EntityRiskHeatmapNode['severityLabel'];
    shortTag: string;
    cardFillHex: string;
    cardStrokeHex: string;
    accentHex: string;
    textHex: string;
    haloHex: string;
    haloOpacity: number;
    badgeBgHex: string;
    badgeTextHex: string;
  }
> = {
  low: {
    severityLabel: 'Low Exposure',
    shortTag: 'LOW',
    cardFillHex: 'rgba(236, 253, 245, 0.94)',
    cardStrokeHex: '#059669',
    accentHex: '#047857',
    textHex: '#064E3B',
    haloHex: '#10B981',
    haloOpacity: 0.14,
    badgeBgHex: '#047857',
    badgeTextHex: '#FFFFFF',
  },
  moderate: {
    severityLabel: 'Moderate',
    shortTag: 'MOD',
    cardFillHex: 'rgba(255, 251, 235, 0.95)',
    cardStrokeHex: '#D97706',
    accentHex: '#B45309',
    textHex: '#78350F',
    haloHex: '#F59E0B',
    haloOpacity: 0.2,
    badgeBgHex: '#B45309',
    badgeTextHex: '#FFFFFF',
  },
  elevated: {
    severityLabel: 'Elevated',
    shortTag: 'ELEV',
    cardFillHex: 'rgba(255, 247, 237, 0.96)',
    cardStrokeHex: '#EA580C',
    accentHex: '#C2410C',
    textHex: '#7C2D12',
    haloHex: '#F97316',
    haloOpacity: 0.28,
    badgeBgHex: '#C2410C',
    badgeTextHex: '#FFFFFF',
  },
  critical: {
    severityLabel: 'Critical',
    shortTag: 'CRIT',
    cardFillHex: 'rgba(254, 242, 242, 0.96)',
    cardStrokeHex: '#DC2626',
    accentHex: '#B91C1C',
    textHex: '#7F1D1D',
    haloHex: '#EF4444',
    haloOpacity: 0.36,
    badgeBgHex: '#B91C1C',
    badgeTextHex: '#FFFFFF',
  },
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function classifyExposureSeverity(complianceScore: number): ExposureSeverity {
  if (complianceScore < 45) return 'critical';
  if (complianceScore < 65) return 'elevated';
  if (complianceScore < 80) return 'moderate';
  return 'low';
}

/**
 * Computes compliance scores (0-100) and exposure severity classifications for every entity
 * in a corporation, combining jurisdictional regulatory benchmarks, jurisdiction risk ratings,
 * sanctions screening hits, and user-assigned batch compliance tags.
 */
export function computeGraphRiskHeatmap(
  corporation: Corporation,
  complianceTagStore: BatchComplianceTagStore = {}
): GraphRiskHeatmapSummary {
  const scorecard = computeComplianceScorecard(corporation, 'all');
  const jurisdictionScoreByEntityId = new Map<string, number>();

  for (const row of scorecard.jurisdictions) {
    for (const ent of row.entities) {
      jurisdictionScoreByEntityId.set(ent.id, row.compositeScore);
    }
  }

  const byEntityId = new Map<string, EntityRiskHeatmapNode>();
  const countsBySeverity: Record<ExposureSeverity, number> = {
    low: 0,
    moderate: 0,
    elevated: 0,
    critical: 0,
  };

  let subsidiaryCount = 0;
  let totalSubCompliance = 0;
  let totalSubExposure = 0;
  let highestExposureSubsidiary: EntityRiskHeatmapNode | null = null;

  for (const entity of corporation.entities) {
    const jurisdictionComposite =
      jurisdictionScoreByEntityId.get(entity.id) ?? scorecard.compositeScore;
    const jurisdictionRisk = computeJurisdictionRiskScore(
      entity,
      corporation.edges,
      corporation.rootEntityId
    );
    const sanctions = screenEntityAgainstSanctions(entity);
    const tagRecord = getEntityComplianceTag(
      complianceTagStore,
      corporation.id,
      entity.id
    );

    const drivers: string[] = [];

    // Blend institutional compliance benchmark (60%) with inverted jurisdiction risk (40%)
    let complianceScore =
      jurisdictionComposite * 0.6 + (100 - jurisdictionRisk) * 0.4;

    if (jurisdictionRisk >= 75) {
      drivers.push(`High-risk domicile (${entity.jurisdiction})`);
    } else if (jurisdictionRisk >= 50) {
      drivers.push(`Active regulatory hub (${entity.jurisdiction})`);
    }

    // Apply sanctions screening penalties
    if (sanctions.hasPotentialMatch) {
      const penalty = sanctions.status === 'high-confidence-match' ? 36 : 20;
      complianceScore -= penalty;
      drivers.push(`Sanctions match (${sanctions.authorities.join(', ')})`);
    }

    // Apply batch compliance tagging risk posture overrides/modifiers
    if (tagRecord) {
      if (tagRecord.riskCategory === 'critical') {
        complianceScore = Math.min(complianceScore - 26, 38);
        drivers.push(`Tagged Critical Audit (${tagRecord.frameworkIds.length} frameworks)`);
      } else if (tagRecord.riskCategory === 'elevated') {
        complianceScore = Math.min(complianceScore - 14, 60);
        drivers.push(`Enhanced Due Diligence (${tagRecord.frameworkIds.length} frameworks)`);
      } else if (tagRecord.riskCategory === 'standard') {
        complianceScore = Math.max(complianceScore + 10, 82);
        drivers.push(`Verified Compliant (${tagRecord.frameworkIds.length} frameworks)`);
      } else if (tagRecord.riskCategory === 'ring-fenced') {
        complianceScore += 4;
        drivers.push(`Ring-Fenced Scope (${tagRecord.frameworkIds.length} frameworks)`);
      }
    }

    const finalCompliance = clampScore(complianceScore);
    const exposureScore = clampScore(100 - finalCompliance);
    const severity = classifyExposureSeverity(finalCompliance);
    const palette = SEVERITY_PALETTE[severity];

    const nodeData: EntityRiskHeatmapNode = {
      entityId: entity.id,
      entityName: entity.name,
      entityType: entity.type,
      complianceScore: finalCompliance,
      exposureScore,
      severity,
      severityLabel: palette.severityLabel,
      shortTag: palette.shortTag,
      cardFillHex: palette.cardFillHex,
      cardStrokeHex: palette.cardStrokeHex,
      accentHex: palette.accentHex,
      textHex: palette.textHex,
      haloHex: palette.haloHex,
      haloOpacity: palette.haloOpacity,
      badgeBgHex: palette.badgeBgHex,
      badgeTextHex: palette.badgeTextHex,
      batchRiskCategory: tagRecord?.riskCategory,
      taggedFrameworkCount: tagRecord?.frameworkIds.length ?? 0,
      hasSanctionsFlag: sanctions.hasPotentialMatch,
      drivers,
    };

    byEntityId.set(entity.id, nodeData);

    if (entity.type === 'subsidiary' || entity.type === 'partner') {
      subsidiaryCount += 1;
      totalSubCompliance += finalCompliance;
      totalSubExposure += exposureScore;
      countsBySeverity[severity] += 1;

      if (
        !highestExposureSubsidiary ||
        nodeData.exposureScore > highestExposureSubsidiary.exposureScore
      ) {
        highestExposureSubsidiary = nodeData;
      }
    }
  }

  return {
    corporationId: corporation.id,
    byEntityId,
    subsidiaryCount,
    averageSubsidiaryCompliance:
      subsidiaryCount > 0 ? Math.round((totalSubCompliance / subsidiaryCount) * 10) / 10 : 0,
    averageSubsidiaryExposure:
      subsidiaryCount > 0 ? Math.round((totalSubExposure / subsidiaryCount) * 10) / 10 : 0,
    countsBySeverity,
    highestExposureSubsidiary,
  };
}
