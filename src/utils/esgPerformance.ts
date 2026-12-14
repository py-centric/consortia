import type { Corporation } from '../types/corporate.ts';
import { computeGovernanceMaturity } from './governanceMaturity.ts';

export type EsgPillarKey = 'environmental' | 'social' | 'governance';

export type EsgPerformanceTier = 'Leader' | 'Strong' | 'Developing' | 'Watchlist';

export interface EsgSubMetric {
  label: string;
  value: string;
  score: number;
}

export interface EsgPillarProfile {
  key: EsgPillarKey;
  title: string;
  shortLabel: string;
  score: number;
  tier: EsgPerformanceTier;
  tierIndex: 1 | 2 | 3 | 4;
  accentHex: string;
  textClass: string;
  peerBenchmark: number;
  summary: string;
  subMetrics: EsgSubMetric[];
}

export interface EsgPerformanceProfile {
  corporationId: string;
  compositeScore: number;
  compositeTier: EsgPerformanceTier;
  compositeTierIndex: 1 | 2 | 3 | 4;
  ratingGrade: 'AAA' | 'AA' | 'A' | 'BBB' | 'BB';
  pillars: EsgPillarProfile[];
  reportingStandard: string;
}

export interface EsgTierDefinition {
  tierIndex: 1 | 2 | 3 | 4;
  tier: EsgPerformanceTier;
  min: number;
  max: number;
  rangeLabel: string;
}

export const ESG_TIER_THRESHOLDS: EsgTierDefinition[] = [
  { tierIndex: 1, tier: 'Watchlist', min: 0, max: 49, rangeLabel: '0-49' },
  { tierIndex: 2, tier: 'Developing', min: 50, max: 69, rangeLabel: '50-69' },
  { tierIndex: 3, tier: 'Strong', min: 70, max: 84, rangeLabel: '70-84' },
  { tierIndex: 4, tier: 'Leader', min: 85, max: 100, rangeLabel: '85-100' },
];

interface RawEsgBaseline {
  environmental: number;
  envSummary: string;
  envMetrics: EsgSubMetric[];
  social: number;
  socSummary: string;
  socMetrics: EsgSubMetric[];
  governance: number;
  govSummary: string;
  govMetrics: EsgSubMetric[];
  reportingStandard: string;
}

const ESG_BASELINES: Record<string, RawEsgBaseline> = {
  alphabet: {
    environmental: 84,
    envSummary: '64% 24/7 carbon-free data-center electricity offset against rising AI compute load.',
    envMetrics: [
      { label: 'Carbon-Free Energy (CFE)', value: '64% hourly', score: 85 },
      { label: 'Water Replenishment', value: '27% restored', score: 78 },
      { label: 'Net-Zero Scope 1-3 Path', value: '2030 target', score: 88 },
    ],
    social: 76,
    socSummary: 'High engineering compensation & AI safety commitments tempered by content/antitrust scrutiny.',
    socMetrics: [
      { label: 'Workforce Inclusion', value: '45% underrepresented', score: 79 },
      { label: 'Data Privacy & Security', value: 'ISO 27001 / SOC2', score: 74 },
      { label: 'AI Safety & Community', value: 'Frontier Safety', score: 76 },
    ],
    governance: 72,
    govSummary: '100% independent audit oversight offset by 10:1 dual-class founder voting concentration.',
    govMetrics: [
      { label: 'Board Oversight', value: '73% independent', score: 74 },
      { label: 'Shareholder Voting Rights', value: 'Dual-class 10:1', score: 42 },
      { label: 'Ethics & Compliance', value: 'Board Audit Comm.', score: 88 },
    ],
    reportingStandard: 'GRI · TCFD · SASB Software',
  },
  lvmh: {
    environmental: 81,
    envSummary: 'LIFE 360 biodiversity & regenerative agriculture targets across 75 luxury maisons.',
    envMetrics: [
      { label: 'Renewable Operations', value: '63% green power', score: 82 },
      { label: 'Raw Material Traceability', value: '91% certified', score: 84 },
      { label: 'Packaging Circularity', value: '2026 zero-virgin', score: 77 },
    ],
    social: 83,
    socSummary: 'Métiers d’Excellence artisan preservation, high French gender parity, and living-wage audits.',
    socMetrics: [
      { label: 'Artisan Apprenticeship', value: '3,100+ trainees', score: 88 },
      { label: 'Gender Equality Index', value: '94 / 100 France', score: 86 },
      { label: 'Tier-1 Supply Audits', value: '1,450+ annual', score: 76 },
    ],
    governance: 70,
    govSummary: 'CSRD-verified reporting paired with concentrated Arnault family double-voting shares.',
    govMetrics: [
      { label: 'Gender Board Parity', value: '47% women', score: 78 },
      { label: 'Control Alignment', value: '48.6% family eq.', score: 54 },
      { label: 'CSRD Assurance', value: 'External limited', score: 82 },
    ],
    reportingStandard: 'EU CSRD · LIFE 360 · TCFD',
  },
  toyota: {
    environmental: 79,
    envSummary: 'Leading hybrid-fleet lifecycle emissions offset by slower pure-BEV transition pacing.',
    envMetrics: [
      { label: 'Plant CO2 Reduction', value: '-28% vs 2019', score: 82 },
      { label: 'Electrified Mix Share', value: '43% HEV/PHEV/BEV', score: 79 },
      { label: 'Battery Recycling Loop', value: 'Closed-loop JV', score: 76 },
    ],
    social: 82,
    socSummary: 'Strong Japanese industrial workforce stability and keiretsu supplier safety protocols.',
    socMetrics: [
      { label: 'Lost-Time Injury Rate', value: '0.14 per 200k hrs', score: 86 },
      { label: 'Supplier ESG Co-Action', value: '95% Tier-1 signed', score: 81 },
      { label: 'Workforce Retention', value: '97.4% annual', score: 80 },
    ],
    governance: 73,
    govSummary: 'Progressive cross-shareholding unwind and expanding outside director representation.',
    govMetrics: [
      { label: 'Outside Directors', value: '40% board share', score: 62 },
      { label: 'Cross-Holding Unwind', value: 'Active reduction', score: 74 },
      { label: 'Certification Governance', value: 'Remediation active', score: 83 },
    ],
    reportingStandard: 'ISSB / SSBJ · TCFD · TSE CG',
  },
  airbus: {
    environmental: 78,
    envSummary: 'Next-gen A321neo fuel burn gains and ZEROe hydrogen R&D vs Scope 3 aviation emissions.',
    envMetrics: [
      { label: 'SAF Fuel Readiness', value: '50% certified', score: 81 },
      { label: 'Factory Decarbonization', value: '-63% target 2030', score: 84 },
      { label: 'Scope 3 Fleet Intensity', value: 'High aviation load', score: 69 },
    ],
    social: 85,
    socSummary: 'Co-determined European labor standards, aerospace safety culture, and STEM diversity.',
    socMetrics: [
      { label: 'Safety Management', value: 'EASA SMS Tier-1', score: 91 },
      { label: 'Workforce Unionization', value: '82% collective', score: 85 },
      { label: 'Women in Engineering', value: '24% & rising', score: 78 },
    ],
    governance: 82,
    govSummary: 'High independent board ratio and post-settlement Ethics & Compliance committee rigor.',
    govMetrics: [
      { label: 'Board Independence', value: '83% independent', score: 84 },
      { label: 'Anti-Corruption Controls', value: 'ISO 37001', score: 87 },
      { label: 'Sovereign Pact Balance', value: '25.8% state bloc', score: 71 },
    ],
    reportingStandard: 'EU CSRD · GRI Aerospace · TCFD',
  },
  berkshire: {
    environmental: 54,
    envSummary: 'Major BHE wind/solar investments offset by heavy coal/rail freight and petrochemical exposure.',
    envMetrics: [
      { label: 'BHE Renewables Capex', value: '$38B+ deployed', score: 76 },
      { label: 'Carbon Intensity (Rail/Util)', value: 'Elevated Scope 1', score: 42 },
      { label: 'Climate Disclosure Scope', value: 'Subsidiary-level', score: 45 },
    ],
    social: 71,
    socSummary: 'Decentralized operating autonomy with strong BNSF/industrial safety standards.',
    socMetrics: [
      { label: 'Rail & Grid Safety', value: 'FRA / NERC audited', score: 74 },
      { label: 'Policyholder Trust', value: 'AA+ claims strength', score: 79 },
      { label: 'Group DEI Disclosure', value: 'Minimal consolidated', score: 60 },
    ],
    governance: 69,
    govSummary: 'Unrivaled owner-capital alignment offset by dual-class shares and lean ESG governance committees.',
    govMetrics: [
      { label: 'Capital Alignment', value: '91/100 score', score: 91 },
      { label: 'Dual-Class Voting', value: 'Class A / B', score: 56 },
      { label: 'Board Diversity', value: '29% gender', score: 58 },
    ],
    reportingStandard: 'SEC Form 10-K · Subsidiary TCFD',
  },
  samsung: {
    environmental: 76,
    envSummary: 'RE100 2050 commitment and chip-fab water reclamation balanced by Korea fossil grid intensity.',
    envMetrics: [
      { label: 'Fab Water Reuse', value: '70M+ tons reused', score: 84 },
      { label: 'RE100 Transition', value: '31% global / 93% DS-US', score: 71 },
      { label: 'PFAS & Chemical Control', value: 'Zero-discharge R&D', score: 74 },
    ],
    social: 78,
    socSummary: 'Extensive global semiconductor supply-chain labor audits and community STEM programs.',
    socMetrics: [
      { label: 'RBA Supply Audits', value: '100% Tier-1', score: 82 },
      { label: 'Cleanroom Health', value: 'ISO 45001', score: 81 },
      { label: 'Labor Relations', value: 'Union dialogue', score: 71 },
    ],
    governance: 70,
    govSummary: 'Independent Board Chair and external Compliance Committee balanced by chaebol affiliate ties.',
    govMetrics: [
      { label: 'External Compliance', value: 'Active oversight', score: 79 },
      { label: 'Outside Directors', value: '55% board share', score: 68 },
      { label: 'Affiliate Cross-Stakes', value: 'Samsung C&T / Life', score: 65 },
    ],
    reportingStandard: 'GRI · TCFD · KRX Sustainability',
  },
  siemens: {
    environmental: 90,
    envSummary: 'DEGREE framework driving >90% customer decarbonization enablement and 2030 net-zero ops.',
    envMetrics: [
      { label: 'Own Ops Emissions', value: '-55% vs 2019', score: 92 },
      { label: 'Eco-Design Portfolio', value: '95% coverage', score: 89 },
      { label: 'Green Electricity', value: '86% renewable', score: 89 },
    ],
    social: 87,
    socSummary: 'German co-determination, global upskilling budgets, and top-quartile occupational safety.',
    socMetrics: [
      { label: 'Learning Investment', value: '€410M+ annual', score: 89 },
      { label: 'Workforce Safety', value: 'LTIFR < 1.3', score: 88 },
      { label: 'Women in Leadership', value: '31% management', score: 84 },
    ],
    governance: 88,
    govSummary: 'Benchmark two-tier Supervisory Board with 90% shareholder independence and 20% ESG pay link.',
    govMetrics: [
      { label: 'Supervisory Independence', value: '90% independent', score: 88 },
      { label: 'ESG Pay Linkage', value: '20% LTI weight', score: 86 },
      { label: 'One-Share-One-Vote', value: 'Full parity', score: 88 },
    ],
    reportingStandard: 'EU CSRD · DEGREE · ISSB',
  },
  stellantis: {
    environmental: 77,
    envSummary: 'STLA multi-energy EV architectures and circular SUSTAINera hub vs European fleet CO2 pressure.',
    envMetrics: [
      { label: 'EU BEV / LEV Share', value: '19% passenger mix', score: 74 },
      { label: 'Circular Remanufacturing', value: 'SUSTAINera hubs', score: 82 },
      { label: 'Plant Energy Cuts', value: '-35% vs 2021', score: 76 },
    ],
    social: 75,
    socSummary: 'Broad multi-country workforce footprint with ongoing UAW/Italian union transition negotiations.',
    socMetrics: [
      { label: 'Plant Safety Rate', value: '0.19 TRIR', score: 81 },
      { label: 'Workforce Reskilling', value: 'EV Battery Academy', score: 77 },
      { label: 'Labor Relations', value: 'Union transition risk', score: 67 },
    ],
    governance: 74,
    govSummary: 'Diverse multinational board under Dutch code tempered by loyalty-voting blocs and pay votes.',
    govMetrics: [
      { label: 'Board Diversity', value: '45% women', score: 79 },
      { label: 'Voting Structure', value: 'Loyalty shares', score: 68 },
      { label: 'Audit & Risk', value: 'Indep. committee', score: 80 },
    ],
    reportingStandard: 'EU CSRD · Dare Forward 2030',
  },
  naspers: {
    environmental: 78,
    envSummary: 'Light Scope 1/2 footprint across digital marketplaces with Scope 3 e-commerce packaging targets.',
    envMetrics: [
      { label: 'Scope 1+2 Neutrality', value: '100% operational', score: 86 },
      { label: 'Takealot Green Fleet', value: 'EV / solar hubs', score: 76 },
      { label: 'Portfolio SBTi Coverage', value: '72% by NAV', score: 73 },
    ],
    social: 80,
    socSummary: 'Strong South African SME marketplace enablement, Takealot logistics jobs, and digital skills.',
    socMetrics: [
      { label: 'SA SME Seller Base', value: '10,500+ merchants', score: 84 },
      { label: 'Workforce Diversity', value: '50% diverse board', score: 81 },
      { label: 'Digital Inclusion', value: 'Naspers Labs youth', score: 76 },
    ],
    governance: 78,
    govSummary: 'King IV integrated reporting excellence paired with A/N dual-class voting overhang.',
    govMetrics: [
      { label: 'King IV Disclosure', value: 'Integrated Report', score: 84 },
      { label: 'Independent NEDs', value: '80% independent', score: 83 },
      { label: 'A/N Voting Parity', value: 'Legacy control', score: 58 },
    ],
    reportingStandard: 'JSE King IV · TCFD · EU CSRD (Prosus)',
  },
  'standard-bank': {
    environmental: 86,
    envSummary: 'R250B+ sustainable finance commitment vs fossil-fuel project transition across African corridors.',
    envMetrics: [
      { label: 'Sustainable Finance', value: 'R250B+ 2026 goal', score: 89 },
      { label: 'Renewable Energy Lending', value: '4.8 GW funded', score: 88 },
      { label: 'Financed Fossil Exposure', value: 'EACOP / coal limits', score: 81 },
    ],
    social: 88,
    socSummary: 'B-BBEE Level 1 financial inclusion, SME credit access, and pan-African mobile banking.',
    socMetrics: [
      { label: 'B-BBEE Recognition', value: 'Level 1 (SA)', score: 93 },
      { label: 'Financial Inclusion', value: '18.5M clients', score: 87 },
      { label: 'Gender Representation', value: '59% workforce', score: 85 },
    ],
    governance: 88,
    govSummary: 'Top-tier King IV and SARB Tier-1 prudential governance with transparent climate disclosures.',
    govMetrics: [
      { label: 'Board Diversity', value: '47% women / 65% African', score: 89 },
      { label: 'Policy Transparency', value: 'TCFD + King IV', score: 91 },
      { label: 'SARB Risk Controls', value: 'CET1 > 13.5%', score: 90 },
    ],
    reportingStandard: 'JSE King IV · TCFD · PRB / Equator',
  },
  'mtn-group': {
    environmental: 80,
    envSummary: 'Project Zero solar/lithium tower hybridization cutting diesel reliance across 18 African markets.',
    envMetrics: [
      { label: 'Scope 1+2 Cut vs 2021', value: '-21.4% emissions', score: 82 },
      { label: 'Tower Solarization', value: '4,200+ green sites', score: 84 },
      { label: 'E-Waste & Circularity', value: '74% recovery', score: 75 },
    ],
    social: 86,
    socSummary: '63M+ MoMo financial-inclusion users and rural broadband connectivity across frontier markets.',
    socMetrics: [
      { label: 'MoMo Inclusion Reach', value: '63.5M active users', score: 91 },
      { label: 'B-BBEE Level (MTN SA)', value: 'Level 1', score: 89 },
      { label: 'Digital Human Rights', value: 'Ranking Digital', score: 79 },
    ],
    governance: 82,
    govSummary: 'Strong King IV board diversity managing complex Nigeria/Ghana regulatory and FX exposure.',
    govMetrics: [
      { label: 'Independent NEDs', value: '79% independent', score: 84 },
      { label: 'One-Share-One-Vote', value: 'Full parity', score: 84 },
      { label: 'Frontier Risk Controls', value: 'Active oversight', score: 79 },
    ],
    reportingStandard: 'JSE King IV · GRI Telecom · TCFD',
  },
  sasol: {
    environmental: 47,
    envSummary: 'Secunda coal-to-liquids remains one of the world’s largest point carbon emitters despite 2030 -30% pledge.',
    envMetrics: [
      { label: 'Scope 1+2 Intensity', value: '58M+ tCO2e/yr', score: 36 },
      { label: 'Renewable PPA Pipeline', value: '750+ MW signed', score: 66 },
      { label: 'Air Quality (MES)', value: 'Load-based appeal', score: 41 },
    ],
    social: 75,
    socSummary: 'High SA industrial workforce investment, B-BBEE Khanyisa empowerment, and Just Transition support.',
    socMetrics: [
      { label: 'B-BBEE Status', value: 'Level 2-3 SA', score: 81 },
      { label: 'Process Safety (RCR)', value: '0.26 safety rate', score: 73 },
      { label: 'Mpumalanga Community', value: 'Just Transition fund', score: 72 },
    ],
    governance: 82,
    govSummary: '85% independent King IV / NYSE dual-listed board with dedicated Safety & Climate committee.',
    govMetrics: [
      { label: 'Independent Directors', value: '85% independent', score: 86 },
      { label: 'Board Diversity', value: '46% women / 58% Black', score: 83 },
      { label: 'Executive GHG KPIs', value: 'LTI transition link', score: 76 },
    ],
    reportingStandard: 'JSE King IV · SEC Form 20-F · TCFD',
  },
  firstrand: {
    environmental: 85,
    envSummary: 'RMB sustainable-finance leadership and strict thermal-coal phase-out thresholds.',
    envMetrics: [
      { label: 'Sustainable Finance', value: 'R145B+ mobilized', score: 87 },
      { label: 'Coal Financing Policy', value: 'Hard cap <1.5% book', score: 86 },
      { label: 'Branch Solarization', value: '71% SA campuses', score: 82 },
    ],
    social: 87,
    socSummary: 'B-BBEE Level 1 across FNB/RMB/WesBank with industry-leading retail financial literacy.',
    socMetrics: [
      { label: 'B-BBEE Recognition', value: 'Level 1', score: 92 },
      { label: 'Digital Bank Access', value: '9.2M FNB active', score: 87 },
      { label: 'Workforce Equity', value: '62% Black SA mgmt', score: 83 },
    ],
    governance: 87,
    govSummary: 'Top-quartile King IV and SARB Pillar 3 risk discipline with NIACC capital-allocation pay links.',
    govMetrics: [
      { label: 'Audit & Risk Rigor', value: '91/100 oversight', score: 91 },
      { label: 'Pillar 3 Transparency', value: 'Full risk disclosure', score: 89 },
      { label: 'NIACC Pay Alignment', value: 'ROE + ESG gates', score: 87 },
    ],
    reportingStandard: 'JSE King IV · TCFD · SARB Pillar 3',
  },
  shoprite: {
    environmental: 79,
    envSummary: 'Cold-chain refrigeration transition, solar distribution centers, and food-waste reduction.',
    envMetrics: [
      { label: 'Distribution Solar', value: '42+ MW rooftop PV', score: 83 },
      { label: 'Food Surplus Rescue', value: '48M+ meals eq.', score: 84 },
      { label: 'Diesel Backup Load', value: 'Grid volatility drag', score: 70 },
    ],
    social: 85,
    socSummary: 'SA’s largest private employer supporting R5-bread affordability and SMME food suppliers.',
    socMetrics: [
      { label: 'Workforce Scale', value: '160,000+ employees', score: 88 },
      { label: 'Supplier Localization', value: '90%+ SA sourced', score: 86 },
      { label: 'Youth Employment', value: 'YES initiative', score: 81 },
    ],
    governance: 80,
    govSummary: 'Strong King IV audit controls tempered by founder deferred voting share structure (32%).',
    govMetrics: [
      { label: 'Audit & Risk', value: '100% indep. comm.', score: 85 },
      { label: 'King IV Reporting', value: 'Integrated + ESG', score: 83 },
      { label: 'Voting Parity', value: 'Deferred shares', score: 67 },
    ],
    reportingStandard: 'JSE King IV · CDP Climate · GRI',
  },
  'anglo-american-sa': {
    environmental: 74,
    envSummary: 'Envusa Energy 3-5 GW renewable buildout balancing open-pit iron ore and PGM energy demands.',
    envMetrics: [
      { label: 'Envusa Clean Power', value: '3-5 GW JV pipeline', score: 82 },
      { label: 'Water Withdrawal Cut', value: '-50% 2030 target', score: 74 },
      { label: 'Mining Tailings & Carbon', value: 'High extraction load', score: 67 },
    ],
    social: 83,
    socSummary: 'Zero-harm safety transformation, host-community trusts, and Mining Charter empowerment.',
    socMetrics: [
      { label: 'Mining Charter Equity', value: 'HDSA > 26% assets', score: 86 },
      { label: 'Fatal-Free Operations', value: 'Zero-harm priority', score: 81 },
      { label: 'Community Spend', value: '1% PAT social trust', score: 82 },
    ],
    governance: 87,
    govSummary: 'Dual UK Corporate Governance Code & JSE King IV compliance with 86% independent NEDs.',
    govMetrics: [
      { label: 'Board Independence', value: '86% independent', score: 89 },
      { label: 'Shareholder Rights', value: 'One-share-one-vote', score: 89 },
      { label: 'TCFD & Mining Plan', value: 'Full assurance', score: 88 },
    ],
    reportingStandard: 'UK CG Code · JSE King IV · ICMM',
  },
  vodacom: {
    environmental: 84,
    envSummary: '100% renewable grid-wheeling deal with Eskom/IPP partners and energy-efficient 5G base stations.',
    envMetrics: [
      { label: 'Virtual Wheeling PPA', value: '100% SA grid goal', score: 88 },
      { label: 'Network Energy Efficiency', value: '5G sleep modes', score: 85 },
      { label: 'Device Refurbishment', value: 'Circular take-back', score: 79 },
    ],
    social: 87,
    socSummary: 'M-Pesa / VodaPay financial inclusion across 75M+ customers and B-BBEE Level 1 empowerment.',
    socMetrics: [
      { label: 'B-BBEE Status', value: 'Level 1 (YeboYethu)', score: 91 },
      { label: 'M-Pesa / VodaPay', value: '75M+ mobile wallets', score: 89 },
      { label: 'Rural Coverage', value: '98% 4G SA pop.', score: 82 },
    ],
    governance: 80,
    govSummary: 'Transparent King IV tax and purpose reporting moderated by Vodafone’s 65% controlling stake.',
    govMetrics: [
      { label: 'Purpose & Tax Reports', value: 'Full country-by-country', score: 85 },
      { label: 'Audit & Risk', value: '100% indep. comm.', score: 84 },
      { label: 'Minority Independence', value: '65% parent control', score: 73 },
    ],
    reportingStandard: 'JSE King IV · SBTi · GRI',
  },
  discovery: {
    environmental: 82,
    envSummary: 'Sandton green-star campus and climate-health research with low direct Scope 1/2 intensity.',
    envMetrics: [
      { label: 'Campus Solar & Water', value: '6-Star Green Star', score: 86 },
      { label: 'Paperless Claims', value: '96% digital', score: 85 },
      { label: 'Insured Portfolio ESG', value: 'Vitality health tilt', score: 76 },
    ],
    social: 89,
    socSummary: 'Vitality shared-value wellness model measurably improving member longevity and preventative care.',
    socMetrics: [
      { label: 'Shared-Value Health', value: '35M+ Vitality lives', score: 93 },
      { label: 'B-BBEE Level', value: 'Level 1 SA', score: 90 },
      { label: 'NHI Policy Advocacy', value: 'Public-private pact', score: 84 },
    ],
    governance: 84,
    govSummary: 'Mature actuarial and SARB banking risk governance under King IV with single-class equity.',
    govMetrics: [
      { label: 'Actuarial & Risk', value: '87/100 oversight', score: 87 },
      { label: 'Shared-Value ESG', value: 'King IV integrated', score: 86 },
      { label: 'Voting Rights', value: 'One-share-one-vote', score: 83 },
    ],
    reportingStandard: 'JSE King IV · TCFD · SASB Insurance',
  },
  bidvest: {
    environmental: 78,
    envSummary: 'Port terminal electrification and water-treatment services balanced by bulk marine freight.',
    envMetrics: [
      { label: 'Emissions Intensity', value: '-24% vs 2019', score: 80 },
      { label: 'Green Cleaning & Water', value: 'Bio-enzyme services', score: 82 },
      { label: 'Bulk Terminal Ops', value: 'Freight energy load', score: 72 },
    ],
    social: 88,
    socSummary: '130,000+ employees with 55% female board representation, female CEO, and B-BBEE Level 1-2.',
    socMetrics: [
      { label: 'Transformation (SA)', value: '73% Black SA board', score: 92 },
      { label: 'Workforce Safety', value: 'Port & services SMS', score: 86 },
      { label: 'Gender Leadership', value: '55% women board', score: 88 },
    ],
    governance: 86,
    govSummary: 'Industry-leading South African board diversity and decentralized audit rigor under King IV.',
    govMetrics: [
      { label: 'Board Diversity', value: '88/100 benchmark', score: 88 },
      { label: 'Independent NEDs', value: '82% independent', score: 88 },
      { label: 'One-Share-One-Vote', value: 'Full parity', score: 88 },
    ],
    reportingStandard: 'JSE King IV · GRI · TCFD',
  },
  softbank: {
    environmental: 77,
    envSummary: 'SB Energy clean grid pipeline and Arm low-power RISC efficiency tempered by indirect AI data center load.',
    envMetrics: [
      { label: 'SB Energy Pipeline', value: '4.5+ GW clean power', score: 83 },
      { label: 'Arm Watt-Efficiency', value: 'Neoverse cloud edge', score: 84 },
      { label: 'Portfolio Scope 3', value: 'AI infra intensity', score: 65 },
    ],
    social: 76,
    socSummary: 'PayPay 65M+ financial access across Japan balanced against Vision Fund portfolio labor standards.',
    socMetrics: [
      { label: 'Japan Digital Access', value: '65M+ PayPay wallets', score: 84 },
      { label: 'Workforce Inclusion', value: 'Global engineering', score: 74 },
      { label: 'Portfolio Governance', value: 'Founder stewardship', score: 71 },
    ],
    governance: 74,
    govSummary: 'Strict HoldCo LTV (<25%) and Arm NASDAQ oversight tempered by founder voting concentration.',
    govMetrics: [
      { label: 'HoldCo LTV Discipline', value: '<25% ceiling', score: 80 },
      { label: 'Board Independence', value: '44% external', score: 68 },
      { label: 'NAV Disclosure', value: 'Quarterly audited', score: 79 },
    ],
    reportingStandard: 'TSE Prime CG Code · TCFD · GRI',
  },
  brookfield: {
    environmental: 89,
    envSummary: '37 GW clean hydro/wind/solar generation and $25B+ Global Transition Funds offset by legacy industrial holdings.',
    envMetrics: [
      { label: 'Clean Power Fleet', value: '37 GW operating', score: 93 },
      { label: 'Hyperscaler PPAs', value: '10.5 GW Microsoft', score: 91 },
      { label: 'Real Estate Retrofits', value: 'Net-zero pathway', score: 83 },
    ],
    social: 82,
    socSummary: 'Critical infrastructure safety across 240,000+ operating employees and community transition partnerships.',
    socMetrics: [
      { label: 'Infra Safety Rate', value: 'Tier-1 safety KPI', score: 84 },
      { label: 'Gender Diversity', value: '44% BAM board', score: 83 },
      { label: 'Workforce Scale', value: '240k+ union/ops', score: 79 },
    ],
    governance: 84,
    govSummary: 'Institutional LP alignment and TCFD/SASB reporting balanced by Class B founder-partner dual voting.',
    govMetrics: [
      { label: 'Independent Directors', value: '78% independent', score: 83 },
      { label: 'TCFD & SASB Rigor', value: 'Full AUM assurance', score: 86 },
      { label: 'Dual-Class Structure', value: 'Class B partner vote', score: 64 },
    ],
    reportingStandard: 'TCFD · SASB · ISSB S1/S2',
  },
  sony: {
    environmental: 88,
    envSummary: 'Road to Zero 2040 net-zero target with RE100 semiconductor fab power sourcing and recycled PlayStation plastics.',
    envMetrics: [
      { label: 'RE100 Transition', value: '2030 100% renewable', score: 90 },
      { label: 'Circular Hardware', value: 'SORPLAS recycled', score: 89 },
      { label: 'Kumamoto Water', value: 'Closed-loop fab', score: 85 },
    ],
    social: 85,
    socSummary: 'Creator-first IP rights stewardship, accessible DualSense hardware, and global studio workforce diversity.',
    socMetrics: [
      { label: 'Accessible Gaming', value: 'Access controller', score: 88 },
      { label: 'Global Studio Equity', value: '40% women board', score: 84 },
      { label: 'Supply Chain Audits', value: 'RBA Platinum sites', score: 83 },
    ],
    governance: 89,
    govSummary: 'Three-Committee Japanese governance benchmark with 80% independent directors and single-class shares.',
    govMetrics: [
      { label: 'Board Independence', value: '80% independent', score: 90 },
      { label: 'One-Share-One-Vote', value: '91.2% free float', score: 89 },
      { label: 'Three-Committee Audit', value: 'SEC + TSE Prime', score: 89 },
    ],
    reportingStandard: 'TSE Prime · TCFD · SEC Form 20-F',
  },
  openai: {
    environmental: 68,
    envSummary: 'High AI training & inference power intensity offset by Stargate clean PPA procurement and nuclear/geothermal R&D.',
    envMetrics: [
      { label: 'Data Center Load', value: 'Stargate GW scale', score: 62 },
      { label: 'Clean Power PPAs', value: 'Azure & Helion R&D', score: 74 },
      { label: 'Inference Efficiency', value: 'o3-mini / Flash', score: 71 },
    ],
    social: 79,
    socSummary: '400M+ weekly ChatGPT users democratizing education & productivity alongside ongoing creator licensing debates.',
    socMetrics: [
      { label: 'Global AI Access', value: '400M+ WAU', score: 90 },
      { label: 'Safety Red-Teaming', value: 'Preparedness Comm.', score: 78 },
      { label: 'Creator Copyright', value: 'Publisher deals', score: 69 },
    ],
    governance: 75,
    govSummary: 'Transitioning capped-profit consortium toward Delaware PBC governance with independent board chair Bret Taylor.',
    govMetrics: [
      { label: 'Board Independence', value: 'Independent Chair', score: 82 },
      { label: 'AI Safety Oversight', value: 'Board Safety Comm.', score: 79 },
      { label: 'Cap-Table Clarity', value: 'PBC conversion', score: 66 },
    ],
    reportingStandard: 'Preparedness Framework · EU AI Act',
  },
};

export function classifyEsgTier(score: number): {
  tier: EsgPerformanceTier;
  tierIndex: 1 | 2 | 3 | 4;
  textClass: string;
} {
  if (score >= 85) {
    return { tier: 'Leader', tierIndex: 4, textClass: 'text-emerald-700' };
  }
  if (score >= 70) {
    return { tier: 'Strong', tierIndex: 3, textClass: 'text-indigo-700' };
  }
  if (score >= 50) {
    return { tier: 'Developing', tierIndex: 2, textClass: 'text-amber-700' };
  }
  return { tier: 'Watchlist', tierIndex: 1, textClass: 'text-red-700' };
}

function scoreToGrade(score: number): EsgPerformanceProfile['ratingGrade'] {
  if (score >= 86) return 'AAA';
  if (score >= 80) return 'AA';
  if (score >= 70) return 'A';
  if (score >= 58) return 'BBB';
  return 'BB';
}

export function computeEsgPerformance(
  corporation: Corporation,
  allCorporations: Corporation[] = []
): EsgPerformanceProfile {
  const govProfile = computeGovernanceMaturity(corporation, allCorporations);
  const raw = ESG_BASELINES[corporation.id];

  const envScore = raw?.environmental ?? 72;
  const socScore = raw?.social ?? 75;
  // Blend curated governance baseline with live GovernanceMaturity score for consistency
  const govScore = raw
    ? Math.round((raw.governance * 0.65 + govProfile.overallScore * 0.35))
    : Math.round(govProfile.overallScore);

  const envTier = classifyEsgTier(envScore);
  const socTier = classifyEsgTier(socScore);
  const govTier = classifyEsgTier(govScore);

  const pillars: EsgPillarProfile[] = [
    {
      key: 'environmental',
      title: 'Environmental',
      shortLabel: 'E · Environmental',
      score: envScore,
      tier: envTier.tier,
      tierIndex: envTier.tierIndex,
      accentHex: '#059669',
      textClass: envTier.textClass,
      peerBenchmark: 77,
      summary:
        raw?.envSummary ??
        `Operational carbon intensity and resource transition profile for ${corporation.shortName}.`,
      subMetrics: raw?.envMetrics ?? [
        { label: 'Scope 1+2 Intensity', value: 'Tracked', score: envScore },
        { label: 'Renewable Sourcing', value: 'Transitioning', score: envScore },
        { label: 'Climate Disclosure', value: 'TCFD aligned', score: envScore },
      ],
    },
    {
      key: 'social',
      title: 'Social',
      shortLabel: 'S · Social',
      score: socScore,
      tier: socTier.tier,
      tierIndex: socTier.tierIndex,
      accentHex: '#0284C7',
      textClass: socTier.textClass,
      peerBenchmark: 81,
      summary:
        raw?.socSummary ??
        `Workforce safety, transformation, and community impact profile for ${corporation.shortName}.`,
      subMetrics: raw?.socMetrics ?? [
        { label: 'Workforce Safety', value: 'Tracked', score: socScore },
        { label: 'Diversity & Inclusion', value: 'Disclosed', score: socScore },
        { label: 'Supply Chain Audits', value: 'Annual', score: socScore },
      ],
    },
    {
      key: 'governance',
      title: 'Governance',
      shortLabel: 'G · Governance',
      score: govScore,
      tier: govTier.tier,
      tierIndex: govTier.tierIndex,
      accentHex: '#4F46E5',
      textClass: govTier.textClass,
      peerBenchmark: Math.round(govProfile.peerAverageOverall),
      summary: raw?.govSummary ?? govProfile.executiveSummary,
      subMetrics: raw?.govMetrics ?? [
        {
          label: 'Board Independence',
          value: govProfile.axes.find((a) => a.key === 'independentDirectorRatio')?.metricValue ?? 'Tracked',
          score: govProfile.axes.find((a) => a.key === 'independentDirectorRatio')?.score ?? govScore,
        },
        {
          label: 'Shareholder Rights',
          value: govProfile.axes.find((a) => a.key === 'shareholderRights')?.metricValue ?? 'Tracked',
          score: govProfile.axes.find((a) => a.key === 'shareholderRights')?.score ?? govScore,
        },
        {
          label: 'Audit & Risk Controls',
          value: govProfile.axes.find((a) => a.key === 'auditRiskOversight')?.metricValue ?? 'Tracked',
          score: govProfile.axes.find((a) => a.key === 'auditRiskOversight')?.score ?? govScore,
        },
      ],
    },
  ];

  const compositeScore = Math.round(((envScore + socScore + govScore) / 3) * 10) / 10;
  const compositeTierMeta = classifyEsgTier(compositeScore);

  return {
    corporationId: corporation.id,
    compositeScore,
    compositeTier: compositeTierMeta.tier,
    compositeTierIndex: compositeTierMeta.tierIndex,
    ratingGrade: scoreToGrade(compositeScore),
    pillars,
    reportingStandard: raw?.reportingStandard ?? govProfile.frameworkLabel,
  };
}
