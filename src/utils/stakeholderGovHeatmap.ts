import type { CorporateEntity, Corporation } from '../types/corporate.ts';
import { computeJurisdictionRiskScore } from './graphColoring.ts';

export type TieHeatBand = 'low' | 'moderate' | 'high' | 'critical';

export interface HeatmapExecutiveNode {
  entityId: string;
  name: string;
  shortName: string;
  initials: string;
  role: string;
  jurisdiction: string;
  isSelected: boolean;
  maxTieStrength: number;
  heatBand: TieHeatBand;
  heatColorHex: string;
  y: number;
}

export interface HeatmapGovNode {
  id: string;
  linkedEntityId?: string;
  name: string;
  shortName: string;
  category: 'Sovereign Owner' | 'Sector Regulator' | 'Ministry / Treasury';
  jurisdiction: string;
  maxTieStrength: number;
  heatBand: TieHeatBand;
  heatColorHex: string;
  y: number;
}

export interface ExecutiveGovernmentTie {
  id: string;
  execId: string;
  execName: string;
  govId: string;
  govName: string;
  strength: number;
  heatBand: TieHeatBand;
  heatColorHex: string;
  strokeWidth: number;
  channelLabel: string;
  rationale: string;
  isEmphasized: boolean;
}

export interface ExecutiveGovernmentHeatmapData {
  executives: HeatmapExecutiveNode[];
  governmentEntities: HeatmapGovNode[];
  ties: ExecutiveGovernmentTie[];
  peakTie: ExecutiveGovernmentTie | null;
  averageTieStrength: number;
  criticalTieCount: number;
  focusContextLabel: string;
}

interface RawGovSpec {
  id: string;
  name: string;
  shortName: string;
  category: HeatmapGovNode['category'];
  jurisdiction: string;
  baseWeight: number;
  channelLabel: string;
  rationale: string;
}

const CORP_GOV_PROFILES: Record<string, RawGovSpec[]> = {
  alphabet: [
    {
      id: 'gov-us-doj',
      name: 'U.S. DOJ & FTC Antitrust',
      shortName: 'US DOJ / FTC',
      category: 'Sector Regulator',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 78,
      channelLabel: 'Competition & AI Oversight',
      rationale: 'Direct executive engagement on search remedies, AI safety commitments, and cloud procurement.',
    },
    {
      id: 'gov-eu-dma',
      name: 'European Commission (DMA)',
      shortName: 'EU Commission',
      category: 'Sector Regulator',
      jurisdiction: 'Brussels, European Union',
      baseWeight: 74,
      channelLabel: 'Digital Markets Compliance',
      rationale: 'Ongoing Digital Markets Act gatekeeper compliance and sovereign cloud dialogue.',
    },
    {
      id: 'gov-us-commerce',
      name: 'U.S. Dept. of Commerce / NIST',
      shortName: 'US Commerce',
      category: 'Ministry / Treasury',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 66,
      channelLabel: 'Frontier AI & Export Standards',
      rationale: 'Participation in AI Safety Institute standards and semiconductor export policy.',
    },
  ],
  lvmh: [
    {
      id: 'gov-fr-finance',
      name: 'French Ministry of Economy',
      shortName: 'FR Finance Min.',
      category: 'Ministry / Treasury',
      jurisdiction: 'Paris, France',
      baseWeight: 82,
      channelLabel: 'Industrial & Trade Diplomacy',
      rationale: 'Close senior leadership dialogue on French heritage manufacturing, trade tariffs, and tax policy.',
    },
    {
      id: 'gov-eu-trade',
      name: 'EU Trade & Customs Directorate',
      shortName: 'EU Trade Dir.',
      category: 'Sector Regulator',
      jurisdiction: 'Brussels, European Union',
      baseWeight: 68,
      channelLabel: 'Cross-Border Luxury Tariffs',
      rationale: 'Policy coordination on cognac/spirits duties, IP enforcement, and sustainable supply-chain rules.',
    },
    {
      id: 'gov-cn-mofcom',
      name: 'China MOFCOM & Customs',
      shortName: 'China MOFCOM',
      category: 'Ministry / Treasury',
      jurisdiction: 'Beijing, China',
      baseWeight: 71,
      channelLabel: 'Asia Retail & Duty Access',
      rationale: 'High-level market access, Hainan duty-free retail frameworks, and anti-counterfeiting enforcement.',
    },
  ],
  toyota: [
    {
      id: 'gov-jp-meti',
      name: 'Japan METI (Industry Ministry)',
      shortName: 'Japan METI',
      category: 'Ministry / Treasury',
      jurisdiction: 'Tokyo, Japan',
      baseWeight: 84,
      channelLabel: 'Battery & Hydrogen Industrial Policy',
      rationale: 'Deep executive alignment on solid-state battery subsidies, hydrogen corridors, and keiretsu resilience.',
    },
    {
      id: 'gov-us-epa',
      name: 'U.S. EPA & Dept. of Energy',
      shortName: 'US EPA / DOE',
      category: 'Sector Regulator',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 72,
      channelLabel: 'Emissions & IRA Manufacturing',
      rationale: 'Regulatory coordination on hybrid fleet credits and North Carolina battery plant incentives.',
    },
    {
      id: 'gov-eu-transport',
      name: 'EU Mobility & Emissions Board',
      shortName: 'EU Mobility',
      category: 'Sector Regulator',
      jurisdiction: 'Brussels, European Union',
      baseWeight: 61,
      channelLabel: '2035 Fleet Compliance',
      rationale: 'Engagement on CO2 fleet pooling and European hydrogen commercial transport standards.',
    },
  ],
  airbus: [
    {
      id: 'gov-fr-ape',
      name: 'French State (APE)',
      shortName: 'French State',
      category: 'Sovereign Owner',
      jurisdiction: 'Paris, France',
      baseWeight: 89,
      channelLabel: '10.9% Sovereign Anchor & Defense',
      rationale: 'Direct state shareholder pact governing strategic defense veto rights and aerospace exports.',
    },
    {
      id: 'gov-de-kfW',
      name: 'German Federal State (KfW)',
      shortName: 'German State',
      category: 'Sovereign Owner',
      jurisdiction: 'Berlin, Germany',
      baseWeight: 86,
      channelLabel: '10.8% Sovereign Anchor & FCAS',
      rationale: 'Co-equal sovereign shareholder driving European fighter, space, and helicopter procurement.',
    },
    {
      id: 'gov-eu-easa',
      name: 'EASA & Spanish SEPI',
      shortName: 'EASA / SEPI',
      category: 'Sector Regulator',
      jurisdiction: 'Cologne / Madrid, EU',
      baseWeight: 76,
      channelLabel: 'Airworthiness & 4.1% State Stake',
      rationale: 'Continuous certification oversight paired with Spanish sovereign consortium governance.',
    },
  ],
  berkshire: [
    {
      id: 'gov-us-ferc',
      name: 'U.S. FERC & State Utilities',
      shortName: 'US FERC / PUC',
      category: 'Sector Regulator',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 79,
      channelLabel: 'Grid & Energy Rate Oversight',
      rationale: 'Regulated return-on-equity filings across Berkshire Hathaway Energy transmission assets.',
    },
    {
      id: 'gov-us-stb',
      name: 'Surface Transportation Board',
      shortName: 'US STB Rail',
      category: 'Sector Regulator',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 74,
      channelLabel: 'BNSF Freight & Infrastructure',
      rationale: 'Direct rail safety, freight capacity, and interstate commerce coordination for BNSF.',
    },
    {
      id: 'gov-us-naic',
      name: 'State Insurance Commissioners',
      shortName: 'US Insurance Reg.',
      category: 'Ministry / Treasury',
      jurisdiction: 'Omaha / Washington, United States',
      baseWeight: 69,
      channelLabel: 'Underwriting & Solvency Filings',
      rationale: 'Capital adequacy and catastrophe-reserve compliance for GEICO and Berkshire Re.',
    },
  ],
  samsung: [
    {
      id: 'gov-kr-nps',
      name: 'Korea National Pension (NPS)',
      shortName: 'Korea NPS',
      category: 'Sovereign Owner',
      jurisdiction: 'Seoul, South Korea',
      baseWeight: 84,
      channelLabel: 'Sovereign Stewardship & Governance',
      rationale: 'Major domestic institutional and public-pension stakeholder engaging C-suite on governance.',
    },
    {
      id: 'gov-kr-motie',
      name: 'Korea MOTIE (Chip Policy)',
      shortName: 'Korea MOTIE',
      category: 'Ministry / Treasury',
      jurisdiction: 'Sejong, South Korea',
      baseWeight: 86,
      channelLabel: 'Yongin Mega-Cluster Support',
      rationale: 'Strategic state coordination on semiconductor tax credits, power grids, and R&D.',
    },
    {
      id: 'gov-us-chips',
      name: 'U.S. CHIPS Program Office',
      shortName: 'US CHIPS Office',
      category: 'Ministry / Treasury',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 77,
      channelLabel: 'Taylor Foundry Grants & Guardrails',
      rationale: 'Federal grant milestones and advanced-node export control compliance in Texas and China.',
    },
  ],
  siemens: [
    {
      id: 'gov-de-bmwk',
      name: 'German BMWK (Economy Min.)',
      shortName: 'German BMWK',
      category: 'Ministry / Treasury',
      jurisdiction: 'Berlin, Germany',
      baseWeight: 80,
      channelLabel: 'Energiewende & Grid Modernization',
      rationale: 'Executive partnership on industrial decarbonization, grid guarantees, and rail infrastructure.',
    },
    {
      id: 'gov-eu-indust',
      name: 'EU Net-Zero Industry Board',
      shortName: 'EU Net-Zero',
      category: 'Sector Regulator',
      jurisdiction: 'Brussels, European Union',
      baseWeight: 71,
      channelLabel: 'Industrial AI & Rail Tenders',
      rationale: 'Public procurement alignment for European high-speed rail and factory automation.',
    },
    {
      id: 'gov-us-dot',
      name: 'U.S. DOT & FDA (Healthineers)',
      shortName: 'US DOT / FDA',
      category: 'Sector Regulator',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 66,
      channelLabel: 'Mobility & MedTech Approvals',
      rationale: 'Federal rail infrastructure funding and diagnostic device approvals.',
    },
  ],
  stellantis: [
    {
      id: 'gov-fr-bpi',
      name: 'French State (Bpifrance)',
      shortName: 'FR Bpifrance',
      category: 'Sovereign Owner',
      jurisdiction: 'Paris, France',
      baseWeight: 85,
      channelLabel: '6.1% State Equity & Board Seat',
      rationale: 'Sovereign board representation negotiating French EV plant commitments and gigafactory aid.',
    },
    {
      id: 'gov-it-mimit',
      name: 'Italian Ministry of Enterprises',
      shortName: 'Italy MIMIT',
      category: 'Ministry / Treasury',
      jurisdiction: 'Rome, Italy',
      baseWeight: 79,
      channelLabel: 'Domestic Auto Production Pact',
      rationale: 'Intensive ministerial dialogue on Italian plant output, subsidies, and heritage marque jobs.',
    },
    {
      id: 'gov-us-nhtsa',
      name: 'U.S. DOE & NHTSA',
      shortName: 'US DOE / NHTSA',
      category: 'Sector Regulator',
      jurisdiction: 'Washington, D.C., United States',
      baseWeight: 69,
      channelLabel: 'North America EV & Safety Rules',
      rationale: 'CAFE fuel-economy compliance and federal battery-plant transition incentives.',
    },
  ],
  naspers: [
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC (16.4%)',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 85,
      channelLabel: '16.4% Domestic Sovereign Mandate',
      rationale: 'Largest South African institutional holder engaging executives on discount-to-NAV buybacks.',
    },
    {
      id: 'gov-za-compcom',
      name: 'SA Competition Commission',
      shortName: 'SA CompCom',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 74,
      channelLabel: 'Digital Platforms Inquiry',
      rationale: 'Regulatory undertakings covering Takealot marketplace governance and e-commerce competition.',
    },
    {
      id: 'gov-cn-samr',
      name: 'China SAMR / SARB Exchange',
      shortName: 'SARB / SAMR',
      category: 'Ministry / Treasury',
      jurisdiction: 'Pretoria / Beijing',
      baseWeight: 68,
      channelLabel: 'Cross-Border Capital & Tech Oversight',
      rationale: 'South African Reserve Bank exchange-control approvals alongside Tencent regulatory exposure.',
    },
  ],
  'standard-bank': [
    {
      id: 'gov-za-sarb',
      name: 'SA Reserve Bank (SARB PA)',
      shortName: 'SARB Prudent.',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 88,
      channelLabel: 'Systemic Tier-1 Bank Supervision',
      rationale: 'Continuous executive supervision on Basel III capital buffers, liquidity, and AML compliance.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC (14.8%)',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 82,
      channelLabel: '14.8% Sovereign Pension Mandate',
      rationale: 'Cornerstone domestic public-pension investor influencing ESG lending and board governance.',
    },
    {
      id: 'gov-za-treasury',
      name: 'National Treasury & FSCA',
      shortName: 'SA Treasury',
      category: 'Ministry / Treasury',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 77,
      channelLabel: 'Sovereign Debt & Conduct Policy',
      rationale: 'Primary dealer coordination on SA sovereign bonds, FATF grey-list exit, and energy finance.',
    },
  ],
  'mtn-group': [
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC (22.8%)',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 88,
      channelLabel: '22.8% Anchor Sovereign Stake',
      rationale: 'Anchor state-owned pension manager with direct board-level stewardship over capital allocation.',
    },
    {
      id: 'gov-ng-ncc',
      name: 'Nigerian Comm. Comm. (NCC)',
      shortName: 'Nigeria NCC',
      category: 'Sector Regulator',
      jurisdiction: 'Abuja / Lagos, Nigeria',
      baseWeight: 86,
      channelLabel: 'Tariff, FX & Spectrum Licensing',
      rationale: 'High-stakes C-suite negotiations over voice/data tariff indexing and Central Bank FX repatriation.',
    },
    {
      id: 'gov-za-icasa',
      name: 'ICASA & Ghana NCA',
      shortName: 'ICASA / NCA',
      category: 'Sector Regulator',
      jurisdiction: 'Johannesburg / Accra',
      baseWeight: 76,
      channelLabel: '5G Spectrum & MoMo Licensing',
      rationale: 'Domestic spectrum auction compliance and mobile-money regulatory ring-fencing.',
    },
  ],
  sasol: [
    {
      id: 'gov-za-dmre',
      name: 'SA Dept. of Mineral & Energy',
      shortName: 'SA DMRE',
      category: 'Ministry / Treasury',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 87,
      channelLabel: 'Gas Supply & Fuel Price Regime',
      rationale: 'Critical ministerial engagement on Mozambique gas transition, carbon tax, and liquid-fuels policy.',
    },
    {
      id: 'gov-za-dffe',
      name: 'SA Forestry & Environment',
      shortName: 'SA DFFE',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 83,
      channelLabel: 'Secunda Air Quality & Emissions',
      rationale: 'Active executive compliance negotiations on Minimum Emission Standards and Just Energy Transition.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC / IDC',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 80,
      channelLabel: 'State Institutional Co-Ownership',
      rationale: 'Combined PIC and Industrial Development Corporation (IDC) sovereign stewardship.',
    },
  ],
  firstrand: [
    {
      id: 'gov-za-sarb',
      name: 'SA Reserve Bank (SARB PA)',
      shortName: 'SARB Prudent.',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 86,
      channelLabel: 'Tier-1 Prudential Supervision',
      rationale: 'Ongoing capital-adequacy, stress-testing, and systemic risk oversight for FNB and RMB.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC (14.3%)',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 81,
      channelLabel: '14.3% Sovereign Pension Equity',
      rationale: 'Institutional stewardship on executive remuneration, transformation, and infrastructure lending.',
    },
    {
      id: 'gov-uk-fca',
      name: 'UK FCA & SA FSCA',
      shortName: 'UK FCA / FSCA',
      category: 'Sector Regulator',
      jurisdiction: 'London / Pretoria',
      baseWeight: 78,
      channelLabel: 'MotoNovo & Retail Conduct Review',
      rationale: 'Cross-border conduct oversight covering UK motor-finance commissions and SA retail banking.',
    },
  ],
  shoprite: [
    {
      id: 'gov-za-compcom',
      name: 'SA Competition Commission',
      shortName: 'SA CompCom',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 78,
      channelLabel: 'Grocery Retail & Supply-Chain Rules',
      rationale: 'Compliance on shopping-mall lease exclusivity phase-outs and Massmart store acquisitions.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC (14.9%)',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 80,
      channelLabel: '14.9% Institutional Anchor',
      rationale: 'Active public-pension engagement on governance structure, voting rights, and food inflation.',
    },
    {
      id: 'gov-za-dtic',
      name: 'SA Dept. of Trade & Industry',
      shortName: 'SA DTIC',
      category: 'Ministry / Treasury',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 69,
      channelLabel: 'Local Sourcing & Cold-Chain Resilience',
      rationale: 'Dialogue on SMME supplier localization, municipal logistics, and diesel/solar energy rebates.',
    },
  ],
  'anglo-american-sa': [
    {
      id: 'gov-za-dmre',
      name: 'SA Dept. of Mineral Resources',
      shortName: 'SA DMRE',
      category: 'Ministry / Treasury',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 86,
      channelLabel: 'Mining Charter & Rights Tenure',
      rationale: 'Direct executive liaison on Mining Charter compliance, Kumba rights, and Amplats demerger.',
    },
    {
      id: 'gov-za-transnet',
      name: 'SA National Logistics / Transnet',
      shortName: 'SA Logistics',
      category: 'Ministry / Treasury',
      jurisdiction: 'Johannesburg, South Africa',
      baseWeight: 84,
      channelLabel: 'Iron Ore Rail & Port Corridors',
      rationale: 'Joint public-private crisis committee securing Sishen-Saldanha export rail capacity.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC Mandate',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 79,
      channelLabel: 'Domestic Sovereign Shareholder',
      rationale: 'Strategic domestic institutional voice during portfolio restructuring and M&A defense.',
    },
  ],
  vodacom: [
    {
      id: 'gov-za-icasa',
      name: 'ICASA & Competition Tribunal',
      shortName: 'ICASA / Comp.',
      category: 'Sector Regulator',
      jurisdiction: 'Johannesburg, South Africa',
      baseWeight: 85,
      channelLabel: 'Maziv Fibre & Spectrum Approval',
      rationale: 'Executive regulatory engagement on Maziv dark-fibre merger remedies and spectrum rollout.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC Stake',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 74,
      channelLabel: 'Domestic Institutional Stewardship',
      rationale: 'Alignment on B-BBEE YeboYethu empowerment structures and domestic capex.',
    },
    {
      id: 'gov-eg-ntra',
      name: 'Egypt NTRA & Kenya CA',
      shortName: 'NTRA / Kenya CA',
      category: 'Sector Regulator',
      jurisdiction: 'Cairo / Nairobi',
      baseWeight: 79,
      channelLabel: 'Vodafone Egypt & M-Pesa Oversight',
      rationale: 'Telecom licensing and mobile-money central bank oversight across Egypt and East Africa.',
    },
  ],
  discovery: [
    {
      id: 'gov-za-cms',
      name: 'SA Council for Medical Schemes',
      shortName: 'SA CMS / NHI',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 86,
      channelLabel: 'National Health Insurance (NHI) Policy',
      rationale: 'Intensive C-suite policy engagement with Health Ministry and CMS on NHI public-private frameworks.',
    },
    {
      id: 'gov-za-sarb',
      name: 'SA Reserve Bank (SARB PA)',
      shortName: 'SARB Prudent.',
      category: 'Sector Regulator',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 77,
      channelLabel: 'Discovery Bank & Solvency Oversight',
      rationale: 'Prudential oversight of Discovery Bank deposit growth and Vitality insurance solvency.',
    },
    {
      id: 'gov-uk-pra',
      name: 'UK PRA & FCA (Vitality UK)',
      shortName: 'UK PRA / FCA',
      category: 'Sector Regulator',
      jurisdiction: 'London, United Kingdom',
      baseWeight: 68,
      channelLabel: 'UK Health & Life Insurance Rules',
      rationale: 'Dual-jurisdiction regulatory reporting for VitalityHealth and VitalityLife UK.',
    },
  ],
  bidvest: [
    {
      id: 'gov-za-transnet',
      name: 'Transnet National Ports Auth.',
      shortName: 'Transnet Ports',
      category: 'Sector Regulator',
      jurisdiction: 'Durban / Johannesburg, SA',
      baseWeight: 84,
      channelLabel: 'Port Terminal Concessions',
      rationale: 'Direct terminal-lease, bulk-freight, and port modernization concessions at Durban and Richards Bay.',
    },
    {
      id: 'gov-za-pic',
      name: 'Public Investment Corp (PIC)',
      shortName: 'SA PIC (15.6%)',
      category: 'Sovereign Owner',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 80,
      channelLabel: '15.6% Anchor Sovereign Equity',
      rationale: 'Long-term public-pension governance alignment across industrial services and financial divestments.',
    },
    {
      id: 'gov-za-dtic',
      name: 'SA Treasury & DTIC',
      shortName: 'SA DTIC / Treas.',
      category: 'Ministry / Treasury',
      jurisdiction: 'Pretoria, South Africa',
      baseWeight: 69,
      channelLabel: 'Public Services & Freight Policy',
      rationale: 'National logistics corridor policy and B-BBEE procurement qualification.',
    },
  ],
};

export function classifyTieHeat(strength: number): {
  band: TieHeatBand;
  colorHex: string;
} {
  if (strength >= 80) {
    return { band: 'critical', colorHex: '#DC2626' };
  }
  if (strength >= 65) {
    return { band: 'high', colorHex: '#EA580C' };
  }
  if (strength >= 45) {
    return { band: 'moderate', colorHex: '#D97706' };
  }
  return { band: 'low', colorHex: '#0F766E' };
}

function abbreviateName(name: string, maxLen = 17): string {
  if (name.length <= maxLen) return name;
  return `${name.slice(0, maxLen - 1).trimEnd()}…`;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'EX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getRoleInfluenceBonus(role: string, govCategory: HeatmapGovNode['category']): number {
  const r = role.toLowerCase();
  if (r.includes('ceo') || r.includes('chief executive') || r.includes('president')) {
    return govCategory === 'Ministry / Treasury' ? 11 : 9;
  }
  if (r.includes('chair')) {
    return govCategory === 'Sovereign Owner' ? 12 : 7;
  }
  if (r.includes('cfo') || r.includes('financial')) {
    return govCategory === 'Sovereign Owner' || govCategory === 'Ministry / Treasury' ? 8 : 2;
  }
  if (r.includes('general counsel') || r.includes('legal') || r.includes('compliance')) {
    return govCategory === 'Sector Regulator' ? 10 : 4;
  }
  return govCategory === 'Sector Regulator' ? 3 : -4;
}

function jurisdictionsOverlap(a: string, b: string): boolean {
  const tokensA = a
    .toLowerCase()
    .split(/[,/\s]+/)
    .filter((t) => t.length >= 4);
  const bLower = b.toLowerCase();
  return tokensA.some((token) => bLower.includes(token));
}

function pickFallbackGovProfiles(corporation: Corporation): RawGovSpec[] {
  return [
    {
      id: `gov-${corporation.id}-ministry`,
      name: `${corporation.country} Ministry of Trade`,
      shortName: `${corporation.country.slice(0, 10)} Trade`,
      category: 'Ministry / Treasury',
      jurisdiction: corporation.headquarters,
      baseWeight: 74,
      channelLabel: 'Industrial & Trade Liaison',
      rationale: `Senior executive policy coordination with ${corporation.country} economic authorities.`,
    },
    {
      id: `gov-${corporation.id}-regulator`,
      name: `${corporation.sector.split('&')[0].trim()} Regulator`,
      shortName: 'Sector Regulator',
      category: 'Sector Regulator',
      jurisdiction: corporation.headquarters,
      baseWeight: 78,
      channelLabel: 'Licensing & Market Conduct',
      rationale: `Ongoing regulatory supervision across ${corporation.shortName}'s core operating units.`,
    },
    {
      id: `gov-${corporation.id}-sovereign`,
      name: 'Sovereign & Pension Oversight',
      shortName: 'Sovereign Funds',
      category: 'Sovereign Owner',
      jurisdiction: corporation.headquarters,
      baseWeight: 66,
      channelLabel: 'Institutional Capital Stewardship',
      rationale: 'Public-pension and sovereign institutional governance dialogue.',
    },
  ];
}

export function buildExecutiveGovernmentHeatmap(
  corporation: Corporation,
  selectedEntity: CorporateEntity
): ExecutiveGovernmentHeatmapData {
  // 1. Select 3-4 executives / senior leaders for the left side of the node-link fragment
  const allLeaders = corporation.entities.filter(
    (e) => e.type === 'executive' || e.type === 'board'
  );
  const execsOnly = corporation.entities.filter((e) => e.type === 'executive');

  // Prefer executives directly connected to selectedEntity if selectedEntity is a subsidiary/partner
  const connectedIds = new Set<string>();
  for (const edge of corporation.edges) {
    if (edge.source === selectedEntity.id) connectedIds.add(edge.target);
    if (edge.target === selectedEntity.id) connectedIds.add(edge.source);
  }

  const orderedCandidates: CorporateEntity[] = [];
  const seen = new Set<string>();

  const pushUnique = (entity: CorporateEntity | undefined) => {
    if (!entity || seen.has(entity.id)) return;
    seen.add(entity.id);
    orderedCandidates.push(entity);
  };

  if (selectedEntity.type === 'executive' || selectedEntity.type === 'board') {
    pushUnique(selectedEntity);
  }

  for (const e of execsOnly) {
    if (connectedIds.has(e.id)) pushUnique(e);
  }
  for (const e of execsOnly) {
    pushUnique(e);
  }
  // Ensure at least 3 leadership nodes by falling back to Chair / Board directors
  for (const b of allLeaders) {
    if (orderedCandidates.length >= 3) break;
    pushUnique(b);
  }

  const chosenExecs = orderedCandidates.slice(0, 3);

  // 2. Build 3 government / regulatory nodes on the right side
  const rawGovs = (CORP_GOV_PROFILES[corporation.id] ?? pickFallbackGovProfiles(corporation)).slice(0, 3);

  // Check if any raw gov profile matches an actual entity in corporation.entities (e.g., PIC, French State)
  const findLinkedEntityId = (gov: RawGovSpec): string | undefined => {
    const govLower = gov.name.toLowerCase();
    const match = corporation.entities.find((e) => {
      if (e.type !== 'partner') return false;
      const eLower = e.name.toLowerCase();
      if (govLower.includes('public investment') && eLower.includes('public investment')) return true;
      if (govLower.includes('french state') && eLower.includes('french state')) return true;
      if (govLower.includes('german federal') && eLower.includes('german')) return true;
      if (govLower.includes('bpifrance') && eLower.includes('bpifrance')) return true;
      if (govLower.includes('nps') && eLower.includes('national pension')) return true;
      return false;
    });
    return match?.id;
  };

  // Layout vertical positions cleanly inside a 304x196 SVG fragment
  const execYPositions =
    chosenExecs.length === 1
      ? [98]
      : chosenExecs.length === 2
        ? [58, 138]
        : [38, 98, 158];
  const govYPositions = [38, 98, 158];

  const selectedRiskScore = computeJurisdictionRiskScore(
    selectedEntity,
    corporation.edges,
    corporation.rootEntityId
  );

  // 3. Compute weighted tie matrix between each chosen executive and government node
  const ties: ExecutiveGovernmentTie[] = [];
  const execMaxMap = new Map<string, number>();
  const govMaxMap = new Map<string, number>();

  for (let ei = 0; ei < chosenExecs.length; ei++) {
    const exec = chosenExecs[ei];
    for (let gi = 0; gi < rawGovs.length; gi++) {
      const gov = rawGovs[gi];
      const linkedGovEntityId = findLinkedEntityId(gov);
      const roleBonus = getRoleInfluenceBonus(exec.roleOrSector, gov.category);
      const geoBonus = jurisdictionsOverlap(exec.jurisdiction, gov.jurisdiction) ? 6 : -5;
      const directGraphBonus =
        linkedGovEntityId &&
        corporation.edges.some(
          (ed) =>
            (ed.source === exec.id && ed.target === linkedGovEntityId) ||
            (ed.target === exec.id && ed.source === linkedGovEntityId)
        )
          ? 7
          : 0;
      const entityGeoAlignment =
        selectedEntity.id !== exec.id && jurisdictionsOverlap(selectedEntity.jurisdiction, gov.jurisdiction)
          ? 4
          : 0;
      const riskTilt = selectedRiskScore >= 75 && gov.category === 'Sector Regulator' ? 4 : 0;
      // Subtle deterministic index variation so rows stay visually distinct and legible
      const indexTilt = ((ei * 3 + gi * 5) % 5) - 2;

      const rawStrength =
        gov.baseWeight +
        roleBonus +
        geoBonus +
        directGraphBonus +
        entityGeoAlignment +
        riskTilt +
        indexTilt;
      const strength = Math.max(24, Math.min(96, Math.round(rawStrength)));
      const heat = classifyTieHeat(strength);
      const strokeWidth = Math.round((1.4 + ((strength - 20) / 80) * 3.4) * 10) / 10;

      const isEmphasized =
        exec.id === selectedEntity.id ||
        linkedGovEntityId === selectedEntity.id ||
        (selectedEntity.type === 'subsidiary' &&
          jurisdictionsOverlap(selectedEntity.jurisdiction, gov.jurisdiction));

      ties.push({
        id: `${exec.id}__${gov.id}`,
        execId: exec.id,
        execName: exec.name,
        govId: gov.id,
        govName: gov.name,
        strength,
        heatBand: heat.band,
        heatColorHex: heat.colorHex,
        strokeWidth,
        channelLabel: gov.channelLabel,
        rationale: gov.rationale,
        isEmphasized,
      });

      execMaxMap.set(exec.id, Math.max(execMaxMap.get(exec.id) ?? 0, strength));
      govMaxMap.set(gov.id, Math.max(govMaxMap.get(gov.id) ?? 0, strength));
    }
  }

  const executives: HeatmapExecutiveNode[] = chosenExecs.map((exec, idx) => {
    const maxTieStrength = execMaxMap.get(exec.id) ?? 50;
    const heat = classifyTieHeat(maxTieStrength);
    return {
      entityId: exec.id,
      name: exec.name,
      shortName: abbreviateName(exec.name, 16),
      initials: getInitials(exec.name),
      role: exec.roleOrSector,
      jurisdiction: exec.jurisdiction,
      isSelected: exec.id === selectedEntity.id,
      maxTieStrength,
      heatBand: heat.band,
      heatColorHex: heat.colorHex,
      y: execYPositions[idx] ?? 98,
    };
  });

  const governmentEntities: HeatmapGovNode[] = rawGovs.map((gov, idx) => {
    const maxTieStrength = govMaxMap.get(gov.id) ?? gov.baseWeight;
    const heat = classifyTieHeat(maxTieStrength);
    return {
      id: gov.id,
      linkedEntityId: findLinkedEntityId(gov),
      name: gov.name,
      shortName: gov.shortName,
      category: gov.category,
      jurisdiction: gov.jurisdiction,
      maxTieStrength,
      heatBand: heat.band,
      heatColorHex: heat.colorHex,
      y: govYPositions[idx] ?? 98,
    };
  });

  // Sort ties ascending so strongest heat links paint cleanly on top in SVG
  ties.sort((a, b) => a.strength - b.strength);

  const peakTie = ties.length > 0 ? ties[ties.length - 1] : null;
  const averageTieStrength =
    ties.length > 0
      ? Math.round((ties.reduce((sum, t) => sum + t.strength, 0) / ties.length) * 10) / 10
      : 0;
  const criticalTieCount = ties.filter((t) => t.strength >= 75).length;

  const focusContextLabel =
    selectedEntity.type === 'executive' || selectedEntity.type === 'board'
      ? `Centered on ${selectedEntity.name}'s sovereign & regulatory ties`
      : `Top ${corporation.shortName} executive ties relevant to ${selectedEntity.name}`;

  return {
    executives,
    governmentEntities,
    ties,
    peakTie,
    averageTieStrength,
    criticalTieCount,
    focusContextLabel,
  };
}
