import type { CorporateTimelineEvent, Corporation, TimelineEventCategory } from '../types/corporate.ts';
import {
  AGGREGATED_RISK_HIGH_THRESHOLD,
  type AggregatedCorporationRisk,
} from './aggregatedRisk.ts';

export interface ProjectedRiskEventMarker {
  id: string;
  date: string;
  displayDate: string;
  monthKey: string;
  monthLabel: string;
  title: string;
  category: TimelineEventCategory;
  counterparty?: string;
  dealValue?: string;
  summary: string;
  strategicImpact: string;
  relatedEntityId?: string;
  riskDelta: number;
}

export interface ProjectedRiskPoint {
  monthIndex: number;
  monthKey: string;
  monthLabel: string;
  baselineScore: number;
  projectedScore: number;
  stressScore: number;
  lowerBound: number;
  upperBound: number;
  deltaFromCurrent: number;
  eventDelta: number;
  events: ProjectedRiskEventMarker[];
}

export interface ProjectedRiskTrendResult {
  corporationId: string;
  anchorMonthKey: string;
  currentScore: number;
  month12Score: number;
  stressMonth12Score: number;
  netDelta: number;
  peakScore: number;
  peakMonthLabel: string;
  troughScore: number;
  troughMonthLabel: string;
  highRiskThreshold: number;
  breachesHighRisk: boolean;
  firstBreachMonthLabel: string | null;
  points: ProjectedRiskPoint[];
  catalysts: ProjectedRiskEventMarker[];
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function clampScore(value: number): number {
  return Math.max(5, Math.min(98, Math.round(value * 10) / 10));
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatMonthKey(year: number, monthZeroBased: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}`;
}

function formatMonthLabel(year: number, monthZeroBased: number): string {
  return `${SHORT_MONTHS[monthZeroBased]} '${String(year).slice(-2)}`;
}

/**
 * Infers a deterministic risk delta when an upcoming timeline event does not explicitly
 * specify projectedRiskDelta.
 */
function inferEventRiskDelta(
  event: CorporateTimelineEvent,
  corporation: Corporation
): number {
  if (typeof event.projectedRiskDelta === 'number' && Number.isFinite(event.projectedRiskDelta)) {
    return event.projectedRiskDelta;
  }

  const related = event.relatedEntityId
    ? corporation.entities.find((e) => e.id === event.relatedEntityId)
    : undefined;
  const isCrossBorder = Boolean(related && related.jurisdiction.includes('/'));

  switch (event.category) {
    case 'acquisition':
      return isCrossBorder ? 4.6 : 3.2;
    case 'joint-venture':
      return isCrossBorder ? 3.8 : 2.5;
    case 'divestiture':
      return -3.2;
    case 'milestone':
    default:
      return 1.2;
  }
}

/**
 * Computes a deterministic 12-month Projected Risk Trend starting from the current month
 * (default anchor: 2026-12) by combining the corporation's live Aggregated Jurisdiction Risk
 * with upcoming scheduled corporate events in the timeline.
 */
export function buildProjectedRiskTrend(
  corporation: Corporation,
  aggregatedRisk: AggregatedCorporationRisk,
  upcomingEvents: CorporateTimelineEvent[],
  anchorYear = 2026,
  anchorMonthZeroBased = 11 // December 2026
): ProjectedRiskTrendResult {
  const currentScore = clampScore(aggregatedRisk.aggregatedScore);

  // Build 12 monthly slots (Month 0 = anchor month, Month 11 = +11 months -> 12-month horizon)
  const monthSlots: Array<{
    monthIndex: number;
    year: number;
    monthZeroBased: number;
    monthKey: string;
    monthLabel: string;
  }> = [];

  for (let i = 0; i < 12; i++) {
    const totalMonths = anchorYear * 12 + anchorMonthZeroBased + i;
    const year = Math.floor(totalMonths / 12);
    const monthZeroBased = totalMonths % 12;
    monthSlots.push({
      monthIndex: i,
      year,
      monthZeroBased,
      monthKey: formatMonthKey(year, monthZeroBased),
      monthLabel: formatMonthLabel(year, monthZeroBased),
    });
  }

  const slotMap = new Map(monthSlots.map((s) => [s.monthKey, s]));

  // Bucket upcoming events into matching 12-month horizon slots
  const eventsByMonth = new Map<string, ProjectedRiskEventMarker[]>();
  const catalysts: ProjectedRiskEventMarker[] = [];

  const sortedUpcoming = [...upcomingEvents].sort((a, b) => a.date.localeCompare(b.date));
  for (const ev of sortedUpcoming) {
    const monthKey = ev.date.slice(0, 7);
    const slot = slotMap.get(monthKey);
    if (!slot) continue;

    const riskDelta = roundOne(inferEventRiskDelta(ev, corporation));
    const marker: ProjectedRiskEventMarker = {
      id: ev.id,
      date: ev.date,
      displayDate: ev.displayDate,
      monthKey: slot.monthKey,
      monthLabel: slot.monthLabel,
      title: ev.title,
      category: ev.category,
      counterparty: ev.counterparty,
      dealValue: ev.dealValue,
      summary: ev.summary,
      strategicImpact: ev.strategicImpact,
      relatedEntityId: ev.relatedEntityId,
      riskDelta,
    };

    const existing = eventsByMonth.get(slot.monthKey) ?? [];
    existing.push(marker);
    eventsByMonth.set(slot.monthKey, existing);
    catalysts.push(marker);
  }

  // Structural drift per month based on high-risk subsidiary ratio
  const highRiskRatio =
    aggregatedRisk.unitCount > 0
      ? aggregatedRisk.highRiskUnitCount / aggregatedRisk.unitCount
      : 0;
  const monthlyBaselineDrift =
    highRiskRatio >= 0.4 ? 0.35 : highRiskRatio >= 0.2 ? 0.15 : -0.05;

  // Running state across the 12-month projection
  let runningProjected = currentScore;
  let runningStress = currentScore;
  let transientShockCarry = 0;

  const points: ProjectedRiskPoint[] = monthSlots.map((slot) => {
    const monthEvents = eventsByMonth.get(slot.monthKey) ?? [];
    const rawEventDelta = monthEvents.reduce((sum, ev) => sum + ev.riskDelta, 0);

    // Status-quo baseline drifts gently without event shocks
    const baselineScore = clampScore(
      currentScore + monthlyBaselineDrift * slot.monthIndex
    );

    if (slot.monthIndex > 0) {
      // Previous acute spikes slightly mean-revert (18% integration normalization per month)
      const normalization = -transientShockCarry * 0.18;
      transientShockCarry = transientShockCarry * 0.82 + rawEventDelta * 0.55;

      runningProjected = clampScore(
        runningProjected + monthlyBaselineDrift + rawEventDelta + normalization
      );

      // Stress scenario amplifies upward shocks by 1.35x and softens relief events by 0.65x
      const stressEventDelta =
        rawEventDelta >= 0 ? rawEventDelta * 1.35 : rawEventDelta * 0.65;
      runningStress = clampScore(
        runningStress +
          Math.max(0.25, monthlyBaselineDrift + 0.2) +
          stressEventDelta +
          normalization * 0.7
      );
    } else if (rawEventDelta !== 0) {
      runningProjected = clampScore(runningProjected + rawEventDelta);
      runningStress = clampScore(
        runningStress + (rawEventDelta >= 0 ? rawEventDelta * 1.35 : rawEventDelta * 0.65)
      );
    }

    const spread = roundOne(1.4 + slot.monthIndex * 0.48);
    const lowerBound = clampScore(runningProjected - spread);
    const upperBound = clampScore(runningProjected + spread);

    return {
      monthIndex: slot.monthIndex,
      monthKey: slot.monthKey,
      monthLabel: slot.monthLabel,
      baselineScore,
      projectedScore: runningProjected,
      stressScore: runningStress,
      lowerBound,
      upperBound,
      deltaFromCurrent: roundOne(runningProjected - currentScore),
      eventDelta: roundOne(rawEventDelta),
      events: monthEvents,
    };
  });

  let peakScore = points[0]?.projectedScore ?? currentScore;
  let peakMonthLabel = points[0]?.monthLabel ?? monthSlots[0].monthLabel;
  let troughScore = points[0]?.projectedScore ?? currentScore;
  let troughMonthLabel = points[0]?.monthLabel ?? monthSlots[0].monthLabel;
  let firstBreachMonthLabel: string | null = null;

  for (const pt of points) {
    if (pt.projectedScore > peakScore) {
      peakScore = pt.projectedScore;
      peakMonthLabel = pt.monthLabel;
    }
    if (pt.projectedScore < troughScore) {
      troughScore = pt.projectedScore;
      troughMonthLabel = pt.monthLabel;
    }
    if (
      firstBreachMonthLabel === null &&
      pt.projectedScore >= AGGREGATED_RISK_HIGH_THRESHOLD
    ) {
      firstBreachMonthLabel = pt.monthLabel;
    }
  }

  const lastPoint = points[points.length - 1];
  const month12Score = lastPoint ? lastPoint.projectedScore : currentScore;
  const stressMonth12Score = lastPoint ? lastPoint.stressScore : currentScore;

  return {
    corporationId: corporation.id,
    anchorMonthKey: monthSlots[0].monthKey,
    currentScore,
    month12Score,
    stressMonth12Score,
    netDelta: roundOne(month12Score - currentScore),
    peakScore,
    peakMonthLabel,
    troughScore,
    troughMonthLabel,
    highRiskThreshold: AGGREGATED_RISK_HIGH_THRESHOLD,
    breachesHighRisk: peakScore >= AGGREGATED_RISK_HIGH_THRESHOLD,
    firstBreachMonthLabel,
    points,
    catalysts,
  };
}
