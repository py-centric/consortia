import type { Corporation } from '../types/corporate.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';
import { computeGovernanceMaturity } from './governanceMaturity.ts';
import { CENTS_PER_BILLION, scaleCentsByRatio } from './moneyMinorUnits.ts';
import { parseMoneyToUsdCents } from './portfolioComparison.ts';

export type SandboxRegionFocus =
  | 'global-weighted'
  | 'north-america'
  | 'europe-eu'
  | 'asia-pacific'
  | 'africa-sa';

export interface RegulatorySandboxParams {
  regionFocus: SandboxRegionFocus;
  /** Shift in statutory / effective regional corporate tax rate in percentage points (-10 to +15) */
  corporateTaxShiftPct: number;
  /** Regional tax transparency, transfer-pricing & Pillar Two enforcement intensity (0 to 100) */
  taxTransparencyStrictness: number;
  /** Statutory minimum wage & collective bargaining mandate shift (-20 to +40 index pts) */
  laborWageMandateIndex: number;
  /** Workforce protection, severance & supply-chain labor law strictness (0 to 100) */
  laborProtectionStrictness: number;
}

export interface SandboxForecastPoint {
  quarterIndex: number; // 0..11
  quarterLabel: string; // e.g., "Q1 '26" .. "Q4 '28"
  baselineRisk: number;
  projectedRisk: number;
  riskLowerBand: number;
  riskUpperBand: number;
  baselineGovernance: number;
  projectedGovernance: number;
}

export interface RegulatorySandboxImpactSummary {
  corporationId: string;
  corporationName: string;
  regionFocus: SandboxRegionFocus;
  regionLabel: string;
  regionalExposurePct: number;
  baselineGovernanceScore: number;
  predictedGovernanceScore: number;
  governanceDelta: number;
  baselineRiskScore: number;
  predictedRiskScore: number;
  riskDelta: number;
  outlookBand: 'Favorable' | 'Watch' | 'Elevated' | 'Critical';
  outlookTone: 'emerald' | 'indigo' | 'amber' | 'rose';
  estimatedComplianceCostCents: bigint;
  effectiveTaxRateDeltaPct: number;
  laborComplianceScore: number;
  taxGovernanceScore: number;
  policyDrivers: Array<{
    id: string;
    label: string;
    governanceImpact: number;
    riskImpact: number;
    detail: string;
  }>;
  forecastSeries: SandboxForecastPoint[];
  isModified: boolean;
}

export const DEFAULT_SANDBOX_PARAMS: RegulatorySandboxParams = {
  regionFocus: 'global-weighted',
  corporateTaxShiftPct: 0,
  taxTransparencyStrictness: 40,
  laborWageMandateIndex: 0,
  laborProtectionStrictness: 45,
};

export const SANDBOX_REGION_LABELS: Record<SandboxRegionFocus, string> = {
  'global-weighted': 'Global Weighted Footprint',
  'north-america': 'North America (U.S. / Canada)',
  'europe-eu': 'European Union & UK',
  'asia-pacific': 'Asia-Pacific (Japan / Korea / APAC)',
  'africa-sa': 'South Africa & Sub-Saharan Africa',
};

export interface SandboxPreset {
  id: string;
  label: string;
  description: string;
  params: RegulatorySandboxParams;
}

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'baseline',
    label: 'Baseline Status Quo',
    description: 'Current enacted tax and labor law environment across operating regions.',
    params: { ...DEFAULT_SANDBOX_PARAMS },
  },
  {
    id: 'oecd-pillar-two',
    label: 'OECD Pillar Two + Tax Audit',
    description: '+6% regional corporate tax floor with strict transfer-pricing disclosure.',
    params: {
      regionFocus: 'global-weighted',
      corporateTaxShiftPct: 6,
      taxTransparencyStrictness: 82,
      laborWageMandateIndex: 8,
      laborProtectionStrictness: 55,
    },
  },
  {
    id: 'eu-csddd-labor',
    label: 'EU CSDDD & Labor Tightening',
    description: 'Mandatory value-chain labor audits, higher wage floors, and severance protections.',
    params: {
      regionFocus: 'europe-eu',
      corporateTaxShiftPct: 3,
      taxTransparencyStrictness: 74,
      laborWageMandateIndex: 24,
      laborProtectionStrictness: 88,
    },
  },
  {
    id: 'pro-growth-relief',
    label: 'Deregulatory Tax Relief',
    description: '-5% regional CIT cut and lighter statutory labor filing burdens.',
    params: {
      regionFocus: 'north-america',
      corporateTaxShiftPct: -5,
      taxTransparencyStrictness: 25,
      laborWageMandateIndex: -8,
      laborProtectionStrictness: 24,
    },
  },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function roundTo(val: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function matchRegion(location: string, region: SandboxRegionFocus): boolean {
  const lower = location.toLowerCase();
  if (region === 'global-weighted') return true;
  if (region === 'north-america') {
    return /united states|u\.s\.|usa|delaware|california|new york|texas|michigan|canada|ontario|mexico|oregon|maryland|iowa|connecticut/.test(
      lower
    );
  }
  if (region === 'europe-eu') {
    return /france|paris|germany|munich|nuremberg|erlangen|netherlands|amsterdam|italy|turin|modena|uk|united kingdom|london|europe|spain|switzerland|ireland|luxembourg|belgium/.test(
      lower
    );
  }
  if (region === 'asia-pacific') {
    return /japan|tokyo|osaka|toyota|south korea|korea|seoul|suwon|hwaseong|china|hong kong|taiwan|singapore|india|mumbai|australia|vietnam|apac/.test(
      lower
    );
  }
  return /south africa|johannesburg|cape town|sandton|pretoria|kenya|nigeria|africa|namibia|botswana|mozambique|ghana|tanzania|uganda/.test(
    lower
  );
}

export function computeRegionalExposurePct(
  corporation: Corporation,
  regionFocus: SandboxRegionFocus
): number {
  if (regionFocus === 'global-weighted') return 100;

  const operatingUnits = corporation.entities.filter(
    (e) => e.type === 'parent' || e.type === 'subsidiary'
  );
  if (operatingUnits.length === 0) {
    return matchRegion(corporation.country, regionFocus) ? 75 : 22;
  }

  let matchedCount = 0;
  for (const unit of operatingUnits) {
    const loc = `${unit.jurisdiction ?? ''} ${corporation.country}`;
    if (matchRegion(unit.jurisdiction || corporation.country, regionFocus)) {
      matchedCount += 1;
    } else if (unit.type === 'parent' && matchRegion(loc, regionFocus)) {
      matchedCount += 0.5;
    }
  }

  const rawPct = (matchedCount / operatingUnits.length) * 100;
  // Multinationals retain baseline cross-border market exposure (~15%) even without a domiciled subsidiary
  return Math.round(clamp(Math.max(rawPct, 15), 15, 100));
}

export function simulateRegulatoryComplianceSandbox(
  corporation: Corporation,
  allCorporations: Corporation[],
  params: RegulatorySandboxParams
): RegulatorySandboxImpactSummary {
  const safeParams: RegulatorySandboxParams = {
    regionFocus: params.regionFocus,
    corporateTaxShiftPct: clamp(params.corporateTaxShiftPct, -10, 15),
    taxTransparencyStrictness: clamp(params.taxTransparencyStrictness, 0, 100),
    laborWageMandateIndex: clamp(params.laborWageMandateIndex, -20, 40),
    laborProtectionStrictness: clamp(params.laborProtectionStrictness, 0, 100),
  };

  const maturity = computeGovernanceMaturity(corporation, allCorporations);
  const baseRiskObj = calculateAggregatedJurisdictionRisk(corporation);
  const baselineGovernanceScore = roundTo(maturity.overallScore, 1);
  const baselineRiskScore = roundTo(baseRiskObj.aggregatedScore, 1);

  const regionalExposurePct = computeRegionalExposurePct(corporation, safeParams.regionFocus);
  const exposureFactor = clamp(0.35 + (regionalExposurePct / 100) * 0.65, 0.35, 1.0);

  const isModified =
    safeParams.corporateTaxShiftPct !== DEFAULT_SANDBOX_PARAMS.corporateTaxShiftPct ||
    safeParams.taxTransparencyStrictness !== DEFAULT_SANDBOX_PARAMS.taxTransparencyStrictness ||
    safeParams.laborWageMandateIndex !== DEFAULT_SANDBOX_PARAMS.laborWageMandateIndex ||
    safeParams.laborProtectionStrictness !== DEFAULT_SANDBOX_PARAMS.laborProtectionStrictness;

  // Deltas from baseline policy settings
  const dTaxRate = safeParams.corporateTaxShiftPct - DEFAULT_SANDBOX_PARAMS.corporateTaxShiftPct;
  const dTaxTransp =
    safeParams.taxTransparencyStrictness - DEFAULT_SANDBOX_PARAMS.taxTransparencyStrictness;
  const dLaborWage =
    safeParams.laborWageMandateIndex - DEFAULT_SANDBOX_PARAMS.laborWageMandateIndex;
  const dLaborProt =
    safeParams.laborProtectionStrictness - DEFAULT_SANDBOX_PARAMS.laborProtectionStrictness;

  // 1. Corporate Tax Rate Shift: raises cash/regulatory risk exposure; slight governance drag when extreme
  const taxRateRiskDelta = roundTo(dTaxRate * 0.68 * exposureFactor, 2);
  const taxRateGovDelta = roundTo((dTaxRate > 5 ? -(dTaxRate - 5) * 0.14 : -dTaxRate * 0.04) * exposureFactor, 2);

  // 2. Tax Transparency & Pillar Two Enforcement: strengthens governance transparency, moderate near-term audit risk then lowers tail risk
  const taxTranspGovDelta = roundTo(dTaxTransp * 0.12 * exposureFactor, 2);
  const taxTranspRiskDelta = roundTo(
    (dTaxTransp >= 0 ? dTaxTransp * 0.09 : Math.abs(dTaxTransp) * 0.14) * exposureFactor,
    2
  );

  // 3. Minimum Wage & Collective Bargaining Mandates: increases operating cost/dispute risk; mild governance stakeholder score lift
  const laborWageRiskDelta = roundTo(dLaborWage * 0.24 * exposureFactor, 2);
  const laborWageGovDelta = roundTo(
    (dLaborWage > 0 ? Math.min(dLaborWage, 20) * 0.05 : dLaborWage * 0.08) * exposureFactor,
    2
  );

  // 4. Workforce Protection & Supply-Chain Labor Law Strictness: boosts ESG/governance oversight, adds compliance burden risk when very high
  const laborProtGovDelta = roundTo(dLaborProt * 0.11 * exposureFactor, 2);
  const laborProtRiskDelta = roundTo(
    (dLaborProt > 20
      ? (dLaborProt - 20) * 0.19 + 20 * 0.04
      : dLaborProt < 0
        ? Math.abs(dLaborProt) * 0.16
        : dLaborProt * 0.04) * exposureFactor,
    2
  );

  const rawGovDelta = isModified
    ? taxRateGovDelta + taxTranspGovDelta + laborWageGovDelta + laborProtGovDelta
    : 0;
  const rawRiskDelta = isModified
    ? taxRateRiskDelta + taxTranspRiskDelta + laborWageRiskDelta + laborProtRiskDelta
    : 0;

  const predictedGovernanceScore = roundTo(
    clamp(baselineGovernanceScore + rawGovDelta, 20, 99),
    1
  );
  const predictedRiskScore = roundTo(clamp(baselineRiskScore + rawRiskDelta, 8, 97), 1);

  const governanceDelta = roundTo(predictedGovernanceScore - baselineGovernanceScore, 1);
  const riskDelta = roundTo(predictedRiskScore - baselineRiskScore, 1);

  const minRevenueCents = 2n * CENTS_PER_BILLION;
  const parsedRevenueCents = parseMoneyToUsdCents(corporation.annualRevenue);
  const revenueCents =
    parsedRevenueCents > minRevenueCents ? parsedRevenueCents : minRevenueCents;
  const taxCostRatio = (dTaxRate * 0.0022 + Math.max(0, dTaxTransp) * 0.00004) * exposureFactor;
  const laborCostRatio =
    (dLaborWage * 0.00055 + Math.max(0, dLaborProt) * 0.00006) * exposureFactor;
  const estimatedComplianceCostCents = isModified
    ? scaleCentsByRatio(revenueCents, taxCostRatio + laborCostRatio)
    : 0n;

  const effectiveTaxRateDeltaPct = roundTo(dTaxRate * 0.72 * exposureFactor, 1);
  const taxGovernanceScore = Math.round(
    clamp(
      (maturity.axes.find((a) => a.key === 'policyTransparency')?.score ?? baselineGovernanceScore) +
        taxTranspGovDelta * 1.4,
      20,
      99
    )
  );
  const laborComplianceScore = Math.round(
    clamp(
      (maturity.axes.find((a) => a.key === 'auditRiskOversight')?.score ?? baselineGovernanceScore) +
        laborProtGovDelta * 1.3 +
        laborWageGovDelta,
      20,
      99
    )
  );

  let outlookBand: RegulatorySandboxImpactSummary['outlookBand'] = 'Watch';
  let outlookTone: RegulatorySandboxImpactSummary['outlookTone'] = 'indigo';
  if (predictedRiskScore >= 68) {
    outlookBand = 'Critical';
    outlookTone = 'rose';
  } else if (predictedRiskScore >= 52) {
    outlookBand = 'Elevated';
    outlookTone = 'amber';
  } else if (predictedRiskScore <= 36) {
    outlookBand = 'Favorable';
    outlookTone = 'emerald';
  }

  // 12-Quarter (3-Year) Predictive Outlook Series for D3 Sparklines
  const quarterLabels = [
    "Q1 '26",
    "Q2 '26",
    "Q3 '26",
    "Q4 '26",
    "Q1 '27",
    "Q2 '27",
    "Q3 '27",
    "Q4 '27",
    "Q1 '28",
    "Q2 '28",
    "Q3 '28",
    "Q4 '28",
  ];

  const policyMagnitude =
    Math.abs(dTaxRate) / 15 +
    Math.abs(dTaxTransp) / 60 +
    Math.abs(dLaborWage) / 40 +
    Math.abs(dLaborProt) / 60;

  const forecastSeries: SandboxForecastPoint[] = quarterLabels.map((quarterLabel, idx) => {
    const t = idx / (quarterLabels.length - 1); // 0..1
    // Smooth logistic phase-in curve: legislation hits fastest in quarters 2-7 and stabilizes by Q12
    const phaseIn = 1 / (1 + Math.exp(-7 * (t - 0.34)));
    const normalizedPhase =
      idx === 0 ? 0.12 : clamp((phaseIn - 0.085) / (1 - 0.085), 0, 1);

    // Subtle organic baseline drift (+0.15/qtr baseline macro noise)
    const baseDrift = Math.sin(idx * 0.65) * 0.7 + t * 0.8;
    const baselineRisk = roundTo(clamp(baselineRiskScore + baseDrift, 6, 97), 1);

    // Regulatory shocks create an initial transition spike in quarters 2..5 before compliance adaptation settles
    const transitionBump =
      isModified && riskDelta > 0
        ? Math.sin(t * Math.PI) * Math.min(3.4, riskDelta * 0.22)
        : 0;
    const projectedRisk = roundTo(
      clamp(baselineRisk + riskDelta * normalizedPhase + transitionBump, 6, 98),
      1
    );

    const spread = roundTo(1.2 + t * (2.6 + policyMagnitude * 1.9), 1);
    const riskLowerBand = roundTo(clamp(projectedRisk - spread, 4, projectedRisk), 1);
    const riskUpperBand = roundTo(clamp(projectedRisk + spread, projectedRisk, 99), 1);

    const baselineGovernance = roundTo(
      clamp(baselineGovernanceScore + Math.cos(idx * 0.5) * 0.4, 20, 99),
      1
    );
    const projectedGovernance = roundTo(
      clamp(baselineGovernance + governanceDelta * normalizedPhase, 20, 99),
      1
    );

    return {
      quarterIndex: idx,
      quarterLabel,
      baselineRisk,
      projectedRisk,
      riskLowerBand,
      riskUpperBand,
      baselineGovernance,
      projectedGovernance,
    };
  });

  const policyDrivers = [
    {
      id: 'tax-rate',
      label: 'Regional Corporate Tax Rate',
      governanceImpact: roundTo(taxRateGovDelta, 1),
      riskImpact: roundTo(taxRateRiskDelta, 1),
      detail:
        dTaxRate === 0
          ? 'No change from current statutory CIT baseline.'
          : `${dTaxRate > 0 ? '+' : ''}${dTaxRate} pp statutory shift (${effectiveTaxRateDeltaPct > 0 ? '+' : ''}${effectiveTaxRateDeltaPct}% effective rate impact).`,
    },
    {
      id: 'tax-transparency',
      label: 'Tax Transparency & Pillar Two Audits',
      governanceImpact: roundTo(taxTranspGovDelta, 1),
      riskImpact: roundTo(taxTranspRiskDelta, 1),
      detail: `Enforcement set to ${safeParams.taxTransparencyStrictness}/100 (${dTaxTransp >= 0 ? 'stronger CbCR oversight' : 'reduced filing scrutiny'}).`,
    },
    {
      id: 'labor-wage',
      label: 'Minimum Wage & Collective Bargaining',
      governanceImpact: roundTo(laborWageGovDelta, 1),
      riskImpact: roundTo(laborWageRiskDelta, 1),
      detail:
        dLaborWage === 0
          ? 'Baseline regional wage-floor & labor agreements.'
          : `${dLaborWage > 0 ? '+' : ''}${dLaborWage} index shift affecting regional payroll & labor relations.`,
    },
    {
      id: 'labor-protection',
      label: 'Workforce Protection & Due Diligence',
      governanceImpact: roundTo(laborProtGovDelta, 1),
      riskImpact: roundTo(laborProtRiskDelta, 1),
      detail: `Protection strictness at ${safeParams.laborProtectionStrictness}/100 (supply-chain labor & severance rules).`,
    },
  ];

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    regionFocus: safeParams.regionFocus,
    regionLabel: SANDBOX_REGION_LABELS[safeParams.regionFocus],
    regionalExposurePct,
    baselineGovernanceScore,
    predictedGovernanceScore,
    governanceDelta,
    baselineRiskScore,
    predictedRiskScore,
    riskDelta,
    outlookBand,
    outlookTone,
    estimatedComplianceCostCents,
    effectiveTaxRateDeltaPct,
    laborComplianceScore,
    taxGovernanceScore,
    policyDrivers,
    forecastSeries,
    isModified,
  };
}
