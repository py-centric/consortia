import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import { resolveEntityCountry } from './geospatialHeatmap.ts';

export type AgencyId = 'imf' | 'oecd' | 'fatf' | 'fsb';

export type ComplianceStanding = 'strong' | 'moderate' | 'watch';

export interface AgencyMeta {
  id: AgencyId;
  shortName: string;
  fullName: string;
  mandate: string;
  accentHex: string;
}

export const COMPLIANCE_AGENCIES: AgencyMeta[] = [
  {
    id: 'imf',
    shortName: 'IMF',
    fullName: 'International Monetary Fund',
    mandate: 'Article IV & FSAP Macro-Prudential Transparency',
    accentHex: '#7C3AED',
  },
  {
    id: 'oecd',
    shortName: 'OECD',
    fullName: 'OECD Governance & Tax Standards',
    mandate: 'Corporate Governance, Anti-Bribery & Pillar Two CRS',
    accentHex: '#0284C7',
  },
  {
    id: 'fatf',
    shortName: 'FATF',
    fullName: 'Financial Action Task Force',
    mandate: 'AML / CFT Mutual Evaluation & Beneficial Ownership',
    accentHex: '#0D9488',
  },
  {
    id: 'fsb',
    shortName: 'FSB / Basel',
    fullName: 'Financial Stability Board',
    mandate: 'Cross-Border Audit & Supervisory Cooperation',
    accentHex: '#4F46E5',
  },
];

export const OECD_G20_BENCHMARK_SCORE = 84.0;

interface CountryAgencyBenchmark {
  isoAlpha2: string;
  countryName: string;
  regionGroup: string;
  imf: number;
  oecd: number;
  fatf: number;
  fsb: number;
  fatfStatus: string;
  oecdStatus: string;
  imfReviewCycle: string;
  regulatoryNote: string;
}

const COUNTRY_BENCHMARKS: Record<string, CountryAgencyBenchmark> = {
  US: {
    isoAlpha2: 'US',
    countryName: 'United States',
    regionGroup: 'North America',
    imf: 88,
    oecd: 86,
    fatf: 84,
    fsb: 90,
    fatfStatus: 'FATF Regular Follow-Up (CTA Registry Phased)',
    oecdStatus: 'OECD Member · Statutory Corporate Regime',
    imfReviewCycle: 'IMF 2026 Article IV / FSAP Completed',
    regulatoryNote:
      'Deep SEC/PCAOB disclosure enforcement with ongoing federal beneficial-ownership alignment.',
  },
  GB: {
    isoAlpha2: 'GB',
    countryName: 'United Kingdom',
    regionGroup: 'Europe',
    imf: 89,
    oecd: 90,
    fatf: 89,
    fsb: 91,
    fatfStatus: 'FATF Top-Tier Effectiveness Rating',
    oecdStatus: 'OECD Member · Pillar Two Enacted',
    imfReviewCycle: 'IMF 2026 Article IV & BoE FSAP Aligned',
    regulatoryNote:
      'Companies House identity verification reforms and FCA/PRA cross-border supervisory rigor.',
  },
  FR: {
    isoAlpha2: 'FR',
    countryName: 'France',
    regionGroup: 'European Union',
    imf: 88,
    oecd: 91,
    fatf: 88,
    fsb: 89,
    fatfStatus: 'FATF Regular Follow-Up · Sapin II Active',
    oecdStatus: 'OECD HQ Member · Pillar Two & CSRD Enacted',
    imfReviewCycle: 'IMF Euro Area & France FSAP Compliant',
    regulatoryNote:
      'AMF/ACPR oversight paired with EU CSRD sustainability and Sapin II anti-corruption mandates.',
  },
  DE: {
    isoAlpha2: 'DE',
    countryName: 'Germany',
    regionGroup: 'European Union',
    imf: 90,
    oecd: 90,
    fatf: 83,
    fsb: 89,
    fatfStatus: 'FATF Enhanced Follow-Up (DNFBP Controls)',
    oecdStatus: 'OECD Member · Pillar Two MinTax Enacted',
    imfReviewCycle: 'IMF 2025/26 FSAP Substantially Compliant',
    regulatoryNote:
      'Strong BaFin prudential supervision and Supply Chain Due Diligence Act (LkSG) governance.',
  },
  NL: {
    isoAlpha2: 'NL',
    countryName: 'Netherlands',
    regionGroup: 'European Union',
    imf: 89,
    oecd: 88,
    fatf: 85,
    fsb: 90,
    fatfStatus: 'FATF Regular Follow-Up · UBO Register Active',
    oecdStatus: 'OECD Member · ATAD & Minimum Tax Adopted',
    imfReviewCycle: 'IMF Article IV Compliant · DNB Oversight',
    regulatoryNote:
      'EU Anti-Tax Avoidance Directives and substance tests actively enforced for holding conduits.',
  },
  IT: {
    isoAlpha2: 'IT',
    countryName: 'Italy',
    regionGroup: 'European Union',
    imf: 84,
    oecd: 86,
    fatf: 85,
    fsb: 85,
    fatfStatus: 'FATF Regular Follow-Up · UIF Reporting Strong',
    oecdStatus: 'OECD Member · EU Pillar Two Enacted',
    imfReviewCycle: 'IMF FSAP & SSM Banking Union Oversight',
    regulatoryNote:
      'Legislative Decree 231 corporate liability framework and CONSOB disclosure alignment.',
  },
  ES: {
    isoAlpha2: 'ES',
    countryName: 'Spain',
    regionGroup: 'European Union',
    imf: 86,
    oecd: 87,
    fatf: 86,
    fsb: 87,
    fatfStatus: 'FATF High Technical Compliance',
    oecdStatus: 'OECD Member · EU Directives Transposed',
    imfReviewCycle: 'IMF Article IV & Bank of Spain FSAP Aligned',
    regulatoryNote:
      'CNMV governance code and SEPBLAC centralized AML ownership reporting.',
  },
  CH: {
    isoAlpha2: 'CH',
    countryName: 'Switzerland',
    regionGroup: 'Europe (Non-EU)',
    imf: 92,
    oecd: 88,
    fatf: 84,
    fsb: 92,
    fatfStatus: 'FATF Enhanced Follow-Up · Revised AMLA',
    oecdStatus: 'OECD Member · Pillar Two QDMTT Active',
    imfReviewCycle: 'IMF FSAP High Prudential Rating',
    regulatoryNote:
      'Strict FINMA supervision with phased federal beneficial-ownership transparency registry.',
  },
  IE: {
    isoAlpha2: 'IE',
    countryName: 'Ireland',
    regionGroup: 'European Union',
    imf: 88,
    oecd: 86,
    fatf: 84,
    fsb: 87,
    fatfStatus: 'FATF Regular Follow-Up · RBO Register',
    oecdStatus: 'OECD Member · 15% Pillar Two Adopted',
    imfReviewCycle: 'IMF Central Bank FSAP Compliant',
    regulatoryNote:
      'EU 6AMLD and OECD BEPS Pillar Two 15% floor applied to large multinational subsidiaries.',
  },
  DK: {
    isoAlpha2: 'DK',
    countryName: 'Denmark',
    regionGroup: 'Nordics',
    imf: 93,
    oecd: 94,
    fatf: 87,
    fsb: 92,
    fatfStatus: 'FATF Regular Follow-Up',
    oecdStatus: 'OECD Benchmark Integrity Leader',
    imfReviewCycle: 'IMF FSAP Exemplary Fiscal Transparency',
    regulatoryNote:
      'Top-decile Nordic corporate governance transparency and real-time public UBO registry.',
  },
  SE: {
    isoAlpha2: 'SE',
    countryName: 'Sweden',
    regionGroup: 'Nordics',
    imf: 92,
    oecd: 93,
    fatf: 86,
    fsb: 91,
    fatfStatus: 'FATF Regular Follow-Up',
    oecdStatus: 'OECD Member · Pillar Two Enacted',
    imfReviewCycle: 'IMF Article IV Strong Governance Standing',
    regulatoryNote:
      'Nordic corporate governance code with strict cross-border AML supervision.',
  },
  NO: {
    isoAlpha2: 'NO',
    countryName: 'Norway',
    regionGroup: 'Nordics',
    imf: 93,
    oecd: 94,
    fatf: 88,
    fsb: 92,
    fatfStatus: 'FATF Regular Follow-Up',
    oecdStatus: 'OECD Member · High Disclosure Transparency',
    imfReviewCycle: 'IMF Exemplary Sovereign & Regulatory Audit',
    regulatoryNote:
      'High beneficial-ownership disclosure and Finanstilsynet supervisory rigor.',
  },
  JP: {
    isoAlpha2: 'JP',
    countryName: 'Japan',
    regionGroup: 'Asia-Pacific',
    imf: 90,
    oecd: 89,
    fatf: 81,
    fsb: 90,
    fatfStatus: 'FATF Enhanced Follow-Up (FSA Action Plan)',
    oecdStatus: 'OECD Member · Corporate Governance Code Rev.',
    imfReviewCycle: 'IMF 2024/26 FSAP Strong Macro Oversight',
    regulatoryNote:
      'TSE Prime capital-efficiency & cross-shareholding unwind reforms paired with FSA AML upgrades.',
  },
  KR: {
    isoAlpha2: 'KR',
    countryName: 'South Korea',
    regionGroup: 'Asia-Pacific',
    imf: 87,
    oecd: 86,
    fatf: 84,
    fsb: 87,
    fatfStatus: 'FATF Regular Follow-Up · KoFIU Oversight',
    oecdStatus: 'OECD Member · Corporate Value-Up Program',
    imfReviewCycle: 'IMF Article IV & FSC FSAP Aligned',
    regulatoryNote:
      'FTC chaebol intra-group disclosure mandates and FSS minority shareholder governance reforms.',
  },
  CN: {
    isoAlpha2: 'CN',
    countryName: 'China',
    regionGroup: 'Asia-Pacific',
    imf: 77,
    oecd: 74,
    fatf: 76,
    fsb: 80,
    fatfStatus: 'FATF Enhanced Follow-Up · AML Law 2025',
    oecdStatus: 'OECD Key Partner · CRS Active (Non-Pillar 2)',
    imfReviewCycle: 'IMF Article IV · Data Localization Friction',
    regulatoryNote:
      'Cross-border audit inspection, CSRC filing mandates, and data-security compliance complexity.',
  },
  IN: {
    isoAlpha2: 'IN',
    countryName: 'India',
    regionGroup: 'Asia-Pacific',
    imf: 81,
    oecd: 78,
    fatf: 82,
    fsb: 82,
    fatfStatus: 'FATF Regular Follow-Up (2024 Mutual Eval)',
    oecdStatus: 'OECD Key Partner · Digital Tax & BEPS Active',
    imfReviewCycle: 'IMF Article IV Resilient Financial Oversight',
    regulatoryNote:
      'SEBI/RBI tightened related-party disclosure and beneficial ownership compliance.',
  },
  CA: {
    isoAlpha2: 'CA',
    countryName: 'Canada',
    regionGroup: 'North America',
    imf: 90,
    oecd: 90,
    fatf: 84,
    fsb: 90,
    fatfStatus: 'FATF Enhanced Follow-Up (Federal Registry Rollout)',
    oecdStatus: 'OECD Member · Global Minimum Tax Enacted',
    imfReviewCycle: 'IMF FSAP High Supervisory Resilience',
    regulatoryNote:
      'OSFI prudential soundness and federal CBCA beneficial-ownership registry implementation.',
  },
  AU: {
    isoAlpha2: 'AU',
    countryName: 'Australia',
    regionGroup: 'Asia-Pacific',
    imf: 90,
    oecd: 90,
    fatf: 84,
    fsb: 89,
    fatfStatus: 'FATF Tranche 2 AML Reforms Enacted',
    oecdStatus: 'OECD Member · Public Country-by-Country Tax',
    imfReviewCycle: 'IMF APRA/ASIC FSAP Strong Compliance',
    regulatoryNote:
      'Pioneering public country-by-country tax reporting and ASIC corporate governance standards.',
  },
  BR: {
    isoAlpha2: 'BR',
    countryName: 'Brazil',
    regionGroup: 'Latin America',
    imf: 78,
    oecd: 79,
    fatf: 76,
    fsb: 82,
    fatfStatus: 'FATF Enhanced Follow-Up · COAF Coordination',
    oecdStatus: 'OECD Accession Candidate · Transfer Pricing Aligned',
    imfReviewCycle: 'IMF BCB Basel III FSAP Compliant',
    regulatoryNote:
      'Aligned statutory transfer pricing to OECD arm’s-length guidelines during accession review.',
  },
  ZA: {
    isoAlpha2: 'ZA',
    countryName: 'South Africa',
    regionGroup: 'Sub-Saharan Africa',
    imf: 77,
    oecd: 80,
    fatf: 69,
    fsb: 83,
    fatfStatus: 'FATF Grey-List Exit Action Plan (2025/26)',
    oecdStatus: 'OECD Key Partner · King IV & Pillar Two',
    imfReviewCycle: 'IMF FSAP · SARB Prudential Resilience Strong',
    regulatoryNote:
      'Strong SARB Basel III banking oversight and King IV code offset by FIC beneficial-ownership remediation.',
  },
  NG: {
    isoAlpha2: 'NG',
    countryName: 'Nigeria',
    regionGroup: 'Sub-Saharan Africa',
    imf: 66,
    oecd: 67,
    fatf: 61,
    fsb: 68,
    fatfStatus: 'FATF Increased Monitoring (Grey List)',
    oecdStatus: 'OECD BEPS Member · FX & Tax Enforcement',
    imfReviewCycle: 'IMF Article IV · CBN FX & Capital Reforms',
    regulatoryNote:
      'Heightened CBN repatriation rules, FCCPC sector oversight, and active FATF AML remediation.',
  },
  KE: {
    isoAlpha2: 'KE',
    countryName: 'Kenya',
    regionGroup: 'Sub-Saharan Africa',
    imf: 72,
    oecd: 73,
    fatf: 63,
    fsb: 72,
    fatfStatus: 'FATF Increased Monitoring (2024 Action Plan)',
    oecdStatus: 'OECD Global Forum Participating Jurisdiction',
    imfReviewCycle: 'IMF Extended Program Fiscal Governance Benchmarks',
    regulatoryNote:
      'Active FRC AML/CFT enforcement upgrades and Capital Markets Authority corporate reporting.',
  },
  GH: {
    isoAlpha2: 'GH',
    countryName: 'Ghana',
    regionGroup: 'Sub-Saharan Africa',
    imf: 71,
    oecd: 71,
    fatf: 72,
    fsb: 71,
    fatfStatus: 'FATF Exited Grey List · GIABA Follow-Up',
    oecdStatus: 'OECD Global Forum CRS Adopter',
    imfReviewCycle: 'IMF ECF Debt & Governance Reform Program',
    regulatoryNote:
      'Improved beneficial-ownership registry post-FATF exit alongside Bank of Ghana governance checks.',
  },
  MZ: {
    isoAlpha2: 'MZ',
    countryName: 'Mozambique',
    regionGroup: 'Sub-Saharan Africa',
    imf: 64,
    oecd: 62,
    fatf: 58,
    fsb: 62,
    fatfStatus: 'FATF Increased Monitoring (Action Plan)',
    oecdStatus: 'Non-OECD · Emerging Extractive Disclosure',
    imfReviewCycle: 'IMF ECF Sovereign Fiscal Transparency Track',
    regulatoryNote:
      'Elevated cross-border AML verification, FX controls, and sovereign procurement scrutiny.',
  },
  EG: {
    isoAlpha2: 'EG',
    countryName: 'Egypt',
    regionGroup: 'MENA',
    imf: 69,
    oecd: 70,
    fatf: 73,
    fsb: 71,
    fatfStatus: 'MENAFATF Enhanced Follow-Up',
    oecdStatus: 'OECD MENA Governance Partner',
    imfReviewCycle: 'IMF EFF Structural Governance Conditionality',
    regulatoryNote:
      'Central Bank & FRA disclosure tightening under ongoing IMF structural transparency benchmarks.',
  },
  NA: {
    isoAlpha2: 'NA',
    countryName: 'Namibia',
    regionGroup: 'Sub-Saharan Africa',
    imf: 75,
    oecd: 72,
    fatf: 64,
    fsb: 74,
    fatfStatus: 'FATF Increased Monitoring (2024 Action Plan)',
    oecdStatus: 'OECD Global Forum Tax Transparency Partner',
    imfReviewCycle: 'IMF Article IV · SACU Monetary Alignment',
    regulatoryNote:
      'Sound Bank of Namibia prudential controls paired with FIC anti-money-laundering action items.',
  },
  BW: {
    isoAlpha2: 'BW',
    countryName: 'Botswana',
    regionGroup: 'Sub-Saharan Africa',
    imf: 81,
    oecd: 79,
    fatf: 78,
    fsb: 79,
    fatfStatus: 'FATF Exited Grey List · ESAAMLG Compliant',
    oecdStatus: 'OECD Global Forum CRS Compliant',
    imfReviewCycle: 'IMF Article IV Strong Institutional Standing',
    regulatoryNote:
      'Strong fiscal governance and upgraded AML/CFT framework following FATF grey-list graduation.',
  },
};

const DEFAULT_COUNTRY_BENCHMARK: CountryAgencyBenchmark = {
  isoAlpha2: 'GL',
  countryName: 'International',
  regionGroup: 'Global',
  imf: 79,
  oecd: 78,
  fatf: 76,
  fsb: 79,
  fatfStatus: 'FATF Standard Mutual Evaluation',
  oecdStatus: 'OECD Global Forum Participating',
  imfReviewCycle: 'IMF Article IV Periodic Review',
  regulatoryNote:
    'Standard cross-border regulatory, tax transparency, and statutory audit disclosure oversight.',
};

export interface JurisdictionComplianceRow {
  isoAlpha2: string;
  countryName: string;
  regionGroup: string;
  entityCount: number;
  sharePct: number;
  imf: number;
  oecd: number;
  fatf: number;
  fsb: number;
  compositeScore: number;
  grade: string;
  standing: ComplianceStanding;
  standingLabel: string;
  fatfStatus: string;
  oecdStatus: string;
  imfReviewCycle: string;
  regulatoryNote: string;
  leadEntityId: string;
  leadEntityName: string;
  entities: CorporateEntity[];
}

export interface AgencyAggregateScore {
  id: AgencyId;
  shortName: string;
  fullName: string;
  mandate: string;
  accentHex: string;
  weightedScore: number;
  vsBenchmarkDelta: number;
  grade: string;
  lowestJurisdiction: string;
  lowestScore: number;
}

export interface ComplianceScorecardSummary {
  corporationId: string;
  corporationName: string;
  scope: 'operating' | 'all';
  totalEntitiesEvaluated: number;
  jurisdictionCount: number;
  compositeScore: number;
  vsOecdDelta: number;
  compositeGrade: string;
  standing: ComplianceStanding;
  standingLabel: string;
  watchJurisdictionCount: number;
  agencyAggregates: AgencyAggregateScore[];
  jurisdictions: JurisdictionComplianceRow[];
}

export function scoreToComplianceGrade(score: number): string {
  if (score >= 90) return 'A+';
  if (score >= 86) return 'A';
  if (score >= 82) return 'A-';
  if (score >= 78) return 'B+';
  if (score >= 74) return 'B';
  if (score >= 69) return 'B-';
  if (score >= 64) return 'C+';
  return 'C';
}

export function classifyComplianceStanding(
  compositeScore: number,
  fatfScore: number
): { standing: ComplianceStanding; label: string } {
  if (compositeScore >= 82 && fatfScore >= 78) {
    return { standing: 'strong', label: 'Strong Compliance' };
  }
  if (compositeScore >= 73 && fatfScore >= 67) {
    return { standing: 'moderate', label: 'Moderate · Watch Items' };
  }
  return { standing: 'watch', label: 'Enhanced Monitoring' };
}

export function computeComplianceScorecard(
  corporation: Corporation,
  scope: 'operating' | 'all' = 'operating'
): ComplianceScorecardSummary {
  const scopedEntities =
    scope === 'operating'
      ? corporation.entities.filter(
          (e) =>
            e.type === 'parent' || e.type === 'subsidiary' || e.type === 'partner'
        )
      : corporation.entities;

  const entitiesToEvaluate =
    scopedEntities.length > 0 ? scopedEntities : corporation.entities;

  const grouped = new Map<
    string,
    { benchmark: CountryAgencyBenchmark; entities: CorporateEntity[] }
  >();

  for (const entity of entitiesToEvaluate) {
    const resolved = resolveEntityCountry(entity.jurisdiction);
    const benchmark = COUNTRY_BENCHMARKS[resolved.isoAlpha2] ?? {
      ...DEFAULT_COUNTRY_BENCHMARK,
      isoAlpha2: resolved.isoAlpha2,
      countryName: resolved.countryName,
    };

    const existing = grouped.get(resolved.isoAlpha2);
    if (existing) {
      existing.entities.push(entity);
    } else {
      grouped.set(resolved.isoAlpha2, {
        benchmark,
        entities: [entity],
      });
    }
  }

  const totalEntities = entitiesToEvaluate.length;

  const jurisdictions: JurisdictionComplianceRow[] = Array.from(grouped.values())
    .map(({ benchmark, entities }) => {
      const entityCount = entities.length;
      const sharePct =
        totalEntities > 0 ? Math.round((entityCount / totalEntities) * 1000) / 10 : 0;

      // Balanced weighting: IMF (25%), OECD (25%), FATF (30% AML gatekeeper), FSB (20%)
      const compositeScore =
        Math.round(
          (benchmark.imf * 0.25 +
            benchmark.oecd * 0.25 +
            benchmark.fatf * 0.3 +
            benchmark.fsb * 0.2) *
            10
        ) / 10;

      const standingMeta = classifyComplianceStanding(compositeScore, benchmark.fatf);
      const leadEntity =
        entities.find((e) => e.id === corporation.rootEntityId) ??
        entities.find((e) => e.type === 'subsidiary') ??
        entities[0];

      return {
        isoAlpha2: benchmark.isoAlpha2,
        countryName: benchmark.countryName,
        regionGroup: benchmark.regionGroup,
        entityCount,
        sharePct,
        imf: benchmark.imf,
        oecd: benchmark.oecd,
        fatf: benchmark.fatf,
        fsb: benchmark.fsb,
        compositeScore,
        grade: scoreToComplianceGrade(compositeScore),
        standing: standingMeta.standing,
        standingLabel: standingMeta.label,
        fatfStatus: benchmark.fatfStatus,
        oecdStatus: benchmark.oecdStatus,
        imfReviewCycle: benchmark.imfReviewCycle,
        regulatoryNote: benchmark.regulatoryNote,
        leadEntityId: leadEntity.id,
        leadEntityName: leadEntity.name,
        entities,
      };
    })
    .sort(
      (a, b) => b.entityCount - a.entityCount || a.compositeScore - b.compositeScore
    );

  const safeDivisor = Math.max(1, totalEntities);

  const agencyAggregates: AgencyAggregateScore[] = COMPLIANCE_AGENCIES.map((agency) => {
    const weightedSum = jurisdictions.reduce(
      (sum, row) => sum + row[agency.id] * row.entityCount,
      0
    );
    const weightedScore = Math.round((weightedSum / safeDivisor) * 10) / 10;

    let lowestRow = jurisdictions[0];
    for (const row of jurisdictions) {
      if (!lowestRow || row[agency.id] < lowestRow[agency.id]) {
        lowestRow = row;
      }
    }

    return {
      id: agency.id,
      shortName: agency.shortName,
      fullName: agency.fullName,
      mandate: agency.mandate,
      accentHex: agency.accentHex,
      weightedScore,
      vsBenchmarkDelta: Math.round((weightedScore - OECD_G20_BENCHMARK_SCORE) * 10) / 10,
      grade: scoreToComplianceGrade(weightedScore),
      lowestJurisdiction: lowestRow ? lowestRow.countryName : 'N/A',
      lowestScore: lowestRow ? lowestRow[agency.id] : 0,
    };
  });

  const compositeWeightedSum = jurisdictions.reduce(
    (sum, row) => sum + row.compositeScore * row.entityCount,
    0
  );
  const compositeScore = Math.round((compositeWeightedSum / safeDivisor) * 10) / 10;

  const fatfWeighted =
    agencyAggregates.find((a) => a.id === 'fatf')?.weightedScore ?? compositeScore;
  const standingMeta = classifyComplianceStanding(compositeScore, fatfWeighted);

  const watchJurisdictionCount = jurisdictions.filter(
    (j) => j.standing !== 'strong'
  ).length;

  return {
    corporationId: corporation.id,
    corporationName: corporation.name,
    scope,
    totalEntitiesEvaluated: totalEntities,
    jurisdictionCount: jurisdictions.length,
    compositeScore,
    vsOecdDelta: Math.round((compositeScore - OECD_G20_BENCHMARK_SCORE) * 10) / 10,
    compositeGrade: scoreToComplianceGrade(compositeScore),
    standing: standingMeta.standing,
    standingLabel: standingMeta.label,
    watchJurisdictionCount,
    agencyAggregates,
    jurisdictions,
  };
}
