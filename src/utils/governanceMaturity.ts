import type { Corporation } from '../types/corporate.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';

export type GovernanceIndicatorKey =
  | 'boardDiversity'
  | 'independentDirectorRatio'
  | 'policyTransparency'
  | 'auditRiskOversight'
  | 'shareholderRights'
  | 'executiveAlignment';

export type GovernanceMaturityTier =
  | 'Leading'
  | 'Established'
  | 'Developing'
  | 'Watchlist';

export interface GovernanceMaturityAxis {
  key: GovernanceIndicatorKey;
  indicator: string;
  shortLabel: string;
  score: number;
  peerAverage: number;
  targetBenchmark: number;
  metricValue: string;
  evidence: string;
}

export interface GovernanceMaturityProfile {
  corporationId: string;
  frameworkLabel: string;
  overallScore: number;
  peerAverageOverall: number;
  maturityTier: GovernanceMaturityTier;
  tierColorHex: string;
  tierTextClass: string;
  axes: GovernanceMaturityAxis[];
  strongestAxis: GovernanceMaturityAxis;
  priorityGapAxis: GovernanceMaturityAxis;
  executiveSummary: string;
}

interface RawGovernanceBaseline {
  frameworkLabel: string;
  boardDiversity: number;
  boardDiversityMetric: string;
  independentDirectorRatio: number;
  independentMetric: string;
  policyTransparency: number;
  transparencyMetric: string;
  auditRiskOversight: number;
  auditMetric: string;
  shareholderRights: number;
  shareholderMetric: string;
  executiveAlignment: number;
  execAlignmentMetric: string;
  summaryNote: string;
}

export const GOVERNANCE_TARGET_BENCHMARK = 85;

const GOVERNANCE_BASELINES: Record<string, RawGovernanceBaseline> = {
  alphabet: {
    frameworkLabel: 'SEC · Nasdaq · Delaware DGCL',
    boardDiversity: 76,
    boardDiversityMetric: '36% gender / 45% diverse',
    independentDirectorRatio: 74,
    independentMetric: '73% independent',
    policyTransparency: 79,
    transparencyMetric: 'Proxy + AI & Lobbying',
    auditRiskOversight: 88,
    auditMetric: '100% indep. audit',
    shareholderRights: 42,
    shareholderMetric: 'Dual-class (10:1 votes)',
    executiveAlignment: 75,
    execAlignmentMetric: 'PSU-linked + clawback',
    summaryNote:
      'Strong audit rigor and technical board breadth offset by founder-controlled multi-class voting.',
  },
  lvmh: {
    frameworkLabel: 'AFEP-MEDEF Code (Euronext Paris)',
    boardDiversity: 78,
    boardDiversityMetric: '47% women (Copé-Zimmermann)',
    independentDirectorRatio: 58,
    independentMetric: '53% independent',
    policyTransparency: 76,
    transparencyMetric: 'CSRD + LIFE 360',
    auditRiskOversight: 82,
    auditMetric: 'Indep. audit chair',
    shareholderRights: 54,
    shareholderMetric: 'Double voting / family bloc',
    executiveAlignment: 72,
    execAlignmentMetric: 'Long-term family horizon',
    summaryNote:
      'High statutory gender diversity and CSRD reporting paired with concentrated Arnault family voting control.',
  },
  toyota: {
    frameworkLabel: 'Tokyo Stock Exchange CG Code',
    boardDiversity: 64,
    boardDiversityMetric: '20% diverse / global reps',
    independentDirectorRatio: 62,
    independentMetric: '40% outside directors',
    policyTransparency: 78,
    transparencyMetric: 'Integrated Sustainability',
    auditRiskOversight: 83,
    auditMetric: 'Statutory Audit & Supervisory',
    shareholderRights: 74,
    shareholderMetric: 'One-share-one-vote (cross-held)',
    executiveAlignment: 79,
    execAlignmentMetric: 'Performance share units',
    summaryNote:
      'Steady TSE governance modernization with unwinding of cross-shareholdings and expanding outside directors.',
  },
  airbus: {
    frameworkLabel: 'Dutch Corporate Governance Code',
    boardDiversity: 82,
    boardDiversityMetric: '42% women · 6 nationalities',
    independentDirectorRatio: 84,
    independentMetric: '83% independent',
    policyTransparency: 85,
    transparencyMetric: 'CSRD + Ethics & Compliance',
    auditRiskOversight: 87,
    auditMetric: '100% indep. Audit & Ethics',
    shareholderRights: 71,
    shareholderMetric: 'State pact (25.8% bloc)',
    executiveAlignment: 82,
    execAlignmentMetric: 'ESG + FCF LTIP targets',
    summaryNote:
      'High international board independence and post-settlement ethics transparency balanced by sovereign shareholder pact.',
  },
  berkshire: {
    frameworkLabel: 'SEC · NYSE · Delaware DGCL',
    boardDiversity: 58,
    boardDiversityMetric: '29% gender diversity',
    independentDirectorRatio: 66,
    independentMetric: '64% independent',
    policyTransparency: 64,
    transparencyMetric: 'Owner-oriented disclosures',
    auditRiskOversight: 81,
    auditMetric: 'Conservative decentralized',
    shareholderRights: 56,
    shareholderMetric: 'Dual-class (Class A/B)',
    executiveAlignment: 91,
    execAlignmentMetric: 'Minimal cash / high ownership',
    summaryNote:
      'Unmatched owner-capital alignment and disciplined risk culture, with lighter formal ESG/committee bureaucracy.',
  },
  samsung: {
    frameworkLabel: 'KRX Corporate Governance Code',
    boardDiversity: 62,
    boardDiversityMetric: '27% gender / tech-heavy',
    independentDirectorRatio: 68,
    independentMetric: '55% outside directors',
    policyTransparency: 75,
    transparencyMetric: 'Sustainability & Compliance',
    auditRiskOversight: 79,
    auditMetric: 'External Compliance Comm.',
    shareholderRights: 65,
    shareholderMetric: 'Affiliate cross-ownership',
    executiveAlignment: 73,
    execAlignmentMetric: 'TSR + semiconductor KPIs',
    summaryNote:
      'Independent board chair and compliance committee strengthen oversight amid legacy chaebol affiliate ties.',
  },
  siemens: {
    frameworkLabel: 'German Corporate Governance Code',
    boardDiversity: 84,
    boardDiversityMetric: '45% women · Co-determined',
    independentDirectorRatio: 88,
    independentMetric: '90% shareholder indep.',
    policyTransparency: 90,
    transparencyMetric: 'CSRD + DEGREE Framework',
    auditRiskOversight: 91,
    auditMetric: 'Two-tier Supervisory Board',
    shareholderRights: 88,
    shareholderMetric: 'One-share-one-vote',
    executiveAlignment: 86,
    execAlignmentMetric: '20% ESG-linked variable pay',
    summaryNote:
      'Benchmark European two-tier governance combining high shareholder rights, independent oversight, and full CSRD transparency.',
  },
  stellantis: {
    frameworkLabel: 'Dutch Corporate Governance Code',
    boardDiversity: 79,
    boardDiversityMetric: '45% women · 5 nationalities',
    independentDirectorRatio: 72,
    independentMetric: '64% independent',
    policyTransparency: 77,
    transparencyMetric: 'CSRD + SEC Form 20-F',
    auditRiskOversight: 80,
    auditMetric: 'Indep. Audit Committee',
    shareholderRights: 68,
    shareholderMetric: 'Loyalty voting (Exor/Peugeot/FR)',
    executiveAlignment: 70,
    execAlignmentMetric: 'Say-on-pay scrutiny',
    summaryNote:
      'Multinational single-tier board under Dutch law with anchor family and state loyalty voting rights.',
  },
  naspers: {
    frameworkLabel: 'King IV Code (JSE Top 40)',
    boardDiversity: 81,
    boardDiversityMetric: '44% women · 50% diverse',
    independentDirectorRatio: 83,
    independentMetric: '80% independent NEDs',
    policyTransparency: 84,
    transparencyMetric: 'King IV Integrated Report',
    auditRiskOversight: 85,
    auditMetric: '100% indep. Audit & Risk',
    shareholderRights: 58,
    shareholderMetric: 'N-ordinary / A-share voting',
    executiveAlignment: 77,
    execAlignmentMetric: 'NAV-discount LTI linkage',
    summaryNote:
      'Strong King IV integrated reporting and independent board oversight, tempered by legacy A/N dual-voting structure.',
  },
  'standard-bank': {
    frameworkLabel: 'King IV Code · SARB Banks Act',
    boardDiversity: 89,
    boardDiversityMetric: '47% women · 65% African',
    independentDirectorRatio: 87,
    independentMetric: '81% independent NEDs',
    policyTransparency: 91,
    transparencyMetric: 'TCFD + King IV + Climate',
    auditRiskOversight: 90,
    auditMetric: 'SARB-audited Risk & Capital',
    shareholderRights: 85,
    shareholderMetric: 'One-share-one-vote (ICBC 20%)',
    executiveAlignment: 84,
    execAlignmentMetric: 'Deferred ROE + ESG clawbacks',
    summaryNote:
      'Flagship South African King IV governance leader with high board diversity, SARB risk oversight, and climate transparency.',
  },
  'mtn-group': {
    frameworkLabel: 'King IV Code (JSE Top 40)',
    boardDiversity: 85,
    boardDiversityMetric: '43% women · Pan-African',
    independentDirectorRatio: 84,
    independentMetric: '79% independent NEDs',
    policyTransparency: 82,
    transparencyMetric: 'King IV + Digital Rights',
    auditRiskOversight: 79,
    auditMetric: 'Group Risk & Compliance',
    shareholderRights: 84,
    shareholderMetric: 'One-share-one-vote',
    executiveAlignment: 80,
    execAlignmentMetric: 'Ambition 2025 + ESG scorecard',
    summaryNote:
      'Strong King IV board diversity and single-class equity rights managing complex frontier-market regulatory risk.',
  },
  sasol: {
    frameworkLabel: 'King IV Code · NYSE Dual-Listed',
    boardDiversity: 83,
    boardDiversityMetric: '46% women · 58% Black SA',
    independentDirectorRatio: 86,
    independentMetric: '85% independent NEDs',
    policyTransparency: 84,
    transparencyMetric: 'King IV + Climate Transition',
    auditRiskOversight: 81,
    auditMetric: 'Indep. Safety & Climate Comm.',
    shareholderRights: 82,
    shareholderMetric: 'One-share-one-vote + BEE',
    executiveAlignment: 76,
    execAlignmentMetric: 'GHG + deleveraging KPIs',
    summaryNote:
      'Highly independent King IV and SOX-compliant board navigating intense climate-transition disclosure scrutiny.',
  },
  firstrand: {
    frameworkLabel: 'King IV Code · SARB Banks Act',
    boardDiversity: 86,
    boardDiversityMetric: '44% women · 60% diverse',
    independentDirectorRatio: 85,
    independentMetric: '78% independent NEDs',
    policyTransparency: 89,
    transparencyMetric: 'King IV + Pillar 3 Disclosures',
    auditRiskOversight: 91,
    auditMetric: 'Multi-brand Risk & Capital',
    shareholderRights: 86,
    shareholderMetric: 'One-share-one-vote',
    executiveAlignment: 87,
    execAlignmentMetric: 'NIACC + ROE long-term pay',
    summaryNote:
      'Top-quartile King IV financial governance characterized by strict capital allocation discipline and transparent Pillar 3 reporting.',
  },
  shoprite: {
    frameworkLabel: 'King IV Code (JSE Top 40)',
    boardDiversity: 80,
    boardDiversityMetric: '42% women · 54% diverse',
    independentDirectorRatio: 81,
    independentMetric: '75% independent NEDs',
    policyTransparency: 83,
    transparencyMetric: 'King IV Integrated Report',
    auditRiskOversight: 85,
    auditMetric: '100% indep. Audit & Risk',
    shareholderRights: 67,
    shareholderMetric: 'Deferred voting shares (32%)',
    executiveAlignment: 82,
    execAlignmentMetric: 'ROIC + market share LTIP',
    summaryNote:
      'High operational audit rigor and King IV reporting transparency, partially offset by founder deferred voting shares.',
  },
  'anglo-american-sa': {
    frameworkLabel: 'UK Corporate Governance · King IV',
    boardDiversity: 87,
    boardDiversityMetric: '45% women · Global mining',
    independentDirectorRatio: 89,
    independentMetric: '86% independent NEDs',
    policyTransparency: 88,
    transparencyMetric: 'Sustainable Mining Plan + TCFD',
    auditRiskOversight: 86,
    auditMetric: 'Indep. Sustainability & Audit',
    shareholderRights: 89,
    shareholderMetric: 'One-share-one-vote (FTSE/JSE)',
    executiveAlignment: 83,
    execAlignmentMetric: 'Safety + ROCE + decarbonization',
    summaryNote:
      'Dual UK Corporate Governance Code and JSE King IV compliance driving high board independence and equal voting rights.',
  },
  vodacom: {
    frameworkLabel: 'King IV Code (JSE Top 40)',
    boardDiversity: 82,
    boardDiversityMetric: '42% women · 58% diverse',
    independentDirectorRatio: 74,
    independentMetric: '62% indep. (Vodafone 65%)',
    policyTransparency: 85,
    transparencyMetric: 'King IV + Purpose & Tax',
    auditRiskOversight: 84,
    auditMetric: '100% indep. Audit, Risk & Comp.',
    shareholderRights: 73,
    shareholderMetric: 'Controlled subsidiary (65%)',
    executiveAlignment: 81,
    execAlignmentMetric: 'FCF + M-Pesa growth LTIP',
    summaryNote:
      'Transparent tax and sustainability reporting under King IV, with independent director ratio moderated by Vodafone’s 65% stake.',
  },
  discovery: {
    frameworkLabel: 'King IV Code · SARB Prudential',
    boardDiversity: 81,
    boardDiversityMetric: '41% women · Actuarial breadth',
    independentDirectorRatio: 80,
    independentMetric: '73% independent NEDs',
    policyTransparency: 86,
    transparencyMetric: 'King IV + Shared-Value ESG',
    auditRiskOversight: 87,
    auditMetric: 'Actuarial & Banking Risk Comm.',
    shareholderRights: 83,
    shareholderMetric: 'One-share-one-vote',
    executiveAlignment: 85,
    execAlignmentMetric: 'Long-term founder & EV linked',
    summaryNote:
      'Mature actuarial and banking risk oversight under King IV with strong policy transparency and single-class shares.',
  },
  bidvest: {
    frameworkLabel: 'King IV Code (JSE Top 40)',
    boardDiversity: 88,
    boardDiversityMetric: '55% women · 73% Black SA',
    independentDirectorRatio: 88,
    independentMetric: '82% independent NEDs',
    policyTransparency: 85,
    transparencyMetric: 'King IV Integrated + ESG',
    auditRiskOversight: 86,
    auditMetric: 'Decentralized Audit Rigor',
    shareholderRights: 88,
    shareholderMetric: 'One-share-one-vote',
    executiveAlignment: 84,
    execAlignmentMetric: 'ROFE + cash conversion LTIP',
    summaryNote:
      'Industry-leading South African board diversity, female CEO leadership, and high independent oversight under King IV.',
  },
  softbank: {
    frameworkLabel: 'Tokyo Stock Exchange Prime Governance Code',
    boardDiversity: 68,
    boardDiversityMetric: '22% women · Global tech board',
    independentDirectorRatio: 64,
    independentMetric: '44% external directors',
    policyTransparency: 79,
    transparencyMetric: 'Quarterly NAV + LTV reporting',
    auditRiskOversight: 76,
    auditMetric: 'Group Risk & Audit Board',
    shareholderRights: 71,
    shareholderMetric: 'Founder 29% anchor control',
    executiveAlignment: 82,
    execAlignmentMetric: 'NAV growth & buyback discipline',
    summaryNote:
      'TSE Prime-listed holding governance balancing Masayoshi Son’s 29% founder direction with strict LTV (<25%) and Arm public-board oversight.',
  },
  brookfield: {
    frameworkLabel: 'NYSE / TSX Corporate Governance',
    boardDiversity: 84,
    boardDiversityMetric: '44% women · Global finance',
    independentDirectorRatio: 83,
    independentMetric: '78% independent directors',
    policyTransparency: 86,
    transparencyMetric: 'SASB + TCFD + AUM Disclosures',
    auditRiskOversight: 87,
    auditMetric: 'Multi-entity Audit Committees',
    shareholderRights: 64,
    shareholderMetric: 'Class A / Class B BAM Partners',
    executiveAlignment: 88,
    execAlignmentMetric: 'Long-term partner equity ownership',
    summaryNote:
      'Strong institutional capital-allocation discipline and climate transition governance paired with Class B founder-partner voting control.',
  },
  sony: {
    frameworkLabel: 'Tokyo Prime · Nominating Committee System',
    boardDiversity: 83,
    boardDiversityMetric: '40% women · Global IP/tech',
    independentDirectorRatio: 90,
    independentMetric: '80% independent directors',
    policyTransparency: 88,
    transparencyMetric: 'TCFD + SEC 20-F + Sustainability',
    auditRiskOversight: 89,
    auditMetric: 'Three-Committee Governance',
    shareholderRights: 89,
    shareholderMetric: 'One-share-one-vote (91% float)',
    executiveAlignment: 86,
    execAlignmentMetric: 'ROIC & creative IP TSR targets',
    summaryNote:
      'Benchmark Japanese Three-Committee governance model with 80% independent board directors and single-class open shareholder structure.',
  },
  openai: {
    frameworkLabel: 'Delaware PBC Transition · Safety Charter',
    boardDiversity: 78,
    boardDiversityMetric: '38% women · Policy & tech leaders',
    independentDirectorRatio: 82,
    independentMetric: 'Independent Chair & Audit Comm.',
    policyTransparency: 76,
    transparencyMetric: 'Preparedness Framework + Model Cards',
    auditRiskOversight: 81,
    auditMetric: 'Safety & Security Board Comm.',
    shareholderRights: 62,
    shareholderMetric: 'Capped-profit / Non-profit control',
    executiveAlignment: 80,
    execAlignmentMetric: 'PBC equity & AGI safety charter',
    summaryNote:
      'Evolving from non-profit capped-profit governance toward a Delaware Public Benefit Corporation balancing Microsoft/SoftBank capital with AGI safety oversight.',
  },
};

function clampScore(value: number): number {
  return Math.max(20, Math.min(98, Math.round(value)));
}

export function classifyMaturityTier(score: number): {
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

function computeRawScoresForCorporation(corp: Corporation): Record<GovernanceIndicatorKey, number> & {
  baseline: RawGovernanceBaseline;
} {
  const baseline: RawGovernanceBaseline = GOVERNANCE_BASELINES[corp.id] ?? {
    frameworkLabel: `${corp.exchange} Corporate Governance Code`,
    boardDiversity: 72,
    boardDiversityMetric: '35% estimated diverse',
    independentDirectorRatio: 74,
    independentMetric: '70% estimated indep.',
    policyTransparency: 75,
    transparencyMetric: 'Annual Governance Report',
    auditRiskOversight: 76,
    auditMetric: 'Audit & Risk Committee',
    shareholderRights: 78,
    shareholderMetric: 'Standard voting shares',
    executiveAlignment: 74,
    execAlignmentMetric: 'Performance incentives',
    summaryNote: `Estimated governance maturity profile for ${corp.shortName} under ${corp.exchange} listing standards.`,
  };

  // Subtle live responsiveness to mapped board/executive structure & aggregated jurisdiction risk
  const boardCount = corp.entities.filter((e) => e.type === 'board').length;
  const execCount = corp.entities.filter((e) => e.type === 'executive').length;
  const boardRatioTilt =
    boardCount + execCount > 0 ? Math.round(((boardCount / (boardCount + execCount)) - 0.4) * 6) : 0;
  const riskProfile = calculateAggregatedJurisdictionRisk(corp);
  const auditRiskTilt = riskProfile.aggregatedScore >= 70 ? -3 : riskProfile.aggregatedScore <= 35 ? 2 : 0;

  return {
    baseline,
    boardDiversity: clampScore(baseline.boardDiversity),
    independentDirectorRatio: clampScore(baseline.independentDirectorRatio + boardRatioTilt),
    policyTransparency: clampScore(baseline.policyTransparency),
    auditRiskOversight: clampScore(baseline.auditRiskOversight + auditRiskTilt),
    shareholderRights: clampScore(baseline.shareholderRights),
    executiveAlignment: clampScore(baseline.executiveAlignment),
  };
}

export function computeGovernanceMaturity(
  corporation: Corporation,
  allCorporations: Corporation[]
): GovernanceMaturityProfile {
  const peerList = allCorporations.length > 0 ? allCorporations : [corporation];
  const allComputed = peerList.map((c) => ({
    id: c.id,
    scores: computeRawScoresForCorporation(c),
  }));

  const current =
    allComputed.find((item) => item.id === corporation.id)?.scores ??
    computeRawScoresForCorporation(corporation);

  const avgFor = (key: GovernanceIndicatorKey): number => {
    const sum = allComputed.reduce((acc, item) => acc + item.scores[key], 0);
    return Math.round(sum / Math.max(1, allComputed.length));
  };

  const axes: GovernanceMaturityAxis[] = [
    {
      key: 'boardDiversity',
      indicator: 'Board Diversity',
      shortLabel: 'Board Diversity',
      score: current.boardDiversity,
      peerAverage: avgFor('boardDiversity'),
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: current.baseline.boardDiversityMetric,
      evidence:
        'Gender, cultural, and domain diversity represented across the non-executive board.',
    },
    {
      key: 'independentDirectorRatio',
      indicator: 'Independent Directors',
      shortLabel: 'Indep. Directors',
      score: current.independentDirectorRatio,
      peerAverage: avgFor('independentDirectorRatio'),
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: current.baseline.independentMetric,
      evidence:
        'Share of independent non-executive directors providing objective management oversight.',
    },
    {
      key: 'policyTransparency',
      indicator: 'Policy Transparency',
      shortLabel: 'Policy Transparency',
      score: current.policyTransparency,
      peerAverage: avgFor('policyTransparency'),
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: current.baseline.transparencyMetric,
      evidence:
        'Completeness of proxy, ESG, climate, tax, and compliance policy disclosures.',
    },
    {
      key: 'auditRiskOversight',
      indicator: 'Audit & Risk Controls',
      shortLabel: 'Audit & Risk',
      score: current.auditRiskOversight,
      peerAverage: avgFor('auditRiskOversight'),
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: current.baseline.auditMetric,
      evidence:
        'Audit committee independence, cross-border risk governance, and internal control rigor.',
    },
    {
      key: 'shareholderRights',
      indicator: 'Shareholder Rights',
      shortLabel: 'Shareholder Rights',
      score: current.shareholderRights,
      peerAverage: avgFor('shareholderRights'),
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: current.baseline.shareholderMetric,
      evidence:
        'Alignment of voting power with economic ownership (one-share-one-vote vs. control blocs).',
    },
    {
      key: 'executiveAlignment',
      indicator: 'Executive Alignment',
      shortLabel: 'Exec. Alignment',
      score: current.executiveAlignment,
      peerAverage: avgFor('executiveAlignment'),
      targetBenchmark: GOVERNANCE_TARGET_BENCHMARK,
      metricValue: current.baseline.execAlignmentMetric,
      evidence:
        'Linkage between executive pay, clawback policies, and long-term capital returns.',
    },
  ];

  const overallScore =
    Math.round((axes.reduce((sum, a) => sum + a.score, 0) / axes.length) * 10) / 10;
  const peerAverageOverall =
    Math.round((axes.reduce((sum, a) => sum + a.peerAverage, 0) / axes.length) * 10) / 10;

  const sortedByScore = [...axes].sort((a, b) => b.score - a.score);
  const strongestAxis = sortedByScore[0];
  const priorityGapAxis = sortedByScore[sortedByScore.length - 1];
  const tierMeta = classifyMaturityTier(overallScore);

  return {
    corporationId: corporation.id,
    frameworkLabel: current.baseline.frameworkLabel,
    overallScore,
    peerAverageOverall,
    maturityTier: tierMeta.tier,
    tierColorHex: tierMeta.colorHex,
    tierTextClass: tierMeta.textClass,
    axes,
    strongestAxis,
    priorityGapAxis,
    executiveSummary: current.baseline.summaryNote,
  };
}
