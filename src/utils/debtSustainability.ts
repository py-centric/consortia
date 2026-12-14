import type { Corporation } from '../types/corporate.ts';
import {
  CORPORATION_LEVERAGE_DATA,
  type LeverageScenario,
} from './financialLeverage.ts';
import {
  CENTS_PER_MILLION,
  centsRatio,
  centsRatioPct,
  divRoundHalfUp,
  formatDebtCentsValue,
  parseLocalCurrencyToCents,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';

export type DebtSustainabilityScenario = 'baseline' | 'stress';

export type RefinancingBand = 'ample' | 'adequate' | 'tight';

export interface DebtMaturityYearPoint {
  year: string;
  /** Short-term facilities, commercial paper & revolving credit draws (integer minor-unit cents) */
  revolvingShortTermCents: bigint;
  /** Senior unsecured notes, Eurobonds & corporate debentures (integer minor-unit cents) */
  seniorBondsCents: bigint;
  /** Syndicated term loans, project debt & IFRS 16 lease liabilities (integer minor-unit cents) */
  termLoansLeasesCents: bigint;
  /** Sum of the 3 stacked maturity tranches for the year (integer minor-unit cents) */
  totalMaturingCents: bigint;
  /** Cash, marketable securities & committed undrawn credit lines available (integer minor-unit cents) */
  availableLiquidityCents: bigint;
  /** Liquidity Coverage Ratio = availableLiquidityCents / totalMaturingCents (x) */
  liquidityRatio: number;
  /** Current Assets / Current Liabilities ratio (x) */
  currentRatio: number;
  /** Cash + Receivables / Current Liabilities ratio (x) */
  quickRatio: number;
  refinancingBand: RefinancingBand;
  refinancingLabel: string;
}

export interface DebtSustainabilityProfile {
  corporationId: string;
  corporationName: string;
  scenario: DebtSustainabilityScenario;
  currencyPrefix: string;
  unitSuffix: 'B' | 'T';
  creditRating: string;
  totalDebtCents: bigint;
  totalDebtFormatted: string;
  fiveYearMaturingTotalCents: bigint;
  fiveYearShareOfDebtPct: number;
  beyondFiveYearResidualCents: bigint;
  peakMaturityYear: string;
  peakMaturityAmountCents: bigint;
  avgLiquidityRatio: number;
  minLiquidityRatio: number;
  minLiquidityYear: string;
  latestCurrentRatio: number;
  latestQuickRatio: number;
  verdict: 'Fortress Liquidity' | 'Sustainable Profile' | 'Active Refinancing Watch';
  verdictBand: RefinancingBand;
  treasuryNote: string;
  years: DebtMaturityYearPoint[];
}

export function parseCurrencyAmount(formatted: string): {
  currencyPrefix: string;
  amountCents: bigint;
  unitSuffix: 'B' | 'T';
} {
  return parseLocalCurrencyToCents(formatted);
}

export function formatDebtValue(
  amountCents: bigint,
  currencyPrefix: string,
  unitSuffix: 'B' | 'T'
): string {
  return formatDebtCentsValue(amountCents, currencyPrefix, unitSuffix);
}

function classifyRefinancingBand(liquidityRatio: number): {
  band: RefinancingBand;
  label: string;
} {
  if (liquidityRatio >= 2.0) {
    return { band: 'ample', label: 'Ample Buffer' };
  }
  if (liquidityRatio >= 1.25) {
    return { band: 'adequate', label: 'Adequate Coverage' };
  }
  return { band: 'tight', label: 'Tight Refinancing' };
}

interface MaturityTemplate {
  /** Weights across 5 years (2027..2031) summing to ~0.58-0.78 of total debt */
  yearShares: [number, number, number, number, number];
  /** Liquidity buffer multiple relative to total debt */
  baseLiquidityToDebt: number;
  /** Baseline current ratio */
  baseCurrentRatio: number;
  /** Baseline quick ratio share of current ratio */
  quickShare: number;
  /** Tranche mix biases [shortTerm, seniorBonds, termLoansLeases] */
  trancheMix: [number, number, number];
  note: string;
}

const MATURITY_TEMPLATES: Record<string, MaturityTemplate> = {
  alphabet: {
    yearShares: [0.09, 0.11, 0.14, 0.10, 0.12],
    baseLiquidityToDebt: 3.45,
    baseCurrentRatio: 2.08,
    quickShare: 0.91,
    trancheMix: [0.12, 0.72, 0.16],
    note: 'Cash & marketable securities cover scheduled 5-year senior notes more than 6x over.',
  },
  lvmh: {
    yearShares: [0.15, 0.17, 0.14, 0.12, 0.10],
    baseLiquidityToDebt: 0.88,
    baseCurrentRatio: 1.32,
    quickShare: 0.56,
    trancheMix: [0.22, 0.54, 0.24],
    note: 'Commercial paper & Euro-bond ladder anchored by luxury retail cash conversion and committed credit lines.',
  },
  toyota: {
    yearShares: [0.19, 0.18, 0.16, 0.13, 0.11],
    baseLiquidityToDebt: 0.52,
    baseCurrentRatio: 1.18,
    quickShare: 0.84,
    trancheMix: [0.28, 0.50, 0.22],
    note: 'Front-loaded maturities reflect captive Toyota Financial Services auto-loan securitizations matched to receivables.',
  },
  airbus: {
    yearShares: [0.14, 0.13, 0.16, 0.12, 0.11],
    baseLiquidityToDebt: 2.05,
    baseCurrentRatio: 1.44,
    quickShare: 0.74,
    trancheMix: [0.15, 0.62, 0.23],
    note: 'Substantial gross cash reserves and €8B+ undrawn credit facilities provide multi-year refinancing coverage.',
  },
  berkshire: {
    yearShares: [0.11, 0.13, 0.12, 0.11, 0.10],
    baseLiquidityToDebt: 2.42,
    baseCurrentRatio: 1.96,
    quickShare: 0.93,
    trancheMix: [0.10, 0.68, 0.22],
    note: 'Treasury bills and insurance float dwarf parent and utility-level long-dated bond maturities.',
  },
  samsung: {
    yearShares: [0.18, 0.16, 0.13, 0.10, 0.09],
    baseLiquidityToDebt: 4.15,
    baseCurrentRatio: 2.54,
    quickShare: 0.81,
    trancheMix: [0.34, 0.36, 0.30],
    note: 'Net-cash balance sheet covers all 5-year domestic and offshore working-capital lines.',
  },
  siemens: {
    yearShares: [0.16, 0.15, 0.17, 0.13, 0.11],
    baseLiquidityToDebt: 0.72,
    baseCurrentRatio: 1.38,
    quickShare: 0.78,
    trancheMix: [0.20, 0.58, 0.22],
    note: 'Smooth bond tower schedule supported by Siemens Financial Services liquidity pools and RCF capacity.',
  },
  stellantis: {
    yearShares: [0.14, 0.18, 0.16, 0.14, 0.10],
    baseLiquidityToDebt: 1.24,
    baseCurrentRatio: 1.29,
    quickShare: 0.75,
    trancheMix: [0.22, 0.55, 0.23],
    note: 'Industrial net cash and syndicated revolving lines buffer the 2028-2029 EV capex maturity window.',
  },
  naspers: {
    yearShares: [0.08, 0.16, 0.14, 0.19, 0.12],
    baseLiquidityToDebt: 1.48,
    baseCurrentRatio: 2.25,
    quickShare: 0.96,
    trancheMix: [0.08, 0.84, 0.08],
    note: 'Long-dated Prosus Eurobonds face minimal near-term cliff risk relative to liquid cash reserves.',
  },
  'standard-bank': {
    yearShares: [0.20, 0.17, 0.15, 0.13, 0.11],
    baseLiquidityToDebt: 0.64,
    baseCurrentRatio: 1.21,
    quickShare: 0.94,
    trancheMix: [0.32, 0.44, 0.24],
    note: 'Tier-1 & senior wholesale funding ladder backed by HQLA liquidity coverage above Basel III minimums.',
  },
  'mtn-group': {
    yearShares: [0.21, 0.19, 0.17, 0.13, 0.10],
    baseLiquidityToDebt: 0.44,
    baseCurrentRatio: 1.09,
    quickShare: 0.86,
    trancheMix: [0.28, 0.38, 0.34],
    note: '2027-2028 Eurobond & tower-lease maturities require disciplined HoldCo cash upstreaming from operating opcos.',
  },
  sasol: {
    yearShares: [0.16, 0.22, 0.18, 0.14, 0.11],
    baseLiquidityToDebt: 0.54,
    baseCurrentRatio: 1.34,
    quickShare: 0.72,
    trancheMix: [0.18, 0.52, 0.30],
    note: '2028 senior note refinancing wall is the primary treasury milestone, cushioned by RCF undrawn facilities.',
  },
  firstrand: {
    yearShares: [0.19, 0.17, 0.15, 0.13, 0.12],
    baseLiquidityToDebt: 0.68,
    baseCurrentRatio: 1.24,
    quickShare: 0.95,
    trancheMix: [0.30, 0.46, 0.24],
    note: 'Diversified domestic DMTN & subordinated debt profile comfortably supported by high-quality liquid assets.',
  },
  shoprite: {
    yearShares: [0.17, 0.16, 0.15, 0.14, 0.12],
    baseLiquidityToDebt: 0.82,
    baseCurrentRatio: 1.12,
    quickShare: 0.52,
    trancheMix: [0.20, 0.18, 0.62],
    note: 'Schedule dominated by rolling IFRS 16 store and distribution-center lease obligations.',
  },
  'anglo-american-sa': {
    yearShares: [0.14, 0.17, 0.19, 0.15, 0.12],
    baseLiquidityToDebt: 0.76,
    baseCurrentRatio: 1.62,
    quickShare: 0.79,
    trancheMix: [0.14, 0.68, 0.18],
    note: 'Investment-grade bond maturity ladder with 2029 peak well covered by cash & $4.7B committed facilities.',
  },
  vodacom: {
    yearShares: [0.18, 0.17, 0.16, 0.13, 0.11],
    baseLiquidityToDebt: 0.56,
    baseCurrentRatio: 1.14,
    quickShare: 0.88,
    trancheMix: [0.25, 0.33, 0.42],
    note: 'Vodafone Group funding facilities and tower-lease schedules remain balanced against recurring service EBITDA.',
  },
  discovery: {
    yearShares: [0.15, 0.16, 0.18, 0.14, 0.11],
    baseLiquidityToDebt: 0.74,
    baseCurrentRatio: 1.48,
    quickShare: 0.92,
    trancheMix: [0.16, 0.52, 0.32],
    note: 'Central debt maturities align smoothly with cash release from mature South African life & health books.',
  },
  bidvest: {
    yearShares: [0.18, 0.17, 0.15, 0.13, 0.11],
    baseLiquidityToDebt: 0.78,
    baseCurrentRatio: 1.36,
    quickShare: 0.76,
    trancheMix: [0.26, 0.44, 0.30],
    note: 'DMTN bond maturities and working-capital lines remain comfortably hedged by multi-currency RCF headroom.',
  },
  softbank: {
    yearShares: [0.16, 0.19, 0.17, 0.14, 0.11],
    baseLiquidityToDebt: 0.62,
    baseCurrentRatio: 1.42,
    quickShare: 0.91,
    trancheMix: [0.18, 0.56, 0.26],
    note: '¥4.7T+ HoldCo cash reserve covers 2+ years of retail & hybrid bond redemptions alongside Arm asset-backed margin facilities.',
  },
  brookfield: {
    yearShares: [0.13, 0.15, 0.16, 0.14, 0.12],
    baseLiquidityToDebt: 0.71,
    baseCurrentRatio: 1.54,
    quickShare: 0.88,
    trancheMix: [0.12, 0.62, 0.26],
    note: 'Over 88% of consolidated obligations are asset-level non-recourse mortgages & infrastructure project debt with $150B+ deployable liquidity.',
  },
  sony: {
    yearShares: [0.15, 0.14, 0.16, 0.12, 0.10],
    baseLiquidityToDebt: 1.18,
    baseCurrentRatio: 1.46,
    quickShare: 0.78,
    trancheMix: [0.22, 0.52, 0.26],
    note: 'Conservative straight-bond maturity profile comfortably covered by PlayStation, Music, and Sensor operating cash flow.',
  },
  openai: {
    yearShares: [0.12, 0.18, 0.22, 0.16, 0.12],
    baseLiquidityToDebt: 2.95,
    baseCurrentRatio: 2.45,
    quickShare: 0.94,
    trancheMix: [0.55, 0.25, 0.20],
    note: 'Minimal funded debt vs. $40B SoftBank-led liquidity pool; primary financial obligations relate to multi-year GPU cloud & Stargate lease commitments.',
  },
};

const YEARS = ['2027', '2028', '2029', '2030', '2031'] as const;

export function buildDebtSustainabilityProfile(
  corporation: Corporation,
  scenario: DebtSustainabilityScenario = 'baseline'
): DebtSustainabilityProfile {
  const lev = CORPORATION_LEVERAGE_DATA[corporation.id];
  const parsed = parseCurrencyAmount(lev?.totalDebt ?? '$20.0B');
  const template: MaturityTemplate = MATURITY_TEMPLATES[corporation.id] ?? {
    yearShares: [0.16, 0.17, 0.16, 0.14, 0.12],
    baseLiquidityToDebt: 0.85,
    baseCurrentRatio: 1.4,
    quickShare: 0.8,
    trancheMix: [0.22, 0.52, 0.26],
    note: `Projected 5-year debt maturity ladder and liquidity coverage for ${corporation.shortName}.`,
  };

  const totalDebtCents = parsed.amountCents;
  const isStress = scenario === 'stress';
  const scenarioFactor: LeverageScenario = isStress ? 'rate-shock' : 'reported';
  void scenarioFactor;

  const baseLiquidityPoolCents = scaleCentsByRatio(
    totalDebtCents,
    template.baseLiquidityToDebt * (isStress ? 0.85 : 1.0)
  );

  let fiveYearMaturingTotalCents = 0n;
  let peakMaturityYear = '2027';
  let peakMaturityAmountCents = -1n;
  let minLiquidityRatio = Number.POSITIVE_INFINITY;
  let minLiquidityYear = '2027';
  let liquidityRatioSum = 0;

  const minTrancheCents = 10n * CENTS_PER_MILLION; // $10M floor
  const minLiquidityCents = 50n * CENTS_PER_MILLION; // $50M floor

  const years: DebtMaturityYearPoint[] = YEARS.map((year, idx) => {
    const stressMultiplier = isStress ? (idx <= 1 ? 1.12 : 1.06) : 1.0;
    const rawAnnualTotalCents = scaleCentsByRatio(
      totalDebtCents,
      template.yearShares[idx] * stressMultiplier
    );

    const stBias = Math.max(0.06, template.trancheMix[0] + (1.5 - idx) * 0.045);
    const bondBias = Math.max(0.15, template.trancheMix[1] + (idx - 1.5) * 0.035);
    const termBias = Math.max(0.08, template.trancheMix[2] + (1 - Math.abs(idx - 2)) * 0.01);
    const weightSum = stBias + bondBias + termBias;

    const stWeightPpm = BigInt(Math.round((stBias / weightSum) * 1_000_000));
    const bondWeightPpm = BigInt(Math.round((bondBias / weightSum) * 1_000_000));

    const revolvingShortTermCents = divRoundHalfUp(
      rawAnnualTotalCents * stWeightPpm,
      1_000_000n
    );
    const seniorBondsCents = divRoundHalfUp(
      rawAnnualTotalCents * bondWeightPpm,
      1_000_000n
    );
    const residualTermCents =
      rawAnnualTotalCents - revolvingShortTermCents - seniorBondsCents;
    const termLoansLeasesCents =
      residualTermCents > minTrancheCents ? residualTermCents : minTrancheCents;
    const totalMaturingCents =
      revolvingShortTermCents + seniorBondsCents + termLoansLeasesCents;

    const trajectoryDrift = isStress ? 1 - idx * 0.035 : 1 + idx * 0.03;
    const scaledLiquidity = scaleCentsByRatio(baseLiquidityPoolCents, trajectoryDrift);
    const availableLiquidityCents =
      scaledLiquidity > minLiquidityCents ? scaledLiquidity : minLiquidityCents;

    const liquidityRatio = centsRatio(
      availableLiquidityCents,
      totalMaturingCents > 0n ? totalMaturingCents : 1n,
      2
    );

    const ratioDrift = isStress ? -0.14 - idx * 0.025 : idx * 0.035;
    const currentRatio =
      Math.round(Math.max(0.75, template.baseCurrentRatio + ratioDrift) * 100) / 100;
    const quickRatio =
      Math.round(Math.max(0.45, currentRatio * template.quickShare) * 100) / 100;

    const bandMeta = classifyRefinancingBand(liquidityRatio);

    fiveYearMaturingTotalCents += totalMaturingCents;
    liquidityRatioSum += liquidityRatio;

    if (totalMaturingCents > peakMaturityAmountCents) {
      peakMaturityAmountCents = totalMaturingCents;
      peakMaturityYear = year;
    }
    if (liquidityRatio < minLiquidityRatio) {
      minLiquidityRatio = liquidityRatio;
      minLiquidityYear = year;
    }

    return {
      year,
      revolvingShortTermCents,
      seniorBondsCents,
      termLoansLeasesCents,
      totalMaturingCents,
      availableLiquidityCents,
      liquidityRatio,
      currentRatio,
      quickRatio,
      refinancingBand: bandMeta.band,
      refinancingLabel: bandMeta.label,
    };
  });

  const fiveYearShareOfDebtPct = Math.min(
    100,
    centsRatioPct(fiveYearMaturingTotalCents, totalDebtCents > 0n ? totalDebtCents : 1n, 1)
  );
  const beyondFiveYearResidualCents =
    totalDebtCents > fiveYearMaturingTotalCents
      ? totalDebtCents - fiveYearMaturingTotalCents
      : 0n;
  const avgLiquidityRatio = Math.round((liquidityRatioSum / years.length) * 100) / 100;
  minLiquidityRatio = Math.round(minLiquidityRatio * 100) / 100;

  let verdict: DebtSustainabilityProfile['verdict'] = 'Sustainable Profile';
  let verdictBand: RefinancingBand = 'adequate';
  if (minLiquidityRatio >= 2.2) {
    verdict = 'Fortress Liquidity';
    verdictBand = 'ample';
  } else if (minLiquidityRatio < 1.25) {
    verdict = 'Active Refinancing Watch';
    verdictBand = 'tight';
  }

  return {
    corporationId: corporation.id,
    corporationName: corporation.name,
    scenario,
    currencyPrefix: parsed.currencyPrefix,
    unitSuffix: parsed.unitSuffix,
    creditRating: lev?.creditRating ?? 'BBB',
    totalDebtCents,
    totalDebtFormatted:
      lev?.totalDebt ?? formatDebtValue(totalDebtCents, parsed.currencyPrefix, parsed.unitSuffix),
    fiveYearMaturingTotalCents,
    fiveYearShareOfDebtPct,
    beyondFiveYearResidualCents,
    peakMaturityYear,
    peakMaturityAmountCents,
    avgLiquidityRatio,
    minLiquidityRatio,
    minLiquidityYear,
    latestCurrentRatio: years[0].currentRatio,
    latestQuickRatio: years[0].quickRatio,
    verdict,
    verdictBand,
    treasuryNote: template.note,
    years,
  };
}
