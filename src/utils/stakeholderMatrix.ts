import type { CorporateEntity, Corporation } from '../types/corporate';
import { screenEntityAgainstSanctions } from './sanctionsScreening';

export type StakeholderRiskSeverity = 'low' | 'moderate' | 'elevated' | 'critical';

export interface StakeholderHeatmapCell {
  row: number;
  col: number;
  /** Center X in 0..100 voting-power space */
  votingCenter: number;
  /** Center Y in 0..100 influence space */
  influenceCenter: number;
  /** Combined voting-power & stakeholder risk intensity (0..1) */
  intensity: number;
  /** Highest risk tier dominating this cell */
  severity: StakeholderRiskSeverity;
  fillRgba: string;
}

export type StakeholderQuadrantId =
  | 'power-broker'
  | 'operational-driver'
  | 'voting-anchor'
  | 'advisory-oversight';

export interface StakeholderQuadrantMeta {
  id: StakeholderQuadrantId;
  label: string;
  shortLabel: string;
  description: string;
  fillHex: string;
  accentHex: string;
  textClass: string;
}

export const STAKEHOLDER_QUADRANTS: StakeholderQuadrantMeta[] = [
  {
    id: 'power-broker',
    label: 'Key Power Brokers',
    shortLabel: 'Power Brokers',
    description: 'High strategic influence paired with decisive board or voting control',
    fillHex: 'rgba(109, 40, 217, 0.09)',
    accentHex: '#6D28D9',
    textClass: 'text-violet-800',
  },
  {
    id: 'operational-driver',
    label: 'Operational Drivers',
    shortLabel: 'Operational',
    description: 'High executive & operational authority with delegated management mandate',
    fillHex: 'rgba(3, 105, 161, 0.08)',
    accentHex: '#0369A1',
    textClass: 'text-sky-800',
  },
  {
    id: 'voting-anchor',
    label: 'Voting Anchors',
    shortLabel: 'Voting Anchors',
    description: 'Significant voting bloc, chair veto, or fiduciary blockholder authority',
    fillHex: 'rgba(180, 83, 9, 0.09)',
    accentHex: '#B45309',
    textClass: 'text-amber-800',
  },
  {
    id: 'advisory-oversight',
    label: 'Advisory & Oversight',
    shortLabel: 'Oversight',
    description: 'Independent committee oversight, audit governance, and specialist counsel',
    fillHex: 'rgba(71, 85, 105, 0.07)',
    accentHex: '#475569',
    textClass: 'text-slate-700',
  },
];

export const STAKEHOLDER_QUADRANT_BY_ID: Record<
  StakeholderQuadrantId,
  StakeholderQuadrantMeta
> = Object.fromEntries(
  STAKEHOLDER_QUADRANTS.map((q) => [q.id, q])
) as Record<StakeholderQuadrantId, StakeholderQuadrantMeta>;

export interface StakeholderMatrixEntry {
  entityId: string;
  name: string;
  roleTitle: string;
  entityType: 'executive' | 'board';
  jurisdiction: string;
  /** Strategic & operational influence score (0-100, Y-axis) */
  influenceScore: number;
  /** Voting & governance control score (0-100, X-axis) */
  votingPowerScore: number;
  /** Disclosed voting/equity stake percentage if present */
  disclosedVotingPct: number | null;
  quadrant: StakeholderQuadrantId;
  quadrantLabel: string;
  accentHex: string;
  directEntityLinksCount: number;
  isLinkedToSelectedEntity: boolean;
  hasInterlock: boolean;
  rationale: string;
  /** Governance & jurisdictional risk exposure score (0-100) */
  riskExposureScore: number;
  /** Semantic risk severity tier */
  riskSeverity: StakeholderRiskSeverity;
  /** Weighted Voting-Power × Risk Exposure concentration index (0-100) */
  votingRiskComposite: number;
  /** Key contributing governance/exposure drivers */
  riskFactors: string[];
  /** Slight deterministic plot offsets to avoid visual point overlap */
  plotX: number;
  plotY: number;
}

export interface StakeholderMatrixSummary {
  corporationId: string;
  entries: StakeholderMatrixEntry[];
  countsByQuadrant: Record<StakeholderQuadrantId, number>;
  influenceThreshold: number;
  votingThreshold: number;
  topPowerBroker: StakeholderMatrixEntry | null;
  topRiskExposureStakeholder: StakeholderMatrixEntry | null;
  averageInfluence: number;
  averageVotingPower: number;
  averageRiskExposure: number;
  heatmapGrid: StakeholderHeatmapCell[];
}

function clampScore(value: number): number {
  return Math.max(8, Math.min(98, Math.round(value)));
}

function extractVotingPctFromText(text: string | undefined): number | null {
  if (!text) return null;
  const match = text.match(/([\d.]+)\s*%/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 100 ? parsed : null;
}

export function classifyStakeholderQuadrant(
  influenceScore: number,
  votingPowerScore: number,
  influenceThreshold = 55,
  votingThreshold = 55
): StakeholderQuadrantId {
  const highInfluence = influenceScore >= influenceThreshold;
  const highVoting = votingPowerScore >= votingThreshold;
  if (highInfluence && highVoting) return 'power-broker';
  if (highInfluence && !highVoting) return 'operational-driver';
  if (!highInfluence && highVoting) return 'voting-anchor';
  return 'advisory-oversight';
}

function scoreExecutiveOrBoardMember(
  corporation: Corporation,
  entity: CorporateEntity,
  selectedEntityId?: string
): Omit<StakeholderMatrixEntry, 'quadrant' | 'quadrantLabel' | 'accentHex' | 'plotX' | 'plotY'> {
  const roleLower = `${entity.roleOrSector} ${entity.summary} ${(entity.affiliations ?? []).join(' ')}`.toLowerCase();
  const incidentEdges = corporation.edges.filter(
    (e) => e.source === entity.id || e.target === entity.id
  );
  const directEntityLinksCount = incidentEdges.length;

  const isLinkedToSelectedEntity = Boolean(
    selectedEntityId &&
      (entity.id === selectedEntityId ||
        selectedEntityId === corporation.rootEntityId ||
        incidentEdges.some(
          (e) => e.source === selectedEntityId || e.target === selectedEntityId
        ))
  );

  // Extract disclosed voting/equity percentage from entity, edges, or metricValue
  const edgeStake = incidentEdges.find(
    (e) => typeof e.ownershipPct === 'number' && e.ownershipPct > 0
  )?.ownershipPct;
  const textStake =
    extractVotingPctFromText(entity.metricValue) ??
    extractVotingPctFromText(incidentEdges.map((e) => e.label).join(' '));
  const disclosedVotingPct =
    typeof entity.ownershipPct === 'number' && entity.ownershipPct > 0
      ? entity.ownershipPct
      : typeof edgeStake === 'number'
        ? edgeStake
        : textStake;

  // 1. Strategic & Operational Influence Score (Y-axis)
  let influence = entity.type === 'executive' ? 68 : 44;
  const influenceDrivers: string[] = [];

  if (
    roleLower.includes('chief executive') ||
    /\bceo\b/.test(roleLower) ||
    roleLower.includes('managing director')
  ) {
    if (roleLower.includes('division') || roleLower.includes('ceo,')) {
      influence = Math.max(influence, 78);
      influenceDrivers.push('Division CEO mandate');
    } else {
      influence = Math.max(influence, 90);
      influenceDrivers.push('Group CEO strategic authority');
    }
  } else if (
    roleLower.includes('chairman') ||
    roleLower.includes('chair of the board') ||
    roleLower.includes('executive chair')
  ) {
    influence = Math.max(influence, 76);
    influenceDrivers.push('Board chair agenda control');
  } else if (
    roleLower.includes('chief financial') ||
    /\bcfo\b/.test(roleLower) ||
    roleLower.includes('chief operating') ||
    /\bcoo\b/.test(roleLower) ||
    roleLower.includes('president')
  ) {
    influence = Math.max(influence, 80);
    influenceDrivers.push('C-suite capital & operating authority');
  } else if (roleLower.includes('lead') || roleLower.includes('audit')) {
    influence = Math.max(influence, 54);
    influenceDrivers.push('Lead committee oversight');
  }

  if (roleLower.includes('co-founder') || roleLower.includes('founder')) {
    influence += 10;
    influenceDrivers.push('Founder strategic sway');
  }

  influence += Math.min(10, Math.max(0, directEntityLinksCount - 1) * 4);
  if (entity.affiliations && entity.affiliations.length >= 3) {
    influence += 4;
  }

  // 2. Voting Power & Governance Control Score (X-axis)
  let voting = entity.type === 'board' ? 56 : 30;
  const votingDrivers: string[] = [];

  if (disclosedVotingPct !== null) {
    // Non-linear boost: >=5% is meaningful, >=20% is dominant voting control
    const votingBoost = Math.min(44, Math.round(Math.sqrt(disclosedVotingPct) * 8.2));
    voting = Math.max(voting, 48 + votingBoost);
    votingDrivers.push(`${disclosedVotingPct}% disclosed voting/equity bloc`);
  }

  if (roleLower.includes('controlling') || roleLower.includes('class b') || roleLower.includes('double voting')) {
    voting += 18;
    votingDrivers.push('Super-voting / controlling share class');
  }
  if (
    roleLower.includes('chair') &&
    !roleLower.includes('audit chair')
  ) {
    voting += 16;
    votingDrivers.push('Board chairmanship & casting agenda vote');
  } else if (roleLower.includes('vice chair') || roleLower.includes('lead')) {
    voting += 10;
    votingDrivers.push('Senior governance & committee vote');
  }

  if (
    entity.type === 'executive' &&
    (roleLower.includes('board of directors') ||
      roleLower.includes('executive chair') ||
      roleLower.includes('chairman'))
  ) {
    voting += 26;
    votingDrivers.push('Dual executive & board voting seat');
  }

  if (entity.interlockKey) {
    voting += 6;
    votingDrivers.push('Cross-corporation board interlock');
  }

  const finalInfluence = clampScore(influence);
  const finalVoting = clampScore(voting);

  // 3. Governance & Jurisdictional Risk Exposure Score (0-100)
  const riskFactors: string[] = [];
  let riskExposure = 22;

  // Dual-class / super-voting concentration risk
  if (roleLower.includes('controlling') || roleLower.includes('class b') || roleLower.includes('double voting')) {
    riskExposure += 24;
    riskFactors.push('Super-voting / dual-class control concentration');
  } else if (disclosedVotingPct !== null && disclosedVotingPct >= 15) {
    riskExposure += 18;
    riskFactors.push(`${disclosedVotingPct}% concentrated voting block`);
  }

  // Combined Chair + CEO governance concentration
  if (
    entity.type === 'executive' &&
    (roleLower.includes('chairman') || roleLower.includes('chair of the board') || roleLower.includes('executive chair'))
  ) {
    riskExposure += 16;
    riskFactors.push('Combined Chair / Executive mandate');
  }

  // Interlock / overboarding exposure
  if (entity.interlockKey) {
    riskExposure += 14;
    riskFactors.push('Cross-corporation board interlock');
  }

  // Jurisdictional / sanctions proximity
  const sanctionsCheck = screenEntityAgainstSanctions(entity);
  if (sanctionsCheck.hasPotentialMatch) {
    riskExposure += sanctionsCheck.status === 'high-confidence-match' ? 28 : 16;
    riskFactors.push('Sanctions / regulatory watchlist proximity');
  }

  const jurLower = entity.jurisdiction.toLowerCase();
  if (
    jurLower.includes('cayman') ||
    jurLower.includes('bermuda') ||
    jurLower.includes('jersey') ||
    jurLower.includes('luxembourg') ||
    jurLower.includes('delaware')
  ) {
    riskExposure += 7;
    riskFactors.push(`Elevated holding domicile (${entity.jurisdiction})`);
  }

  if (directEntityLinksCount >= 3) {
    riskExposure += 8;
    riskFactors.push(`${directEntityLinksCount} direct control links`);
  }

  const finalRiskExposure = clampScore(riskExposure);
  const riskSeverity: StakeholderRiskSeverity =
    finalRiskExposure >= 65
      ? 'critical'
      : finalRiskExposure >= 48
        ? 'elevated'
        : finalRiskExposure >= 32
          ? 'moderate'
          : 'low';

  const votingRiskComposite = clampScore(finalVoting * 0.55 + finalRiskExposure * 0.45);
  if (riskFactors.length === 0) {
    riskFactors.push('Standard fiduciary governance profile');
  }

  const rationaleParts = [...votingDrivers.slice(0, 1), ...influenceDrivers.slice(0, 1)];
  const rationale =
    rationaleParts.length > 0
      ? rationaleParts.join(' · ')
      : entity.type === 'board'
        ? 'Independent fiduciary board director exercising committee governance.'
        : 'Senior operating executive executing group divisional strategy.';

  return {
    entityId: entity.id,
    name: entity.name,
    roleTitle: entity.roleOrSector,
    entityType: entity.type === 'board' ? 'board' : 'executive',
    jurisdiction: entity.jurisdiction,
    influenceScore: finalInfluence,
    votingPowerScore: finalVoting,
    disclosedVotingPct,
    directEntityLinksCount,
    isLinkedToSelectedEntity,
    hasInterlock: Boolean(entity.interlockKey),
    rationale,
    riskExposureScore: finalRiskExposure,
    riskSeverity,
    votingRiskComposite,
    riskFactors,
  };
}

export function getStakeholderRiskColor(severity: StakeholderRiskSeverity): string {
  switch (severity) {
    case 'critical':
      return '#DC2626';
    case 'elevated':
      return '#EA580C';
    case 'moderate':
      return '#D97706';
    default:
      return '#059669';
  }
}

/**
 * Generates an interpolated 6×6 2D visual heatmap grid over the Influence × Voting Power
 * plane weighted by each stakeholder's Voting Power and Risk Exposure concentration.
 */
export function buildStakeholderMatrixHeatmapGrid(
  entries: StakeholderMatrixEntry[],
  gridSize = 6
): StakeholderHeatmapCell[] {
  const safeGrid = Math.max(4, Math.min(10, Math.round(gridSize)));
  const cells: StakeholderHeatmapCell[] = [];
  const step = 100 / safeGrid;

  for (let row = 0; row < safeGrid; row += 1) {
    // row 0 = top (high influence ~92), row gridSize-1 = bottom (low influence ~8)
    const influenceCenter = 100 - (row + 0.5) * step;
    for (let col = 0; col < safeGrid; col += 1) {
      const votingCenter = (col + 0.5) * step;

      // Subtle structural gradient reflecting intrinsic voting-power concentration (higher right/top-right)
      const baseline = ((votingCenter / 100) * 0.55 + (influenceCenter / 100) * 0.25) * 0.34;

      let localHeat = baseline;
      let weightedRiskSum = 0;
      let weightSum = 0;

      for (const entry of entries) {
        const dist = Math.hypot(
          entry.plotX - votingCenter,
          entry.plotY - influenceCenter
        );
        const sigma = 24;
        const kernel = Math.exp(-(dist * dist) / (2 * sigma * sigma));
        const powerRiskWeight = (entry.votingRiskComposite / 100) * 0.85;
        localHeat += kernel * powerRiskWeight;
        weightedRiskSum += kernel * entry.riskExposureScore;
        weightSum += kernel;
      }

      const intensity = Math.max(0.06, Math.min(1, localHeat));
      const dominantRisk =
        weightSum > 0.08
          ? weightedRiskSum / weightSum
          : votingCenter * 0.45 + influenceCenter * 0.2;

      const severity: StakeholderRiskSeverity =
        intensity >= 0.72 || dominantRisk >= 64
          ? 'critical'
          : intensity >= 0.5 || dominantRisk >= 48
            ? 'elevated'
            : intensity >= 0.3 || dominantRisk >= 32
              ? 'moderate'
              : 'low';

      const alpha = Math.round((0.08 + intensity * 0.34) * 100) / 100;
      const fillRgba =
        severity === 'critical'
          ? `rgba(220, 38, 38, ${alpha})`
          : severity === 'elevated'
            ? `rgba(234, 88, 12, ${alpha})`
            : severity === 'moderate'
              ? `rgba(217, 119, 6, ${alpha})`
              : `rgba(16, 185, 129, ${alpha})`;

      cells.push({
        row,
        col,
        votingCenter,
        influenceCenter,
        intensity: Math.round(intensity * 1000) / 1000,
        severity,
        fillRgba,
      });
    }
  }

  return cells;
}

/**
 * Categorizes key executives and board members of a corporation across an interactive
 * 2×2 Influence vs. Voting Power stakeholder matrix.
 */
export function buildStakeholderMatrix(
  corporation: Corporation,
  options: {
    selectedEntityId?: string;
    influenceThreshold?: number;
    votingThreshold?: number;
  } = {}
): StakeholderMatrixSummary {
  const influenceThreshold = options.influenceThreshold ?? 55;
  const votingThreshold = options.votingThreshold ?? 55;

  const people = corporation.entities.filter(
    (e) => e.type === 'executive' || e.type === 'board'
  );

  const rawEntries = people.map((person) =>
    scoreExecutiveOrBoardMember(corporation, person, options.selectedEntityId)
  );

  // Deterministic anti-overlap spread when two entries land close to the exact same (x, y)
  const usedCoords: Array<{ x: number; y: number }> = [];
  const countsByQuadrant: Record<StakeholderQuadrantId, number> = {
    'power-broker': 0,
    'operational-driver': 0,
    'voting-anchor': 0,
    'advisory-oversight': 0,
  };

  const entries: StakeholderMatrixEntry[] = rawEntries.map((item, idx) => {
    const quadrant = classifyStakeholderQuadrant(
      item.influenceScore,
      item.votingPowerScore,
      influenceThreshold,
      votingThreshold
    );
    countsByQuadrant[quadrant] += 1;
    const meta = STAKEHOLDER_QUADRANT_BY_ID[quadrant];

    let plotX = item.votingPowerScore;
    let plotY = item.influenceScore;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const collides = usedCoords.some(
        (pt) => Math.hypot(pt.x - plotX, pt.y - plotY) < 6.5
      );
      if (!collides) break;
      const angle = ((idx + attempt) * 1.9) % (Math.PI * 2);
      plotX = clampScore(item.votingPowerScore + Math.cos(angle) * (4 + attempt * 2));
      plotY = clampScore(item.influenceScore + Math.sin(angle) * (4 + attempt * 2));
    }
    usedCoords.push({ x: plotX, y: plotY });

    return {
      ...item,
      quadrant,
      quadrantLabel: meta.label,
      accentHex: meta.accentHex,
      plotX,
      plotY,
    };
  });

  entries.sort(
    (a, b) =>
      b.influenceScore + b.votingPowerScore - (a.influenceScore + a.votingPowerScore)
  );

  const count = Math.max(1, entries.length);
  const averageInfluence =
    entries.length > 0
      ? Math.round(
          (entries.reduce((s, e) => s + e.influenceScore, 0) / count) * 10
        ) / 10
      : 0;
  const averageVotingPower =
    entries.length > 0
      ? Math.round(
          (entries.reduce((s, e) => s + e.votingPowerScore, 0) / count) * 10
        ) / 10
      : 0;
  const averageRiskExposure =
    entries.length > 0
      ? Math.round(
          (entries.reduce((s, e) => s + e.riskExposureScore, 0) / count) * 10
        ) / 10
      : 0;

  const topRiskExposureStakeholder =
    entries.length > 0
      ? [...entries].sort((a, b) => b.votingRiskComposite - a.votingRiskComposite)[0]
      : null;

  const heatmapGrid = buildStakeholderMatrixHeatmapGrid(entries, 6);

  return {
    corporationId: corporation.id,
    entries,
    countsByQuadrant,
    influenceThreshold,
    votingThreshold,
    topPowerBroker: entries[0] ?? null,
    topRiskExposureStakeholder,
    averageInfluence,
    averageVotingPower,
    averageRiskExposure,
    heatmapGrid,
  };
}
