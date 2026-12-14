import type { Corporation } from '../types/corporate.ts';
import {
  CENTS_PER_BILLION,
  parseScaledDecimalToCents,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';
import { parseMoneyToUsdCents } from './portfolioComparison.ts';

export type MarketLandscapeAxisMetric = 'innovation' | 'resilience';

export type StrategicQuadrantName =
  | 'Category Leaders'
  | 'High-Growth Disruptors'
  | 'Incumbent Scale'
  | 'Niche Challengers';

export interface MarketCompetitorPoint {
  id: string;
  name: string;
  shortName: string;
  ticker: string;
  isSubject: boolean;
  linkedCorporationId?: string;
  marketSharePct: number;
  innovationScore: number;
  resilienceScore: number;
  yValue: number;
  annualRevenueCents: bigint;
  quadrant: StrategicQuadrantName;
  competitiveNote: string;
}

export interface MarketLandscapeAnalysis {
  corporationId: string;
  corporationName: string;
  segmentLabel: string;
  axisMetric: MarketLandscapeAxisMetric;
  xThresholdPct: number;
  yThresholdScore: number;
  xDomainMaxPct: number;
  points: MarketCompetitorPoint[];
  subjectPoint: MarketCompetitorPoint;
  nearestRival: MarketCompetitorPoint;
  shareGapPct: number;
  subjectShareRank: number;
  subjectYRank: number;
  quadrantCounts: Record<StrategicQuadrantName, number>;
  strategicTakeaway: string;
}

interface CompetitorSeed {
  id: string;
  name: string;
  shortName: string;
  ticker: string;
  linkedCorporationId?: string;
  marketSharePct: number;
  innovationScore: number;
  resilienceScore: number;
  annualRevenueUsdB: number;
  competitiveNote: string;
}

interface CorporationLandscapeConfig {
  subjectInnovation: number;
  subjectResilience: number;
  subjectNote: string;
  competitors: CompetitorSeed[];
}

const LANDSCAPE_BY_CORP: Record<string, CorporationLandscapeConfig> = {
  alphabet: {
    subjectInnovation: 92,
    subjectResilience: 91,
    subjectNote: 'Gemini AI integration, Search scale, and YouTube monetization moat.',
    competitors: [
      {
        id: 'comp-msft-bing',
        name: 'Microsoft (Bing & Copilot)',
        shortName: 'Microsoft',
        ticker: 'MSFT',
        marketSharePct: 4.1,
        innovationScore: 89,
        resilienceScore: 93,
        annualRevenueUsdB: 245,
        competitiveNote: 'Enterprise Copilot distribution and Azure AI search integration.',
      },
      {
        id: 'comp-perplexity',
        name: 'Perplexity AI',
        shortName: 'Perplexity',
        ticker: 'PRIV',
        marketSharePct: 1.4,
        innovationScore: 86,
        resilienceScore: 54,
        annualRevenueUsdB: 0.2,
        competitiveNote: 'AI-native answer engine competing directly on research-intent queries.',
      },
      {
        id: 'comp-baidu',
        name: 'Baidu Search & Ernie',
        shortName: 'Baidu',
        ticker: 'BIDU',
        marketSharePct: 2.2,
        innovationScore: 71,
        resilienceScore: 68,
        annualRevenueUsdB: 19,
        competitiveNote: 'Domestic Chinese search stronghold with autonomous mobility investments.',
      },
      {
        id: 'comp-duckduckgo',
        name: 'DuckDuckGo',
        shortName: 'DuckDuckGo',
        ticker: 'PRIV',
        marketSharePct: 0.9,
        innovationScore: 56,
        resilienceScore: 63,
        annualRevenueUsdB: 0.3,
        competitiveNote: 'Privacy-first search challenger capturing niche browser defaults.',
      },
      {
        id: 'comp-meta-ai',
        name: 'Meta Platforms (Discovery & AI)',
        shortName: 'Meta AI',
        ticker: 'META',
        marketSharePct: 6.5,
        innovationScore: 84,
        resilienceScore: 86,
        annualRevenueUsdB: 164,
        competitiveNote: 'Competes for digital ad budgets and open-weights Llama AI attention.',
      },
      {
        id: 'comp-openai-search',
        name: 'OpenAI (ChatGPT Search & AI)',
        shortName: 'OpenAI',
        ticker: 'PRIVATE',
        linkedCorporationId: 'openai',
        marketSharePct: 8.2,
        innovationScore: 95,
        resilienceScore: 74,
        annualRevenueUsdB: 11.6,
        competitiveNote: '400M+ WAU ChatGPT platform challenging traditional search discovery and AI assistants.',
      },
    ],
  },
  lvmh: {
    subjectInnovation: 81,
    subjectResilience: 89,
    subjectNote: 'Vertical supply-chain mastery, maison desirability, and selective retail.',
    competitors: [
      {
        id: 'comp-hermes',
        name: 'Hermès International',
        shortName: 'Hermès',
        ticker: 'RMS.PA',
        marketSharePct: 8.4,
        innovationScore: 74,
        resilienceScore: 95,
        annualRevenueUsdB: 16.4,
        competitiveNote: 'Ultra-high margin artisanal scarcity with industry-leading pricing power.',
      },
      {
        id: 'comp-richemont',
        name: 'Compagnie Financière Richemont',
        shortName: 'Richemont',
        ticker: 'CFR.SW',
        marketSharePct: 11.2,
        innovationScore: 73,
        resilienceScore: 84,
        annualRevenueUsdB: 22.8,
        competitiveNote: 'Hard-luxury jewelry dominance via Cartier and Van Cleef & Arpels.',
      },
      {
        id: 'comp-kering',
        name: 'Kering S.A.',
        shortName: 'Kering',
        ticker: 'KER.PA',
        marketSharePct: 9.6,
        innovationScore: 68,
        resilienceScore: 64,
        annualRevenueUsdB: 18.6,
        competitiveNote: 'Gucci repositioning underway alongside Yves Saint Laurent and Bottega Veneta.',
      },
      {
        id: 'comp-chanel',
        name: 'Chanel Limited',
        shortName: 'Chanel',
        ticker: 'PRIV',
        marketSharePct: 10.5,
        innovationScore: 76,
        resilienceScore: 88,
        annualRevenueUsdB: 19.7,
        competitiveNote: 'Private heritage couture and fragrance powerhouse with direct boutique control.',
      },
      {
        id: 'comp-prada',
        name: 'Prada Group',
        shortName: 'Prada Group',
        ticker: '1913.HK',
        marketSharePct: 3.1,
        innovationScore: 79,
        resilienceScore: 76,
        annualRevenueUsdB: 5.8,
        competitiveNote: 'Rapid Gen-Z momentum led by Miu Miu leather goods and digital storytelling.',
      },
    ],
  },
  toyota: {
    subjectInnovation: 84,
    subjectResilience: 88,
    subjectNote: 'Multi-pathway hybrid dominance, solid-state battery R&D, and TPS quality.',
    competitors: [
      {
        id: 'comp-vw',
        name: 'Volkswagen Group',
        shortName: 'Volkswagen',
        ticker: 'VOW3.DE',
        marketSharePct: 9.8,
        innovationScore: 72,
        resilienceScore: 66,
        annualRevenueUsdB: 348,
        competitiveNote: 'Broad European & China multi-brand scale navigating EV cost restructuring.',
      },
      {
        id: 'comp-byd',
        name: 'BYD Company',
        shortName: 'BYD',
        ticker: '1211.HK',
        marketSharePct: 5.4,
        innovationScore: 91,
        resilienceScore: 78,
        annualRevenueUsdB: 107,
        competitiveNote: 'Vertically integrated Blade battery and aggressive NEV export pricing.',
      },
      {
        id: 'comp-hyundai',
        name: 'Hyundai Motor Group',
        shortName: 'Hyundai-Kia',
        ticker: '005380.KS',
        marketSharePct: 8.1,
        innovationScore: 82,
        resilienceScore: 81,
        annualRevenueUsdB: 128,
        competitiveNote: 'Fast-growing E-GMP EV architecture paired with hybrid flexibility.',
      },
      {
        id: 'comp-stellantis-peer',
        name: 'Stellantis Group',
        shortName: 'Stellantis',
        ticker: 'STLA',
        linkedCorporationId: 'stellantis',
        marketSharePct: 7.8,
        innovationScore: 75,
        resilienceScore: 71,
        annualRevenueUsdB: 169,
        competitiveNote: 'Multi-energy STLA platforms balancing North American trucks and European EVs.',
      },
      {
        id: 'comp-tesla',
        name: 'Tesla, Inc.',
        shortName: 'Tesla',
        ticker: 'TSLA',
        marketSharePct: 2.3,
        innovationScore: 94,
        resilienceScore: 72,
        annualRevenueUsdB: 98,
        competitiveNote: 'Pure-EV software, FSD autonomy, and gigacasting innovation pace-setter.',
      },
    ],
  },
  airbus: {
    subjectInnovation: 87,
    subjectResilience: 83,
    subjectNote: 'A321neo backlog dominance, ZEROe hydrogen propulsion, and defense integration.',
    competitors: [
      {
        id: 'comp-boeing',
        name: 'The Boeing Company',
        shortName: 'Boeing',
        ticker: 'BA',
        marketSharePct: 37.5,
        innovationScore: 74,
        resilienceScore: 54,
        annualRevenueUsdB: 75,
        competitiveNote: 'Duopoly peer focused on 737 MAX / 787 quality recovery and defense backlog.',
      },
      {
        id: 'comp-embraer',
        name: 'Embraer S.A.',
        shortName: 'Embraer',
        ticker: 'ERJ',
        marketSharePct: 2.8,
        innovationScore: 79,
        resilienceScore: 74,
        annualRevenueUsdB: 6.4,
        competitiveNote: 'E2 regional jet efficiency leader expanding into defense & eVTOL (Eve).',
      },
      {
        id: 'comp-comac',
        name: 'COMAC',
        shortName: 'COMAC',
        ticker: 'STATE',
        marketSharePct: 1.7,
        innovationScore: 68,
        resilienceScore: 66,
        annualRevenueUsdB: 5.5,
        competitiveNote: 'State-backed C919 narrowbody challenger scaling domestic Chinese deliveries.',
      },
      {
        id: 'comp-lockheed',
        name: 'Lockheed Martin (Defense Peer)',
        shortName: 'Lockheed',
        ticker: 'LMT',
        marketSharePct: 4.5,
        innovationScore: 88,
        resilienceScore: 89,
        annualRevenueUsdB: 71,
        competitiveNote: 'Competing across NATO aerospace, space systems, and missile defense.',
      },
    ],
  },
  berkshire: {
    subjectInnovation: 66,
    subjectResilience: 96,
    subjectNote: 'Unmatched float-funded balance sheet, GEICO telematics catch-up, and energy scale.',
    competitors: [
      {
        id: 'comp-statefarm',
        name: 'State Farm Mutual',
        shortName: 'State Farm',
        ticker: 'MUTUAL',
        marketSharePct: 18.3,
        innovationScore: 61,
        resilienceScore: 81,
        annualRevenueUsdB: 104,
        competitiveNote: 'Largest U.S. personal auto mutual carrier driven by captive agency footprint.',
      },
      {
        id: 'comp-progressive',
        name: 'Progressive Corporation',
        shortName: 'Progressive',
        ticker: 'PGR',
        marketSharePct: 15.2,
        innovationScore: 88,
        resilienceScore: 89,
        annualRevenueUsdB: 75,
        competitiveNote: 'Telematics pricing leader capturing direct-to-consumer auto share.',
      },
      {
        id: 'comp-allstate',
        name: 'Allstate Corporation',
        shortName: 'Allstate',
        ticker: 'ALL',
        marketSharePct: 10.1,
        innovationScore: 70,
        resilienceScore: 76,
        annualRevenueUsdB: 64,
        competitiveNote: 'National P&C insurer rebalancing catastrophe exposure and digital claims.',
      },
      {
        id: 'comp-chubb',
        name: 'Chubb Limited',
        shortName: 'Chubb',
        ticker: 'CB',
        marketSharePct: 7.4,
        innovationScore: 74,
        resilienceScore: 91,
        annualRevenueUsdB: 55,
        competitiveNote: 'Disciplined commercial and high-net-worth underwriting benchmark.',
      },
      {
        id: 'comp-usaa',
        name: 'USAA',
        shortName: 'USAA',
        ticker: 'MEMBER',
        marketSharePct: 6.2,
        innovationScore: 77,
        resilienceScore: 84,
        annualRevenueUsdB: 44,
        competitiveNote: 'High-retention military affinity carrier with integrated digital banking.',
      },
    ],
  },
  samsung: {
    subjectInnovation: 89,
    subjectResilience: 82,
    subjectNote: 'Galaxy AI leadership paired with HBM memory & OLED display vertical integration.',
    competitors: [
      {
        id: 'comp-apple',
        name: 'Apple Inc.',
        shortName: 'Apple',
        ticker: 'AAPL',
        marketSharePct: 18.7,
        innovationScore: 93,
        resilienceScore: 96,
        annualRevenueUsdB: 391,
        competitiveNote: 'Dominant premium-tier smartphone margins and custom Apple Silicon ecosystem.',
      },
      {
        id: 'comp-xiaomi',
        name: 'Xiaomi Corporation',
        shortName: 'Xiaomi',
        ticker: '1810.HK',
        marketSharePct: 13.6,
        innovationScore: 80,
        resilienceScore: 74,
        annualRevenueUsdB: 49,
        competitiveNote: 'Fast-moving Android, IoT, and SU7 smart-EV hardware challenger.',
      },
      {
        id: 'comp-oppo',
        name: 'OPPO / vivo Group',
        shortName: 'OPPO / vivo',
        ticker: 'PRIV',
        marketSharePct: 16.2,
        innovationScore: 73,
        resilienceScore: 69,
        annualRevenueUsdB: 68,
        competitiveNote: 'Strong Asia-Pacific retail distribution and computational imaging focus.',
      },
      {
        id: 'comp-tsmc-sk',
        name: 'SK Hynix / TSMC (Semi Peers)',
        shortName: 'SK Hynix / TSMC',
        ticker: 'TSM',
        marketSharePct: 9.5,
        innovationScore: 95,
        resilienceScore: 90,
        annualRevenueUsdB: 132,
        competitiveNote: 'Fierce foundry and HBM3E AI-accelerator memory benchmark competitors.',
      },
    ],
  },
  siemens: {
    subjectInnovation: 88,
    subjectResilience: 86,
    subjectNote: 'Siemens Xcelerator industrial AI, digital twins, and TIA Portal PLC leadership.',
    competitors: [
      {
        id: 'comp-schneider',
        name: 'Schneider Electric',
        shortName: 'Schneider',
        ticker: 'SU.PA',
        marketSharePct: 19.4,
        innovationScore: 86,
        resilienceScore: 88,
        annualRevenueUsdB: 41,
        competitiveNote: 'Data-center electrification and AVEVA industrial software powerhouse.',
      },
      {
        id: 'comp-abb',
        name: 'ABB Ltd',
        shortName: 'ABB',
        ticker: 'ABBN.SW',
        marketSharePct: 17.8,
        innovationScore: 83,
        resilienceScore: 85,
        annualRevenueUsdB: 33,
        competitiveNote: 'Robotics, motion drives, and grid automation global peer.',
      },
      {
        id: 'comp-rockwell',
        name: 'Rockwell Automation',
        shortName: 'Rockwell',
        ticker: 'ROK',
        marketSharePct: 11.2,
        innovationScore: 79,
        resilienceScore: 78,
        annualRevenueUsdB: 8.3,
        competitiveNote: 'North American discrete factory control leader competing on FactoryTalk.',
      },
      {
        id: 'comp-mitsubishi',
        name: 'Mitsubishi Electric FA',
        shortName: 'Mitsubishi FA',
        ticker: '6503.T',
        marketSharePct: 13.5,
        innovationScore: 75,
        resilienceScore: 79,
        annualRevenueUsdB: 36,
        competitiveNote: 'Asian CNC, servo, and factory automation incumbent.',
      },
      {
        id: 'comp-dassault',
        name: 'Dassault Systèmes',
        shortName: 'Dassault',
        ticker: 'DSY.PA',
        marketSharePct: 6.4,
        innovationScore: 90,
        resilienceScore: 87,
        annualRevenueUsdB: 6.7,
        competitiveNote: 'Pure-play 3DEXPERIENCE digital twin challenger to Siemens Digital Industries.',
      },
    ],
  },
  stellantis: {
    subjectInnovation: 75,
    subjectResilience: 71,
    subjectNote: 'STLA multi-energy platforms and Leapmotor asset-light China/export JV.',
    competitors: [
      {
        id: 'comp-toyota-peer',
        name: 'Toyota Keiretsu',
        shortName: 'Toyota',
        ticker: '7203.T',
        linkedCorporationId: 'toyota',
        marketSharePct: 11.2,
        innovationScore: 84,
        resilienceScore: 88,
        annualRevenueUsdB: 305,
        competitiveNote: 'Global volume and hybrid profitability leader across every region.',
      },
      {
        id: 'comp-vw-stla',
        name: 'Volkswagen Group',
        shortName: 'Volkswagen',
        ticker: 'VOW3.DE',
        marketSharePct: 9.8,
        innovationScore: 72,
        resilienceScore: 66,
        annualRevenueUsdB: 348,
        competitiveNote: 'Direct European mass-market rival across VW, Skoda, and Audi.',
      },
      {
        id: 'comp-gm',
        name: 'General Motors',
        shortName: 'GM',
        ticker: 'GM',
        marketSharePct: 6.7,
        innovationScore: 78,
        resilienceScore: 77,
        annualRevenueUsdB: 187,
        competitiveNote: 'North American truck/SUV margin peer scaling Ultium EV crossovers.',
      },
      {
        id: 'comp-ford',
        name: 'Ford Motor Company',
        shortName: 'Ford',
        ticker: 'F',
        marketSharePct: 5.1,
        innovationScore: 76,
        resilienceScore: 72,
        annualRevenueUsdB: 185,
        competitiveNote: 'Ford Pro commercial fleet and hybrid truck rival in North America & Europe.',
      },
      {
        id: 'comp-byd-stla',
        name: 'BYD Company',
        shortName: 'BYD',
        ticker: '1211.HK',
        marketSharePct: 5.4,
        innovationScore: 91,
        resilienceScore: 78,
        annualRevenueUsdB: 107,
        competitiveNote: 'Rapidly expanding European and LatAm EV price-cost challenger.',
      },
    ],
  },
  naspers: {
    subjectInnovation: 85,
    subjectResilience: 79,
    subjectNote: 'AI-enabled e-commerce ecosystem via Prosus, Takealot, and PayU emerging fintech.',
    competitors: [
      {
        id: 'comp-amazon-za',
        name: 'Amazon South Africa',
        shortName: 'Amazon.co.za',
        ticker: 'AMZN',
        marketSharePct: 11.4,
        innovationScore: 92,
        resilienceScore: 86,
        annualRevenueUsdB: 638,
        competitiveNote: 'Global logistics & marketplace entrant scaling local third-party fulfillment.',
      },
      {
        id: 'comp-shein-temu',
        name: 'Temu / Shein (Cross-Border)',
        shortName: 'Temu / Shein',
        ticker: 'PDD',
        marketSharePct: 16.8,
        innovationScore: 84,
        resilienceScore: 72,
        annualRevenueUsdB: 55,
        competitiveNote: 'Ultra-low-cost cross-border mobile commerce capturing SA apparel/general spend.',
      },
      {
        id: 'comp-shoprite-6060',
        name: 'Shoprite (Checkers Sixty60)',
        shortName: 'Shoprite 6060',
        ticker: 'SHP.JO',
        linkedCorporationId: 'shoprite',
        marketSharePct: 19.2,
        innovationScore: 83,
        resilienceScore: 88,
        annualRevenueUsdB: 13.4,
        competitiveNote: 'South Africa’s fastest-growing on-demand delivery & omni-channel retail platform.',
      },
      {
        id: 'comp-superbalist-bash',
        name: 'TFG Bash',
        shortName: 'TFG Bash',
        ticker: 'TFG.JO',
        marketSharePct: 7.5,
        innovationScore: 74,
        resilienceScore: 73,
        annualRevenueUsdB: 3.3,
        competitiveNote: 'Omni-channel lifestyle & fashion marketplace across 20+ SA retail brands.',
      },
    ],
  },
  'standard-bank': {
    subjectInnovation: 78,
    subjectResilience: 86,
    subjectNote: 'Pan-African corporate & investment banking scale with Liberty bancassurance.',
    competitors: [
      {
        id: 'comp-firstrand-peer',
        name: 'FirstRand (FNB / RMB)',
        shortName: 'FirstRand',
        ticker: 'FSR.JO',
        linkedCorporationId: 'firstrand',
        marketSharePct: 22.4,
        innovationScore: 87,
        resilienceScore: 90,
        annualRevenueUsdB: 8.9,
        competitiveNote: 'Industry-leading ROE via FNB digital app ecosystem and RMB origination.',
      },
      {
        id: 'comp-absa',
        name: 'Absa Group',
        shortName: 'Absa Group',
        ticker: 'ABG.JO',
        marketSharePct: 19.1,
        innovationScore: 74,
        resilienceScore: 79,
        annualRevenueUsdB: 6.1,
        competitiveNote: 'Major SA retail and pan-African corporate bank following Barclays separation.',
      },
      {
        id: 'comp-nedbank',
        name: 'Nedbank Group',
        shortName: 'Nedbank',
        ticker: 'NED.JO',
        marketSharePct: 15.8,
        innovationScore: 72,
        resilienceScore: 80,
        annualRevenueUsdB: 4.5,
        competitiveNote: 'Strong corporate & renewable-energy project finance franchise.',
      },
      {
        id: 'comp-capitec',
        name: 'Capitec Bank',
        shortName: 'Capitec',
        ticker: 'CPI.JO',
        marketSharePct: 7.9,
        innovationScore: 91,
        resilienceScore: 88,
        annualRevenueUsdB: 2.3,
        competitiveNote: '22M+ digital retail clients expanding aggressively into SME business banking.',
      },
      {
        id: 'comp-discovery-bank',
        name: 'Discovery Bank',
        shortName: 'Discovery Bank',
        ticker: 'DSY.JO',
        linkedCorporationId: 'discovery',
        marketSharePct: 2.6,
        innovationScore: 89,
        resilienceScore: 76,
        annualRevenueUsdB: 4.9,
        competitiveNote: 'Shared-value behavioral digital bank targeting affluent South Africans.',
      },
    ],
  },
  'mtn-group': {
    subjectInnovation: 80,
    subjectResilience: 74,
    subjectNote: 'MoMo fintech super-app and 19-market African connectivity footprint.',
    competitors: [
      {
        id: 'comp-vodacom-peer',
        name: 'Vodacom Group',
        shortName: 'Vodacom',
        ticker: 'VOD.JO',
        linkedCorporationId: 'vodacom',
        marketSharePct: 43.2,
        innovationScore: 83,
        resilienceScore: 85,
        annualRevenueUsdB: 8.3,
        competitiveNote: 'SA mobile subscriber leader paired with M-Pesa and VodaPay platforms.',
      },
      {
        id: 'comp-telkom',
        name: 'Telkom SA (Openserve)',
        shortName: 'Telkom SA',
        ticker: 'TKG.JO',
        marketSharePct: 15.6,
        innovationScore: 68,
        resilienceScore: 65,
        annualRevenueUsdB: 2.4,
        competitiveNote: 'Openserve national fibre backbone paired with value-focused mobile data.',
      },
      {
        id: 'comp-airtel-africa',
        name: 'Airtel Africa',
        shortName: 'Airtel Africa',
        ticker: 'AAF.L',
        marketSharePct: 18.4,
        innovationScore: 77,
        resilienceScore: 73,
        annualRevenueUsdB: 5.0,
        competitiveNote: 'Key pan-African challenger across Nigeria, East Africa, and mobile money.',
      },
      {
        id: 'comp-rain',
        name: 'rain 5G',
        shortName: 'rain 5G',
        ticker: 'PRIV',
        marketSharePct: 4.2,
        innovationScore: 81,
        resilienceScore: 62,
        annualRevenueUsdB: 0.4,
        competitiveNote: 'Data-only 4G/5G fixed-wireless disruptor backed by ARC Investments.',
      },
    ],
  },
  sasol: {
    subjectInnovation: 73,
    subjectResilience: 67,
    subjectNote: 'Proprietary Fischer-Tropsch CTL synthesis transitioning toward green hydrogen & Lake Charles.',
    competitors: [
      {
        id: 'comp-astron',
        name: 'Astron Energy',
        shortName: 'Astron Energy',
        ticker: 'GLEN',
        marketSharePct: 18.4,
        innovationScore: 61,
        resilienceScore: 74,
        annualRevenueUsdB: 6.2,
        competitiveNote: 'Glencore-backed Cape Town refinery and Caltex-to-Astron retail network.',
      },
      {
        id: 'comp-engen',
        name: 'Engen (Vivo Energy)',
        shortName: 'Engen / Vivo',
        ticker: 'VITOL',
        marketSharePct: 24.5,
        innovationScore: 64,
        resilienceScore: 77,
        annualRevenueUsdB: 7.8,
        competitiveNote: 'Vitol-backed pan-African downstream fuel retail network leader.',
      },
      {
        id: 'comp-total-sa',
        name: 'TotalEnergies Marketing SA',
        shortName: 'TotalEnergies',
        ticker: 'TTE',
        marketSharePct: 14.8,
        innovationScore: 79,
        resilienceScore: 84,
        annualRevenueUsdB: 215,
        competitiveNote: 'Integrated energy major advancing offshore gas and renewable PPAs.',
      },
      {
        id: 'comp-omnia',
        name: 'Omnia Holdings (Chemicals)',
        shortName: 'Omnia',
        ticker: 'OMN.JO',
        marketSharePct: 8.6,
        innovationScore: 75,
        resilienceScore: 76,
        annualRevenueUsdB: 1.3,
        competitiveNote: 'Specialty agri-chemicals and mining explosives peer across SADC.',
      },
    ],
  },
  firstrand: {
    subjectInnovation: 87,
    subjectResilience: 90,
    subjectNote: 'FNB eBucks / digital banking UX moat paired with RMB advisory and MotoNovo.',
    competitors: [
      {
        id: 'comp-sbk-peer',
        name: 'Standard Bank Group',
        shortName: 'Standard Bank',
        ticker: 'SBK.JO',
        linkedCorporationId: 'standard-bank',
        marketSharePct: 24.8,
        innovationScore: 78,
        resilienceScore: 86,
        annualRevenueUsdB: 10.4,
        competitiveNote: 'Largest African banking balance sheet with deep sovereign & trade corridors.',
      },
      {
        id: 'comp-absa-fsr',
        name: 'Absa Group',
        shortName: 'Absa Group',
        ticker: 'ABG.JO',
        marketSharePct: 19.1,
        innovationScore: 74,
        resilienceScore: 79,
        annualRevenueUsdB: 6.1,
        competitiveNote: 'Full-service SA retail and corporate challenger.',
      },
      {
        id: 'comp-capitec-fsr',
        name: 'Capitec Bank',
        shortName: 'Capitec',
        ticker: 'CPI.JO',
        marketSharePct: 7.9,
        innovationScore: 91,
        resilienceScore: 88,
        annualRevenueUsdB: 2.3,
        competitiveNote: 'Low-fee digital mass-affluent and SME banking disruptor.',
      },
      {
        id: 'comp-nedbank-fsr',
        name: 'Nedbank Group',
        shortName: 'Nedbank',
        ticker: 'NED.JO',
        marketSharePct: 15.8,
        innovationScore: 72,
        resilienceScore: 80,
        annualRevenueUsdB: 4.5,
        competitiveNote: 'Commercial property and green-finance specialist.',
      },
      {
        id: 'comp-investec',
        name: 'Investec Group',
        shortName: 'Investec',
        ticker: 'INL.JO',
        marketSharePct: 4.8,
        innovationScore: 81,
        resilienceScore: 84,
        annualRevenueUsdB: 2.7,
        competitiveNote: 'Dual-listed SA/UK private client and specialist corporate banking peer.',
      },
    ],
  },
  shoprite: {
    subjectInnovation: 83,
    subjectResilience: 91,
    subjectNote: 'Checkers Sixty60 quick-commerce dominance and automated DC cold-chain logistics.',
    competitors: [
      {
        id: 'comp-pnp',
        name: 'Pick n Pay (Boxer)',
        shortName: 'Pick n Pay / Boxer',
        ticker: 'PIK.JO',
        marketSharePct: 17.5,
        innovationScore: 67,
        resilienceScore: 62,
        annualRevenueUsdB: 6.2,
        competitiveNote: 'Turnaround underway anchored by fast-growing Boxer discount banner.',
      },
      {
        id: 'comp-woolworths',
        name: 'Woolworths Holdings (Food)',
        shortName: 'Woolworths SA',
        ticker: 'WHL.JO',
        marketSharePct: 10.8,
        innovationScore: 81,
        resilienceScore: 84,
        annualRevenueUsdB: 4.3,
        competitiveNote: 'Premium cold-chain private-label grocery benchmark with Dash delivery.',
      },
      {
        id: 'comp-spar',
        name: 'The SPAR Group',
        shortName: 'SPAR Group',
        ticker: 'SPP.JO',
        marketSharePct: 16.4,
        innovationScore: 64,
        resilienceScore: 66,
        annualRevenueUsdB: 8.1,
        competitiveNote: 'Independent retailer wholesale guild resolving SAP ERP integration headwinds.',
      },
      {
        id: 'comp-massmart',
        name: 'Massmart (Makro / Game)',
        shortName: 'Massmart',
        ticker: 'WMT',
        marketSharePct: 9.2,
        innovationScore: 71,
        resilienceScore: 73,
        annualRevenueUsdB: 4.9,
        competitiveNote: 'Walmart-owned wholesale club and general merchandise omni-channel operator.',
      },
    ],
  },
  'anglo-american-sa': {
    subjectInnovation: 80,
    subjectResilience: 78,
    subjectNote: 'FutureSmart Mining bulk ore sorting, Envusa renewables JV, and Kumba high-grade iron ore.',
    competitors: [
      {
        id: 'comp-sibanye',
        name: 'Sibanye-Stillwater',
        shortName: 'Sibanye',
        ticker: 'SSW.JO',
        marketSharePct: 22.1,
        innovationScore: 70,
        resilienceScore: 63,
        annualRevenueUsdB: 6.1,
        competitiveNote: 'Major SA PGM and gold producer expanding into battery-metal recycling.',
      },
      {
        id: 'comp-impala',
        name: 'Impala Platinum (Implats)',
        shortName: 'Implats',
        ticker: 'IMP.JO',
        marketSharePct: 24.8,
        innovationScore: 72,
        resilienceScore: 71,
        annualRevenueUsdB: 5.2,
        competitiveNote: 'Core Bushveld Complex & Zimplats PGM peer following RBPlat acquisition.',
      },
      {
        id: 'comp-bhp',
        name: 'BHP Group (Global Peer)',
        shortName: 'BHP Group',
        ticker: 'BHP',
        marketSharePct: 14.5,
        innovationScore: 84,
        resilienceScore: 92,
        annualRevenueUsdB: 55.6,
        competitiveNote: 'Tier-1 copper and Pilbara iron-ore major with unmatched balance-sheet scale.',
      },
      {
        id: 'comp-exxaro',
        name: 'Exxaro Resources',
        shortName: 'Exxaro',
        ticker: 'EXX.JO',
        marketSharePct: 9.4,
        innovationScore: 74,
        resilienceScore: 75,
        annualRevenueUsdB: 2.1,
        competitiveNote: 'Sishen iron-ore JV partner pivoting into wind-energy Cennergi assets.',
      },
    ],
  },
  vodacom: {
    subjectInnovation: 83,
    subjectResilience: 85,
    subjectNote: 'Safaricom/M-Pesa super-app scale, Vodafone Egypt consolidation, and 5G leadership.',
    competitors: [
      {
        id: 'comp-mtn-peer',
        name: 'MTN Group',
        shortName: 'MTN Group',
        ticker: 'MTN.JO',
        linkedCorporationId: 'mtn-group',
        marketSharePct: 33.4,
        innovationScore: 80,
        resilienceScore: 74,
        annualRevenueUsdB: 11.9,
        competitiveNote: 'Pan-African rival operating MoMo fintech across 19 markets.',
      },
      {
        id: 'comp-telkom-vod',
        name: 'Telkom SA',
        shortName: 'Telkom SA',
        ticker: 'TKG.JO',
        marketSharePct: 15.6,
        innovationScore: 68,
        resilienceScore: 65,
        annualRevenueUsdB: 2.4,
        competitiveNote: 'Fixed-fibre Openserve infrastructure and data-heavy mobile plans.',
      },
      {
        id: 'comp-cellc',
        name: 'Cell C (Blue Label)',
        shortName: 'Cell C',
        ticker: 'BLU.JO',
        marketSharePct: 6.1,
        innovationScore: 63,
        resilienceScore: 56,
        annualRevenueUsdB: 0.9,
        competitiveNote: 'Asset-light MVNO & roaming operator focused on prepaid airtime bundles.',
      },
      {
        id: 'comp-rain-vod',
        name: 'rain 5G',
        shortName: 'rain 5G',
        ticker: 'PRIV',
        marketSharePct: 4.2,
        innovationScore: 81,
        resilienceScore: 62,
        annualRevenueUsdB: 0.4,
        competitiveNote: 'Fixed-wireless 5G home broadband challenger.',
      },
    ],
  },
  discovery: {
    subjectInnovation: 93,
    subjectResilience: 84,
    subjectNote: 'Global Vitality behavioral insurance IP exported via Ping An, AIA, and John Hancock.',
    competitors: [
      {
        id: 'comp-bonitas',
        name: 'Bonitas Medical Fund',
        shortName: 'Bonitas',
        ticker: 'SCHEME',
        marketSharePct: 15.4,
        innovationScore: 64,
        resilienceScore: 76,
        annualRevenueUsdB: 1.3,
        competitiveNote: 'Second-largest SA open medical scheme competing on value benefit options.',
      },
      {
        id: 'comp-momentum',
        name: 'Momentum Metropolitan',
        shortName: 'Momentum',
        ticker: 'MTM.JO',
        marketSharePct: 11.8,
        innovationScore: 72,
        resilienceScore: 78,
        annualRevenueUsdB: 4.1,
        competitiveNote: 'Integrated life, health administration, and Multiply wellness rival.',
      },
      {
        id: 'comp-sanlam',
        name: 'Sanlam Group (Health & Life)',
        shortName: 'Sanlam',
        ticker: 'SLM.JO',
        marketSharePct: 14.2,
        innovationScore: 77,
        resilienceScore: 89,
        annualRevenueUsdB: 8.6,
        competitiveNote: 'Africa’s largest non-bank financial services group with Allianz Africa JV.',
      },
      {
        id: 'comp-oldmutual',
        name: 'Old Mutual (OM Bank)',
        shortName: 'Old Mutual',
        ticker: 'OMU.JO',
        marketSharePct: 10.6,
        innovationScore: 73,
        resilienceScore: 80,
        annualRevenueUsdB: 5.4,
        competitiveNote: 'Mass-market insurer launching digital OM Bank to expand cross-sell.',
      },
    ],
  },
  bidvest: {
    subjectInnovation: 74,
    subjectResilience: 86,
    subjectNote: 'Essential bulk port terminals, global hygiene services, and Adcock Ingram pharma.',
    competitors: [
      {
        id: 'comp-imperial',
        name: 'DP World (Imperial Logistics)',
        shortName: 'DP World SA',
        ticker: 'DPW',
        marketSharePct: 21.4,
        innovationScore: 82,
        resilienceScore: 84,
        annualRevenueUsdB: 18.2,
        competitiveNote: 'Global port & sub-Saharan freight logistics competitor after Imperial buyout.',
      },
      {
        id: 'comp-grindrod',
        name: 'Grindrod Limited',
        shortName: 'Grindrod',
        ticker: 'GND.JO',
        marketSharePct: 14.8,
        innovationScore: 69,
        resilienceScore: 75,
        annualRevenueUsdB: 0.5,
        competitiveNote: 'Maputo & Richards Bay dry-bulk port terminal and rail logistics peer.',
      },
      {
        id: 'comp-supergroup',
        name: 'Super Group',
        shortName: 'Super Group',
        ticker: 'SPG.JO',
        marketSharePct: 12.6,
        innovationScore: 71,
        resilienceScore: 74,
        annualRevenueUsdB: 3.4,
        competitiveNote: 'Supply-chain, fleet management, and UK/EU dealership peer.',
      },
      {
        id: 'comp-aspen',
        name: 'Aspen Pharmacare (Pharma Peer)',
        shortName: 'Aspen Pharma',
        ticker: 'APN.JO',
        marketSharePct: 10.2,
        innovationScore: 81,
        resilienceScore: 80,
        annualRevenueUsdB: 2.4,
        competitiveNote: 'Sterile & regional pharmaceuticals peer competing with Adcock Ingram.',
      },
    ],
  },
  softbank: {
    subjectInnovation: 91,
    subjectResilience: 74,
    subjectNote: 'Arm Holdings AI silicon architecture dominance and $150B+ global late-stage AI capital deployment.',
    competitors: [
      {
        id: 'comp-naspers-sb',
        name: 'Naspers / Prosus',
        shortName: 'Naspers',
        ticker: 'NPN.JO',
        linkedCorporationId: 'naspers',
        marketSharePct: 16.4,
        innovationScore: 84,
        resilienceScore: 81,
        annualRevenueUsdB: 6.4,
        competitiveNote: 'Global internet holding peer anchored by Tencent equity and AI commerce ecosystems.',
      },
      {
        id: 'comp-berkshire-sb',
        name: 'Berkshire Hathaway',
        shortName: 'Berkshire',
        ticker: 'BRK.B',
        linkedCorporationId: 'berkshire',
        marketSharePct: 24.8,
        innovationScore: 66,
        resilienceScore: 96,
        annualRevenueUsdB: 364.5,
        competitiveNote: 'Permanent-capital conglomerate benchmark holding Apple & treasury liquidity reserves.',
      },
      {
        id: 'comp-tencent-inv',
        name: 'Tencent Investment Group',
        shortName: 'Tencent Inv.',
        ticker: '0700.HK',
        marketSharePct: 22.6,
        innovationScore: 87,
        resilienceScore: 82,
        annualRevenueUsdB: 89.2,
        competitiveNote: 'Major Asian strategic AI, cloud, and gaming venture investor competing across APAC.',
      },
      {
        id: 'comp-sequoia-sb',
        name: 'Sequoia Capital Global',
        shortName: 'Sequoia',
        ticker: 'PRIV',
        marketSharePct: 14.5,
        innovationScore: 92,
        resilienceScore: 79,
        annualRevenueUsdB: 8.5,
        competitiveNote: 'Tier-1 Silicon Valley AI and frontier software venture capital rival.',
      },
      {
        id: 'comp-nvidia-eco',
        name: 'NVIDIA Inception & NVentures',
        shortName: 'NVentures',
        ticker: 'NVDA',
        marketSharePct: 19.2,
        innovationScore: 97,
        resilienceScore: 91,
        annualRevenueUsdB: 113.0,
        competitiveNote: 'Strategic AI compute ecosystem investor competing alongside Arm & Stargate deals.',
      },
    ],
  },
  brookfield: {
    subjectInnovation: 83,
    subjectResilience: 90,
    subjectNote: '$1T+ real assets & AI transition infrastructure scale combined with permanent wealth reinsurance float.',
    competitors: [
      {
        id: 'comp-blackstone',
        name: 'Blackstone Inc.',
        shortName: 'Blackstone',
        ticker: 'BX',
        marketSharePct: 23.6,
        innovationScore: 86,
        resilienceScore: 92,
        annualRevenueUsdB: 13.2,
        competitiveNote: 'Largest global alternative asset manager ($1.1T AUM) leading private credit & data centers.',
      },
      {
        id: 'comp-kkr',
        name: 'KKR & Co. Inc.',
        shortName: 'KKR',
        ticker: 'KKR',
        marketSharePct: 15.8,
        innovationScore: 84,
        resilienceScore: 88,
        annualRevenueUsdB: 14.8,
        competitiveNote: 'Global private equity and Global Atlantic insurance-float capital allocator.',
      },
      {
        id: 'comp-apollo',
        name: 'Apollo Global Management',
        shortName: 'Apollo',
        ticker: 'APO',
        marketSharePct: 14.4,
        innovationScore: 81,
        resilienceScore: 87,
        annualRevenueUsdB: 28.6,
        competitiveNote: 'Athene annuity balance sheet & private investment-grade credit powerhouse.',
      },
      {
        id: 'comp-macquarie',
        name: 'Macquarie Group',
        shortName: 'Macquarie',
        ticker: 'MQG.AX',
        marketSharePct: 11.2,
        innovationScore: 80,
        resilienceScore: 85,
        annualRevenueUsdB: 11.1,
        competitiveNote: 'Global infrastructure asset manager and green energy transition financier.',
      },
      {
        id: 'comp-berkshire-bn',
        name: 'Berkshire Hathaway (Infra Peer)',
        shortName: 'Berkshire',
        ticker: 'BRK.B',
        linkedCorporationId: 'berkshire',
        marketSharePct: 17.5,
        innovationScore: 66,
        resilienceScore: 96,
        annualRevenueUsdB: 364.5,
        competitiveNote: 'Regulated utility, freight rail, and insurance float peer.',
      },
    ],
  },
  sony: {
    subjectInnovation: 89,
    subjectResilience: 86,
    subjectNote: 'Unique synergy across #1 CMOS image sensors, PlayStation 5 console ecosystem, and global Music/Anime IP.',
    competitors: [
      {
        id: 'comp-nintendo',
        name: 'Nintendo Co., Ltd.',
        shortName: 'Nintendo',
        ticker: '7974.T',
        marketSharePct: 24.5,
        innovationScore: 87,
        resilienceScore: 92,
        annualRevenueUsdB: 11.4,
        competitiveNote: 'First-party family gaming IP benchmark with debt-free balance sheet.',
      },
      {
        id: 'comp-microsoft-gns',
        name: 'Microsoft Gaming (Xbox / Activision)',
        shortName: 'Xbox / MSFT',
        ticker: 'MSFT',
        marketSharePct: 28.2,
        innovationScore: 90,
        resilienceScore: 95,
        annualRevenueUsdB: 21.5,
        competitiveNote: 'Game Pass cloud gaming & Activision Blizzard multiplatform rival.',
      },
      {
        id: 'comp-samsung-cis',
        name: 'Samsung Electronics (System LSI)',
        shortName: 'Samsung LSI',
        ticker: '005930.KS',
        linkedCorporationId: 'samsung',
        marketSharePct: 19.6,
        innovationScore: 88,
        resilienceScore: 84,
        annualRevenueUsdB: 205.0,
        competitiveNote: 'Primary rival in high-resolution mobile & automotive CMOS image sensors.',
      },
      {
        id: 'comp-umg',
        name: 'Universal Music Group',
        shortName: 'UMG',
        ticker: 'UMG.AS',
        marketSharePct: 31.8,
        innovationScore: 79,
        resilienceScore: 85,
        annualRevenueUsdB: 12.6,
        competitiveNote: 'Leading global recorded music catalog rival to Sony Music Group.',
      },
      {
        id: 'comp-disney-sny',
        name: 'The Walt Disney Company',
        shortName: 'Disney',
        ticker: 'DIS',
        marketSharePct: 22.0,
        innovationScore: 78,
        resilienceScore: 80,
        annualRevenueUsdB: 91.4,
        competitiveNote: 'Global film studio and streaming IP peer competing with Sony Pictures.',
      },
    ],
  },
  openai: {
    subjectInnovation: 96,
    subjectResilience: 74,
    subjectNote: 'Commanding consumer & enterprise ChatGPT share (400M+ WAU) and frontier reasoning pace balanced by intense hyperscale compute capex.',
    competitors: [
      {
        id: 'comp-google-deepmind',
        name: 'Alphabet / Google DeepMind (Gemini)',
        shortName: 'Google Gemini',
        ticker: 'GOOGL',
        linkedCorporationId: 'alphabet',
        marketSharePct: 18.2,
        innovationScore: 93,
        resilienceScore: 94,
        annualRevenueUsdB: 350.0,
        competitiveNote: 'Full-stack TPU silicon, Search AI Overviews, Android, and Workspace distribution.',
      },
      {
        id: 'comp-anthropic',
        name: 'Anthropic PBC (Claude)',
        shortName: 'Anthropic',
        ticker: 'PRIVATE',
        marketSharePct: 11.4,
        innovationScore: 92,
        resilienceScore: 76,
        annualRevenueUsdB: 2.8,
        competitiveNote: 'Primary enterprise coding and constitutional-AI safety rival backed by Amazon & Google.',
      },
      {
        id: 'comp-meta-ai',
        name: 'Meta Platforms (Llama Open Weights)',
        shortName: 'Meta AI',
        ticker: 'META',
        marketSharePct: 9.6,
        innovationScore: 88,
        resilienceScore: 91,
        annualRevenueUsdB: 164.5,
        competitiveNote: 'Open-weight Llama ecosystem distributed across WhatsApp, Instagram, and Ray-Ban AI.',
      },
      {
        id: 'comp-xai',
        name: 'xAI Corp. (Grok)',
        shortName: 'xAI',
        ticker: 'PRIVATE',
        marketSharePct: 4.8,
        innovationScore: 85,
        resilienceScore: 66,
        annualRevenueUsdB: 1.2,
        competitiveNote: 'Rapidly scaling Colossus GPU cluster and real-time X social data distribution.',
      },
      {
        id: 'comp-mistral',
        name: 'Mistral AI SAS',
        shortName: 'Mistral AI',
        ticker: 'PRIVATE',
        marketSharePct: 3.1,
        innovationScore: 84,
        resilienceScore: 70,
        annualRevenueUsdB: 0.4,
        competitiveNote: 'European sovereign frontier model challenger prioritizing efficient open-weight deployments.',
      },
    ],
  },
};

function classifyQuadrant(
  marketSharePct: number,
  yValue: number,
  xThreshold: number,
  yThreshold: number
): StrategicQuadrantName {
  if (marketSharePct >= xThreshold && yValue >= yThreshold) return 'Category Leaders';
  if (marketSharePct < xThreshold && yValue >= yThreshold) return 'High-Growth Disruptors';
  if (marketSharePct >= xThreshold && yValue < yThreshold) return 'Incumbent Scale';
  return 'Niche Challengers';
}

export function buildMarketLandscape(
  corporation: Corporation,
  axisMetric: MarketLandscapeAxisMetric = 'innovation'
): MarketLandscapeAnalysis {
  const config = LANDSCAPE_BY_CORP[corporation.id];

  const subjectInnovation = config?.subjectInnovation ?? 76;
  const subjectResilience =
    config?.subjectResilience ??
    Math.round(Math.min(95, Math.max(55, (corporation.publicMarketData?.operatingMarginPct ?? 18) * 1.4 + 55)));

  const subjectRevenueCents = parseMoneyToUsdCents(corporation.annualRevenue);
  const subjectShare = corporation.marketSharePct;

  const maxCents = (a: bigint, b: bigint) => (a > b ? a : b);

  const rawCompetitors: Array<Omit<CompetitorSeed, 'annualRevenueUsdB'> & { annualRevenueCents: bigint }> =
    config?.competitors.map((c) => ({
      ...c,
      annualRevenueCents: parseScaledDecimalToCents(c.annualRevenueUsdB, CENTS_PER_BILLION),
    })) ?? [
      {
        id: 'comp-fallback-1',
        name: 'Primary Global Benchmark',
        shortName: 'Peer Leader',
        ticker: 'PEER1',
        marketSharePct: Math.min(85, Math.round(subjectShare * 0.85 * 10) / 10),
        innovationScore: 78,
        resilienceScore: 80,
        annualRevenueCents: maxCents(
          5n * CENTS_PER_BILLION,
          scaleCentsByRatio(subjectRevenueCents, 0.9)
        ),
        competitiveNote: 'Leading sector benchmark competing on scale and distribution.',
      },
      {
        id: 'comp-fallback-2',
        name: 'Digital Challenger',
        shortName: 'Challenger',
        ticker: 'CHAL',
        marketSharePct: Math.max(2, Math.round(subjectShare * 0.45 * 10) / 10),
        innovationScore: 85,
        resilienceScore: 68,
        annualRevenueCents: maxCents(
          2n * CENTS_PER_BILLION,
          scaleCentsByRatio(subjectRevenueCents, 0.35)
        ),
        competitiveNote: 'High-velocity digital entrant investing heavily in automation.',
      },
      {
        id: 'comp-fallback-3',
        name: 'Regional Incumbent Peer',
        shortName: 'Regional Peer',
        ticker: 'REGP',
        marketSharePct: Math.max(4, Math.round(subjectShare * 0.65 * 10) / 10),
        innovationScore: 70,
        resilienceScore: 83,
        annualRevenueCents: maxCents(
          4n * CENTS_PER_BILLION,
          scaleCentsByRatio(subjectRevenueCents, 0.65)
        ),
        competitiveNote: 'Established incumbent with entrenched regional distribution.',
      },
      {
        id: 'comp-fallback-4',
        name: 'Specialized Niche Operator',
        shortName: 'Niche Peer',
        ticker: 'NICH',
        marketSharePct: Math.max(1.5, Math.round(subjectShare * 0.3 * 10) / 10),
        innovationScore: 74,
        resilienceScore: 72,
        annualRevenueCents: maxCents(
          1n * CENTS_PER_BILLION,
          scaleCentsByRatio(subjectRevenueCents, 0.2)
        ),
        competitiveNote: 'Focused vertical specialist competing on high-margin segments.',
      },
    ];

  const allSeeds: Array<
    Omit<CompetitorSeed, 'annualRevenueUsdB'> & {
      annualRevenueCents: bigint;
      isSubject: boolean;
    }
  > = [
    {
      id: corporation.id,
      name: corporation.name,
      shortName: corporation.shortName,
      ticker: corporation.ticker,
      isSubject: true,
      linkedCorporationId: corporation.id,
      marketSharePct: subjectShare,
      innovationScore: subjectInnovation,
      resilienceScore: subjectResilience,
      annualRevenueCents: subjectRevenueCents,
      competitiveNote: config?.subjectNote ?? corporation.description,
    },
    ...rawCompetitors.map((c) => ({ ...c, isSubject: false })),
  ];

  const shares = allSeeds.map((s) => s.marketSharePct).sort((a, b) => a - b);
  const yValues = allSeeds
    .map((s) => (axisMetric === 'innovation' ? s.innovationScore : s.resilienceScore))
    .sort((a, b) => a - b);

  // Calibrate quadrant crosshairs smoothly around competitive median so all 4 quadrants are meaningful
  const midIdx = Math.floor(shares.length / 2);
  const medianShare = shares[midIdx] ?? 15;
  const maxShare = shares[shares.length - 1] ?? 50;

  // For extreme dominance (e.g., 90.2% Search share), place X threshold cleanly between rival cluster and leader
  const xThresholdPct =
    maxShare > 65 && medianShare < 15
      ? 25
      : Math.round(
          Math.max(4, Math.min(maxShare * 0.72, medianShare * 1.05)) * 10
        ) / 10;

  const yThresholdScore = Math.round(
    Math.max(65, Math.min(84, (yValues.reduce((s, v) => s + v, 0) / yValues.length)))
  );

  const xDomainMaxPct =
    maxShare >= 85
      ? 100
      : Math.min(100, Math.ceil((maxShare * 1.16) / 5) * 5);

  const points: MarketCompetitorPoint[] = allSeeds.map((seed) => {
    const yValue = axisMetric === 'innovation' ? seed.innovationScore : seed.resilienceScore;
    return {
      id: seed.id,
      name: seed.name,
      shortName: seed.shortName,
      ticker: seed.ticker,
      isSubject: seed.isSubject,
      linkedCorporationId: seed.linkedCorporationId,
      marketSharePct: seed.marketSharePct,
      innovationScore: seed.innovationScore,
      resilienceScore: seed.resilienceScore,
      yValue,
      annualRevenueCents: seed.annualRevenueCents,
      quadrant: classifyQuadrant(seed.marketSharePct, yValue, xThresholdPct, yThresholdScore),
      competitiveNote: seed.competitiveNote,
    };
  });

  const subjectPoint = points.find((p) => p.isSubject) ?? points[0];
  const competitorsOnly = points.filter((p) => !p.isSubject);
  const nearestRival = [...competitorsOnly].sort(
    (a, b) =>
      Math.abs(a.marketSharePct - subjectPoint.marketSharePct) -
        Math.abs(b.marketSharePct - subjectPoint.marketSharePct) ||
      b.marketSharePct - a.marketSharePct
  )[0];

  const shareGapPct = Math.round((subjectPoint.marketSharePct - nearestRival.marketSharePct) * 10) / 10;

  const sortedByShare = [...points].sort((a, b) => b.marketSharePct - a.marketSharePct);
  const sortedByY = [...points].sort((a, b) => b.yValue - a.yValue);

  const subjectShareRank = sortedByShare.findIndex((p) => p.id === subjectPoint.id) + 1;
  const subjectYRank = sortedByY.findIndex((p) => p.id === subjectPoint.id) + 1;

  const quadrantCounts: Record<StrategicQuadrantName, number> = {
    'Category Leaders': 0,
    'High-Growth Disruptors': 0,
    'Incumbent Scale': 0,
    'Niche Challengers': 0,
  };
  for (const pt of points) {
    quadrantCounts[pt.quadrant] += 1;
  }

  const gapText =
    shareGapPct >= 0
      ? `leads nearest rival ${nearestRival.shortName} by +${shareGapPct.toFixed(1)} pts`
      : `trails ${nearestRival.shortName} by ${Math.abs(shareGapPct).toFixed(1)} pts`;

  const strategicTakeaway = `${corporation.shortName} sits in ${subjectPoint.quadrant} (#${subjectShareRank} in ${corporation.marketShareSegment} share, #${subjectYRank} on ${
    axisMetric === 'innovation' ? 'Innovation' : 'Resilience'
  }) and ${gapText}.`;

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    segmentLabel: corporation.marketShareSegment,
    axisMetric,
    xThresholdPct,
    yThresholdScore,
    xDomainMaxPct,
    points,
    subjectPoint,
    nearestRival,
    shareGapPct,
    subjectShareRank,
    subjectYRank,
    quadrantCounts,
    strategicTakeaway,
  };
}
