export type InvestmentFirmCategory =
  | 'asset-manager'
  | 'quant-market-maker'
  | 'hedge-fund'
  | 'holding-sovereign';

export interface InvestmentFirmHolding {
  corporationId: string;
  corporationName: string;
  ticker: string;
  entityId?: string;
  stakeLabel: string;
  roleDescription: string;
}

export interface InvestmentFirmAllocation {
  bucket: string;
  sharePct: number;
  fill: string;
}

export interface InvestmentFirmLeader {
  name: string;
  title: string;
  focus: string;
}

export interface InvestmentFirm {
  id: string;
  name: string;
  shortName: string;
  category: InvestmentFirmCategory;
  categoryLabel: string;
  ticker?: string;
  structure: string;
  headquarters: string;
  founded: number;
  scaleMetricLabel: string;
  scaleMetricValue: string;
  secondaryMetricLabel: string;
  secondaryMetricValue: string;
  employees: string;
  summary: string;
  platformsAndDesks: string[];
  globalOffices: string[];
  leaders: InvestmentFirmLeader[];
  strategyAllocation: InvestmentFirmAllocation[];
  atlasHoldings: InvestmentFirmHolding[];
}

export const INVESTMENT_FIRMS: InvestmentFirm[] = [
  {
    id: 'blackrock',
    name: 'BlackRock, Inc.',
    shortName: 'BlackRock',
    category: 'asset-manager',
    categoryLabel: 'Institutional Asset Manager',
    ticker: 'BLK · NYSE',
    structure: 'Public Asset Manager',
    headquarters: 'New York, United States',
    founded: 1988,
    scaleMetricLabel: 'Assets Under Management',
    scaleMetricValue: '$11.5T',
    secondaryMetricLabel: 'Market Cap',
    secondaryMetricValue: '$156.4B',
    employees: '21,100',
    summary:
      'World’s largest asset manager combining iShares index ETFs, active institutional mandates, private infrastructure (GIP), and the Aladdin enterprise risk-analytics operating system used across global capital markets.',
    platformsAndDesks: [
      'iShares Global ETFs ($4.2T+)',
      'Aladdin Risk & Portfolio Technology',
      'Global Infrastructure Partners (GIP)',
      'BlackRock Investment Stewardship (Proxy Voting)',
    ],
    globalOffices: ['New York', 'London', 'San Francisco', 'Tokyo', 'Frankfurt', 'Singapore'],
    leaders: [
      {
        name: 'Laurence D. Fink',
        title: 'Chairman & Chief Executive Officer',
        focus: 'Co-founder directing global institutional strategy and capital markets stewardship.',
      },
      {
        name: 'Robert S. Kapito',
        title: 'President',
        focus: 'Co-founder overseeing day-to-day investment operations and client platform execution.',
      },
      {
        name: 'Martin Small',
        title: 'Chief Financial Officer & Global Head of Corporate Strategy',
        focus: 'Capital allocation, private markets M&A (GIP / Preqin), and financial governance.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Index & iShares ETFs', sharePct: 64, fill: '#1D4ED8' },
      { bucket: 'Active Equities & Fixed Inc.', sharePct: 24, fill: '#0369A1' },
      { bucket: 'Cash Management', sharePct: 8, fill: '#0F766E' },
      { bucket: 'Private & Infrastructure', sharePct: 4, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'alphabet',
        corporationName: 'Alphabet Inc.',
        ticker: 'GOOGL',
        entityId: 'alph-blackrock',
        stakeLabel: '7.1% Common Equity',
        roleDescription: 'Top-2 institutional public equity holder across Class A & C shares.',
      },
      {
        corporationId: 'samsung',
        corporationName: 'Samsung Electronics Co., Ltd.',
        ticker: '005930.KS',
        entityId: 'sam-blackrock',
        stakeLabel: '5.0% Common Equity',
        roleDescription: 'Leading foreign institutional shareholder in Korean semiconductors.',
      },
      {
        corporationId: 'lvmh',
        corporationName: 'LVMH Moët Hennessy Louis Vuitton',
        ticker: 'MC.PA',
        entityId: 'lvmh-blackrock',
        stakeLabel: '3.8% Free-Float Equity',
        roleDescription: 'Anchor international institutional holder in European luxury benchmarks.',
      },
    ],
  },
  {
    id: 'jane-street',
    name: 'Jane Street Group, LLC',
    shortName: 'Jane Street',
    category: 'quant-market-maker',
    categoryLabel: 'Quantitative Market Maker',
    structure: 'Private Trading Partnership',
    headquarters: 'New York, United States',
    founded: 2000,
    scaleMetricLabel: 'Net Trading Revenue',
    scaleMetricValue: '$10.6B+',
    secondaryMetricLabel: 'Daily ETF / Equity Volume',
    secondaryMetricValue: '~$200B+',
    employees: '2,600+',
    summary:
      'Global quantitative trading firm and primary liquidity provider across ETFs, equity options, fixed income, and currencies. Operates one of the largest industrial deployments of OCaml functional programming for low-latency pricing and risk engines.',
    platformsAndDesks: [
      'Global ETF Authorized Participant & Market Making',
      'Equity Options & Volatility Pricing',
      'Corporate Bond & Fixed-Income Algorithmic Liquidity',
      'OCaml Quantitative Research & FPGA Infrastructure',
    ],
    globalOffices: ['New York', 'London', 'Hong Kong', 'Singapore', 'Amsterdam'],
    leaders: [
      {
        name: 'Rob Granieri',
        title: 'Co-Founder & Managing Partner',
        focus: 'Firm-wide risk architecture, trading desk strategy, and partnership governance.',
      },
      {
        name: 'Michael Jenkins',
        title: 'Co-Founder & Senior Partner',
        focus: 'Quantitative research leadership and derivatives market-making expansion.',
      },
      {
        name: 'Yaron Minsky',
        title: 'Head of Technology',
        focus: 'Architect of Jane Street’s OCaml core systems, formal verification, and low-latency engineering.',
      },
    ],
    strategyAllocation: [
      { bucket: 'ETF Market Making', sharePct: 42, fill: '#1D4ED8' },
      { bucket: 'Equity Options & Derivatives', sharePct: 31, fill: '#0369A1' },
      { bucket: 'Fixed Income & Credit ETFs', sharePct: 18, fill: '#0F766E' },
      { bucket: 'FX & Commodities Liquidity', sharePct: 9, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'alphabet',
        corporationName: 'Alphabet Inc.',
        ticker: 'GOOGL',
        entityId: 'alph-root',
        stakeLabel: 'Active Options & ETF Liquidity',
        roleDescription: 'Major options market maker and NASDAQ-100 / QQQ ETF authorized participant.',
      },
      {
        corporationId: 'berkshire',
        corporationName: 'Berkshire Hathaway Inc.',
        ticker: 'BRK.A',
        entityId: 'brk-root',
        stakeLabel: 'S&P 500 ETF Basket Flow',
        roleDescription: 'Continuous institutional liquidity provider in BRK.B & broad U.S. equity baskets.',
      },
      {
        corporationId: 'stellantis',
        corporationName: 'Stellantis N.V.',
        ticker: 'STLA',
        entityId: 'stla-root',
        stakeLabel: 'Cross-Listed US/EU Arbitrage',
        roleDescription: 'Provides dual-listing liquidity bridging NYSE and Euronext Milan order books.',
      },
    ],
  },
  {
    id: 'vanguard',
    name: 'The Vanguard Group, Inc.',
    shortName: 'Vanguard Group',
    category: 'asset-manager',
    categoryLabel: 'Client-Owned Asset Manager',
    structure: 'Mutual Fund-Owned Cooperative',
    headquarters: 'Malvern, Pennsylvania',
    founded: 1975,
    scaleMetricLabel: 'Assets Under Management',
    scaleMetricValue: '$10.1T',
    secondaryMetricLabel: 'Global Investors Served',
    secondaryMetricValue: '50M+',
    employees: '20,000',
    summary:
      'Unique mutually structured investment advisor owned directly by its U.S.-domiciled funds and shareholders, pioneering ultra-low-cost passive index investing and holding top-1 institutional positions across U.S. and European corporations.',
    platformsAndDesks: [
      'Total Stock Market & S&P 500 Index Funds (VTI / VOO)',
      'Fixed-Income & Municipal Bond Desks',
      'Vanguard Institutional Advisory Services',
      'Investor Choice Proxy Voting Program',
    ],
    globalOffices: ['Malvern (PA)', 'London', 'Melbourne', 'Toronto', 'Zurich'],
    leaders: [
      {
        name: 'Salim Ramji',
        title: 'Chief Executive Officer',
        focus: 'Global strategy, fixed-income expansion, and digital wealth modernization.',
      },
      {
        name: 'Greg Davis',
        title: 'President & Chief Investment Officer',
        focus: 'Oversees equity indexing, active fixed-income desks, and global portfolio execution.',
      },
      {
        name: 'Mark Loughridge',
        title: 'Non-Executive Chairman',
        focus: 'Independent board oversight representing fund shareholder interests.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Index Equities', sharePct: 58, fill: '#1D4ED8' },
      { bucket: 'Index Fixed Income', sharePct: 23, fill: '#0369A1' },
      { bucket: 'Active Fixed Income & Multi-Asset', sharePct: 14, fill: '#0F766E' },
      { bucket: 'Active Equities', sharePct: 5, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'berkshire',
        corporationName: 'Berkshire Hathaway Inc.',
        ticker: 'BRK.A',
        entityId: 'brk-vanguard',
        stakeLabel: '9.1% Class B Equity',
        roleDescription: 'Largest institutional shareholder across U.S. total-market index funds.',
      },
      {
        corporationId: 'alphabet',
        corporationName: 'Alphabet Inc.',
        ticker: 'GOOGL',
        entityId: 'alph-vanguard',
        stakeLabel: '8.6% Common Equity',
        roleDescription: 'Largest institutional equity holder across Alphabet Class A and C shares.',
      },
      {
        corporationId: 'siemens',
        corporationName: 'Siemens AG',
        ticker: 'SIE.DE',
        entityId: 'sie-vanguard',
        stakeLabel: '3.4% Institutional Equity',
        roleDescription: 'Anchor international index investor across DAX and European industrial funds.',
      },
    ],
  },
  {
    id: 'berkshire-hathaway',
    name: 'Berkshire Hathaway Inc. (Investment Portfolio)',
    shortName: 'Berkshire Hathaway',
    category: 'holding-sovereign',
    categoryLabel: 'Permanent Capital Investment Holding',
    ticker: 'BRK.A / BRK.B · NYSE',
    structure: 'Public Conglomerate & Equity Portfolio',
    headquarters: 'Omaha, Nebraska',
    founded: 1965,
    scaleMetricLabel: 'Public Equity & Cash',
    scaleMetricValue: '$610B+',
    secondaryMetricLabel: 'Market Cap',
    secondaryMetricValue: '$982.4B',
    employees: '396,500',
    summary:
      'Premier permanent-capital investment conglomerate deploying insurance float and wholly owned operating earnings into concentrated public equity stakes (Apple, American Express, Bank of America, Coca-Cola, Japanese trading houses) and U.S. Treasury reserves.',
    platformsAndDesks: [
      'Concentrated Public Equity Portfolio ($280B+)',
      'Insurance Float Engine (GEICO / Gen Re / BH Primary)',
      'Japanese Sogo Shosha Equity Stakes (Itochu, Mitsubishi, Mitsui, Marubeni, Sumitomo)',
      'U.S. Treasury & Short-Duration Liquidity Desk ($325B+)',
    ],
    globalOffices: ['Omaha', 'New York', 'London', 'Tokyo'],
    leaders: [
      {
        name: 'Warren E. Buffett',
        title: 'Chairman & Chief Executive Officer',
        focus: 'Architect of Berkshire’s value-investing capital allocation philosophy and permanent-capital structure.',
      },
      {
        name: 'Greg Abel',
        title: 'Vice Chairman, Non-Insurance Operations',
        focus: 'Designated CEO successor overseeing BHE, BNSF, manufacturing, retail, and capital deployment.',
      },
      {
        name: 'Ajit Jain',
        title: 'Vice Chairman, Insurance Operations',
        focus: 'Directs global reinsurance underwriting and insurance float generation across Berkshire subsidiaries.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Concentrated Public Equities', sharePct: 46, fill: '#1D4ED8' },
      { bucket: 'U.S. Treasuries & Cash', sharePct: 38, fill: '#0F766E' },
      { bucket: 'Operating Infrastructure & Rail', sharePct: 11, fill: '#0369A1' },
      { bucket: 'International Value Equities', sharePct: 5, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'berkshire',
        corporationName: 'Berkshire Hathaway Inc.',
        ticker: 'BRK.A',
        entityId: 'brk-root',
        stakeLabel: 'Core Holding Anchor (#1 XLF ETF)',
        roleDescription: 'Top constituent in Financial Select Sector SPDR (XLF, 13.4%) and Vanguard Value ETF (VTV).',
      },
      {
        corporationId: 'toyota',
        corporationName: 'Toyota Motor Corporation',
        ticker: '7203.T',
        entityId: 'toy-root',
        stakeLabel: 'Japan Value Peer Ecosystem',
        roleDescription: 'Adjacent to Berkshire’s ¥2.5T+ Japanese sogo shosha value-equity allocation.',
      },
    ],
  },
  {
    id: 'state-street',
    name: 'State Street Global Advisors (SPDR)',
    shortName: 'State Street (SPDR)',
    category: 'asset-manager',
    categoryLabel: 'Institutional ETF & Index Manager',
    ticker: 'STT · NYSE',
    structure: 'Public Custodian & Asset Manager',
    headquarters: 'Boston, Massachusetts',
    founded: 1978,
    scaleMetricLabel: 'Assets Under Management',
    scaleMetricValue: '$4.7T',
    secondaryMetricLabel: 'SPDR ETF Assets',
    secondaryMetricValue: '$1.5T+',
    employees: '53,000',
    summary:
      'Creator of SPY-the world’s first U.S. ETF-and one of the Big Three global institutional asset managers alongside BlackRock and Vanguard, anchoring S&P 500, Select Sector SPDR (XLC, XLF, XLK), and EURO STOXX 50 (FEZ) equity ownership.',
    platformsAndDesks: [
      'SPDR S&P 500 ETF Trust (SPY · $635B)',
      'Select Sector SPDR Suite (XLF, XLC, XLK, XLE)',
      'EURO STOXX 50 & Global Index Mandates (FEZ)',
      'Institutional Custody & Asset Stewardship',
    ],
    globalOffices: ['Boston', 'New York', 'London', 'Dublin', 'Tokyo', 'Sydney'],
    leaders: [
      {
        name: 'Yie-Hsin Hung',
        title: 'President & Chief Executive Officer, SSGA',
        focus: 'Directs global institutional indexing, SPDR ETF expansion, and stewardship programs.',
      },
      {
        name: 'Ron O’Hanley',
        title: 'Chairman & Chief Executive Officer, State Street Corp.',
        focus: 'Enterprise custodian strategy, Alpha platform, and global institutional capital markets.',
      },
      {
        name: 'Lori Heinel',
        title: 'Global Chief Investment Officer',
        focus: 'Leads multi-asset research, macro strategy, and index portfolio construction.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Index Equities & SPDR ETFs', sharePct: 62, fill: '#1D4ED8' },
      { bucket: 'Index Fixed Income', sharePct: 19, fill: '#0369A1' },
      { bucket: 'Cash & Liquidity Mandates', sharePct: 12, fill: '#0F766E' },
      { bucket: 'Active & Multi-Asset', sharePct: 7, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'alphabet',
        corporationName: 'Alphabet Inc.',
        ticker: 'GOOGL',
        entityId: 'alph-root',
        stakeLabel: '3.8% Common Equity (SPY / XLC)',
        roleDescription: 'Top-4 institutional holder via SPY and #1-2 holding in Communication Services XLC.',
      },
      {
        corporationId: 'berkshire',
        corporationName: 'Berkshire Hathaway Inc.',
        ticker: 'BRK.A',
        entityId: 'brk-root',
        stakeLabel: '4.4% Class B Equity (SPY / XLF)',
        roleDescription: 'Major institutional custodian with BRK.B as #1 constituent (13.4%) in XLF.',
      },
      {
        corporationId: 'lvmh',
        corporationName: 'LVMH Moët Hennessy Louis Vuitton',
        ticker: 'MC.PA',
        entityId: 'lvmh-root',
        stakeLabel: '5.8% Weight in FEZ ETF',
        roleDescription: 'Anchor European luxury constituent across SPDR EURO STOXX 50 and developed-market funds.',
      },
    ],
  },
  {
    id: 'citadel',
    name: 'Citadel LLC & Citadel Securities',
    shortName: 'Citadel',
    category: 'hedge-fund',
    categoryLabel: 'Multi-Strategy Fund & Market Maker',
    structure: 'Private Alternative Manager & Market Maker',
    headquarters: 'Miami, Florida',
    founded: 1990,
    scaleMetricLabel: 'Hedge Fund AUM',
    scaleMetricValue: '$65.0B',
    secondaryMetricLabel: 'U.S. Retail Equity Share',
    secondaryMetricValue: '~35%',
    employees: '4,200+',
    summary:
      'Dual powerhouse combining Citadel-one of history’s highest-returning multi-strategy hedge funds (Wellington)-with separately capitalized Citadel Securities, a premier electronic market maker across equities, options, and U.S. Treasuries.',
    platformsAndDesks: [
      'Wellington Multi-Strategy Flagship Fund',
      'Global Commodities & Power Trading',
      'Global Quantitative Strategies (GQS)',
      'Citadel Securities Electronic Market Making',
    ],
    globalOffices: ['Miami', 'New York', 'Chicago', 'London', 'Hong Kong', 'Zurich'],
    leaders: [
      {
        name: 'Kenneth C. Griffin',
        title: 'Founder, CEO & Co-Chief Investment Officer',
        focus: 'Founder of Citadel and majority owner of Citadel Securities directing capital and risk allocation.',
      },
      {
        name: 'Peng Zhao',
        title: 'Chief Executive Officer, Citadel Securities',
        focus: 'Leads global electronic market-making across equities, options, fixed income, and macro.',
      },
      {
        name: 'Gerald Beeson',
        title: 'Chief Operating Officer, Citadel',
        focus: 'Oversees global operations, treasury financing, and multi-strategy trading infrastructure.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Fundamental Equities', sharePct: 34, fill: '#1D4ED8' },
      { bucket: 'Commodities & Energy', sharePct: 26, fill: '#0369A1' },
      { bucket: 'Fixed Income & Macro', sharePct: 22, fill: '#0F766E' },
      { bucket: 'Quantitative Strategies', sharePct: 18, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'alphabet',
        corporationName: 'Alphabet Inc.',
        ticker: 'GOOGL',
        entityId: 'alph-root',
        stakeLabel: 'Active Equity & Options Flow',
        roleDescription: 'High-volume market maker and multi-strategy long/short tech allocation.',
      },
      {
        corporationId: 'airbus',
        corporationName: 'Airbus SE',
        ticker: 'AIR.PA',
        entityId: 'air-root',
        stakeLabel: 'European Industrial & Macro Desk',
        roleDescription: 'Active institutional trading across European aerospace and currency hedges.',
      },
    ],
  },
  {
    id: 'exor',
    name: 'Exor N.V.',
    shortName: 'Exor N.V.',
    category: 'holding-sovereign',
    categoryLabel: 'Listed Family Investment Holding',
    ticker: 'EXO.AS · Euronext',
    structure: 'Public Holding (Agnelli Family)',
    headquarters: 'Amsterdam, Netherlands',
    founded: 1927,
    scaleMetricLabel: 'Net Asset Value (NAV)',
    scaleMetricValue: '€38.2B',
    secondaryMetricLabel: 'Core Anchor Holdings',
    secondaryMetricValue: '6 Global Leaders',
    employees: '150 (Holding HQ)',
    summary:
      'Diversified European investment holding company controlled by the Agnelli family, deploying permanent long-term capital as the largest single shareholder of Stellantis N.V., Ferrari, CNH Industrial, Philips, and The Economist Group.',
    platformsAndDesks: [
      'Controlling Automotive & Industrial Stakes (Stellantis / Ferrari / CNH)',
      'Healthcare & MedTech Strategic Equity (Philips / Institut Mérieux)',
      'Lingotto Investment Management (Public & Private Funds)',
      'Exor Ventures Early-Stage Technology',
    ],
    globalOffices: ['Amsterdam', 'Turin', 'London', 'New York'],
    leaders: [
      {
        name: 'John Elkann',
        title: 'Chief Executive Officer',
        focus: 'Leads Exor capital deployment and chairs both Stellantis N.V. and Ferrari N.V.',
      },
      {
        name: 'Suzanne Heywood',
        title: 'Chief Operating Officer',
        focus: 'Oversees portfolio governance across industrial, luxury, and healthcare holdings.',
      },
      {
        name: 'Nitin Nohria',
        title: 'Chairman of the Board',
        focus: 'Former Dean of Harvard Business School chairing Exor’s board.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Ferrari & Luxury Auto', sharePct: 44, fill: '#1D4ED8' },
      { bucket: 'Stellantis & Mobility', sharePct: 21, fill: '#0369A1' },
      { bucket: 'Healthcare & Industrial (Philips / CNH)', sharePct: 22, fill: '#0F766E' },
      { bucket: 'Lingotto, Media & Ventures', sharePct: 13, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'stellantis',
        corporationName: 'Stellantis N.V.',
        ticker: 'STLA',
        entityId: 'stla-exor',
        stakeLabel: '14.4% Largest Shareholder',
        roleDescription: 'Controlling anchor investor holding the chairmanship of Stellantis N.V.',
      },
    ],
  },
  {
    id: 'nbim',
    name: 'Norges Bank Investment Management',
    shortName: 'Norges Bank (NBIM)',
    category: 'holding-sovereign',
    categoryLabel: 'Sovereign Wealth Fund',
    structure: 'Norwegian Government Pension Fund',
    headquarters: 'Oslo, Norway',
    founded: 1990,
    scaleMetricLabel: 'Assets Under Management',
    scaleMetricValue: '$1.80T',
    secondaryMetricLabel: 'Global Listed Equity Share',
    secondaryMetricValue: '~1.5% Worldwide',
    employees: '670',
    summary:
      'World’s largest single sovereign wealth fund managing Norway’s Government Pension Fund Global across 8,700+ listed companies in 70 countries with transparent pre-disclosed proxy voting and ESG governance standards.',
    platformsAndDesks: [
      'Global Listed Equities (~$1.28T)',
      'Sovereign & Corporate Fixed Income',
      'Unlisted Real Estate & Renewable Infrastructure',
      'Transparent Global Corporate Governance Voting',
    ],
    globalOffices: ['Oslo', 'London', 'New York', 'Singapore', 'Tokyo'],
    leaders: [
      {
        name: 'Nicolai Tangen',
        title: 'Chief Executive Officer',
        focus: 'Directs global sovereign portfolio strategy, active stewardship, and AI adoption.',
      },
      {
        name: 'Trond Grande',
        title: 'Deputy Chief Executive Officer',
        focus: 'Oversees risk governance, operational resilience, and compliance across global markets.',
      },
      {
        name: 'Carine Smith Ihenacho',
        title: 'Chief Governance & Compliance Officer',
        focus: 'Leads board engagement and responsible investment voting across 8,700+ corporations.',
      },
    ],
    strategyAllocation: [
      { bucket: 'Global Listed Equities', sharePct: 71, fill: '#1D4ED8' },
      { bucket: 'Fixed Income', sharePct: 26, fill: '#0369A1' },
      { bucket: 'Real Estate', sharePct: 2, fill: '#0F766E' },
      { bucket: 'Renewable Energy Infra.', sharePct: 1, fill: '#B45309' },
    ],
    atlasHoldings: [
      {
        corporationId: 'alphabet',
        corporationName: 'Alphabet Inc.',
        ticker: 'GOOGL',
        entityId: 'alph-root',
        stakeLabel: '~1.2% Sovereign Equity',
        roleDescription: 'Top-10 global public equity position held by the Norwegian sovereign fund.',
      },
      {
        corporationId: 'lvmh',
        corporationName: 'LVMH Moët Hennessy Louis Vuitton',
        ticker: 'MC.PA',
        entityId: 'lvmh-root',
        stakeLabel: '~1.1% Sovereign Equity',
        roleDescription: 'Major long-term European luxury equity stake.',
      },
      {
        corporationId: 'siemens',
        corporationName: 'Siemens AG',
        ticker: 'SIE.DE',
        entityId: 'sie-root',
        stakeLabel: '~2.1% Sovereign Equity',
        roleDescription: 'Leading sovereign institutional investor in German industrial automation.',
      },
      {
        corporationId: 'stellantis',
        corporationName: 'Stellantis N.V.',
        ticker: 'STLA',
        entityId: 'stla-root',
        stakeLabel: '~1.4% Sovereign Equity',
        roleDescription: 'Institutional European automotive equity holding.',
      },
    ],
  },
  {
    id: 'pic-south-africa',
    name: 'Public Investment Corporation (SOC) Limited',
    shortName: 'PIC South Africa',
    category: 'holding-sovereign',
    categoryLabel: 'Sovereign Institutional Asset Manager',
    structure: 'State-Owned Institutional Manager (GEPF Mandate)',
    headquarters: 'Pretoria, South Africa',
    founded: 1911,
    scaleMetricLabel: 'Assets Under Management',
    scaleMetricValue: 'R2.7T ($148B)',
    secondaryMetricLabel: 'JSE Free-Float Share',
    secondaryMetricValue: '~10%+ of JSE',
    employees: '450+',
    summary:
      'Africa’s largest institutional asset manager managing public-sector pension funds (led by the Government Employees Pension Fund) with cornerstone stakes across JSE Top 40 companies.',
    platformsAndDesks: [
      'Listed Equities (JSE Top 40 Anchor)',
      'Sovereign & State-Owned Fixed Income',
      'Impact & Pan-African Infrastructure Investing',
      'ESG & Transformation Stewardship',
    ],
    globalOffices: ['Pretoria', 'Johannesburg', 'Cape Town'],
    leaders: [
      {
        name: 'Abel Sithole',
        title: 'Chief Executive Officer',
        focus: 'Oversees R2.7T GEPF and public-sector institutional mandates across Southern Africa.',
      },
      {
        name: 'David Masondo',
        title: 'Non-Executive Chairperson',
        focus: 'Deputy Finance Minister chairing PIC board oversight and sovereign stewardship.',
      },
      {
        name: 'Kabelo Rikhotso',
        title: 'Chief Investment Officer',
        focus: 'Leads listed equity allocation, ESG voting, and African developmental impact investments.',
      },
    ],
    strategyAllocation: [
      { bucket: 'JSE Listed Equities', sharePct: 48, fill: '#1D4ED8' },
      { bucket: 'SA Govt & Corporate Bonds', sharePct: 34, fill: '#0F766E' },
      { bucket: 'Unlisted & Infrastructure', sharePct: 12, fill: '#B45309' },
      { bucket: 'Money Market & Offshore', sharePct: 6, fill: '#475569' },
    ],
    atlasHoldings: [
      {
        corporationId: 'naspers',
        corporationName: 'Naspers Limited',
        ticker: 'NPN.JO',
        entityId: 'npn-pic',
        stakeLabel: '16.4% Anchor Stake',
        roleDescription: 'Largest domestic institutional shareholder in Naspers on the JSE.',
      },
      {
        corporationId: 'mtn-group',
        corporationName: 'MTN Group Limited',
        ticker: 'MTN.JO',
        entityId: 'mtn-pic',
        stakeLabel: '22.8% Anchor Stake',
        roleDescription: 'Cornerstone institutional shareholder backing MTN’s pan-African telecom and fintech strategy.',
      },
      {
        corporationId: 'standard-bank',
        corporationName: 'Standard Bank Group Limited',
        ticker: 'SBK.JO',
        entityId: 'sbk-pic',
        stakeLabel: '14.8% Equity',
        roleDescription: 'Major domestic institutional owner across Africa’s largest bank.',
      },
      {
        corporationId: 'firstrand',
        corporationName: 'FirstRand Limited',
        ticker: 'FSR.JO',
        entityId: 'fsr-pic',
        stakeLabel: '14.3% Equity',
        roleDescription: 'Cornerstone institutional position in FNB, RMB, and WesBank’s parent group.',
      },
      {
        corporationId: 'shoprite',
        corporationName: 'Shoprite Holdings Limited',
        ticker: 'SHP.JO',
        entityId: 'shp-pic',
        stakeLabel: '14.9% Equity',
        roleDescription: 'Leading institutional equity holder in Africa’s largest food retailer.',
      },
    ],
  },
];
