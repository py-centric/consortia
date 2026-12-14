import type { Corporation } from '../types/corporate.ts';

export type LeverageBand = 'conservative' | 'balanced' | 'elevated' | 'high';

export type LeverageScenario = 'reported' | 'rate-shock';

export interface RawLeverageRecord {
  debtToEquityRatio: number;
  totalDebt: string;
  totalEquity: string;
  netDebtToEbitda: string;
  interestCoverage: number;
  sectorMedianDe: number;
  sectorLabel: string;
  creditRating: string;
  fiscalPeriod: string;
  leverageNote: string;
}

export interface DebtToEquityProfile extends RawLeverageRecord {
  corporationId: string;
  scenario: LeverageScenario;
  activeRatio: number;
  activeInterestCoverage: number;
  band: LeverageBand;
  bandLabel: string;
  bandColorHex: string;
  bandTextClass: string;
  /** Gauge scale ceiling in x (2.5x) */
  maxGaugeRatio: number;
  /** Normalized angle in degrees [0, 180] from left (0.0x) to right (2.5x+) */
  needleAngleDeg: number;
  /** Sector benchmark angle in degrees [0, 180] */
  sectorAngleDeg: number;
  /** Difference vs sector median (activeRatio - sectorMedianDe) */
  vsSectorDelta: number;
  /** Debt share of total capital (Debt / (Debt + Equity)) * 100 */
  debtSharePct: number;
  /** Equity share of total capital (Equity / (Debt + Equity)) * 100 */
  equitySharePct: number;
  /** True when activeRatio exceeds gauge max (2.5x) and is clamped visually */
  isCappedAtMax: boolean;
}

export const GAUGE_MAX_DE_RATIO = 2.5;

export const CORPORATION_LEVERAGE_DATA: Record<string, RawLeverageRecord> = {
  alphabet: {
    debtToEquityRatio: 0.09,
    totalDebt: '$28.5B',
    totalEquity: '$307.1B',
    netDebtToEbitda: '-0.6x',
    interestCoverage: 248.0,
    sectorMedianDe: 0.45,
    sectorLabel: 'Global Mega-Cap Tech',
    creditRating: 'AA+',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Fortress net-cash balance sheet with minimal long-term debt relative to shareholders’ equity.',
  },
  lvmh: {
    debtToEquityRatio: 0.58,
    totalDebt: '€38.4B',
    totalEquity: '€66.2B',
    netDebtToEbitda: '0.8x',
    interestCoverage: 21.4,
    sectorMedianDe: 0.65,
    sectorLabel: 'Global Luxury Conglomerates',
    creditRating: 'AA-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Conservative lease-adjusted leverage backed by high-margin luxury cash generation.',
  },
  toyota: {
    debtToEquityRatio: 1.04,
    totalDebt: '¥36.2T',
    totalEquity: '¥34.8T',
    netDebtToEbitda: '1.9x',
    interestCoverage: 14.8,
    sectorMedianDe: 1.15,
    sectorLabel: 'Global Automotive OEMs',
    creditRating: 'A+',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Consolidated debt primarily reflects Toyota Financial Services captive auto-lending assets.',
  },
  airbus: {
    debtToEquityRatio: 0.76,
    totalDebt: '€14.2B',
    totalEquity: '€18.7B',
    netDebtToEbitda: '-1.1x',
    interestCoverage: 19.2,
    sectorMedianDe: 1.10,
    sectorLabel: 'Aerospace & Defense',
    creditRating: 'A',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Strong net-cash liquidity buffer from aircraft pre-delivery payments offsets gross debt.',
  },
  berkshire: {
    debtToEquityRatio: 0.21,
    totalDebt: '$124.8B',
    totalEquity: '$594.3B',
    netDebtToEbitda: '-1.4x',
    interestCoverage: 16.5,
    sectorMedianDe: 0.68,
    sectorLabel: 'Diversified Holding & Insurance',
    creditRating: 'AA',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Ultra-conservative holding structure; subsidiary debt sits mainly at regulated BNSF and BHE.',
  },
  samsung: {
    debtToEquityRatio: 0.06,
    totalDebt: '₩22.1T',
    totalEquity: '₩368.3T',
    netDebtToEbitda: '-1.2x',
    interestCoverage: 64.0,
    sectorMedianDe: 0.48,
    sectorLabel: 'Semiconductors & Electronics',
    creditRating: 'AA-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Virtually debt-free capital structure providing full cycle resilience for foundry capex.',
  },
  siemens: {
    debtToEquityRatio: 0.94,
    totalDebt: '€48.6B',
    totalEquity: '€51.7B',
    netDebtToEbitda: '1.1x',
    interestCoverage: 11.2,
    sectorMedianDe: 0.88,
    sectorLabel: 'Industrial Automation & Tech',
    creditRating: 'AA-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Balanced industrial capital structure including Siemens Financial Services funding lines.',
  },
  stellantis: {
    debtToEquityRatio: 0.42,
    totalDebt: '€34.5B',
    totalEquity: '€82.1B',
    netDebtToEbitda: '-0.5x',
    interestCoverage: 18.6,
    sectorMedianDe: 1.15,
    sectorLabel: 'Global Automotive OEMs',
    creditRating: 'BBB+',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Low financial leverage relative to automotive peers, preserving flexibility through EV transition.',
  },
  naspers: {
    debtToEquityRatio: 0.38,
    totalDebt: '$15.9B',
    totalEquity: '$41.8B',
    netDebtToEbitda: '-0.3x',
    interestCoverage: 9.8,
    sectorMedianDe: 0.55,
    sectorLabel: 'Internet & Tech Investment Holdings',
    creditRating: 'BBB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Long-dated Eurobonds at Prosus are comfortably covered by cash reserves and Tencent dividend inflows.',
  },
  'standard-bank': {
    debtToEquityRatio: 1.62,
    totalDebt: 'R418.0B',
    totalEquity: 'R258.0B',
    netDebtToEbitda: 'N/A (Bank)',
    interestCoverage: 4.2,
    sectorMedianDe: 1.75,
    sectorLabel: 'Pan-African Banking Groups',
    creditRating: 'BB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Wholesale & senior funding leverage remains below Tier-1 banking peer norms with CET1 above 13.5%.',
  },
  'mtn-group': {
    debtToEquityRatio: 1.34,
    totalDebt: 'R148.2B',
    totalEquity: 'R110.6B',
    netDebtToEbitda: '1.4x',
    interestCoverage: 5.4,
    sectorMedianDe: 1.20,
    sectorLabel: 'Emerging-Market Telecoms',
    creditRating: 'BB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Elevated holding and tower-lease obligations reflect West African FX translation and 5G capex.',
  },
  sasol: {
    debtToEquityRatio: 0.91,
    totalDebt: 'R139.5B',
    totalEquity: 'R153.3B',
    netDebtToEbitda: '1.8x',
    interestCoverage: 6.8,
    sectorMedianDe: 0.82,
    sectorLabel: 'Integrated Energy & Chemicals',
    creditRating: 'BB+',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Deleveraging progress from Lake Charles divestments keeps gearing below $4B net-debt target.',
  },
  firstrand: {
    debtToEquityRatio: 1.48,
    totalDebt: 'R296.0B',
    totalEquity: 'R200.0B',
    netDebtToEbitda: 'N/A (Bank)',
    interestCoverage: 4.9,
    sectorMedianDe: 1.75,
    sectorLabel: 'South African Banking Groups',
    creditRating: 'BB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Disciplined institutional funding ratio underpinned by FNB retail deposit franchise and RMB liquidity.',
  },
  shoprite: {
    debtToEquityRatio: 0.78,
    totalDebt: 'R22.6B',
    totalEquity: 'R29.0B',
    netDebtToEbitda: '0.9x',
    interestCoverage: 10.6,
    sectorMedianDe: 0.85,
    sectorLabel: 'Food & Grocery Retail',
    creditRating: 'BBB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Predominantly IFRS 16 store-lease liabilities backed by cash-generative grocery working capital.',
  },
  'anglo-american-sa': {
    debtToEquityRatio: 0.64,
    totalDebt: '$19.8B',
    totalEquity: '$30.9B',
    netDebtToEbitda: '1.2x',
    interestCoverage: 8.9,
    sectorMedianDe: 0.60,
    sectorLabel: 'Diversified Mining & Metals',
    creditRating: 'BBB',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Portfolio simplification and Amplats demerger support investment-grade balance sheet discipline.',
  },
  vodacom: {
    debtToEquityRatio: 0.86,
    totalDebt: 'R81.7B',
    totalEquity: 'R95.0B',
    netDebtToEbitda: '1.1x',
    interestCoverage: 7.4,
    sectorMedianDe: 1.20,
    sectorLabel: 'Emerging-Market Telecoms',
    creditRating: 'BB+',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Balanced leverage following Vodafone Egypt acquisition, well below telecom sector median.',
  },
  discovery: {
    debtToEquityRatio: 0.62,
    totalDebt: 'R36.4B',
    totalEquity: 'R58.7B',
    netDebtToEbitda: '1.3x',
    interestCoverage: 8.1,
    sectorMedianDe: 0.72,
    sectorLabel: 'Insurance & Digital Banking',
    creditRating: 'BBB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Moderate holding debt well within financial leverage ratio covenants as Discovery Bank scales.',
  },
  bidvest: {
    debtToEquityRatio: 0.71,
    totalDebt: 'R25.4B',
    totalEquity: 'R35.8B',
    netDebtToEbitda: '1.5x',
    interestCoverage: 9.2,
    sectorMedianDe: 0.78,
    sectorLabel: 'Industrial Services & Trading',
    creditRating: 'BBB-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Diversified services cash flows support bolt-on UK/EU hygiene acquisitions with stable gearing.',
  },
  softbank: {
    debtToEquityRatio: 1.46,
    totalDebt: '¥19.8T',
    totalEquity: '¥13.6T',
    netDebtToEbitda: '3.2x',
    interestCoverage: 4.1,
    sectorMedianDe: 0.68,
    sectorLabel: 'Technology Investment & Semiconductors',
    creditRating: 'BB+',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'HoldCo LTV managed strictly under 25% against ¥29T+ NAV (led by 88% Arm stake) alongside non-recourse telecom debt.',
  },
  brookfield: {
    debtToEquityRatio: 1.54,
    totalDebt: '$194.0B',
    totalEquity: '$126.0B',
    netDebtToEbitda: '4.1x',
    interestCoverage: 5.8,
    sectorMedianDe: 1.12,
    sectorLabel: 'Alternative Asset Management & Infrastructure',
    creditRating: 'A-',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Consolidated debt largely sits in asset-level non-recourse infrastructure/real-estate vehicles; HoldCo debt-to-cap remains <15%.',
  },
  sony: {
    debtToEquityRatio: 0.44,
    totalDebt: '¥3.6T',
    totalEquity: '¥8.2T',
    netDebtToEbitda: '0.6x',
    interestCoverage: 28.4,
    sectorMedianDe: 0.56,
    sectorLabel: 'Gaming, CMOS Semiconductors & Entertainment',
    creditRating: 'A',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Strong PlayStation and Music cash flows keep industrial net leverage well below 1.0x ahead of Sony Financial Group spin-off.',
  },
  openai: {
    debtToEquityRatio: 0.18,
    totalDebt: '$4.2B',
    totalEquity: '$23.4B',
    netDebtToEbitda: 'Net Cash',
    interestCoverage: 14.5,
    sectorMedianDe: 0.48,
    sectorLabel: 'Frontier AI & Cloud Compute',
    creditRating: 'Private (Unrated)',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote:
      'Low direct balance-sheet debt ($4B+ revolving credit & compute leases) backed by $40B SoftBank-led equity runway and Microsoft Azure commitments.',
  },
};

export function classifyLeverageBand(ratio: number): {
  band: LeverageBand;
  label: string;
  colorHex: string;
  textClass: string;
} {
  if (ratio < 0.5) {
    return {
      band: 'conservative',
      label: 'Conservative Leverage',
      colorHex: '#059669',
      textClass: 'text-emerald-700',
    };
  }
  if (ratio < 1.0) {
    return {
      band: 'balanced',
      label: 'Balanced Leverage',
      colorHex: '#304FD6',
      textClass: 'text-indigo-700',
    };
  }
  if (ratio < 1.5) {
    return {
      band: 'elevated',
      label: 'Elevated Leverage',
      colorHex: '#D97706',
      textClass: 'text-amber-700',
    };
  }
  return {
    band: 'high',
    label: 'High Leverage',
    colorHex: '#DC2626',
    textClass: 'text-red-700',
  };
}

/**
 * Maps a Debt-to-Equity ratio on [0, GAUGE_MAX_DE_RATIO] to a radial angle on [0, 180] degrees.
 */
export function ratioToGaugeAngle(
  ratio: number,
  maxRatio: number = GAUGE_MAX_DE_RATIO
): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0;
  const clamped = Math.min(maxRatio, Math.max(0, ratio));
  return Math.round((clamped / maxRatio) * 1800) / 10;
}

/**
 * Converts a gauge angle in [0, 180] (0 = left horizontal, 90 = top, 180 = right horizontal)
 * into SVG Cartesian coordinates for a semicircle centered at (cx, cy).
 */
export function gaugeAngleToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = ((180 - angleDeg) * Math.PI) / 180;
  return {
    x: Math.round((cx + radius * Math.cos(rad)) * 100) / 100,
    y: Math.round((cy - radius * Math.sin(rad)) * 100) / 100,
  };
}

/**
 * Generates an SVG arc path along the upper semicircle between startAngleDeg and endAngleDeg.
 */
export function describeGaugeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const start = gaugeAngleToCartesian(cx, cy, radius, startAngleDeg);
  const end = gaugeAngleToCartesian(cx, cy, radius, endAngleDeg);
  const largeArcFlag = Math.abs(endAngleDeg - startAngleDeg) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

export function computeDebtToEquityProfile(
  corporation: Corporation,
  scenario: LeverageScenario = 'reported'
): DebtToEquityProfile {
  const base: RawLeverageRecord = CORPORATION_LEVERAGE_DATA[corporation.id] ?? {
    debtToEquityRatio: 0.65,
    totalDebt: 'N/A',
    totalEquity: 'N/A',
    netDebtToEbitda: '1.1x',
    interestCoverage: 10.0,
    sectorMedianDe: 0.75,
    sectorLabel: corporation.sector,
    creditRating: 'BBB',
    fiscalPeriod: 'FY2025 / LTM',
    leverageNote: `Estimated capital structure benchmarked against ${corporation.sector} peers.`,
  };

  // Rate shock (+200 bps): models higher refinancing cost & equity valuation compression
  const activeRatio =
    scenario === 'rate-shock'
      ? Math.round((base.debtToEquityRatio * 1.16 + 0.08) * 100) / 100
      : base.debtToEquityRatio;

  const activeInterestCoverage =
    scenario === 'rate-shock'
      ? Math.max(1.2, Math.round(base.interestCoverage * 0.78 * 10) / 10)
      : base.interestCoverage;

  const bandMeta = classifyLeverageBand(activeRatio);
  const debtSharePct = Math.round((activeRatio / (1 + activeRatio)) * 1000) / 10;
  const equitySharePct = Math.round((100 - debtSharePct) * 10) / 10;
  const vsSectorDelta = Math.round((activeRatio - base.sectorMedianDe) * 100) / 100;

  return {
    ...base,
    corporationId: corporation.id,
    scenario,
    activeRatio,
    activeInterestCoverage,
    band: bandMeta.band,
    bandLabel: bandMeta.label,
    bandColorHex: bandMeta.colorHex,
    bandTextClass: bandMeta.textClass,
    maxGaugeRatio: GAUGE_MAX_DE_RATIO,
    needleAngleDeg: ratioToGaugeAngle(activeRatio, GAUGE_MAX_DE_RATIO),
    sectorAngleDeg: ratioToGaugeAngle(base.sectorMedianDe, GAUGE_MAX_DE_RATIO),
    vsSectorDelta,
    debtSharePct,
    equitySharePct,
    isCappedAtMax: activeRatio > GAUGE_MAX_DE_RATIO,
  };
}
