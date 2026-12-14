import type { Corporation } from '../types/corporate.ts';
import { computeGovernanceMaturity, type GovernanceMaturityTier } from './governanceMaturity.ts';
import { resolveCanonicalSector } from './pinnedWatchlist.ts';

export type BenchmarkMetricGroup = 'governance' | 'board-composition' | 'executive-diversity';
export type BenchmarkSectionFilter = 'all' | BenchmarkMetricGroup;

export interface CorporationGovernanceBenchmarkColumn {
  corporationId: string;
  name: string;
  shortName: string;
  ticker: string;
  country: string;
  sectorLabel: string;
  isActiveCorporation: boolean;
  // Governance scores (0-100)
  overallGovernanceScore: number;
  maturityTier: GovernanceMaturityTier;
  tierTextClass: string;
  frameworkLabel: string;
  boardDiversityScore: number;
  independenceScore: number;
  policyTransparencyScore: number;
  auditRiskScore: number;
  shareholderRightsScore: number;
  executiveAlignmentScore: number;
  // Board composition
  boardSize: number;
  independentDirectorsPct: number;
  chairStructure: string;
  avgBoardTenureYears: number;
  auditCommitteeIndepPct: number;
  votingStructure: string;
  // Executive & board diversity
  boardWomenPct: number;
  boardDiverseBackgroundPct: number;
  execCommitteeWomenPct: number;
  execDiversityIndex: number; // 0-100
  diversityHighlight: string;
}

export interface GovernanceBenchmarkRow {
  id: string;
  group: BenchmarkMetricGroup;
  label: string;
  unit?: string;
  format: 'score' | 'percent' | 'integer' | 'years' | 'text';
  higherIsBetter: boolean | null; // null for text or non-directional attributes
  values: Array<{
    corporationId: string;
    rawNumber: number | null;
    displayValue: string;
    isLeader: boolean;
  }>;
  peerAverageDisplay: string;
}

export interface GovernanceBenchmarkMatrix {
  columns: CorporationGovernanceBenchmarkColumn[];
  rows: GovernanceBenchmarkRow[];
  topGovernanceCorpName: string;
  topDiversityCorpName: string;
  peerAvgGovernanceScore: number;
  peerAvgExecDiversityIndex: number;
  peerAvgBoardWomenPct: number;
}

interface BoardAndDiversitySeed {
  boardSize: number;
  independentDirectorsPct: number;
  chairStructure: string;
  avgBoardTenureYears: number;
  auditCommitteeIndepPct: number;
  votingStructure: string;
  boardWomenPct: number;
  boardDiverseBackgroundPct: number;
  execCommitteeWomenPct: number;
  execDiversityIndex: number;
  diversityHighlight: string;
}

const BOARD_AND_DIVERSITY_SEEDS: Record<string, BoardAndDiversitySeed> = {
  alphabet: {
    boardSize: 11,
    independentDirectorsPct: 73,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 9.2,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Dual-Class (10:1)',
    boardWomenPct: 36,
    boardDiverseBackgroundPct: 45,
    execCommitteeWomenPct: 33,
    execDiversityIndex: 78,
    diversityHighlight: 'Female CFO · 45% diverse board',
  },
  lvmh: {
    boardSize: 15,
    independentDirectorsPct: 53,
    chairStructure: 'Combined Chair / CEO',
    avgBoardTenureYears: 11.4,
    auditCommitteeIndepPct: 75,
    votingStructure: 'Double Voting / Family',
    boardWomenPct: 47,
    boardDiverseBackgroundPct: 38,
    execCommitteeWomenPct: 36,
    execDiversityIndex: 76,
    diversityHighlight: '47% board women (Copé-Zimmermann)',
  },
  toyota: {
    boardSize: 10,
    independentDirectorsPct: 40,
    chairStructure: 'Executive Chair',
    avgBoardTenureYears: 7.8,
    auditCommitteeIndepPct: 60,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 20,
    boardDiverseBackgroundPct: 25,
    execCommitteeWomenPct: 16,
    execDiversityIndex: 58,
    diversityHighlight: 'Expanding global & outside directors',
  },
  airbus: {
    boardSize: 12,
    independentDirectorsPct: 83,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 5.4,
    auditCommitteeIndepPct: 100,
    votingStructure: 'State Pact (25.8%)',
    boardWomenPct: 42,
    boardDiverseBackgroundPct: 67,
    execCommitteeWomenPct: 31,
    execDiversityIndex: 82,
    diversityHighlight: '6 nationalities · 42% board women',
  },
  berkshire: {
    boardSize: 14,
    independentDirectorsPct: 64,
    chairStructure: 'Combined Chair / CEO',
    avgBoardTenureYears: 14.6,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Dual-Class (A / B)',
    boardWomenPct: 29,
    boardDiverseBackgroundPct: 29,
    execCommitteeWomenPct: 22,
    execDiversityIndex: 56,
    diversityHighlight: 'Long-tenured owner-operator board',
  },
  samsung: {
    boardSize: 11,
    independentDirectorsPct: 55,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 4.8,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Affiliate Cross-Holdings',
    boardWomenPct: 27,
    boardDiverseBackgroundPct: 27,
    execCommitteeWomenPct: 18,
    execDiversityIndex: 60,
    diversityHighlight: 'External Chair · Tech-domain specialists',
  },
  siemens: {
    boardSize: 20,
    independentDirectorsPct: 90,
    chairStructure: 'Two-Tier Supervisory',
    avgBoardTenureYears: 5.9,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 45,
    boardDiverseBackgroundPct: 55,
    execCommitteeWomenPct: 38,
    execDiversityIndex: 86,
    diversityHighlight: 'Co-determined · 45% women supervisory',
  },
  stellantis: {
    boardSize: 11,
    independentDirectorsPct: 64,
    chairStructure: 'Non-Exec Chair',
    avgBoardTenureYears: 5.1,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Loyalty Voting',
    boardWomenPct: 45,
    boardDiverseBackgroundPct: 64,
    execCommitteeWomenPct: 30,
    execDiversityIndex: 79,
    diversityHighlight: '5 nationalities · 45% board women',
  },
  softbank: {
    boardSize: 9,
    independentDirectorsPct: 44,
    chairStructure: 'Founder Chair / CEO',
    avgBoardTenureYears: 8.6,
    auditCommitteeIndepPct: 67,
    votingStructure: 'Founder Anchor (29%)',
    boardWomenPct: 22,
    boardDiverseBackgroundPct: 33,
    execCommitteeWomenPct: 19,
    execDiversityIndex: 62,
    diversityHighlight: 'Global AI & telecom board expertise',
  },
  brookfield: {
    boardSize: 16,
    independentDirectorsPct: 78,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 7.3,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Class A / Class B Partners',
    boardWomenPct: 44,
    boardDiverseBackgroundPct: 50,
    execCommitteeWomenPct: 35,
    execDiversityIndex: 81,
    diversityHighlight: '44% women · Cross-border asset leaders',
  },
  sony: {
    boardSize: 10,
    independentDirectorsPct: 80,
    chairStructure: 'Three-Committee Indep.',
    avgBoardTenureYears: 5.2,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 40,
    boardDiverseBackgroundPct: 50,
    execCommitteeWomenPct: 32,
    execDiversityIndex: 82,
    diversityHighlight: '80% indep. · Global creative/tech board',
  },
  openai: {
    boardSize: 9,
    independentDirectorsPct: 89,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 2.1,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Non-Profit / PBC Charter',
    boardWomenPct: 38,
    boardDiverseBackgroundPct: 44,
    execCommitteeWomenPct: 36,
    execDiversityIndex: 80,
    diversityHighlight: 'Female CFO · Policy & AI safety breadth',
  },
  naspers: {
    boardSize: 13,
    independentDirectorsPct: 80,
    chairStructure: 'Non-Exec Chair',
    avgBoardTenureYears: 6.4,
    auditCommitteeIndepPct: 100,
    votingStructure: 'A / N Dual-Class',
    boardWomenPct: 44,
    boardDiverseBackgroundPct: 54,
    execCommitteeWomenPct: 34,
    execDiversityIndex: 80,
    diversityHighlight: 'King IV · 44% women · Global consumer tech',
  },
  'standard-bank': {
    boardSize: 16,
    independentDirectorsPct: 81,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 6.1,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 47,
    boardDiverseBackgroundPct: 69,
    execCommitteeWomenPct: 42,
    execDiversityIndex: 91,
    diversityHighlight: '47% women · 69% African leadership',
  },
  'mtn-group': {
    boardSize: 14,
    independentDirectorsPct: 79,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 5.8,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 43,
    boardDiverseBackgroundPct: 71,
    execCommitteeWomenPct: 39,
    execDiversityIndex: 88,
    diversityHighlight: 'Pan-African C-suite · 43% board women',
  },
  sasol: {
    boardSize: 13,
    independentDirectorsPct: 85,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 5.5,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote + BEE',
    boardWomenPct: 46,
    boardDiverseBackgroundPct: 62,
    execCommitteeWomenPct: 37,
    execDiversityIndex: 85,
    diversityHighlight: '46% board women · 58% Black SA',
  },
  firstrand: {
    boardSize: 14,
    independentDirectorsPct: 78,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 6.7,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 44,
    boardDiverseBackgroundPct: 64,
    execCommitteeWomenPct: 41,
    execDiversityIndex: 89,
    diversityHighlight: 'Female CEO · 64% diverse board',
  },
  shoprite: {
    boardSize: 12,
    independentDirectorsPct: 75,
    chairStructure: 'Non-Exec Chair',
    avgBoardTenureYears: 6.9,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Deferred Voting (32%)',
    boardWomenPct: 42,
    boardDiverseBackgroundPct: 58,
    execCommitteeWomenPct: 36,
    execDiversityIndex: 82,
    diversityHighlight: '42% women · Strong SA retail bench',
  },
  'anglo-american-sa': {
    boardSize: 11,
    independentDirectorsPct: 86,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 5.3,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 45,
    boardDiverseBackgroundPct: 55,
    execCommitteeWomenPct: 38,
    execDiversityIndex: 86,
    diversityHighlight: 'FTSE/JSE dual code · 45% board women',
  },
  vodacom: {
    boardSize: 13,
    independentDirectorsPct: 62,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 5.7,
    auditCommitteeIndepPct: 100,
    votingStructure: 'Controlled (65% Vodafone)',
    boardWomenPct: 42,
    boardDiverseBackgroundPct: 62,
    execCommitteeWomenPct: 40,
    execDiversityIndex: 84,
    diversityHighlight: '40% female execs · 62% diverse board',
  },
  discovery: {
    boardSize: 15,
    independentDirectorsPct: 73,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 7.4,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 41,
    boardDiverseBackgroundPct: 56,
    execCommitteeWomenPct: 38,
    execDiversityIndex: 83,
    diversityHighlight: '41% women · Actuarial & banking mix',
  },
  bidvest: {
    boardSize: 11,
    independentDirectorsPct: 82,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 5.6,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 55,
    boardDiverseBackgroundPct: 73,
    execCommitteeWomenPct: 48,
    execDiversityIndex: 94,
    diversityHighlight: 'Female CEO · 55% board women · 73% Black SA',
  },
};

export const MIN_BENCHMARK_CORPS = 2;
export const MAX_BENCHMARK_CORPS = 6;

export function pickDefaultBenchmarkCorporationIds(
  activeCorporation: Corporation,
  allCorporations: Corporation[]
): string[] {
  const activeSector = resolveCanonicalSector(activeCorporation.sector).key;
  const sameSectorPeers = allCorporations.filter(
    (c) =>
      c.id !== activeCorporation.id &&
      resolveCanonicalSector(c.sector).key === activeSector
  );
  const crossRegionPeers = allCorporations.filter(
    (c) =>
      c.id !== activeCorporation.id &&
      !sameSectorPeers.some((p) => p.id === c.id) &&
      c.country !== activeCorporation.country
  );
  const remaining = allCorporations.filter(
    (c) =>
      c.id !== activeCorporation.id &&
      !sameSectorPeers.some((p) => p.id === c.id) &&
      !crossRegionPeers.some((p) => p.id === c.id)
  );

  const chosen = [
    activeCorporation.id,
    ...sameSectorPeers.slice(0, 2).map((c) => c.id),
    ...crossRegionPeers.slice(0, 2).map((c) => c.id),
    ...remaining.map((c) => c.id),
  ];

  return Array.from(new Set(chosen)).slice(0, 4);
}

export function buildGovernanceBenchmarkColumn(
  corporation: Corporation,
  allCorporations: Corporation[],
  activeCorporationId: string
): CorporationGovernanceBenchmarkColumn {
  const maturity = computeGovernanceMaturity(corporation, allCorporations);
  const axisScore = (key: string) =>
    maturity.axes.find((a) => a.key === key)?.score ?? Math.round(maturity.overallScore);

  const seed: BoardAndDiversitySeed = BOARD_AND_DIVERSITY_SEEDS[corporation.id] ?? {
    boardSize: Math.max(8, corporation.entities.filter((e) => e.type === 'board').length * 3),
    independentDirectorsPct: 70,
    chairStructure: 'Independent Chair',
    avgBoardTenureYears: 6.5,
    auditCommitteeIndepPct: 100,
    votingStructure: 'One-Share-One-Vote',
    boardWomenPct: 36,
    boardDiverseBackgroundPct: 45,
    execCommitteeWomenPct: 32,
    execDiversityIndex: 75,
    diversityHighlight: 'Estimated governance & executive diversity profile',
  };

  return {
    corporationId: corporation.id,
    name: corporation.name,
    shortName: corporation.shortName,
    ticker: corporation.ticker,
    country: corporation.country,
    sectorLabel: resolveCanonicalSector(corporation.sector).shortLabel,
    isActiveCorporation: corporation.id === activeCorporationId,
    overallGovernanceScore: maturity.overallScore,
    maturityTier: maturity.maturityTier,
    tierTextClass: maturity.tierTextClass,
    frameworkLabel: maturity.frameworkLabel,
    boardDiversityScore: axisScore('boardDiversity'),
    independenceScore: axisScore('independentDirectorRatio'),
    policyTransparencyScore: axisScore('policyTransparency'),
    auditRiskScore: axisScore('auditRiskOversight'),
    shareholderRightsScore: axisScore('shareholderRights'),
    executiveAlignmentScore: axisScore('executiveAlignment'),
    ...seed,
  };
}

function makeNumericRow(
  id: string,
  group: BenchmarkMetricGroup,
  label: string,
  format: 'score' | 'percent' | 'integer' | 'years',
  higherIsBetter: boolean | null,
  columns: CorporationGovernanceBenchmarkColumn[],
  extractor: (c: CorporationGovernanceBenchmarkColumn) => number
): GovernanceBenchmarkRow {
  const nums = columns.map(extractor);
  const maxVal = Math.max(...nums);
  const minVal = Math.min(...nums);
  const avg = nums.reduce((s, n) => s + n, 0) / Math.max(1, nums.length);

  const formatNum = (val: number): string => {
    if (format === 'score') return Number.isInteger(val) ? `${val}` : val.toFixed(1);
    if (format === 'percent') return `${Math.round(val)}%`;
    if (format === 'years') return `${val.toFixed(1)} yrs`;
    return `${Math.round(val)}`;
  };

  const hasSpread = maxVal !== minVal;

  return {
    id,
    group,
    label,
    format,
    higherIsBetter,
    values: columns.map((col, idx) => {
      const n = nums[idx];
      const isLeader =
        higherIsBetter !== null &&
        hasSpread &&
        (higherIsBetter ? n === maxVal : n === minVal);
      return {
        corporationId: col.corporationId,
        rawNumber: n,
        displayValue: formatNum(n),
        isLeader,
      };
    }),
    peerAverageDisplay:
      format === 'score'
        ? avg.toFixed(1)
        : format === 'percent'
          ? `${avg.toFixed(1)}%`
          : format === 'years'
            ? `${avg.toFixed(1)} yrs`
            : avg.toFixed(1),
  };
}

function makeTextRow(
  id: string,
  group: BenchmarkMetricGroup,
  label: string,
  columns: CorporationGovernanceBenchmarkColumn[],
  extractor: (c: CorporationGovernanceBenchmarkColumn) => string
): GovernanceBenchmarkRow {
  return {
    id,
    group,
    label,
    format: 'text',
    higherIsBetter: null,
    values: columns.map((col) => ({
      corporationId: col.corporationId,
      rawNumber: null,
      displayValue: extractor(col),
      isLeader: false,
    })),
    peerAverageDisplay: ' - ',
  };
}

export function buildGovernanceBenchmarkMatrix(
  selectedCorporationIds: string[],
  allCorporations: Corporation[],
  activeCorporationId: string
): GovernanceBenchmarkMatrix {
  const uniqueIds = Array.from(new Set(selectedCorporationIds))
    .filter((id) => allCorporations.some((c) => c.id === id))
    .slice(0, MAX_BENCHMARK_CORPS);

  const finalIds = [...uniqueIds];
  if (finalIds.length < MIN_BENCHMARK_CORPS) {
    const activeCorp =
      allCorporations.find((c) => c.id === activeCorporationId) ?? allCorporations[0];
    if (activeCorp) {
      for (const fallbackId of pickDefaultBenchmarkCorporationIds(activeCorp, allCorporations)) {
        if (!finalIds.includes(fallbackId)) {
          finalIds.push(fallbackId);
        }
        if (finalIds.length >= MIN_BENCHMARK_CORPS) break;
      }
    }
  }

  const columns = finalIds
    .map((id) => allCorporations.find((c) => c.id === id))
    .filter((c): c is Corporation => Boolean(c))
    .map((c) => buildGovernanceBenchmarkColumn(c, allCorporations, activeCorporationId));

  const rows: GovernanceBenchmarkRow[] = [
    // 01. Governance Maturity Scores
    makeNumericRow(
      'overall-governance-score',
      'governance',
      'Overall Governance Score (/100)',
      'score',
      true,
      columns,
      (c) => c.overallGovernanceScore
    ),
    makeTextRow('maturity-tier', 'governance', 'Governance Maturity Tier', columns, (c) => c.maturityTier),
    makeNumericRow(
      'independence-score',
      'governance',
      'Board Independence Score (/100)',
      'score',
      true,
      columns,
      (c) => c.independenceScore
    ),
    makeNumericRow(
      'audit-risk-score',
      'governance',
      'Audit & Risk Controls (/100)',
      'score',
      true,
      columns,
      (c) => c.auditRiskScore
    ),
    makeNumericRow(
      'policy-transparency-score',
      'governance',
      'Policy Transparency (/100)',
      'score',
      true,
      columns,
      (c) => c.policyTransparencyScore
    ),
    makeNumericRow(
      'shareholder-rights-score',
      'governance',
      'Shareholder Rights (/100)',
      'score',
      true,
      columns,
      (c) => c.shareholderRightsScore
    ),
    makeNumericRow(
      'executive-alignment-score',
      'governance',
      'Executive Pay Alignment (/100)',
      'score',
      true,
      columns,
      (c) => c.executiveAlignmentScore
    ),

    // 02. Board Composition
    makeTextRow(
      'governance-framework',
      'board-composition',
      'Governance Framework',
      columns,
      (c) => c.frameworkLabel
    ),
    makeNumericRow(
      'board-size',
      'board-composition',
      'Total Board Size (Directors)',
      'integer',
      null,
      columns,
      (c) => c.boardSize
    ),
    makeNumericRow(
      'independent-directors-pct',
      'board-composition',
      'Independent Directors (%)',
      'percent',
      true,
      columns,
      (c) => c.independentDirectorsPct
    ),
    makeTextRow(
      'chair-structure',
      'board-composition',
      'Chair Leadership Structure',
      columns,
      (c) => c.chairStructure
    ),
    makeNumericRow(
      'avg-board-tenure',
      'board-composition',
      'Average Board Tenure',
      'years',
      null,
      columns,
      (c) => c.avgBoardTenureYears
    ),
    makeNumericRow(
      'audit-committee-indep',
      'board-composition',
      'Audit Committee Independence (%)',
      'percent',
      true,
      columns,
      (c) => c.auditCommitteeIndepPct
    ),
    makeTextRow(
      'voting-structure',
      'board-composition',
      'Voting Rights Structure',
      columns,
      (c) => c.votingStructure
    ),

    // 03. Board & Executive Diversity
    makeNumericRow(
      'board-women-pct',
      'executive-diversity',
      'Board Gender Diversity (% Women)',
      'percent',
      true,
      columns,
      (c) => c.boardWomenPct
    ),
    makeNumericRow(
      'board-diverse-background-pct',
      'executive-diversity',
      'Board Cultural / Intl. Diversity (%)',
      'percent',
      true,
      columns,
      (c) => c.boardDiverseBackgroundPct
    ),
    makeNumericRow(
      'exec-committee-women-pct',
      'executive-diversity',
      'Executive Committee Women (%)',
      'percent',
      true,
      columns,
      (c) => c.execCommitteeWomenPct
    ),
    makeNumericRow(
      'exec-diversity-index',
      'executive-diversity',
      'Executive Diversity Index (/100)',
      'score',
      true,
      columns,
      (c) => c.execDiversityIndex
    ),
    makeTextRow(
      'diversity-highlight',
      'executive-diversity',
      'Key Diversity Benchmark Note',
      columns,
      (c) => c.diversityHighlight
    ),
  ];

  const sortedByGov = [...columns].sort((a, b) => b.overallGovernanceScore - a.overallGovernanceScore);
  const sortedByDiv = [...columns].sort((a, b) => b.execDiversityIndex - a.execDiversityIndex);

  const peerAvgGovernanceScore =
    Math.round(
      (columns.reduce((s, c) => s + c.overallGovernanceScore, 0) / Math.max(1, columns.length)) * 10
    ) / 10;
  const peerAvgExecDiversityIndex =
    Math.round(
      (columns.reduce((s, c) => s + c.execDiversityIndex, 0) / Math.max(1, columns.length)) * 10
    ) / 10;
  const peerAvgBoardWomenPct =
    Math.round(
      (columns.reduce((s, c) => s + c.boardWomenPct, 0) / Math.max(1, columns.length)) * 10
    ) / 10;

  return {
    columns,
    rows,
    topGovernanceCorpName: sortedByGov[0]?.shortName ?? ' - ',
    topDiversityCorpName: sortedByDiv[0]?.shortName ?? ' - ',
    peerAvgGovernanceScore,
    peerAvgExecDiversityIndex,
    peerAvgBoardWomenPct,
  };
}
