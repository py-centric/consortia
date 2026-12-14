import type { Corporation, RelationshipKind } from '../types/corporate.ts';
import {
  AGGREGATED_RISK_HIGH_THRESHOLD,
  calculateAggregatedJurisdictionRisk,
} from './aggregatedRisk.ts';

export type RiskAlertTriggerAction = 'entity-added' | 'relationship-modified';

export interface RiskAlertNotification {
  id: string;
  corporationId: string;
  corporationName: string;
  triggerAction: RiskAlertTriggerAction;
  triggerLabel: string;
  previousScore: number;
  newScore: number;
  delta: number;
  threshold: number;
  topDriverName?: string;
  topDriverJurisdiction?: string;
  timestamp: string;
}

export interface RelationshipUpdateInput {
  edgeId: string;
  kind: RelationshipKind;
  ownershipPct?: number;
  label?: string;
}

const KIND_DEFAULT_SUFFIX: Record<RelationshipKind, string> = {
  owns: 'Subsidiary',
  'joint-venture': 'Joint Venture',
  stakeholder: 'Stake',
  leads: 'Executive',
  governs: 'Board Oversight',
};

/**
 * Pure helper that applies a relationship modification to a corporation copy,
 * keeping edge metadata and linked entity ownership percentages synchronized
 * so automated aggregated jurisdiction risk recalculates deterministically.
 */
export function applyRelationshipModification(
  corporation: Corporation,
  update: RelationshipUpdateInput
): { updatedCorporation: Corporation; summaryLabel: string } | null {
  const targetEdge = corporation.edges.find((e) => e.id === update.edgeId);
  if (!targetEdge) return null;

  const normalizedPct =
    update.ownershipPct !== undefined && Number.isFinite(update.ownershipPct)
      ? Math.max(0, Math.min(100, Math.round(update.ownershipPct * 10) / 10))
      : undefined;

  const computedLabel =
    update.label && update.label.trim().length > 0
      ? update.label.trim()
      : normalizedPct !== undefined
        ? `${normalizedPct}% ${KIND_DEFAULT_SUFFIX[update.kind]}`
        : KIND_DEFAULT_SUFFIX[update.kind];

  const sourceEntity = corporation.entities.find((e) => e.id === targetEdge.source);
  const targetEntity = corporation.entities.find((e) => e.id === targetEdge.target);

  const updatedEdges = corporation.edges.map((edge) =>
    edge.id === update.edgeId
      ? {
          ...edge,
          kind: update.kind,
          ownershipPct: normalizedPct,
          label: computedLabel,
        }
      : edge
  );

  // Sync entity ownershipPct on the subsidiary/partner endpoint so weighted risk scoring reflects the new stake.
  const endpointToSync =
    targetEntity && (targetEntity.type === 'subsidiary' || targetEntity.type === 'partner')
      ? targetEntity.id
      : sourceEntity && (sourceEntity.type === 'subsidiary' || sourceEntity.type === 'partner')
        ? sourceEntity.id
        : null;

  const updatedEntities = corporation.entities.map((entity) => {
    if (endpointToSync && entity.id === endpointToSync && normalizedPct !== undefined) {
      return {
        ...entity,
        ownershipPct: normalizedPct,
      };
    }
    return entity;
  });

  const peerLabel = targetEntity?.name ?? sourceEntity?.name ?? 'Linked Entity';
  const summaryLabel = `${peerLabel} (${computedLabel})`;

  return {
    updatedCorporation: {
      ...corporation,
      entities: updatedEntities,
      edges: updatedEdges,
    },
    summaryLabel,
  };
}

/**
 * Evaluates whether adding an entity or modifying a relationship has shifted
 * a corporation's Aggregated Jurisdiction Risk above the predefined high-risk
 * threshold (or exacerbated risk further while already at/above the threshold).
 */
export function evaluateRiskThresholdAlert(
  beforeCorp: Corporation,
  afterCorp: Corporation,
  triggerAction: RiskAlertTriggerAction,
  triggerLabel: string,
  threshold: number = AGGREGATED_RISK_HIGH_THRESHOLD
): RiskAlertNotification | null {
  const beforeRisk = calculateAggregatedJurisdictionRisk(beforeCorp);
  const afterRisk = calculateAggregatedJurisdictionRisk(afterCorp);

  const crossedIntoHigh =
    beforeRisk.aggregatedScore < threshold && afterRisk.aggregatedScore >= threshold;
  const escalatedAboveHigh =
    beforeRisk.aggregatedScore >= threshold &&
    afterRisk.aggregatedScore >= threshold &&
    afterRisk.aggregatedScore > beforeRisk.aggregatedScore;

  if (!crossedIntoHigh && !escalatedAboveHigh) {
    return null;
  }

  const delta = Math.round((afterRisk.aggregatedScore - beforeRisk.aggregatedScore) * 10) / 10;
  const topDriver = afterRisk.contributions[0];

  return {
    id: `risk-alert-${afterCorp.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    corporationId: afterCorp.id,
    corporationName: afterCorp.name,
    triggerAction,
    triggerLabel,
    previousScore: beforeRisk.aggregatedScore,
    newScore: afterRisk.aggregatedScore,
    delta,
    threshold,
    topDriverName: topDriver?.entityName,
    topDriverJurisdiction: topDriver?.jurisdiction,
    timestamp: new Date().toISOString(),
  };
}
