import type { CorporateEntity, Corporation } from '../types/corporate';
import { analyzeOwnershipPath } from './graphQueries';

export type InstitutionalFundTier =
  | 'mega-asset-manager'
  | 'holding-conglomerate'
  | 'sovereign-pension'
  | 'active-manager';

export interface InstitutionalFundStake {
  id: string;
  fundKey: string;
  fundName: string;
  shortName: string;
  tier: InstitutionalFundTier;
  tierLabel: string;
  /** True for flagship global investment managers highlighted prominently (BlackRock, Vanguard, Berkshire Hathaway, State Street) */
  isFlagshipFund: boolean;
  ownershipPct: number;
  votingPct?: number;
  estimatedValueLabel: string;
  filingSource: string;
  stewardshipNote: string;
  /** Optional matching node ID inside the active corporation graph */
  linkedEntityId?: string;
  /** True when derived live from an edge in the active graph */
  fromLiveGraph?: boolean;
}

export interface EtfConstituentInclusion {
  ticker: string;
  fundName: string;
  issuer: 'Vanguard' | 'BlackRock (iShares)' | 'State Street (SPDR)' | 'Invesco' | 'Satrix' | 'Fidelity';
  indexTracked: string;
  weightPct: number;
  fundAum: string;
  rankLabel?: string;
  category: 'Core Broad Market' | 'Sector & Thematic' | 'Regional & International';
}

export interface CorporationInstitutionalProfile {
  corporationId: string;
  isPubliclyListed: boolean;
  totalInstitutionalOwnershipPct: number;
  freeFloatLabel: string;
  fundStakes: InstitutionalFundStake[];
  etfConstituents: EtfConstituentInclusion[];
  privateMarketNote?: string;
  /** Set when viewing a subsidiary/JV to show look-through institutional exposure via parent */
  lookThroughContext?: {
    entityName: string;
    effectiveParentStakePct: number;
    parentName: string;
  };
}

export interface GraphInstitutionalNodeMatch {
  entityId: string;
  fundKey: string;
  shortLabel: string;
  isFlagshipFund: boolean;
  tier: InstitutionalFundTier;
  ownershipPct?: number;
  accentHex: string;
  surfaceHex: string;
  borderHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
}

interface StaticInstitutionalRecord {
  totalInstitutionalOwnershipPct: number;
  freeFloatLabel: string;
  fundStakes: InstitutionalFundStake[];
  etfConstituents: EtfConstituentInclusion[];
  privateMarketNote?: string;
}

const FLAGSHIP_FUND_PATTERNS: Array<{
  fundKey: string;
  shortLabel: string;
  tier: InstitutionalFundTier;
  isFlagshipFund: boolean;
  pattern: RegExp;
}> = [
  {
    fundKey: 'blackrock',
    shortLabel: 'BlackRock',
    tier: 'mega-asset-manager',
    isFlagshipFund: true,
    pattern: /blackrock|ishares/i,
  },
  {
    fundKey: 'vanguard',
    shortLabel: 'Vanguard',
    tier: 'mega-asset-manager',
    isFlagshipFund: true,
    pattern: /vanguard/i,
  },
  {
    fundKey: 'berkshire',
    shortLabel: 'Berkshire Hathaway',
    tier: 'holding-conglomerate',
    isFlagshipFund: true,
    pattern: /berkshire\s+hathaway/i,
  },
  {
    fundKey: 'state-street',
    shortLabel: 'State Street',
    tier: 'mega-asset-manager',
    isFlagshipFund: true,
    pattern: /state\s+street|spdr/i,
  },
  {
    fundKey: 'fidelity',
    shortLabel: 'Fidelity (FMR)',
    tier: 'active-manager',
    isFlagshipFund: false,
    pattern: /fidelity|fmr\s+llc/i,
  },
  {
    fundKey: 'nbim',
    shortLabel: 'Norges Bank',
    tier: 'sovereign-pension',
    isFlagshipFund: false,
    pattern: /norges\s+bank|nbim/i,
  },
  {
    fundKey: 'pic',
    shortLabel: 'PIC South Africa',
    tier: 'sovereign-pension',
    isFlagshipFund: false,
    pattern: /public\s+investment\s+corp|pic\s+south\s+africa/i,
  },
  {
    fundKey: 'exor',
    shortLabel: 'Exor N.V.',
    tier: 'holding-conglomerate',
    isFlagshipFund: false,
    pattern: /\bexor\b/i,
  },
  {
    fundKey: 'capital-group',
    shortLabel: 'Capital Group',
    tier: 'active-manager',
    isFlagshipFund: false,
    pattern: /capital\s+(group|research)/i,
  },
  {
    fundKey: 'softbank-vision',
    shortLabel: 'SoftBank Vision',
    tier: 'holding-conglomerate',
    isFlagshipFund: false,
    pattern: /vision\s+fund/i,
  },
  {
    fundKey: 'sovereign-generic',
    shortLabel: 'Inst. Fund',
    tier: 'sovereign-pension',
    isFlagshipFund: false,
    pattern: /sovereign\s+wealth|pension\s+fund|asset\s+manag|institutional\s+investor|investment\s+fund|holding\s+co|capital\s+partners|thrive\s+capital/i,
  },
];

const TIER_STYLES: Record<
  InstitutionalFundTier,
  { accentHex: string; surfaceHex: string; borderHex: string; badgeBgHex: string; badgeTextHex: string }
> = {
  'mega-asset-manager': {
    accentHex: '#047857',
    surfaceHex: '#ECFDF5',
    borderHex: '#10B981',
    badgeBgHex: '#065F46',
    badgeTextHex: '#FFFFFF',
  },
  'holding-conglomerate': {
    accentHex: '#1D4ED8',
    surfaceHex: '#EFF6FF',
    borderHex: '#3B82F6',
    badgeBgHex: '#1E40AF',
    badgeTextHex: '#FFFFFF',
  },
  'sovereign-pension': {
    accentHex: '#6D28D9',
    surfaceHex: '#F5F3FF',
    borderHex: '#8B5CF6',
    badgeBgHex: '#5B21B6',
    badgeTextHex: '#FFFFFF',
  },
  'active-manager': {
    accentHex: '#0F766E',
    surfaceHex: '#F0FDFA',
    borderHex: '#14B8A6',
    badgeBgHex: '#115E59',
    badgeTextHex: '#FFFFFF',
  },
};

export const CORPORATION_INSTITUTIONAL_DATA: Record<string, StaticInstitutionalRecord> = {
  alphabet: {
    totalInstitutionalOwnershipPct: 68.4,
    freeFloatLabel: '87.4% Public Float (Class A/C)',
    fundStakes: [
      {
        id: 'alph-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 8.6,
        votingPct: 3.9,
        estimatedValueLabel: '$188.3B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Largest institutional shareholder across VOO, VTI, and Total Stock Market funds.',
        linkedEntityId: 'alph-vanguard',
      },
      {
        id: 'alph-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 7.1,
        votingPct: 3.3,
        estimatedValueLabel: '$155.5B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Top-2 institutional owner anchored by iShares Core S&P 500 (IVV) and active mandates.',
        linkedEntityId: 'alph-blackrock',
      },
      {
        id: 'alph-inst-fidelity',
        fundKey: 'fidelity',
        fundName: 'Fidelity Management & Research (FMR)',
        shortName: 'Fidelity',
        tier: 'active-manager',
        tierLabel: 'Active & Index Manager',
        isFlagshipFund: false,
        ownershipPct: 4.1,
        votingPct: 1.9,
        estimatedValueLabel: '$89.8B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Major active growth allocation via Contrafund and Magellan sleeves.',
      },
      {
        id: 'alph-inst-statestreet',
        fundKey: 'state-street',
        fundName: 'State Street Global Advisors (SSGA)',
        shortName: 'State Street',
        tier: 'mega-asset-manager',
        tierLabel: 'ETF & Index Manager',
        isFlagshipFund: true,
        ownershipPct: 3.8,
        votingPct: 1.8,
        estimatedValueLabel: '$83.2B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Core SPDR S&P 500 (SPY) and Communication Services (XLC) index custodian.',
      },
      {
        id: 'alph-inst-nbim',
        fundKey: 'nbim',
        fundName: 'Norges Bank Investment Management',
        shortName: 'Norges Bank (NBIM)',
        tier: 'sovereign-pension',
        tierLabel: 'Sovereign Wealth Fund',
        isFlagshipFund: false,
        ownershipPct: 1.2,
        votingPct: 0.6,
        estimatedValueLabel: '$26.3B',
        filingSource: 'NBIM Annual Holdings',
        stewardshipNote: 'Pre-discloses proxy governance votes on dual-class share structure and AI safety.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'XLC',
        fundName: 'Communication Services Select Sector SPDR',
        issuer: 'State Street (SPDR)',
        indexTracked: 'S&P Communication Services Select',
        weightPct: 21.8,
        fundAum: '$20.4B',
        rankLabel: '#1-2 Holding (GOOGL+GOOG)',
        category: 'Sector & Thematic',
      },
      {
        ticker: 'QQQ',
        fundName: 'Invesco QQQ Trust',
        issuer: 'Invesco',
        indexTracked: 'Nasdaq-100 Index',
        weightPct: 5.4,
        fundAum: '$312B',
        rankLabel: 'Top 5 Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'VOO',
        fundName: 'Vanguard S&P 500 ETF',
        issuer: 'Vanguard',
        indexTracked: 'S&P 500 Index',
        weightPct: 3.9,
        fundAum: '$598B',
        rankLabel: 'Top 5 Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'SPY',
        fundName: 'SPDR S&P 500 ETF Trust',
        issuer: 'State Street (SPDR)',
        indexTracked: 'S&P 500 Index',
        weightPct: 3.9,
        fundAum: '$635B',
        rankLabel: 'Top 5 Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'IVV',
        fundName: 'iShares Core S&P 500 ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'S&P 500 Index',
        weightPct: 3.9,
        fundAum: '$574B',
        rankLabel: 'Top 5 Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'VTI',
        fundName: 'Vanguard Total Stock Market ETF',
        issuer: 'Vanguard',
        indexTracked: 'CRSP US Total Market Index',
        weightPct: 3.3,
        fundAum: '$461B',
        rankLabel: 'Top 5 Constituent',
        category: 'Core Broad Market',
      },
    ],
  },

  berkshire: {
    totalInstitutionalOwnershipPct: 64.2,
    freeFloatLabel: '84.1% Public Float (Class B Dominant)',
    fundStakes: [
      {
        id: 'brk-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 9.1,
        votingPct: 4.8,
        estimatedValueLabel: '$89.4B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Largest external institutional owner across Vanguard S&P 500 (VOO) and Total Market (VTI).',
        linkedEntityId: 'brk-vanguard',
      },
      {
        id: 'brk-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 6.8,
        votingPct: 3.6,
        estimatedValueLabel: '$66.8B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Second-largest institutional holder through iShares Core S&P 500 (IVV) and institutional funds.',
      },
      {
        id: 'brk-inst-statestreet',
        fundKey: 'state-street',
        fundName: 'State Street Global Advisors (SSGA)',
        shortName: 'State Street',
        tier: 'mega-asset-manager',
        tierLabel: 'ETF & Index Manager',
        isFlagshipFund: true,
        ownershipPct: 4.4,
        votingPct: 2.3,
        estimatedValueLabel: '$43.2B',
        filingSource: 'SEC Form 13F-HR',
        stewardshipNote: 'Anchor holder via SPY and Financial Select Sector SPDR (XLF) where BRK.B is #1.',
      },
      {
        id: 'brk-inst-berkshire-treasury',
        fundKey: 'berkshire',
        fundName: 'Berkshire Hathaway Capital Portfolio & Buffett Trust',
        shortName: 'Berkshire Hathaway',
        tier: 'holding-conglomerate',
        tierLabel: 'Controlling Permanent Capital',
        isFlagshipFund: true,
        ownershipPct: 14.5,
        votingPct: 30.8,
        estimatedValueLabel: '$142.4B',
        filingSource: 'SEC DEF 14A Proxy',
        stewardshipNote: 'Super-voting Class A anchor governing Berkshire’s $300B+ public equity portfolio and insurance float.',
        linkedEntityId: 'brk-buffett',
      },
    ],
    etfConstituents: [
      {
        ticker: 'XLF',
        fundName: 'Financial Select Sector SPDR Fund',
        issuer: 'State Street (SPDR)',
        indexTracked: 'S&P Financial Select Sector',
        weightPct: 13.4,
        fundAum: '$51.2B',
        rankLabel: '#1 Top Constituent',
        category: 'Sector & Thematic',
      },
      {
        ticker: 'VTV',
        fundName: 'Vanguard Value ETF',
        issuer: 'Vanguard',
        indexTracked: 'CRSP US Large Cap Value',
        weightPct: 3.4,
        fundAum: '$132B',
        rankLabel: '#1 Top Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'VOO',
        fundName: 'Vanguard S&P 500 ETF',
        issuer: 'Vanguard',
        indexTracked: 'S&P 500 Index',
        weightPct: 1.7,
        fundAum: '$598B',
        rankLabel: 'Top 10 Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'SPY',
        fundName: 'SPDR S&P 500 ETF Trust',
        issuer: 'State Street (SPDR)',
        indexTracked: 'S&P 500 Index',
        weightPct: 1.7,
        fundAum: '$635B',
        rankLabel: 'Top 10 Constituent',
        category: 'Core Broad Market',
      },
      {
        ticker: 'IVV',
        fundName: 'iShares Core S&P 500 ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'S&P 500 Index',
        weightPct: 1.7,
        fundAum: '$574B',
        rankLabel: 'Top 10 Constituent',
        category: 'Core Broad Market',
      },
    ],
  },

  lvmh: {
    totalInstitutionalOwnershipPct: 37.8,
    freeFloatLabel: '51.4% Public Float (Arnault Family 48.6%)',
    fundStakes: [
      {
        id: 'lvmh-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 3.8,
        votingPct: 2.6,
        estimatedValueLabel: '€13.1B',
        filingSource: 'AMF France Threshold Filing',
        stewardshipNote: 'Largest international asset manager in LVMH free float across iShares Europe & MSCI EAFE funds.',
        linkedEntityId: 'lvmh-blackrock',
      },
      {
        id: 'lvmh-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 2.3,
        votingPct: 1.6,
        estimatedValueLabel: '€7.9B',
        filingSource: 'Euronext / Fund Filings',
        stewardshipNote: 'Core international index position via VXUS and Vanguard FTSE Europe (VGK).',
      },
      {
        id: 'lvmh-inst-capital',
        fundKey: 'capital-group',
        fundName: 'Capital Research & Management (Capital Group)',
        shortName: 'Capital Group',
        tier: 'active-manager',
        tierLabel: 'Active Global Manager',
        isFlagshipFund: false,
        ownershipPct: 2.1,
        votingPct: 1.5,
        estimatedValueLabel: '€7.2B',
        filingSource: 'Institutional Disclosure',
        stewardshipNote: 'Long-horizon active European luxury consumer mandate.',
      },
      {
        id: 'lvmh-inst-nbim',
        fundKey: 'nbim',
        fundName: 'Norges Bank Investment Management',
        shortName: 'Norges Bank (NBIM)',
        tier: 'sovereign-pension',
        tierLabel: 'Sovereign Wealth Fund',
        isFlagshipFund: false,
        ownershipPct: 1.1,
        votingPct: 0.8,
        estimatedValueLabel: '€3.8B',
        filingSource: 'NBIM Annual Holdings',
        stewardshipNote: 'Long-term sovereign investor engaged on supply-chain traceability and board independence.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'EWQ',
        fundName: 'iShares MSCI France ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI France Index',
        weightPct: 10.6,
        fundAum: '$640M',
        rankLabel: '#1 Top Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'FEZ',
        fundName: 'SPDR EURO STOXX 50 ETF',
        issuer: 'State Street (SPDR)',
        indexTracked: 'EURO STOXX 50 Index',
        weightPct: 5.8,
        fundAum: '$3.7B',
        rankLabel: 'Top 3 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'EZU',
        fundName: 'iShares MSCI Eurozone ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI EMU Index',
        weightPct: 3.6,
        fundAum: '$8.4B',
        rankLabel: 'Top 3 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'VGK',
        fundName: 'Vanguard FTSE Europe ETF',
        issuer: 'Vanguard',
        indexTracked: 'FTSE Developed Europe All Cap',
        weightPct: 1.7,
        fundAum: '$20.8B',
        rankLabel: 'Top 10 Constituent',
        category: 'Regional & International',
      },
    ],
  },

  stellantis: {
    totalInstitutionalOwnershipPct: 49.6,
    freeFloatLabel: '72.1% Free Float (Exor 14.4%, Peugeot 7.1%)',
    fundStakes: [
      {
        id: 'stla-inst-exor',
        fundKey: 'exor',
        fundName: 'Exor N.V. (Agnelli Family Holding)',
        shortName: 'Exor N.V.',
        tier: 'holding-conglomerate',
        tierLabel: 'Anchor Investment Holding',
        isFlagshipFund: false,
        ownershipPct: 14.4,
        votingPct: 23.1,
        estimatedValueLabel: '€6.4B',
        filingSource: 'AFM Netherlands / 20-F',
        stewardshipNote: 'Controlling anchor investment vehicle holding the Stellantis chairmanship via loyalty shares.',
        linkedEntityId: 'stla-exor',
      },
      {
        id: 'stla-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 3.1,
        votingPct: 2.4,
        estimatedValueLabel: '€1.4B',
        filingSource: 'SEC Form 13F / AFM',
        stewardshipNote: 'Largest passive institutional holder across VGK and VXUS global equity funds.',
      },
      {
        id: 'stla-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 2.9,
        votingPct: 2.2,
        estimatedValueLabel: '€1.3B',
        filingSource: 'SEC Form 13F / AFM',
        stewardshipNote: 'Anchor international institutional stake across iShares Eurozone (EZU) and EAFE mandates.',
      },
      {
        id: 'stla-inst-nbim',
        fundKey: 'nbim',
        fundName: 'Norges Bank Investment Management',
        shortName: 'Norges Bank (NBIM)',
        tier: 'sovereign-pension',
        tierLabel: 'Sovereign Wealth Fund',
        isFlagshipFund: false,
        ownershipPct: 1.4,
        votingPct: 1.1,
        estimatedValueLabel: '€620M',
        filingSource: 'NBIM Annual Holdings',
        stewardshipNote: 'Active proxy engagement on EV transition capital discipline and executive pay.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'EWI',
        fundName: 'iShares MSCI Italy ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI Italy 25/50 Index',
        weightPct: 6.2,
        fundAum: '$490M',
        rankLabel: 'Top 5 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'FEZ',
        fundName: 'SPDR EURO STOXX 50 ETF',
        issuer: 'State Street (SPDR)',
        indexTracked: 'EURO STOXX 50 Index',
        weightPct: 1.1,
        fundAum: '$3.7B',
        rankLabel: 'Core Auto Member',
        category: 'Regional & International',
      },
      {
        ticker: 'EZU',
        fundName: 'iShares MSCI Eurozone ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI EMU Index',
        weightPct: 0.7,
        fundAum: '$8.4B',
        rankLabel: 'Eurozone Industrial',
        category: 'Regional & International',
      },
      {
        ticker: 'VGK',
        fundName: 'Vanguard FTSE Europe ETF',
        issuer: 'Vanguard',
        indexTracked: 'FTSE Developed Europe All Cap',
        weightPct: 0.4,
        fundAum: '$20.8B',
        rankLabel: 'Developed Europe',
        category: 'Regional & International',
      },
    ],
  },

  toyota: {
    totalInstitutionalOwnershipPct: 54.8,
    freeFloatLabel: '74.5% Public Float (Cross-Shareholding Unwind)',
    fundStakes: [
      {
        id: 'toy-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 3.2,
        votingPct: 3.2,
        estimatedValueLabel: '$8.9B',
        filingSource: 'TSE / Global Fund Filings',
        stewardshipNote: 'Top foreign passive institutional owner via VXUS and Vanguard FTSE Developed Markets (VEA).',
      },
      {
        id: 'toy-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 2.9,
        votingPct: 2.9,
        estimatedValueLabel: '$8.1B',
        filingSource: 'Japan EDINET 5% Watch / ETF',
        stewardshipNote: 'Leading foreign asset manager through iShares MSCI Japan (EWJ) and EAFE funds.',
      },
      {
        id: 'toy-inst-statestreet',
        fundKey: 'state-street',
        fundName: 'State Street Global Advisors',
        shortName: 'State Street',
        tier: 'mega-asset-manager',
        tierLabel: 'ETF & Index Manager',
        isFlagshipFund: true,
        ownershipPct: 1.6,
        votingPct: 1.6,
        estimatedValueLabel: '$4.5B',
        filingSource: 'Global Institutional Registry',
        stewardshipNote: 'International developed equity custodian supporting TSE corporate governance reforms.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'EWJ',
        fundName: 'iShares MSCI Japan ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI Japan Index',
        weightPct: 5.4,
        fundAum: '$15.9B',
        rankLabel: '#1 Top Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'VEA',
        fundName: 'Vanguard FTSE Developed Markets ETF',
        issuer: 'Vanguard',
        indexTracked: 'FTSE Developed All Cap ex US',
        weightPct: 1.2,
        fundAum: '$142B',
        rankLabel: 'Top 5 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'IEFA',
        fundName: 'iShares Core MSCI EAFE ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI EAFE IMI Index',
        weightPct: 1.3,
        fundAum: '$125B',
        rankLabel: 'Top 5 Constituent',
        category: 'Regional & International',
      },
    ],
  },

  samsung: {
    totalInstitutionalOwnershipPct: 57.3,
    freeFloatLabel: '79.2% Public Float (54% Foreign Institutional)',
    fundStakes: [
      {
        id: 'sam-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 5.0,
        votingPct: 5.0,
        estimatedValueLabel: '$14.8B',
        filingSource: 'KRX / DART 5% Filing',
        stewardshipNote: 'Largest foreign institutional investor in Samsung Electronics common shares.',
        linkedEntityId: 'sam-blackrock',
      },
      {
        id: 'sam-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 3.1,
        votingPct: 3.1,
        estimatedValueLabel: '$9.2B',
        filingSource: 'Vanguard Fund Filings',
        stewardshipNote: 'Core FTSE Developed Asia (VEA) and Total International (VXUS) semiconductor anchor.',
      },
      {
        id: 'sam-inst-nbim',
        fundKey: 'nbim',
        fundName: 'Norges Bank Investment Management',
        shortName: 'Norges Bank (NBIM)',
        tier: 'sovereign-pension',
        tierLabel: 'Sovereign Wealth Fund',
        isFlagshipFund: false,
        ownershipPct: 1.6,
        votingPct: 1.6,
        estimatedValueLabel: '$4.7B',
        filingSource: 'NBIM Annual Holdings',
        stewardshipNote: 'Major sovereign holder focused on capital returns and semiconductor governance.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'EWY',
        fundName: 'iShares MSCI South Korea ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI Korea 25/50 Index',
        weightPct: 21.4,
        fundAum: '$3.8B',
        rankLabel: '#1 Top Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'IEMG',
        fundName: 'iShares Core MSCI Emerging Markets ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI EM IMI Index',
        weightPct: 3.2,
        fundAum: '$82.5B',
        rankLabel: 'Top 3 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'VEA',
        fundName: 'Vanguard FTSE Developed Markets ETF',
        issuer: 'Vanguard',
        indexTracked: 'FTSE Developed All Cap ex US',
        weightPct: 1.0,
        fundAum: '$142B',
        rankLabel: 'Top 10 Constituent',
        category: 'Regional & International',
      },
    ],
  },

  siemens: {
    totalInstitutionalOwnershipPct: 63.4,
    freeFloatLabel: '94.0% Free Float (Siemens Family 6.0%)',
    fundStakes: [
      {
        id: 'sie-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 6.4,
        votingPct: 6.4,
        estimatedValueLabel: '€9.6B',
        filingSource: 'BaFin WpHG Voting Filing',
        stewardshipNote: 'Largest institutional shareholder across iShares DAX, Eurozone, and ESG industrial mandates.',
      },
      {
        id: 'sie-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 3.4,
        votingPct: 3.4,
        estimatedValueLabel: '€5.1B',
        filingSource: 'BaFin / Fund Disclosures',
        stewardshipNote: 'Core passive institutional anchor across European industrial equity indexes.',
        linkedEntityId: 'sie-vanguard',
      },
      {
        id: 'sie-inst-nbim',
        fundKey: 'nbim',
        fundName: 'Norges Bank Investment Management',
        shortName: 'Norges Bank (NBIM)',
        tier: 'sovereign-pension',
        tierLabel: 'Sovereign Wealth Fund',
        isFlagshipFund: false,
        ownershipPct: 2.1,
        votingPct: 2.1,
        estimatedValueLabel: '€3.1B',
        filingSource: 'NBIM Annual Holdings',
        stewardshipNote: 'Top sovereign shareholder engaged on industrial decarbonization and Healthineers governance.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'EWG',
        fundName: 'iShares MSCI Germany ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI Germany Index',
        weightPct: 10.2,
        fundAum: '$1.3B',
        rankLabel: '#2 Top Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'FEZ',
        fundName: 'SPDR EURO STOXX 50 ETF',
        issuer: 'State Street (SPDR)',
        indexTracked: 'EURO STOXX 50 Index',
        weightPct: 4.1,
        fundAum: '$3.7B',
        rankLabel: 'Top 6 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'VGK',
        fundName: 'Vanguard FTSE Europe ETF',
        issuer: 'Vanguard',
        indexTracked: 'FTSE Developed Europe All Cap',
        weightPct: 1.4,
        fundAum: '$20.8B',
        rankLabel: 'Top 15 Constituent',
        category: 'Regional & International',
      },
    ],
  },

  airbus: {
    totalInstitutionalOwnershipPct: 51.2,
    freeFloatLabel: '74.3% Free Float (France/Germany/Spain 25.7%)',
    fundStakes: [
      {
        id: 'air-inst-capital',
        fundKey: 'capital-group',
        fundName: 'Capital Research & Management (Capital Group)',
        shortName: 'Capital Group',
        tier: 'active-manager',
        tierLabel: 'Active Global Manager',
        isFlagshipFund: false,
        ownershipPct: 9.8,
        votingPct: 9.8,
        estimatedValueLabel: '€11.7B',
        filingSource: 'AFM Netherlands Threshold',
        stewardshipNote: 'Largest private institutional shareholder in Airbus SE.',
      },
      {
        id: 'air-inst-blackrock',
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 4.6,
        votingPct: 4.6,
        estimatedValueLabel: '€5.5B',
        filingSource: 'AFM / iShares Holdings',
        stewardshipNote: 'Core institutional aerospace exposure via EZU, EWQ, and global industrial ETFs.',
      },
      {
        id: 'air-inst-vanguard',
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 2.7,
        votingPct: 2.7,
        estimatedValueLabel: '€3.2B',
        filingSource: 'Vanguard Institutional Filings',
        stewardshipNote: 'Passive developed-market aerospace holding via VGK and VEA.',
      },
    ],
    etfConstituents: [
      {
        ticker: 'EWQ',
        fundName: 'iShares MSCI France ETF',
        issuer: 'BlackRock (iShares)',
        indexTracked: 'MSCI France Index',
        weightPct: 5.1,
        fundAum: '$640M',
        rankLabel: 'Top 5 Constituent',
        category: 'Regional & International',
      },
      {
        ticker: 'FEZ',
        fundName: 'SPDR EURO STOXX 50 ETF',
        issuer: 'State Street (SPDR)',
        indexTracked: 'EURO STOXX 50 Index',
        weightPct: 2.6,
        fundAum: '$3.7B',
        rankLabel: 'Core Aerospace',
        category: 'Regional & International',
      },
      {
        ticker: 'VGK',
        fundName: 'Vanguard FTSE Europe ETF',
        issuer: 'Vanguard',
        indexTracked: 'FTSE Developed Europe All Cap',
        weightPct: 0.9,
        fundAum: '$20.8B',
        rankLabel: 'Developed Europe',
        category: 'Regional & International',
      },
    ],
  },

  openai: {
    totalInstitutionalOwnershipPct: 100,
    freeFloatLabel: 'Private Company (No Public Float)',
    fundStakes: [
      {
        id: 'oai-inst-microsoft',
        fundKey: 'microsoft',
        fundName: 'Microsoft Corporation (Strategic Investor)',
        shortName: 'Microsoft',
        tier: 'holding-conglomerate',
        tierLabel: 'Strategic Corporate Anchor',
        isFlagshipFund: false,
        ownershipPct: 49.0,
        estimatedValueLabel: '$76.9B (Implied)',
        filingSource: 'Private Cap-Table Disclosure',
        stewardshipNote: 'Primary strategic capital & Azure compute partner with capped-profit economic interest.',
        linkedEntityId: 'oai-microsoft',
      },
      {
        id: 'oai-inst-softbank',
        fundKey: 'softbank-vision',
        fundName: 'SoftBank Vision Fund & Stargate Capital',
        shortName: 'SoftBank Vision',
        tier: 'holding-conglomerate',
        tierLabel: 'Global Tech Investment Fund',
        isFlagshipFund: false,
        ownershipPct: 8.5,
        estimatedValueLabel: '$13.3B (Implied)',
        filingSource: 'Private Round Filing',
        stewardshipNote: 'Major late-stage institutional lead investor and AI infrastructure co-sponsor.',
      },
      {
        id: 'oai-inst-thrive',
        fundKey: 'thrive-capital',
        fundName: 'Thrive Capital & Institutional Syndicate',
        shortName: 'Thrive Capital',
        tier: 'active-manager',
        tierLabel: 'Growth Equity Fund',
        isFlagshipFund: false,
        ownershipPct: 6.2,
        estimatedValueLabel: '$9.7B (Implied)',
        filingSource: 'Private Round Filing',
        stewardshipNote: 'Lead venture institutional syndicate alongside Fidelity and Tiger Global.',
      },
    ],
    etfConstituents: [],
    privateMarketNote:
      'OpenAI is privately held and not a direct ETF constituent. Public ETF investors gain indirect exposure primarily through Microsoft’s weight in SPY (~6.4%), VOO (~6.4%), and QQQ (~8.1%).',
  },
};

const SA_CORP_IDS = new Set([
  'naspers',
  'standard-bank',
  'mtn-group',
  'sasol',
  'firstrand',
  'shoprite',
  'anglo-american-sa',
  'vodacom',
  'discovery',
  'bidvest',
]);

function buildDynamicFallbackProfile(corporation: Corporation): StaticInstitutionalRecord {
  const isSouthAfrica = SA_CORP_IDS.has(corporation.id);
  const isJapan = corporation.country.toLowerCase().includes('japan');
  const isCanada = corporation.country.toLowerCase().includes('canada');

  if (isSouthAfrica) {
    const picEntity = corporation.entities.find((e) => /public investment|pic/i.test(e.name));
    const picPct = picEntity?.ownershipPct ?? 14.5;
    return {
      totalInstitutionalOwnershipPct: 62.5,
      freeFloatLabel: `${corporation.publicMarketData?.freeFloatPct ?? 78}% JSE Free Float`,
      fundStakes: [
        {
          id: `${corporation.id}-inst-pic`,
          fundKey: 'pic',
          fundName: 'Public Investment Corporation (PIC / GEPF)',
          shortName: 'PIC South Africa',
          tier: 'sovereign-pension',
          tierLabel: 'Sovereign Institutional Manager',
          isFlagshipFund: false,
          ownershipPct: picPct,
          votingPct: picPct,
          estimatedValueLabel: 'JSE Anchor Stake',
          filingSource: 'JSE SENS / Annual Report',
          stewardshipNote: 'Africa’s largest institutional pension manager holding cornerstone JSE Top 40 position.',
          linkedEntityId: picEntity?.id,
        },
        {
          id: `${corporation.id}-inst-vanguard`,
          fundKey: 'vanguard',
          fundName: 'The Vanguard Group, Inc.',
          shortName: 'Vanguard',
          tier: 'mega-asset-manager',
          tierLabel: 'Index & Mutual Fund Giant',
          isFlagshipFund: true,
          ownershipPct: 3.4,
          votingPct: 3.4,
          estimatedValueLabel: 'Emerging Index Mandate',
          filingSource: 'Vanguard EM Fund Filings',
          stewardshipNote: 'Core passive emerging-market stake held across VWO and VXUS.',
        },
        {
          id: `${corporation.id}-inst-blackrock`,
          fundKey: 'blackrock',
          fundName: 'BlackRock, Inc.',
          shortName: 'BlackRock',
          tier: 'mega-asset-manager',
          tierLabel: 'Global Asset Manager',
          isFlagshipFund: true,
          ownershipPct: 2.8,
          votingPct: 2.8,
          estimatedValueLabel: 'iShares EM Mandate',
          filingSource: 'iShares Holdings Registry',
          stewardshipNote: 'International institutional allocation via iShares MSCI South Africa (EZA) and IEMG.',
        },
      ],
      etfConstituents: [
        {
          ticker: 'EZA',
          fundName: 'iShares MSCI South Africa ETF',
          issuer: 'BlackRock (iShares)',
          indexTracked: 'MSCI South Africa 25/50 Index',
          weightPct: corporation.id === 'naspers' ? 14.8 : corporation.id === 'firstrand' ? 9.6 : 5.8,
          fundAum: '$340M',
          rankLabel: corporation.id === 'naspers' ? '#1 Top Constituent' : 'Top 10 Constituent',
          category: 'Regional & International',
        },
        {
          ticker: 'STX40',
          fundName: 'Satrix 40 ETF (JSE Top 40)',
          issuer: 'Satrix',
          indexTracked: 'FTSE/JSE Top 40 Index',
          weightPct: corporation.id === 'naspers' ? 11.4 : 4.2,
          fundAum: 'R14.8B',
          rankLabel: 'JSE Top 40 Member',
          category: 'Core Broad Market',
        },
        {
          ticker: 'VWO',
          fundName: 'Vanguard FTSE Emerging Markets ETF',
          issuer: 'Vanguard',
          indexTracked: 'FTSE Emerging Markets All Cap',
          weightPct: corporation.id === 'naspers' ? 0.55 : 0.24,
          fundAum: '$84.2B',
          rankLabel: 'EM Core Member',
          category: 'Regional & International',
        },
        {
          ticker: 'IEMG',
          fundName: 'iShares Core MSCI Emerging Markets ETF',
          issuer: 'BlackRock (iShares)',
          indexTracked: 'MSCI EM IMI Index',
          weightPct: corporation.id === 'naspers' ? 0.51 : 0.22,
          fundAum: '$82.5B',
          rankLabel: 'EM Core Member',
          category: 'Regional & International',
        },
      ],
    };
  }

  return {
    totalInstitutionalOwnershipPct: 58.0,
    freeFloatLabel: `${corporation.publicMarketData?.freeFloatPct ?? 76}% Public Float`,
    fundStakes: [
      {
        id: `${corporation.id}-inst-vanguard`,
        fundKey: 'vanguard',
        fundName: 'The Vanguard Group, Inc.',
        shortName: 'Vanguard',
        tier: 'mega-asset-manager',
        tierLabel: 'Index & Mutual Fund Giant',
        isFlagshipFund: true,
        ownershipPct: 3.6,
        votingPct: 3.6,
        estimatedValueLabel: 'Global Index Mandate',
        filingSource: 'Institutional Holdings Filing',
        stewardshipNote: 'Core passive institutional shareholder via Vanguard developed-market index funds.',
      },
      {
        id: `${corporation.id}-inst-blackrock`,
        fundKey: 'blackrock',
        fundName: 'BlackRock, Inc.',
        shortName: 'BlackRock',
        tier: 'mega-asset-manager',
        tierLabel: 'Global Asset Manager',
        isFlagshipFund: true,
        ownershipPct: 3.1,
        votingPct: 3.1,
        estimatedValueLabel: 'iShares Core Mandate',
        filingSource: 'iShares Institutional Filing',
        stewardshipNote: 'Leading global ETF & institutional asset manager position.',
      },
      {
        id: `${corporation.id}-inst-statestreet`,
        fundKey: 'state-street',
        fundName: 'State Street Global Advisors',
        shortName: 'State Street',
        tier: 'mega-asset-manager',
        tierLabel: 'ETF & Index Manager',
        isFlagshipFund: true,
        ownershipPct: 1.5,
        votingPct: 1.5,
        estimatedValueLabel: 'SPDR Index Mandate',
        filingSource: 'Global Custodian Filing',
        stewardshipNote: 'Developed-market passive equity sleeve.',
      },
    ],
    etfConstituents: isJapan
      ? [
          {
            ticker: 'EWJ',
            fundName: 'iShares MSCI Japan ETF',
            issuer: 'BlackRock (iShares)',
            indexTracked: 'MSCI Japan Index',
            weightPct: corporation.id === 'sony' ? 3.8 : 2.1,
            fundAum: '$15.9B',
            rankLabel: 'Top 10 Constituent',
            category: 'Regional & International',
          },
          {
            ticker: 'VEA',
            fundName: 'Vanguard FTSE Developed Markets ETF',
            issuer: 'Vanguard',
            indexTracked: 'FTSE Developed All Cap ex US',
            weightPct: corporation.id === 'sony' ? 0.72 : 0.41,
            fundAum: '$142B',
            rankLabel: 'Developed Core',
            category: 'Regional & International',
          },
        ]
      : isCanada
        ? [
            {
              ticker: 'EWC',
              fundName: 'iShares MSCI Canada ETF',
              issuer: 'BlackRock (iShares)',
              indexTracked: 'MSCI Canada Custom Capped',
              weightPct: 4.1,
              fundAum: '$3.2B',
              rankLabel: 'Top 8 Constituent',
              category: 'Regional & International',
            },
            {
              ticker: 'VEA',
              fundName: 'Vanguard FTSE Developed Markets ETF',
              issuer: 'Vanguard',
              indexTracked: 'FTSE Developed All Cap ex US',
              weightPct: 0.46,
              fundAum: '$142B',
              rankLabel: 'Developed Core',
              category: 'Regional & International',
            },
          ]
        : [
            {
              ticker: 'VXUS',
              fundName: 'Vanguard Total International Stock ETF',
              issuer: 'Vanguard',
              indexTracked: 'FTSE Global All Cap ex US',
              weightPct: 0.5,
              fundAum: '$78.6B',
              rankLabel: 'Global Core',
              category: 'Core Broad Market',
            },
            {
              ticker: 'IEFA',
              fundName: 'iShares Core MSCI EAFE ETF',
              issuer: 'BlackRock (iShares)',
              indexTracked: 'MSCI EAFE IMI Index',
              weightPct: 0.6,
              fundAum: '$125B',
              rankLabel: 'Developed Core',
              category: 'Regional & International',
            },
          ],
  };
}

/**
 * Classifies whether a graph entity node represents an institutional investment fund
 * (e.g. BlackRock, Vanguard, Berkshire Hathaway, State Street, NBIM, PIC, Exor).
 */
export function matchInstitutionalFundEntity(
  entity: CorporateEntity,
  edges?: Corporation['edges']
): GraphInstitutionalNodeMatch | null {
  if (entity.type === 'executive' || entity.type === 'board') return null;

  // Operating subsidiaries (e.g., Berkshire Hathaway Energy, GEICO, Google LLC) are not external investment funds
  // unless their role explicitly denotes an investment/asset-management fund vehicle.
  if (entity.type === 'subsidiary') {
    const isInvestmentVehicleRole =
      /asset\s+manag|investment\s+fund|vision\s+fund|venture\s+fund|capital\s+fund|etf/i.test(
        `${entity.roleOrSector} ${entity.name}`
      );
    if (!isInvestmentVehicleRole) return null;
  }

  const haystack = `${entity.name} ${entity.roleOrSector} ${entity.interlockOrg ?? ''}`;
  const isParentBerkshire = entity.type === 'parent' && /berkshire\s+hathaway/i.test(entity.name);

  for (const rule of FLAGSHIP_FUND_PATTERNS) {
    if (rule.pattern.test(haystack)) {
      if (entity.type === 'parent' && !isParentBerkshire) {
        return null;
      }
      const style = TIER_STYLES[rule.tier];
      const stakeEdge = edges?.find(
        (e) =>
          e.source === entity.id &&
          (e.kind === 'stakeholder' || e.kind === 'owns') &&
          e.ownershipPct !== undefined
      );
      return {
        entityId: entity.id,
        fundKey: rule.fundKey,
        shortLabel: rule.shortLabel,
        isFlagshipFund: rule.isFlagshipFund,
        tier: rule.tier,
        ownershipPct: stakeEdge?.ownershipPct ?? entity.ownershipPct,
        ...style,
      };
    }
  }

  return null;
}

/**
 * Builds a lookup map of all institutional investment fund nodes in a corporation graph.
 */
export function buildGraphInstitutionalFundMap(
  corporation: Corporation
): Map<string, GraphInstitutionalNodeMatch> {
  const map = new Map<string, GraphInstitutionalNodeMatch>();
  for (const entity of corporation.entities) {
    const match = matchInstitutionalFundEntity(entity, corporation.edges);
    if (match) {
      map.set(entity.id, match);
    }
  }
  return map;
}

/**
 * Returns the complete Institutional Fund Stakes & Top ETF Constituents profile for a corporation,
 * enriched with any live stakeholder edges added in-session and look-through context for subsidiaries.
 */
export function getInstitutionalOwnershipProfile(
  corporation: Corporation,
  selectedEntity?: CorporateEntity
): CorporationInstitutionalProfile {
  const base =
    CORPORATION_INSTITUTIONAL_DATA[corporation.id] ??
    buildDynamicFallbackProfile(corporation);

  // Merge any live graph institutional fund stakeholder edges so custom links show immediately
  const mergedStakes: InstitutionalFundStake[] = base.fundStakes.map((s) => ({ ...s }));
  const existingKeys = new Set(mergedStakes.map((s) => s.fundKey));
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));

  for (const edge of corporation.edges) {
    if (edge.kind !== 'stakeholder' && edge.kind !== 'owns') continue;
    if (edge.target !== corporation.rootEntityId) continue;
    const holder = entityMap.get(edge.source);
    if (!holder) continue;
    const match = matchInstitutionalFundEntity(holder, corporation.edges);
    if (!match) continue;

    if (existingKeys.has(match.fundKey)) {
      const idx = mergedStakes.findIndex((s) => s.fundKey === match.fundKey);
      if (idx >= 0) {
        mergedStakes[idx] = {
          ...mergedStakes[idx],
          linkedEntityId: holder.id,
          ownershipPct: edge.ownershipPct ?? mergedStakes[idx].ownershipPct,
        };
      }
    } else {
      existingKeys.add(match.fundKey);
      mergedStakes.push({
        id: `live-inst-${holder.id}`,
        fundKey: match.fundKey,
        fundName: holder.name,
        shortName: match.shortLabel,
        tier: match.tier,
        tierLabel:
          match.tier === 'mega-asset-manager'
            ? 'Global Asset Manager'
            : match.tier === 'holding-conglomerate'
              ? 'Investment Holding'
              : match.tier === 'sovereign-pension'
                ? 'Sovereign / Pension Fund'
                : 'Institutional Investor',
        isFlagshipFund: match.isFlagshipFund,
        ownershipPct: edge.ownershipPct ?? holder.ownershipPct ?? 0,
        estimatedValueLabel: 'Live Graph Stake',
        filingSource: 'Mapped Graph Link',
        stewardshipNote: holder.summary,
        linkedEntityId: holder.id,
        fromLiveGraph: true,
      });
    }
  }

  mergedStakes.sort((a, b) => {
    if (a.isFlagshipFund !== b.isFlagshipFund) return a.isFlagshipFund ? -1 : 1;
    return b.ownershipPct - a.ownershipPct;
  });

  // Compute look-through context if inspecting a subsidiary or joint venture
  let lookThroughContext: CorporationInstitutionalProfile['lookThroughContext'];
  if (
    selectedEntity &&
    selectedEntity.id !== corporation.rootEntityId &&
    (selectedEntity.type === 'subsidiary' || selectedEntity.type === 'partner')
  ) {
    const path = analyzeOwnershipPath(corporation, selectedEntity.id);
    if (path.isDirectOwnershipChain && path.effectiveOwnershipPct !== null) {
      lookThroughContext = {
        entityName: selectedEntity.name,
        effectiveParentStakePct: path.effectiveOwnershipPct,
        parentName: corporation.shortName,
      };
    }
  }

  return {
    corporationId: corporation.id,
    isPubliclyListed: corporation.isPublic,
    totalInstitutionalOwnershipPct: base.totalInstitutionalOwnershipPct,
    freeFloatLabel: base.freeFloatLabel,
    fundStakes: mergedStakes,
    etfConstituents: base.etfConstituents,
    privateMarketNote: base.privateMarketNote,
    lookThroughContext,
  };
}
