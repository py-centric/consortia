import type { Corporation } from '../types/corporate.ts';
import {
  calculateAggregatedJurisdictionRisk,
  classifyAggregatedRiskBand,
  type AggregatedCorporationRisk,
  type SubsidiaryRiskContribution,
} from './aggregatedRisk.ts';
import { computeEsgPerformance } from './esgPerformance.ts';
import {
  computeGovernanceMaturity,
  GOVERNANCE_TARGET_BENCHMARK,
  type GovernanceIndicatorKey,
  type GovernanceMaturityAxis,
  type GovernanceMaturityProfile,
  type GovernanceMaturityTier,
} from './governanceMaturity.ts';

export type PolicyToggleKey =
  | 'increaseBoardDiversity'
  | 'divestHighRiskJurisdictions'
  | 'independentChairAndBoard'
  | 'adoptOneShareOneVote'
  | 'globalTaxAndComplianceDisclosure'
  | 'esgAndRiskClawbackPay'
  | 'sustainabilityEsgAudit';

export type SimulatedGovernanceIndicatorKey =
  | GovernanceIndicatorKey
  | 'carbonReductionGovernance';

export interface PolicySimulationOption {
  key: PolicyToggleKey;
  title: string;
  category:
    | 'Board Composition'
    | 'Jurisdiction Footprint'
    | 'Shareholder & Disclosure'
    | 'Sustainability & ESG';
  description: string;
  governanceImpactPreview: string;
  riskImpactPreview: string;
}

export interface SimulatedGovernanceAxis extends Omit<GovernanceMaturityAxis, 'key'> {
  key: SimulatedGovernanceIndicatorKey;
  baselineScore: number;
  simulatedDelta: number;
}

export interface SimulatedGovernanceProfile
  extends Omit<
    GovernanceMaturityProfile,
    'axes' | 'strongestAxis' | 'priorityGapAxis'
  > {
  axes: SimulatedGovernanceAxis[];
  strongestAxis: SimulatedGovernanceAxis;
  priorityGapAxis: SimulatedGovernanceAxis;
}

export interface EnvironmentalImpactSimulation {
  enabled: boolean;
  baselineEnvironmentalScore: number;
  simulatedEnvironmentalScore: number;
  environmentalDelta: number;
  baselineEsgComposite: number;
  simulatedEsgComposite: number;
  projectedCarbonReductionPct: number;
  carbonAlignmentTier:
    | 'Net-Zero Aligned'
    | 'Transition Accelerating'
    | 'Paris-Tracked'
    | 'Baseline Disclosure';
  carbonAlignmentTextClass: string;
  reportingStandard: string;
  initiatives: string[];
}

export interface ImpactSimulationResult {
  corporationId: string;
  activePolicies: PolicyToggleKey[];
  isSimulated: boolean;
  baselineRisk: AggregatedCorporationRisk;
  simulatedRisk: AggregatedCorporationRisk;
  riskDelta: number;
  divestedEntityNames: string[];
  baselineGovernance: GovernanceMaturityProfile;
  simulatedGovernance: SimulatedGovernanceProfile;
  governanceDelta: number;
  environmentalImpact: EnvironmentalImpactSimulation;
  policyOptions: PolicySimulationOption[];
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampAxisScore(value: number): number {
  return Math.max(20, Math.min(98, Math.round(value)));
}

function classifyMaturityTier(score: number): {
  tier: GovernanceMaturityTier;
  colorHex: string;
  textClass: string;
} {
  if (score >= 82) {
    return { tier: 'Leading', colorHex: '#0F766E', textClass: 'text-teal-700' };
  }
  if (score >= 70) {
    return { tier: 'Established', colorHex: '#304FD6', textClass: 'text-indigo-700' };
  }
  if (score >= 55) {
    return { tier: 'Developing', colorHex: '#D97706', textClass: 'text-amber-700' };
  }
  return { tier: 'Watchlist', colorHex: '#DC2626', textClass: 'text-red-700' };
}

/**
 * Computes simulated Aggregated Jurisdiction Risk when policy toggles are applied.
 */
function simulateJurisdictionRisk(
  baseline: AggregatedCorporationRisk,
  activeSet: Set<PolicyToggleKey>
): { simulated: AggregatedCorporationRisk; divestedEntityNames: string[] } {
  if (activeSet.size === 0) {
    return { simulated: baseline, divestedEntityNames: [] };
  }

  const divestedEntityNames: string[] = [];
  let workingContributions: SubsidiaryRiskContribution[] = baseline.contributions.map((c) => ({
    ...c,
  }));

  if (activeSet.has('divestHighRiskJurisdictions') && workingContributions.length > 0) {
    // Identify elevated-risk operating units (isHighRisk or score >= 56); if none exist, target top exposure unit >= 46
    const explicitHigh = workingContributions.filter(
      (c) => c.isHighRisk || c.individualRiskScore >= 56
    );
    const highestUnit = [...workingContributions].sort(
      (a, b) => b.individualRiskScore - a.individualRiskScore
    )[0];

    const divestIds = new Set<string>(
      explicitHigh.length > 0
        ? explicitHigh.map((c) => c.entityId)
        : highestUnit && highestUnit.individualRiskScore >= 44
          ? [highestUnit.entityId]
          : []
    );

    const remaining = workingContributions.filter((c) => {
      if (divestIds.has(c.entityId)) {
        divestedEntityNames.push(c.entityName);
        return false;
      }
      return true;
    });

    if (remaining.length > 0) {
      workingContributions = remaining.map((c) => ({
        ...c,
        // Ring-fencing cross-border exposure lowers residual contagion by ~4 pts
        individualRiskScore: Math.max(18, roundOne(c.individualRiskScore - 3.5)),
        isHighRisk: c.individualRiskScore - 3.5 >= 70,
      }));
    } else {
      // Every unit was high-risk: simulate restructuring into OECD ring-fenced holding (-32% risk reduction)
      workingContributions = workingContributions.map((c) => {
        const reducedScore = Math.max(24, roundOne(c.individualRiskScore * 0.68));
        return {
          ...c,
          individualRiskScore: reducedScore,
          isHighRisk: reducedScore >= 70,
          tierKey:
            reducedScore >= 70
              ? 'risk-elevated'
              : reducedScore >= 40
                ? 'risk-moderate'
                : 'risk-low',
          tierLabel:
            reducedScore >= 70
              ? 'High Jurisdiction Risk'
              : reducedScore >= 40
                ? 'Moderate Jurisdiction Risk'
                : 'Low Jurisdiction Risk',
        };
      });
    }
  }

  // Additional governance-driven risk damping across operating units
  let governanceRiskDamping = 0;
  if (activeSet.has('globalTaxAndComplianceDisclosure')) governanceRiskDamping += 3.2;
  if (activeSet.has('sustainabilityEsgAudit')) governanceRiskDamping += 2.4;
  if (activeSet.has('independentChairAndBoard')) governanceRiskDamping += 1.6;
  if (activeSet.has('esgAndRiskClawbackPay')) governanceRiskDamping += 1.3;
  if (activeSet.has('increaseBoardDiversity')) governanceRiskDamping += 0.8;
  if (activeSet.has('adoptOneShareOneVote')) governanceRiskDamping += 0.6;

  if (workingContributions.length === 0) {
    const rawFallback = activeSet.has('divestHighRiskJurisdictions')
      ? baseline.aggregatedScore * 0.72
      : baseline.aggregatedScore;
    const finalFallback = Math.max(12, roundOne(rawFallback - governanceRiskDamping));
    const { band, bandLabel } = classifyAggregatedRiskBand(finalFallback);
    return {
      simulated: {
        ...baseline,
        aggregatedScore: finalFallback,
        band,
        bandLabel,
      },
      divestedEntityNames,
    };
  }

  const totalWeight = workingContributions.reduce((sum, c) => sum + c.effectiveOwnershipPct, 0);
  let weightedSum = 0;

  const recalculated: SubsidiaryRiskContribution[] = workingContributions.map(
    (c): SubsidiaryRiskContribution => {
      const adjustedScore = Math.max(14, roundOne(c.individualRiskScore - governanceRiskDamping));
      const normRatio = totalWeight > 0 ? c.effectiveOwnershipPct / totalWeight : 0;
      const weightedContribution = normRatio * adjustedScore;
      weightedSum += weightedContribution;
      const isHighRisk = adjustedScore >= 70;

    return {
      ...c,
      individualRiskScore: adjustedScore,
      isHighRisk,
      tierKey: isHighRisk
        ? 'risk-elevated'
        : adjustedScore >= 40
          ? 'risk-moderate'
          : 'risk-low',
      tierLabel: isHighRisk
        ? 'High Jurisdiction Risk'
        : adjustedScore >= 40
          ? 'Moderate Jurisdiction Risk'
          : 'Low Jurisdiction Risk',
      weightPct: roundOne(normRatio * 100),
      weightedContribution: roundOne(weightedContribution),
    };
  });

  recalculated.sort((a, b) => b.weightedContribution - a.weightedContribution);

  const aggregatedScore = Math.max(12, Math.min(100, roundOne(weightedSum)));
  const { band, bandLabel } = classifyAggregatedRiskBand(aggregatedScore);

  return {
    simulated: {
      corporationId: baseline.corporationId,
      aggregatedScore,
      band,
      bandLabel,
      unitCount: recalculated.length,
      highRiskUnitCount: recalculated.filter((c) => c.isHighRisk).length,
      totalOwnershipWeight: roundOne(totalWeight),
      topRiskDriver: recalculated[0] ?? null,
      contributions: recalculated,
    },
    divestedEntityNames,
  };
}

/**
 * Recalculates both the 6-axis Governance Maturity profile and Aggregated Jurisdiction Risk
 * in real time based on active policy toggles.
 */
export function simulatePolicyImpact(
  corporation: Corporation,
  allCorporations: Corporation[],
  activePolicies: PolicyToggleKey[]
): ImpactSimulationResult {
  const activeSet = new Set<PolicyToggleKey>(activePolicies);
  const baselineRisk = calculateAggregatedJurisdictionRisk(corporation);
  const baselineGovernance = computeGovernanceMaturity(corporation, allCorporations);

  const { simulated: simulatedRisk, divestedEntityNames } = simulateJurisdictionRisk(
    baselineRisk,
    activeSet
  );

  // Calculate additive governance deltas with diminishing headroom near 98
  const axisDeltas: Record<GovernanceIndicatorKey, number> = {
    boardDiversity: 0,
    independentDirectorRatio: 0,
    policyTransparency: 0,
    auditRiskOversight: 0,
    shareholderRights: 0,
    executiveAlignment: 0,
  };

  const metricOverrides: Partial<Record<GovernanceIndicatorKey, string>> = {};

  const getAxisBase = (key: GovernanceIndicatorKey): number =>
    baselineGovernance.axes.find((a) => a.key === key)?.score ?? 75;

  if (activeSet.has('increaseBoardDiversity')) {
    const baseDiv = getAxisBase('boardDiversity');
    axisDeltas.boardDiversity += Math.max(6, Math.round((96 - baseDiv) * 0.52));
    axisDeltas.independentDirectorRatio += 4;
    axisDeltas.policyTransparency += 2;
    metricOverrides.boardDiversity = 'Simulated ≥50% diverse NED target';
  }

  if (activeSet.has('divestHighRiskJurisdictions')) {
    const riskReduction = Math.max(0, baselineRisk.aggregatedScore - simulatedRisk.aggregatedScore);
    axisDeltas.auditRiskOversight += Math.max(5, Math.min(12, Math.round(4 + riskReduction * 0.45)));
    axisDeltas.policyTransparency += 3;
    axisDeltas.executiveAlignment += 2;
    metricOverrides.auditRiskOversight =
      divestedEntityNames.length > 0
        ? `Divested ${divestedEntityNames.length} elevated-risk unit(s)`
        : 'OECD ring-fenced compliance controls';
  }

  if (activeSet.has('independentChairAndBoard')) {
    const baseInd = getAxisBase('independentDirectorRatio');
    axisDeltas.independentDirectorRatio += Math.max(5, Math.round((96 - baseInd) * 0.5));
    axisDeltas.auditRiskOversight += 6;
    axisDeltas.shareholderRights += 4;
    metricOverrides.independentDirectorRatio = 'Independent Chair · ≥85% indep. NEDs';
  }

  if (activeSet.has('adoptOneShareOneVote')) {
    const baseRights = getAxisBase('shareholderRights');
    // Dual-class / control-bloc companies gain major shareholder-rights uplift
    axisDeltas.shareholderRights += Math.max(6, Math.round((94 - baseRights) * 0.65));
    axisDeltas.executiveAlignment += 4;
    axisDeltas.policyTransparency += 2;
    metricOverrides.shareholderRights = 'Simulated One-Share-One-Vote parity';
  }

  if (activeSet.has('globalTaxAndComplianceDisclosure')) {
    const baseTrans = getAxisBase('policyTransparency');
    axisDeltas.policyTransparency += Math.max(5, Math.round((96 - baseTrans) * 0.52));
    axisDeltas.auditRiskOversight += 5;
    metricOverrides.policyTransparency = 'CbCR Tax + CSRD + AI Safety Audit';
  }

  if (activeSet.has('esgAndRiskClawbackPay')) {
    const baseExec = getAxisBase('executiveAlignment');
    axisDeltas.executiveAlignment += Math.max(5, Math.round((96 - baseExec) * 0.52));
    axisDeltas.auditRiskOversight += 3;
    axisDeltas.shareholderRights += 3;
    metricOverrides.executiveAlignment = 'Multi-year ROIC/ESG LTIP + Clawbacks';
  }

  // Compute baseline ESG & simulated Sustainability / ESG Audit environmental impact
  const esgBaseline = computeEsgPerformance(corporation, allCorporations);
  const envPillar = esgBaseline.pillars.find((p) => p.key === 'environmental');
  const socPillar = esgBaseline.pillars.find((p) => p.key === 'social');
  const baselineEnvScore = envPillar?.score ?? 72;
  const baselineSocScore = socPillar?.score ?? 75;
  const isEsgAuditEnabled = activeSet.has('sustainabilityEsgAudit');

  const baseEnvLift = Math.max(6, Math.round((98 - baselineEnvScore) * 0.44));
  const synergyLift =
    (activeSet.has('esgAndRiskClawbackPay') ? 1.5 : 0) +
    (activeSet.has('globalTaxAndComplianceDisclosure') ? 1.0 : 0);
  const simulatedEnvScore = isEsgAuditEnabled
    ? Math.min(98, roundOne(baselineEnvScore + baseEnvLift + synergyLift))
    : baselineEnvScore;
  const envDelta = roundOne(simulatedEnvScore - baselineEnvScore);
  const projectedCarbonReductionPct = isEsgAuditEnabled
    ? Math.round(Math.max(18, Math.min(48, 16 + (100 - baselineEnvScore) * 0.58)))
    : 0;

  const carbonAlignmentMeta: {
    tier: EnvironmentalImpactSimulation['carbonAlignmentTier'];
    textClass: string;
  } = !isEsgAuditEnabled
    ? { tier: 'Baseline Disclosure', textClass: 'text-slate-600' }
    : simulatedEnvScore >= 88
      ? { tier: 'Net-Zero Aligned', textClass: 'text-emerald-700' }
      : simulatedEnvScore >= 78
        ? { tier: 'Transition Accelerating', textClass: 'text-teal-700' }
        : simulatedEnvScore >= 65
          ? { tier: 'Paris-Tracked', textClass: 'text-indigo-700' }
          : { tier: 'Baseline Disclosure', textClass: 'text-amber-700' };

  const primaryEnvMetric = envPillar?.subMetrics[0];
  const carbonInitiatives = [
    `SBTi-verified Scope 1-3 carbon audit targeting −${projectedCarbonReductionPct || Math.round(Math.max(18, Math.min(48, 16 + (100 - baselineEnvScore) * 0.58)))}% emissions intensity`,
    primaryEnvMetric
      ? `Accelerate ${primaryEnvMetric.label} (${primaryEnvMetric.value}) with 24/7 renewable PPAs & supplier abatement`
      : 'Mandate 24/7 renewable power procurement and Tier-1 supplier decarbonization covenants',
    'Establish Board Climate & Sustainability Audit Committee with internal shadow carbon pricing',
  ];

  if (isEsgAuditEnabled) {
    const baseTrans = getAxisBase('policyTransparency');
    axisDeltas.policyTransparency += Math.max(5, Math.round((96 - baseTrans) * 0.36));
    axisDeltas.auditRiskOversight += 5;
    axisDeltas.executiveAlignment += 4;
    axisDeltas.boardDiversity += 2;
    metricOverrides.policyTransparency = 'ISSB S2 / CSRD Carbon Audit';
    metricOverrides.auditRiskOversight = `Scope 1-3 Assurance (−${projectedCarbonReductionPct}% CO2e)`;
    if (!metricOverrides.executiveAlignment) {
      metricOverrides.executiveAlignment = 'Carbon-Reduction KPIs in LTIP';
    }
  }

  const simulatedAxes: SimulatedGovernanceAxis[] = baselineGovernance.axes.map((axis) => {
    const nextScore =
      activeSet.size === 0 ? axis.score : clampAxisScore(axis.score + axisDeltas[axis.key]);
    return {
      ...axis,
      score: nextScore,
      baselineScore: axis.score,
      simulatedDelta: nextScore - axis.score,
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: metricOverrides[axis.key] ?? axis.metricValue,
    };
  });

  if (isEsgAuditEnabled) {
    const roundedSimEnv = clampAxisScore(simulatedEnvScore);
    const roundedBaseEnv = clampAxisScore(baselineEnvScore);
    simulatedAxes.push({
      key: 'carbonReductionGovernance',
      indicator: 'Carbon & ESG Initiatives',
      shortLabel: 'Carbon & ESG',
      score: roundedSimEnv,
      baselineScore: roundedBaseEnv,
      simulatedDelta: roundedSimEnv - roundedBaseEnv,
      peerAverage: envPillar?.peerBenchmark ?? 77,
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: `−${projectedCarbonReductionPct}% Scope 1-3 target`,
      evidence: `Simulated Sustainability & ESG Audit elevates ${corporation.shortName} environmental score from ${baselineEnvScore} to ${simulatedEnvScore} (${carbonAlignmentMeta.tier}) via ${carbonInitiatives[0].toLowerCase()} and board-level carbon pricing oversight.`,
    });
  }

  const overallScore = roundOne(
    simulatedAxes.reduce((sum, a) => sum + a.score, 0) / simulatedAxes.length
  );
  const sortedAxes = [...simulatedAxes].sort((a, b) => b.score - a.score);
  const tierMeta = classifyMaturityTier(overallScore);

  const simulatedEsgComposite = isEsgAuditEnabled
    ? roundOne((simulatedEnvScore + baselineSocScore + overallScore) / 3)
    : esgBaseline.compositeScore;

  const environmentalImpact: EnvironmentalImpactSimulation = {
    enabled: isEsgAuditEnabled,
    baselineEnvironmentalScore: baselineEnvScore,
    simulatedEnvironmentalScore: simulatedEnvScore,
    environmentalDelta: envDelta,
    baselineEsgComposite: esgBaseline.compositeScore,
    simulatedEsgComposite,
    projectedCarbonReductionPct,
    carbonAlignmentTier: carbonAlignmentMeta.tier,
    carbonAlignmentTextClass: carbonAlignmentMeta.textClass,
    reportingStandard: esgBaseline.reportingStandard,
    initiatives: carbonInitiatives,
  };

  const simulatedGovernance: SimulatedGovernanceProfile = {
    ...baselineGovernance,
    overallScore,
    maturityTier: tierMeta.tier,
    tierColorHex: tierMeta.colorHex,
    tierTextClass: tierMeta.textClass,
    axes: simulatedAxes,
    strongestAxis: sortedAxes[0],
    priorityGapAxis: sortedAxes[sortedAxes.length - 1],
    executiveSummary:
      activeSet.size > 0
        ? `Active policy simulation (${activeSet.size} ${
            activeSet.size === 1 ? 'reform' : 'reforms'
          }${
            isEsgAuditEnabled
              ? `, including Sustainability & ESG Audit with −${projectedCarbonReductionPct}% Scope 1-3 target`
              : ''
          }) lifts overall governance maturity from ${baselineGovernance.overallScore} to ${overallScore} (${tierMeta.tier}) and shifts aggregated jurisdiction risk to ${simulatedRisk.aggregatedScore}.`
        : baselineGovernance.executiveSummary,
  };

  // Build individualized previews for the 7 policy levers
  const previewDivest = simulateJurisdictionRisk(
    baselineRisk,
    new Set<PolicyToggleKey>(['divestHighRiskJurisdictions'])
  );
  const previewDivestDelta = roundOne(
    previewDivest.simulated.aggregatedScore - baselineRisk.aggregatedScore
  );

  const baseShareRights = getAxisBase('shareholderRights');
  const previewVoteGain = Math.max(6, Math.round((94 - baseShareRights) * 0.65));
  const baseDiversity = getAxisBase('boardDiversity');
  const previewDiversityGain = Math.max(6, Math.round((96 - baseDiversity) * 0.52));
  const previewCarbonCut = Math.round(
    Math.max(18, Math.min(48, 16 + (100 - baselineEnvScore) * 0.58))
  );

  const policyOptions: PolicySimulationOption[] = [
    {
      key: 'sustainabilityEsgAudit',
      title: 'Sustainability & ESG Audit',
      category: 'Sustainability & ESG',
      description:
        'Commission independent ISSB S2 / SBTi carbon audits, 24/7 renewable procurement, and board climate-risk oversight.',
      governanceImpactPreview: `+${baseEnvLift} Env · −${previewCarbonCut}% CO2e`,
      riskImpactPreview: '−2.4 pts Risk',
    },
    {
      key: 'increaseBoardDiversity',
      title: 'Increase Board Diversity',
      category: 'Board Composition',
      description:
        'Expand gender, regional, and technical domain representation to ≥50% of non-executive seats.',
      governanceImpactPreview: `+${previewDiversityGain} pts Board Diversity`,
      riskImpactPreview: '−0.8 pts Risk',
    },
    {
      key: 'divestHighRiskJurisdictions',
      title: 'Divest High-Risk Jurisdictions',
      category: 'Jurisdiction Footprint',
      description:
        previewDivest.divestedEntityNames.length > 0
          ? `Exit or ring-fence elevated-risk units (${previewDivest.divestedEntityNames.slice(0, 2).join(', ')}) into OECD-compliant holdings.`
          : 'Ring-fence highest-exposure cross-border subsidiaries under OECD compliance controls.',
      governanceImpactPreview: '+5 to +12 pts Audit & Risk',
      riskImpactPreview: `${previewDivestDelta <= 0 ? previewDivestDelta.toFixed(1) : `-${previewDivestDelta.toFixed(1)}`} pts Risk`,
    },
    {
      key: 'independentChairAndBoard',
      title: 'Separate Chair & 85% Independent Board',
      category: 'Board Composition',
      description:
        'Appoint an independent non-executive Chair and raise audit, risk, and nominating independence.',
      governanceImpactPreview: '+6 pts Audit · +Indep. NEDs',
      riskImpactPreview: '−1.6 pts Risk',
    },
    {
      key: 'adoptOneShareOneVote',
      title: 'Adopt One-Share-One-Vote Parity',
      category: 'Shareholder & Disclosure',
      description:
        'Sunset dual-class, loyalty, or founder super-voting shares to align voting power with equity.',
      governanceImpactPreview: `+${previewVoteGain} pts Shareholder Rights`,
      riskImpactPreview: '−0.6 pts Risk',
    },
    {
      key: 'globalTaxAndComplianceDisclosure',
      title: 'Mandate Country-by-Country Tax & AI/ESG Audit',
      category: 'Shareholder & Disclosure',
      description:
        'Publish audited OECD Country-by-Country tax tables, lobbying ledgers, and algorithmic/ESG assurance.',
      governanceImpactPreview: '+Transparency & Audit',
      riskImpactPreview: '−3.2 pts Risk',
    },
    {
      key: 'esgAndRiskClawbackPay',
      title: 'Enforce Executive Risk & ESG Clawbacks',
      category: 'Shareholder & Disclosure',
      description:
        'Bind C-suite long-term equity vesting to multi-year compliance, safety, and ROIC clawback triggers.',
      governanceImpactPreview: '+Exec. Alignment',
      riskImpactPreview: '−1.3 pts Risk',
    },
  ];

  return {
    corporationId: corporation.id,
    activePolicies: Array.from(activeSet),
    isSimulated: activeSet.size > 0,
    baselineRisk,
    simulatedRisk,
    riskDelta: roundOne(simulatedRisk.aggregatedScore - baselineRisk.aggregatedScore),
    divestedEntityNames,
    baselineGovernance,
    simulatedGovernance,
    governanceDelta: roundOne(
      simulatedGovernance.overallScore - baselineGovernance.overallScore
    ),
    environmentalImpact,
    policyOptions,
  };
}
