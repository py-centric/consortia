import type { Corporation } from '../types/corporate.ts';

export interface ExecutiveTurnoverYearPoint {
  year: number;
  yearLabel: string;
  cSuiteChurnPct: number;
  boardChurnPct: number;
  totalChurnPct: number;
  cSuiteChanges: number;
  boardChanges: number;
  totalChanges: number;
  sectorBenchmarkPct: number;
  keyTransitions: string[];
}

export interface NotableLeadershipTransition {
  id: string;
  year: number;
  roleGroup: 'C-Suite' | 'Board';
  summary: string;
  entityId?: string;
}

export interface ExecutiveTurnoverSummary {
  corporationId: string;
  corporationName: string;
  fiveYearAvgChurnPct: number;
  latestYearChurnPct: number;
  peakYearLabel: string;
  peakChurnPct: number;
  totalTransitionsCount: number;
  cSuiteAvgTenureYears: number;
  boardAvgTenureYears: number;
  stabilityBand: 'High Continuity' | 'Planned Succession' | 'Elevated Transition';
  trendDirection: 'Stabilizing' | 'Rising' | 'Steady';
  years: ExecutiveTurnoverYearPoint[];
  notableTransitions: NotableLeadershipTransition[];
}

interface RawAnnualTurnoverSeed {
  year: number;
  cSuiteChurnPct: number;
  boardChurnPct: number;
  cSuiteChanges: number;
  boardChanges: number;
  note?: string;
}

interface CorporationTurnoverProfile {
  sectorBenchmarkPct: number;
  annual: RawAnnualTurnoverSeed[];
}

const REFERENCE_YEAR = 2026;
const WINDOW_YEARS = [2022, 2023, 2024, 2025, 2026] as const;

const TURNOVER_PROFILES: Record<string, CorporationTurnoverProfile> = {
  alphabet: {
    sectorBenchmarkPct: 12.8,
    annual: [
      { year: 2022, cSuiteChurnPct: 7.5, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Audit & risk committee refresh ahead of AI cloud scaling' },
      { year: 2023, cSuiteChurnPct: 14.3, boardChurnPct: 8.3, cSuiteChanges: 2, boardChanges: 1, note: 'Neal Mohan appointed YouTube CEO; Google Brain & DeepMind unified' },
      { year: 2024, cSuiteChurnPct: 16.7, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'Anat Ashkenazi appointed CFO; Ruth Porat moved to President & CIO' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Platforms & Devices consolidated under unified executive leadership' },
      { year: 2026, cSuiteChurnPct: 6.7, boardChurnPct: 7.7, cSuiteChanges: 1, boardChanges: 1, note: 'Stable executive bench with ongoing AI governance committee continuity' },
    ],
  },
  lvmh: {
    sectorBenchmarkPct: 10.4,
    annual: [
      { year: 2022, cSuiteChurnPct: 6.3, boardChurnPct: 13.3, cSuiteChanges: 1, boardChanges: 2, note: 'Henri de Castries appointed Lead Independent Director; age cap extended' },
      { year: 2023, cSuiteChurnPct: 18.8, boardChurnPct: 6.7, cSuiteChanges: 3, boardChanges: 1, note: 'Delphine Arnault named Dior CEO; Pietro Beccari appointed Louis Vuitton CEO' },
      { year: 2024, cSuiteChurnPct: 11.8, boardChurnPct: 12.5, cSuiteChanges: 2, boardChanges: 2, note: 'Executive Committee succession across Watches & Jewelry maisons' },
      { year: 2025, cSuiteChurnPct: 11.1, boardChurnPct: 6.3, cSuiteChanges: 2, boardChanges: 1, note: 'Group CFO & Deputy CEO portfolio handover initiated' },
      { year: 2026, cSuiteChurnPct: 5.9, boardChurnPct: 6.3, cSuiteChanges: 1, boardChanges: 1, note: 'Next-generation family & maison leadership consolidated' },
    ],
  },
  toyota: {
    sectorBenchmarkPct: 11.6,
    annual: [
      { year: 2022, cSuiteChurnPct: 8.3, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Pre-transition executive vice president rotation across Powertrain & EV' },
      { year: 2023, cSuiteChurnPct: 25.0, boardChurnPct: 20.0, cSuiteChanges: 3, boardChanges: 2, note: 'Koji Sato succeeded Akio Toyoda as CEO; Akio Toyoda became Chairman' },
      { year: 2024, cSuiteChurnPct: 15.4, boardChurnPct: 10.0, cSuiteChanges: 2, boardChanges: 1, note: 'Board & safety compliance overhaul across Daihatsu and Hino affiliates' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Software & Woven executive alignment under multi-pathway strategy' },
      { year: 2026, cSuiteChurnPct: 7.7, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Measured keiretsu executive continuity with expanded outside directors' },
    ],
  },
  airbus: {
    sectorBenchmarkPct: 11.2,
    annual: [
      { year: 2022, cSuiteChurnPct: 8.3, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Post-pandemic commercial ramp leadership stability' },
      { year: 2023, cSuiteChurnPct: 16.7, boardChurnPct: 8.3, cSuiteChanges: 2, boardChanges: 1, note: 'Thomas Toepfer joined as Group CFO succeeding Dominik Asam' },
      { year: 2024, cSuiteChurnPct: 16.7, boardChurnPct: 16.7, cSuiteChanges: 2, boardChanges: 2, note: 'Christian Scherer appointed CEO Commercial Aircraft; board committee rotation' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Space & Defence divisional leadership streamlined under cost program' },
      { year: 2026, cSuiteChurnPct: 7.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Guillaume Faury mandate renewed with steady sovereign board representation' },
    ],
  },
  berkshire: {
    sectorBenchmarkPct: 9.8,
    annual: [
      { year: 2022, cSuiteChurnPct: 0.0, boardChurnPct: 7.1, cSuiteChanges: 0, boardChanges: 1, note: 'Exceptionally low turnover; long-tenured subsidiary & parent leadership' },
      { year: 2023, cSuiteChurnPct: 5.0, boardChurnPct: 14.3, cSuiteChanges: 1, boardChanges: 2, note: 'Passing of Vice Chair Charlie Munger; Greg Abel & Ajit Jain succession anchored' },
      { year: 2024, cSuiteChurnPct: 4.5, boardChurnPct: 7.1, cSuiteChanges: 1, boardChanges: 1, note: 'Capital allocation continuity maintained under decentralized model' },
      { year: 2025, cSuiteChurnPct: 9.1, boardChurnPct: 7.7, cSuiteChanges: 2, boardChanges: 1, note: 'Planned CEO transition announced with Greg Abel stepping up as CEO designate' },
      { year: 2026, cSuiteChurnPct: 6.7, boardChurnPct: 7.7, cSuiteChanges: 1, boardChanges: 1, note: 'Orderly executive handover while preserving Buffett board chairmanship' },
    ],
  },
  samsung: {
    sectorBenchmarkPct: 13.5,
    annual: [
      { year: 2022, cSuiteChurnPct: 13.3, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'Jay Y. Lee elevated to Executive Chairman; DX/DS co-CEO structure active' },
      { year: 2023, cSuiteChurnPct: 13.3, boardChurnPct: 18.2, cSuiteChanges: 2, boardChanges: 2, note: 'Independent Compliance Committee governance rotation' },
      { year: 2024, cSuiteChurnPct: 26.7, boardChurnPct: 27.3, cSuiteChanges: 4, boardChanges: 3, note: 'Jun Young-hyun appointed DS Semiconductor head; Shin Je-yoon named Board Chair' },
      { year: 2025, cSuiteChurnPct: 18.8, boardChurnPct: 18.2, cSuiteChanges: 3, boardChanges: 2, note: 'Foundry & HBM memory executive reorganization to accelerate AI chip yields' },
      { year: 2026, cSuiteChurnPct: 12.5, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'Stabilizing technical leadership across memory and mobile divisions' },
    ],
  },
  siemens: {
    sectorBenchmarkPct: 11.0,
    annual: [
      { year: 2022, cSuiteChurnPct: 8.3, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Managing Board stabilized following Roland Busch CEO transition' },
      { year: 2023, cSuiteChurnPct: 8.3, boardChurnPct: 15.0, cSuiteChanges: 1, boardChanges: 3, note: 'Supervisory Board regular 5-year shareholder & labor bench rotation' },
      { year: 2024, cSuiteChurnPct: 12.5, boardChurnPct: 10.0, cSuiteChanges: 2, boardChanges: 2, note: 'Digital Industries & Xcelerator leadership expanded across software' },
      { year: 2025, cSuiteChurnPct: 14.3, boardChurnPct: 5.0, cSuiteChanges: 2, boardChanges: 1, note: 'CFO Ralf Thomas contract extended; Mobility portfolio leadership refreshed' },
      { year: 2026, cSuiteChurnPct: 7.1, boardChurnPct: 5.0, cSuiteChanges: 1, boardChanges: 1, note: 'High two-tier governance continuity under Chair Jim Hagemann Snabe' },
    ],
  },
  stellantis: {
    sectorBenchmarkPct: 12.4,
    annual: [
      { year: 2022, cSuiteChurnPct: 7.7, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Post-PSA/FCA merger top executive team consolidated under Dare Forward 2030' },
      { year: 2023, cSuiteChurnPct: 14.3, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'Regional commercial & software executive reshuffle' },
      { year: 2024, cSuiteChurnPct: 33.3, boardChurnPct: 18.2, cSuiteChanges: 5, boardChanges: 2, note: 'CEO Carlos Tavares departed; Doug Ostermann named CFO; Antonio Filosa & Imparato elevated' },
      { year: 2025, cSuiteChurnPct: 21.4, boardChurnPct: 18.2, cSuiteChanges: 3, boardChanges: 2, note: 'Interim Executive Committee led by John Elkann transitioned to permanent CEO' },
      { year: 2026, cSuiteChurnPct: 13.3, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'North America dealer & European EV turnaround leadership settling in' },
    ],
  },
  naspers: {
    sectorBenchmarkPct: 12.5,
    annual: [
      { year: 2022, cSuiteChurnPct: 10.0, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Cross-holding simplification governance adjustments' },
      { year: 2023, cSuiteChurnPct: 20.0, boardChurnPct: 10.0, cSuiteChanges: 2, boardChanges: 1, note: 'Former Group CEO Bob van Dijk stepped down; interim CEO transition started' },
      { year: 2024, cSuiteChurnPct: 22.2, boardChurnPct: 18.2, cSuiteChanges: 2, boardChanges: 2, note: 'Fabricio Bloisi appointed Group CEO of Naspers & Prosus' },
      { year: 2025, cSuiteChurnPct: 11.1, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'E-commerce AI operating committee refreshed under Bloisi mandate' },
      { year: 2026, cSuiteChurnPct: 10.0, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Dual South Africa & Amsterdam leadership bench aligned' },
    ],
  },
  'standard-bank': {
    sectorBenchmarkPct: 10.8,
    annual: [
      { year: 2022, cSuiteChurnPct: 10.0, boardChurnPct: 16.7, cSuiteChanges: 1, boardChanges: 2, note: 'Nonkululeko Nyembezi appointed Board Chair; Liberty minorities integrated' },
      { year: 2023, cSuiteChurnPct: 9.1, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Pan-African CIB & Personal Banking leadership continuity' },
      { year: 2024, cSuiteChurnPct: 10.0, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Steady C-suite retention under Sim Tshabalala & Arno Daehnke' },
      { year: 2025, cSuiteChurnPct: 9.1, boardChurnPct: 15.4, cSuiteChanges: 1, boardChanges: 2, note: 'Scheduled independent non-executive director tenure rotation' },
      { year: 2026, cSuiteChurnPct: 8.3, boardChurnPct: 7.7, cSuiteChanges: 1, boardChanges: 1, note: 'Multi-year succession runway maintained across SA & Rest of Africa' },
    ],
  },
  'mtn-group': {
    sectorBenchmarkPct: 13.2,
    annual: [
      { year: 2022, cSuiteChurnPct: 14.3, boardChurnPct: 10.0, cSuiteChanges: 2, boardChanges: 1, note: 'Fintech (MoMo) & Bayobab structural spin-out executive appointments' },
      { year: 2023, cSuiteChurnPct: 13.3, boardChurnPct: 10.0, cSuiteChanges: 2, boardChanges: 1, note: 'West & Central Africa regional VP transitions' },
      { year: 2024, cSuiteChurnPct: 14.3, boardChurnPct: 16.7, cSuiteChanges: 2, boardChanges: 2, note: 'Board risk & currency-hedging oversight expansion across Nigeria ops' },
      { year: 2025, cSuiteChurnPct: 12.5, boardChurnPct: 8.3, cSuiteChanges: 2, boardChanges: 1, note: 'Ralph Mupita & Tsholofelo Molefe contracts extended for Ambition 2025+' },
      { year: 2026, cSuiteChurnPct: 7.1, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Improved executive retention across South Africa and Nigeria opcos' },
    ],
  },
  sasol: {
    sectorBenchmarkPct: 14.0,
    annual: [
      { year: 2022, cSuiteChurnPct: 16.7, boardChurnPct: 11.1, cSuiteChanges: 2, boardChanges: 1, note: 'Post-Lake Charles restructuring operational leadership adjustments' },
      { year: 2023, cSuiteChurnPct: 16.7, boardChurnPct: 20.0, cSuiteChanges: 2, boardChanges: 2, note: 'CEO Fleetwood Grobler succession search and safety committee changes' },
      { year: 2024, cSuiteChurnPct: 28.6, boardChurnPct: 25.0, cSuiteChanges: 4, boardChanges: 3, note: 'Simon Baloyi appointed President & CEO; Muriel Dube named Board Chair' },
      { year: 2025, cSuiteChurnPct: 16.7, boardChurnPct: 16.7, cSuiteChanges: 2, boardChanges: 2, note: 'New Secunda & International Chemicals executive leads installed' },
      { year: 2026, cSuiteChurnPct: 14.3, boardChurnPct: 8.3, cSuiteChanges: 2, boardChanges: 1, note: 'Leadership cadence stabilizing around deleveraging & decarbonization targets' },
    ],
  },
  firstrand: {
    sectorBenchmarkPct: 10.8,
    annual: [
      { year: 2022, cSuiteChurnPct: 9.1, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Stable franchise leadership across FNB, RMB, and WesBank' },
      { year: 2023, cSuiteChurnPct: 9.1, boardChurnPct: 18.2, cSuiteChanges: 1, boardChanges: 2, note: 'Johan Burger appointed Chairman; Alan Pullinger CEO retirement announced' },
      { year: 2024, cSuiteChurnPct: 25.0, boardChurnPct: 9.1, cSuiteChanges: 3, boardChanges: 1, note: 'Mary Vilakazi appointed Group CEO; FNB & RMB executive team elevated internally' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Post-CEO transition internal bench continuity maintained' },
      { year: 2026, cSuiteChurnPct: 7.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'High internal promotion stability across core banking franchises' },
    ],
  },
  shoprite: {
    sectorBenchmarkPct: 10.5,
    annual: [
      { year: 2022, cSuiteChurnPct: 7.7, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Sixty60 & ShopriteX digital leadership team expanded' },
      { year: 2023, cSuiteChurnPct: 8.3, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Supply-chain & cold-chain logistics executive continuity' },
      { year: 2024, cSuiteChurnPct: 14.3, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'Retail operations & private-label leadership additions' },
      { year: 2025, cSuiteChurnPct: 7.1, boardChurnPct: 16.7, cSuiteChanges: 1, boardChanges: 2, note: 'Scheduled non-executive board rotation under Chair Wendy Lucas-Bull' },
      { year: 2026, cSuiteChurnPct: 6.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Industry-leading executive stability under CEO Pieter Engelbrecht' },
    ],
  },
  'anglo-american-sa': {
    sectorBenchmarkPct: 13.8,
    annual: [
      { year: 2022, cSuiteChurnPct: 23.1, boardChurnPct: 10.0, cSuiteChanges: 3, boardChanges: 1, note: 'Duncan Wanblad succeeded Mark Cutifani as Group CEO' },
      { year: 2023, cSuiteChurnPct: 15.4, boardChurnPct: 18.2, cSuiteChanges: 2, boardChanges: 2, note: 'Kumba & Amplats operational leadership changes amid PGM price pressure' },
      { year: 2024, cSuiteChurnPct: 21.4, boardChurnPct: 16.7, cSuiteChanges: 3, boardChanges: 2, note: 'Portfolio simplification & Valterra Platinum demerger executive realignment' },
      { year: 2025, cSuiteChurnPct: 15.4, boardChurnPct: 16.7, cSuiteChanges: 2, boardChanges: 2, note: 'De Beers separation readiness & SA board oversight transition' },
      { year: 2026, cSuiteChurnPct: 12.5, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'Focused copper, iron ore, and crop nutrients leadership structure' },
    ],
  },
  vodacom: {
    sectorBenchmarkPct: 11.9,
    annual: [
      { year: 2022, cSuiteChurnPct: 9.1, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Vodafone Egypt integration steering leadership appointed' },
      { year: 2023, cSuiteChurnPct: 15.4, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'VodaPay & Safaricom regional fintech executive updates' },
      { year: 2024, cSuiteChurnPct: 10.0, boardChurnPct: 16.7, cSuiteChanges: 1, boardChanges: 2, note: 'Board technology & regulatory committee refresh' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Long-tenured CEO Shameel Joosub anchors strategy continuity' },
      { year: 2026, cSuiteChurnPct: 7.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Consistent leadership across SA, Egypt, and International segments' },
    ],
  },
  discovery: {
    sectorBenchmarkPct: 10.6,
    annual: [
      { year: 2022, cSuiteChurnPct: 7.1, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Discovery Bank breakeven sprint leadership continuity' },
      { year: 2023, cSuiteChurnPct: 7.7, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Vitality Global & UK executive bench reinforced' },
      { year: 2024, cSuiteChurnPct: 14.3, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'VitalityHealth & VitalityLife UK leadership consolidation' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 16.7, cSuiteChanges: 1, boardChanges: 2, note: 'Independent actuarial & audit committee board succession' },
      { year: 2026, cSuiteChurnPct: 6.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Founder-led stability under Adrian Gore & Chair Mark Tucker' },
    ],
  },
  bidvest: {
    sectorBenchmarkPct: 11.4,
    annual: [
      { year: 2022, cSuiteChurnPct: 8.3, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Post-COVID services & freight recovery under CEO Mpumi Madisa' },
      { year: 2023, cSuiteChurnPct: 15.4, boardChurnPct: 9.1, cSuiteChanges: 2, boardChanges: 1, note: 'International hygiene M&A leadership expansion across UK & Singapore' },
      { year: 2024, cSuiteChurnPct: 10.0, boardChurnPct: 16.7, cSuiteChanges: 1, boardChanges: 2, note: 'Board transformation & sustainability committee rotation' },
      { year: 2025, cSuiteChurnPct: 8.3, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Bidvest Financial Services strategic restructuring leadership' },
      { year: 2026, cSuiteChurnPct: 7.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Stable decentralized divisional chief executive tenure' },
    ],
  },
  softbank: {
    sectorBenchmarkPct: 13.5,
    annual: [
      { year: 2022, cSuiteChurnPct: 23.1, boardChurnPct: 18.2, cSuiteChanges: 3, boardChanges: 2, note: 'Rene Haas appointed Arm CEO; Rajeev Misra transitioned Vision Fund 1 duties' },
      { year: 2023, cSuiteChurnPct: 15.4, boardChurnPct: 16.7, cSuiteChanges: 2, boardChanges: 2, note: 'Arm NASDAQ IPO executive team formalized under CFO Yoshimitsu Goto & Rene Haas' },
      { year: 2024, cSuiteChurnPct: 12.5, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Defense-to-offense AI capital pivot led continuously by Masayoshi Son' },
      { year: 2025, cSuiteChurnPct: 14.3, boardChurnPct: 11.1, cSuiteChanges: 2, boardChanges: 1, note: 'Stargate & Graphcore integration executive leads added to HoldCo committee' },
      { year: 2026, cSuiteChurnPct: 8.3, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Stable founder, CFO, and Arm leadership core guiding AI compute buildout' },
    ],
  },
  brookfield: {
    sectorBenchmarkPct: 9.4,
    annual: [
      { year: 2022, cSuiteChurnPct: 8.3, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Brookfield Asset Management (BAM) spin-off leadership slate established' },
      { year: 2023, cSuiteChurnPct: 7.7, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Connor Teskey elevated alongside Bruce Flatt & Nick Goodman' },
      { year: 2024, cSuiteChurnPct: 8.3, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Wealth Solutions & Oaktree leadership continuity maintained' },
      { year: 2025, cSuiteChurnPct: 7.1, boardChurnPct: 16.7, cSuiteChanges: 1, boardChanges: 2, note: 'Planned non-executive board rotation following BAM NYSE headquarters shift' },
      { year: 2026, cSuiteChurnPct: 6.7, boardChurnPct: 8.3, cSuiteChanges: 1, boardChanges: 1, note: 'Industry-low partner turnover under 24-year CEO Bruce Flatt' },
    ],
  },
  sony: {
    sectorBenchmarkPct: 11.2,
    annual: [
      { year: 2022, cSuiteChurnPct: 9.1, boardChurnPct: 10.0, cSuiteChanges: 1, boardChanges: 1, note: 'Bungie integration & Semiconductor Kumamoto fab leadership appointed' },
      { year: 2023, cSuiteChurnPct: 16.7, boardChurnPct: 18.2, cSuiteChanges: 2, boardChanges: 2, note: 'Hiroki Totoki promoted to President & COO alongside CEO Kenichiro Yoshida' },
      { year: 2024, cSuiteChurnPct: 21.4, boardChurnPct: 9.1, cSuiteChanges: 3, boardChanges: 1, note: 'Hideaki Nishino & Hermen Hulst named co-CEOs of PlayStation (SIE)' },
      { year: 2025, cSuiteChurnPct: 14.3, boardChurnPct: 16.7, cSuiteChanges: 2, boardChanges: 2, note: 'Sony Financial Group spin-off leadership and Three-Committee board refresh' },
      { year: 2026, cSuiteChurnPct: 8.3, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Coordinated succession cadence across Gaming, Music, and CMOS Sensors' },
    ],
  },
  openai: {
    sectorBenchmarkPct: 14.8,
    annual: [
      { year: 2022, cSuiteChurnPct: 10.0, boardChurnPct: 12.5, cSuiteChanges: 1, boardChanges: 1, note: 'Brad Lightcap promoted to COO ahead of ChatGPT public launch' },
      { year: 2023, cSuiteChurnPct: 18.2, boardChurnPct: 44.4, cSuiteChanges: 2, boardChanges: 4, note: 'November 2023 board overhaul appointing Bret Taylor as Independent Chair & Larry Summers' },
      { year: 2024, cSuiteChurnPct: 28.6, boardChurnPct: 20.0, cSuiteChanges: 4, boardChanges: 2, note: 'Sarah Friar joined as CFO while CTO/Chief Scientist departures reshaped leadership' },
      { year: 2025, cSuiteChurnPct: 14.3, boardChurnPct: 10.0, cSuiteChanges: 2, boardChanges: 1, note: 'Mark Chen named CRO; Fidji Simo & io hardware engineering leadership integrated' },
      { year: 2026, cSuiteChurnPct: 9.1, boardChurnPct: 9.1, cSuiteChanges: 1, boardChanges: 1, note: 'Consolidated C-suite & PBC board oversight under Sam Altman and Bret Taylor' },
    ],
  },
};

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

function buildFallbackAnnual(corporation: Corporation): CorporationTurnoverProfile {
  const execs = corporation.entities.filter((e) => e.type === 'executive');
  const boards = corporation.entities.filter((e) => e.type === 'board');

  const annual: RawAnnualTurnoverSeed[] = WINDOW_YEARS.map((yr) => {
    const execCountInYr = execs.filter((e) => e.sinceYear === yr).length;
    const boardCountInYr = boards.filter((b) => b.sinceYear === yr).length;
    const cSuiteChanges = Math.max(1, execCountInYr);
    const boardChanges = Math.max(1, boardCountInYr);
    return {
      year: yr,
      cSuiteChurnPct: roundOne(Math.min(32, (cSuiteChanges / Math.max(4, execs.length * 2)) * 100)),
      boardChurnPct: roundOne(Math.min(28, (boardChanges / Math.max(5, boards.length * 2)) * 100)),
      cSuiteChanges,
      boardChanges,
      note: `Annual executive & board succession cadence for ${corporation.shortName}`,
    };
  });

  return {
    sectorBenchmarkPct: 12.0,
    annual,
  };
}

export function buildExecutiveTurnoverSummary(
  corporation: Corporation
): ExecutiveTurnoverSummary {
  const profile = TURNOVER_PROFILES[corporation.id] ?? buildFallbackAnnual(corporation);

  const executives = corporation.entities.filter((e) => e.type === 'executive');
  const boardMembers = corporation.entities.filter((e) => e.type === 'board');

  const execTenures = executives
    .filter((e) => typeof e.sinceYear === 'number')
    .map((e) => Math.max(1, REFERENCE_YEAR - (e.sinceYear ?? REFERENCE_YEAR)));
  const boardTenures = boardMembers
    .filter((b) => typeof b.sinceYear === 'number')
    .map((b) => Math.max(1, REFERENCE_YEAR - (b.sinceYear ?? REFERENCE_YEAR)));

  const cSuiteAvgTenureYears =
    execTenures.length > 0
      ? roundOne(execTenures.reduce((sum, t) => sum + t, 0) / execTenures.length)
      : 5.2;
  const boardAvgTenureYears =
    boardTenures.length > 0
      ? roundOne(boardTenures.reduce((sum, t) => sum + t, 0) / boardTenures.length)
      : 7.4;

  const years: ExecutiveTurnoverYearPoint[] = profile.annual.map((row) => {
    const totalChurnPct = roundOne(row.cSuiteChurnPct * 0.55 + row.boardChurnPct * 0.45);
    const totalChanges = row.cSuiteChanges + row.boardChanges;

    const mappedInYear: string[] = [];
    for (const ex of executives) {
      if (ex.sinceYear === row.year) {
        mappedInYear.push(`${ex.name} appointed (${ex.roleOrSector})`);
      }
    }
    for (const bd of boardMembers) {
      if (bd.sinceYear === row.year) {
        mappedInYear.push(`${bd.name} joined board (${bd.roleOrSector})`);
      }
    }
    if (row.note) {
      mappedInYear.push(row.note);
    }

    return {
      year: row.year,
      yearLabel: String(row.year),
      cSuiteChurnPct: row.cSuiteChurnPct,
      boardChurnPct: row.boardChurnPct,
      totalChurnPct,
      cSuiteChanges: row.cSuiteChanges,
      boardChanges: row.boardChanges,
      totalChanges,
      sectorBenchmarkPct: profile.sectorBenchmarkPct,
      keyTransitions: mappedInYear,
    };
  });

  const fiveYearAvgChurnPct = roundOne(
    years.reduce((sum, y) => sum + y.totalChurnPct, 0) / Math.max(1, years.length)
  );
  const latestYearChurnPct = years[years.length - 1]?.totalChurnPct ?? fiveYearAvgChurnPct;

  const peakPoint = [...years].sort((a, b) => b.totalChurnPct - a.totalChurnPct || b.year - a.year)[0];
  const peakYearLabel = peakPoint?.yearLabel ?? '2024';
  const peakChurnPct = peakPoint?.totalChurnPct ?? fiveYearAvgChurnPct;

  const totalTransitionsCount = years.reduce((sum, y) => sum + y.totalChanges, 0);

  const stabilityBand: ExecutiveTurnoverSummary['stabilityBand'] =
    fiveYearAvgChurnPct <= 10.5
      ? 'High Continuity'
      : fiveYearAvgChurnPct <= 14.2
        ? 'Planned Succession'
        : 'Elevated Transition';

  const prevYearChurn = years[years.length - 2]?.totalChurnPct ?? latestYearChurnPct;
  const trendDirection: ExecutiveTurnoverSummary['trendDirection'] =
    latestYearChurnPct - prevYearChurn <= -1.5
      ? 'Stabilizing'
      : latestYearChurnPct - prevYearChurn >= 1.5
        ? 'Rising'
        : 'Steady';

  // Notable transitions sorted most recent first, linking to mapped entities when present
  const notableTransitions: NotableLeadershipTransition[] = [];
  for (const yrPoint of [...years].reverse()) {
    const matchedExec = executives.find((e) => e.sinceYear === yrPoint.year);
    const matchedBoard = boardMembers.find((b) => b.sinceYear === yrPoint.year);
    const preferredEntity = matchedExec ?? matchedBoard;
    const roleGroup: 'C-Suite' | 'Board' =
      matchedExec
        ? 'C-Suite'
        : matchedBoard
          ? 'Board'
          : yrPoint.cSuiteChanges >= yrPoint.boardChanges
            ? 'C-Suite'
            : 'Board';

    notableTransitions.push({
      id: `turn-${corporation.id}-${yrPoint.year}`,
      year: yrPoint.year,
      roleGroup,
      summary: yrPoint.keyTransitions[0] ?? 'Executive & governance continuity maintained',
      entityId: preferredEntity?.id,
    });
  }

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    fiveYearAvgChurnPct,
    latestYearChurnPct,
    peakYearLabel,
    peakChurnPct,
    totalTransitionsCount,
    cSuiteAvgTenureYears,
    boardAvgTenureYears,
    stabilityBand,
    trendDirection,
    years,
    notableTransitions,
  };
}
