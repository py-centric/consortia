import type { CorporateTimelineEvent } from '../types/corporate.ts';
import {
  GLOBAL_PEER_TIMELINES,
  GLOBAL_PEER_UPCOMING_EVENTS,
} from './globalPeerCorporations.ts';
import { HISTORICAL_MA_TRANSACTIONS, inferMaDetails } from './maTransactions.ts';
import {
  SOUTH_AFRICA_TIMELINES,
  UPCOMING_CORPORATE_EVENTS,
} from './southAfricaTimelines.ts';

export { UPCOMING_CORPORATE_EVENTS };

export const CORPORATION_TIMELINES: Record<string, CorporateTimelineEvent[]> = {
  alphabet: [
    {
      id: 'alph-ev-ipo',
      date: '2004-08',
      displayDate: 'Aug 2004',
      year: 2004,
      category: 'milestone',
      title: 'Google Inc. Initial Public Offering on NASDAQ',
      counterparty: 'NASDAQ (GOOG)',
      dealValue: '$1.67B IPO',
      summary:
        'Listed via a Dutch-auction IPO with a dual-class voting share structure preserving founder strategic control.',
      strategicImpact: 'Funded global data-center buildout and early M&A engine.',
      relatedEntityId: 'alph-google',
    },
    {
      id: 'alph-ev-youtube',
      date: '2006-10',
      displayDate: 'Oct 2006',
      year: 2006,
      category: 'acquisition',
      title: 'Acquisition of YouTube',
      counterparty: 'YouTube, Inc.',
      dealValue: '$1.65B',
      summary:
        'Acquired the fast-growing user-generated video platform in an all-stock transaction, integrating it into Google’s ad stack.',
      strategicImpact: 'Scaled into a $36B+ annual digital video and subscription franchise.',
      relatedEntityId: 'alph-youtube',
    },
    {
      id: 'alph-ev-deepmind',
      date: '2014-01',
      displayDate: 'Jan 2014',
      year: 2014,
      category: 'acquisition',
      title: 'Acquisition of DeepMind Technologies',
      counterparty: 'DeepMind (London)',
      dealValue: '~$500M',
      summary:
        'Acquired the London-based frontier artificial intelligence research lab pioneering deep reinforcement learning.',
      strategicImpact: 'Anchored Alphabet’s Gemini foundation models and AlphaFold breakthroughs.',
      relatedEntityId: 'alph-deepmind',
    },
    {
      id: 'alph-ev-motorola',
      date: '2014-10',
      displayDate: 'Oct 2014',
      year: 2014,
      category: 'divestiture',
      title: 'Divestiture of Motorola Mobility to Lenovo',
      counterparty: 'Lenovo Group',
      dealValue: '$2.91B',
      summary:
        'Sold Motorola Mobility’s handset manufacturing arm to Lenovo while retaining the vast majority of Motorola’s mobile patent portfolio.',
      strategicImpact: 'Exited low-margin handset manufacturing while defending Android IP.',
      relatedEntityId: 'alph-google',
    },
    {
      id: 'alph-ev-alphabet',
      date: '2015-10',
      displayDate: 'Oct 2015',
      year: 2015,
      category: 'milestone',
      title: 'Alphabet Inc. Holding Company Reorganization',
      counterparty: 'Corporate Restructuring',
      summary:
        'Restructured Google Inc. under parent holding company Alphabet Inc. to separate core Google Services from independent Other Bets.',
      strategicImpact: 'Established transparent segment reporting for Cloud and moonshot subsidiaries.',
      relatedEntityId: 'alph-root',
    },
    {
      id: 'alph-ev-mandiant',
      date: '2022-09',
      displayDate: 'Sep 2022',
      year: 2022,
      category: 'acquisition',
      title: 'Acquisition of Mandiant Cybersecurity',
      counterparty: 'Mandiant, Inc.',
      dealValue: '$5.4B',
      summary:
        'Completed all-cash acquisition of threat-intelligence leader Mandiant to deepen enterprise security across Google Cloud.',
      strategicImpact: 'Strengthened Google Cloud’s enterprise security and incident-response suite.',
      relatedEntityId: 'alph-google',
    },
    {
      id: 'alph-ev-waymo-round',
      date: '2024-10',
      displayDate: 'Oct 2024',
      year: 2024,
      category: 'milestone',
      title: 'Waymo $5.6B Series C Expansion Financing',
      counterparty: 'Alphabet & External Syndicate',
      dealValue: '$5.6B Round',
      summary:
        'Led oversubscribed external financing valuing Waymo above $45B to scale Waymo One driverless fleets across major U.S. metros.',
      strategicImpact: 'Surpassed 150,000+ weekly paid autonomous rides.',
      relatedEntityId: 'alph-waymo',
    },
  ],

  stellantis: [
    {
      id: 'stla-ev-opel',
      date: '2017-08',
      displayDate: 'Aug 2017',
      year: 2017,
      category: 'acquisition',
      title: 'Groupe PSA Acquisition of Opel & Vauxhall from GM',
      counterparty: 'General Motors',
      dealValue: '€2.2B',
      summary:
        'Predecessor Groupe PSA acquired General Motors’ European Opel and Vauxhall operations alongside GM Financial’s European arm.',
      strategicImpact: 'Turned Opel profitable within two years via shared CMP/EMP2 platforms.',
      relatedEntityId: 'stla-psa',
    },
    {
      id: 'stla-ev-marelli',
      date: '2019-05',
      displayDate: 'May 2019',
      year: 2019,
      category: 'divestiture',
      title: 'FCA Divestiture of Magneti Marelli',
      counterparty: 'CK Holdings (KKR)',
      dealValue: '€6.2B',
      summary:
        'Fiat Chrysler Automobiles divested its high-tech automotive components subsidiary Magneti Marelli to Calsonic Kansei.',
      strategicImpact: 'Unlocked capital and simplified balance sheet ahead of the PSA merger.',
      relatedEntityId: 'stla-italy',
    },
    {
      id: 'stla-ev-merger',
      date: '2021-01',
      displayDate: 'Jan 2021',
      year: 2021,
      category: 'milestone',
      title: 'FCA & Groupe PSA Merger Forming Stellantis N.V.',
      counterparty: 'Fiat Chrysler · Groupe PSA',
      dealValue: '$52B Merger',
      summary:
        'Completed 50/50 cross-border merger creating the world’s fourth-largest automaker with 14 global marques headquartered in the Netherlands.',
      strategicImpact: 'Delivered €8B+ in annual industrial and platform synergies.',
      relatedEntityId: 'stla-root',
    },
    {
      id: 'stla-ev-acc',
      date: '2022-03',
      displayDate: 'Mar 2022',
      year: 2022,
      category: 'joint-venture',
      title: 'Automotive Cells Company (ACC) European Gigafactory JV',
      counterparty: 'TotalEnergies · Mercedes-Benz',
      dealValue: '€7B Program',
      summary:
        'Expanded European EV battery manufacturing consortium with TotalEnergies and Mercedes-Benz to localize cell supply in France and Italy.',
      strategicImpact: 'Secures sovereign European battery capacity for STLA Medium EVs.',
      relatedEntityId: 'stla-acc',
    },
    {
      id: 'stla-ev-leapmotor',
      date: '2024-05',
      displayDate: 'May 2024',
      year: 2024,
      category: 'joint-venture',
      title: 'Launch of Leapmotor International (51% Stellantis JV)',
      counterparty: 'Zhejiang Leapmotor Technology',
      dealValue: '€1.5B Equity',
      summary:
        'Formed 51/49 Netherlands-based export joint venture holding exclusive rights to distribute and manufacture Leapmotor EVs outside China.',
      strategicImpact: 'Adds cost-competitive C10 and T03 EVs across 350+ European dealerships.',
      relatedEntityId: 'stla-leapmotor',
    },
    {
      id: 'stla-ev-comau',
      date: '2024-07',
      displayDate: 'Jul 2024',
      year: 2024,
      category: 'divestiture',
      title: 'Majority Divestiture of Comau Industrial Robotics',
      counterparty: 'One Equity Partners',
      dealValue: '50.1% Sale',
      summary:
        'Agreed to divest a 50.1% controlling stake in Turin-based automation unit Comau while retaining a 49.9% minority interest.',
      strategicImpact: 'Fulfilled original merger spin-off commitment and refocused core auto capital.',
      relatedEntityId: 'stla-italy',
    },
  ],

  lvmh: [
    {
      id: 'lvmh-ev-merger',
      date: '1987-06',
      displayDate: 'Jun 1987',
      year: 1987,
      category: 'milestone',
      title: 'Formation of LVMH Moët Hennessy Louis Vuitton',
      counterparty: 'Moët Hennessy · Louis Vuitton',
      dealValue: '$4B Merger',
      summary:
        'Combined French prestige champagne/cognac house Moët Hennessy with luxury trunk maker Louis Vuitton under one conglomerate.',
      strategicImpact: 'Created the blueprint for the modern multi-maison luxury holding group.',
      relatedEntityId: 'lvmh-root',
    },
    {
      id: 'lvmh-ev-sephora',
      date: '1997-07',
      displayDate: 'Jul 1997',
      year: 1997,
      category: 'acquisition',
      title: 'Acquisition of Sephora Prestige Beauty Retail',
      counterparty: 'Sephora SAS',
      dealValue: '€262M',
      summary:
        'Acquired French open-sell beauty retailer Sephora and scaled its assisted self-service store concept across North America and Asia.',
      strategicImpact: 'Grew into a 3,000+ store global selective retailing powerhouse.',
      relatedEntityId: 'lvmh-sephora',
    },
    {
      id: 'lvmh-ev-dkny',
      date: '2016-12',
      displayDate: 'Dec 2016',
      year: 2016,
      category: 'divestiture',
      title: 'Divestiture of Donna Karan International (DKNY)',
      counterparty: 'G-III Apparel Group',
      dealValue: '$650M',
      summary:
        'Divested American contemporary fashion house Donna Karan International to concentrate capital on highest-margin heritage maisons.',
      strategicImpact: 'Sharpened Fashion & Leather Goods operating margins.',
      relatedEntityId: 'lvmh-root',
    },
    {
      id: 'lvmh-ev-dior',
      date: '2017-07',
      displayDate: 'Jul 2017',
      year: 2017,
      category: 'acquisition',
      title: 'Full Consolidation of Christian Dior Couture',
      counterparty: 'Christian Dior SE',
      dealValue: '€12.1B',
      summary:
        'Consolidated Christian Dior Couture directly inside LVMH alongside Parfums Christian Dior in a landmark simplification transaction.',
      strategicImpact: 'Unified Dior’s global couture, leather goods, and beauty growth trajectory.',
      relatedEntityId: 'lvmh-dior',
    },
    {
      id: 'lvmh-ev-tiffany',
      date: '2021-01',
      displayDate: 'Jan 2021',
      year: 2021,
      category: 'acquisition',
      title: 'Acquisition of Tiffany & Co.',
      counterparty: 'Tiffany & Co.',
      dealValue: '$15.8B',
      summary:
        'Completed the largest acquisition in luxury industry history, bringing the iconic American jeweler into Watches & Jewelry.',
      strategicImpact: 'Doubled LVMH’s scale in high jewelry and U.S. luxury retail.',
      relatedEntityId: 'lvmh-tiffany',
    },
    {
      id: 'lvmh-ev-offwhite',
      date: '2024-09',
      displayDate: 'Sep 2024',
      year: 2024,
      category: 'divestiture',
      title: 'Divestiture of Off-White LLC Stake',
      counterparty: 'Bluestar Alliance',
      dealValue: 'Undisclosed',
      summary:
        'Sold LVMH’s 60% operating stake in streetwear brand Off-White to New York brand management firm Bluestar Alliance.',
      strategicImpact: 'Streamlined portfolio around timeless heritage luxury maisons.',
      relatedEntityId: 'lvmh-root',
    },
  ],

  toyota: [
    {
      id: 'toy-ev-prius',
      date: '1997-12',
      displayDate: 'Dec 1997',
      year: 1997,
      category: 'milestone',
      title: 'Launch of First Mass-Produced Hybrid Vehicle (Prius)',
      counterparty: 'Toyota Hybrid System',
      summary:
        'Introduced the world’s first mass-market petrol-electric hybrid passenger car, establishing Toyota’s multi-pathway electrification lead.',
      strategicImpact: 'Surpassed 25M+ cumulative electrified vehicles sold globally.',
      relatedEntityId: 'toy-root',
    },
    {
      id: 'toy-ev-daihatsu',
      date: '2016-08',
      displayDate: 'Aug 2016',
      year: 2016,
      category: 'acquisition',
      title: 'Full Subsidiary Buyout of Daihatsu Motor Co.',
      counterparty: 'Daihatsu Minority Holders',
      dealValue: '$3.2B',
      summary:
        'Acquired the remaining 48.8% public equity in compact-car specialist Daihatsu in an all-share exchange to unify emerging-market platforms.',
      strategicImpact: 'Centralized small-car engineering for Japan and ASEAN markets.',
      relatedEntityId: 'toy-daihatsu',
    },
    {
      id: 'toy-ev-woven',
      date: '2021-01',
      displayDate: 'Jan 2021',
      year: 2021,
      category: 'milestone',
      title: 'Formation of Woven by Toyota Software Subsidiary',
      counterparty: 'Woven Planet Holdings',
      summary:
        'Transformed Toyota Research Institute-Advanced Development into a dedicated mobility software subsidiary building the Arene vehicle OS.',
      strategicImpact: 'Accelerates software-defined vehicle architectures across future BEVs.',
      relatedEntityId: 'toy-woven',
    },
    {
      id: 'toy-ev-hino-fuso',
      date: '2023-05',
      displayDate: 'May 2023',
      year: 2023,
      category: 'joint-venture',
      title: 'Hino Motors & Mitsubishi Fuso Integration Agreement',
      counterparty: 'Daimler Truck AG',
      summary:
        'Signed strategic framework with Daimler Truck to merge Hino Motors and Mitsubishi Fuso under a new publicly listed commercial vehicle holding.',
      strategicImpact: 'Pools commercial EV and hydrogen truck R&D across Asia.',
      relatedEntityId: 'toy-hino',
    },
    {
      id: 'toy-ev-denso-sell',
      date: '2023-11',
      displayDate: 'Nov 2023',
      year: 2023,
      category: 'divestiture',
      title: 'Partial Unwinding of Denso Keiretsu Cross-Shareholding',
      counterparty: 'Public Market Offering',
      dealValue: '~$4.7B Group Sale',
      summary:
        'Toyota Group reduced its cross-shareholding stake in core tier-1 supplier Denso to unlock capital for battery and software investment.',
      strategicImpact: 'Modernized keiretsu capital efficiency while maintaining strategic alignment.',
      relatedEntityId: 'toy-denso',
    },
  ],

  airbus: [
    {
      id: 'air-ev-eads',
      date: '2000-07',
      displayDate: 'Jul 2000',
      year: 2000,
      category: 'milestone',
      title: 'Formation of EADS Tri-National Aerospace Consortium',
      counterparty: 'Aérospatiale · DASA · CASA',
      summary:
        'Merged French, German, and Spanish national aerospace champions into EADS (later unified as Airbus SE) to consolidate European aviation.',
      strategicImpact: 'Created the unified industrial scale to rival Boeing globally.',
      relatedEntityId: 'air-root',
    },
    {
      id: 'air-ev-ariane',
      date: '2015-01',
      displayDate: 'Jan 2015',
      year: 2015,
      category: 'joint-venture',
      title: 'Creation of ArianeGroup 50/50 Orbital Launch JV',
      counterparty: 'Safran S.A.',
      summary:
        'Combined Airbus and Safran space launcher businesses into a 50/50 joint venture developing the Ariane 6 heavy-lift launch system.',
      strategicImpact: 'Preserved independent European sovereign access to orbital space.',
      relatedEntityId: 'air-ariane',
    },
    {
      id: 'air-ev-hensoldt',
      date: '2017-02',
      displayDate: 'Feb 2017',
      year: 2017,
      category: 'divestiture',
      title: 'Divestiture of Defence Electronics (Hensoldt)',
      counterparty: 'KKR & Co.',
      dealValue: '€1.1B',
      summary:
        'Divested radar, optronics, and electronic-warfare business to KKR to streamline Airbus Defence & Space around core aircraft and satellites.',
      strategicImpact: 'Refocused defense capital on A400M, Eurofighter, and orbital systems.',
      relatedEntityId: 'air-defence',
    },
    {
      id: 'air-ev-a220',
      date: '2018-07',
      displayDate: 'Jul 2018',
      year: 2018,
      category: 'acquisition',
      title: 'Majority Acquisition of Bombardier CSeries (Airbus A220)',
      counterparty: 'Bombardier Inc.',
      dealValue: '75% Controlling Stake',
      summary:
        'Assumed majority control of Bombardier’s clean-sheet 100-150 seat narrowbody program, rebranding it as the Airbus A220 family.',
      strategicImpact: 'Filled the regional-to-single-aisle product gap below the A320neo.',
      relatedEntityId: 'air-commercial',
    },
    {
      id: 'air-ev-a321xlr',
      date: '2024-07',
      displayDate: 'Jul 2024',
      year: 2024,
      category: 'milestone',
      title: 'EASA Certification of Ultra-Long-Range A321XLR',
      counterparty: 'Airbus Commercial Aircraft',
      summary:
        'Secured European certification for the 4,700-nautical-mile A321XLR single-aisle airliner, opening new trans-Atlantic point-to-point routes.',
      strategicImpact: 'Reinforced Airbus’s 7,000+ narrowbody commercial order backlog.',
      relatedEntityId: 'air-commercial',
    },
  ],

  berkshire: [
    {
      id: 'brk-ev-geico',
      date: '1996-01',
      displayDate: 'Jan 1996',
      year: 1996,
      category: 'acquisition',
      title: 'Full Acquisition of GEICO Corporation',
      counterparty: 'GEICO Public Shareholders',
      dealValue: '$2.3B (Remaining 49%)',
      summary:
        'Purchased the remaining 49% of GEICO not already owned by Berkshire, establishing low-cost direct auto insurance as a float engine.',
      strategicImpact: 'Expanded Berkshire’s permanent low-cost insurance float.',
      relatedEntityId: 'brk-geico',
    },
    {
      id: 'brk-ev-bnsf',
      date: '2010-02',
      displayDate: 'Feb 2010',
      year: 2010,
      category: 'acquisition',
      title: 'Buyout of Burlington Northern Santa Fe (BNSF Railway)',
      counterparty: 'BNSF Shareholders',
      dealValue: '$44.0B (incl. debt)',
      summary:
        'Completed Berkshire’s largest-ever acquisition, taking one of North America’s premier Class I freight railroads wholly private.',
      strategicImpact: 'Anchored regulated, capital-intensive North American earnings.',
      relatedEntityId: 'brk-bnsf',
    },
    {
      id: 'brk-ev-pcc',
      date: '2016-01',
      displayDate: 'Jan 2016',
      year: 2016,
      category: 'acquisition',
      title: 'Acquisition of Precision Castparts Corp.',
      counterparty: 'Precision Castparts',
      dealValue: '$37.2B',
      summary:
        'Acquired aerospace and industrial metal-components manufacturer supplying complex turbine blades and structural castings.',
      strategicImpact: 'Built Berkshire’s core industrial manufacturing pillar.',
      relatedEntityId: 'brk-pcc',
    },
    {
      id: 'brk-ev-newspapers',
      date: '2020-01',
      displayDate: 'Jan 2020',
      year: 2020,
      category: 'divestiture',
      title: 'Divestiture of BH Media Newspaper Portfolio',
      counterparty: 'Lee Enterprises',
      dealValue: '$140M',
      summary:
        'Divested 31 daily newspapers including the Omaha World-Herald to Lee Enterprises after decades of print industry contraction.',
      strategicImpact: 'Exited secularly declining print assets cleanly.',
      relatedEntityId: 'brk-root',
    },
    {
      id: 'brk-ev-alleghany',
      date: '2022-10',
      displayDate: 'Oct 2022',
      year: 2022,
      category: 'acquisition',
      title: 'Acquisition of Alleghany Corporation',
      counterparty: 'Alleghany Corp.',
      dealValue: '$11.6B',
      summary:
        'Acquired property-casualty reinsurer TransRe and specialty insurance portfolio in an all-cash transaction.',
      strategicImpact: 'Added $14B+ in incremental insurance float and specialty underwriting.',
      relatedEntityId: 'brk-root',
    },
    {
      id: 'brk-ev-equity-trim',
      date: '2024-08',
      displayDate: 'Aug 2024',
      year: 2024,
      category: 'divestiture',
      title: 'Major Equity Portfolio Reductions & $300B+ Treasury Reserve',
      counterparty: 'Public Equity Markets',
      dealValue: '$130B+ Sales',
      summary:
        'Significantly pared concentrated public stakes including Apple and BYD, lifting Berkshire’s cash and U.S. Treasury bills to record highs.',
      strategicImpact: 'Positioned record liquidity for future distressed or large-scale buyouts.',
      relatedEntityId: 'brk-root',
    },
  ],

  samsung: [
    {
      id: 'sam-ev-display',
      date: '2012-04',
      displayDate: 'Apr 2012',
      year: 2012,
      category: 'milestone',
      title: 'Spin-Off & Consolidation of Samsung Display Co.',
      counterparty: 'Internal Restructuring',
      summary:
        'Spun off Samsung’s LCD division and merged it with Samsung Mobile Display to create a unified OLED panel powerhouse.',
      strategicImpact: 'Secured global leadership in flexible LTPO OLED smartphone displays.',
      relatedEntityId: 'sam-display',
    },
    {
      id: 'sam-ev-hanwha',
      date: '2014-11',
      displayDate: 'Nov 2014',
      year: 2014,
      category: 'divestiture',
      title: 'Divestiture of Defense & Chemicals Affiliates to Hanwha',
      counterparty: 'Hanwha Group',
      dealValue: '$1.7B',
      summary:
        'Divested stakes in Samsung Techwin and petrochemical affiliates as part of chaebol streamlining around electronics and biologics.',
      strategicImpact: 'Concentrated group capital into semiconductors, displays, and mobile.',
      relatedEntityId: 'sam-root',
    },
    {
      id: 'sam-ev-printing',
      date: '2016-09',
      displayDate: 'Sep 2016',
      year: 2016,
      category: 'divestiture',
      title: 'Divestiture of Printing Solutions Business to HP Inc.',
      counterparty: 'HP Inc.',
      dealValue: '$1.05B',
      summary:
        'Carved out and sold Samsung’s global A3/A4 printer hardware division and 6,500+ printing patents to HP.',
      strategicImpact: 'Freed R&D resources for memory, foundry, and Galaxy mobile ecosystems.',
      relatedEntityId: 'sam-root',
    },
    {
      id: 'sam-ev-harman',
      date: '2017-03',
      displayDate: 'Mar 2017',
      year: 2017,
      category: 'acquisition',
      title: 'Acquisition of Harman International Industries',
      counterparty: 'Harman International',
      dealValue: '$8.0B',
      summary:
        'Completed Samsung’s largest overseas acquisition, adding automotive digital cockpits alongside JBL, Harman Kardon, and AKG audio.',
      strategicImpact: 'Established Samsung as a top-tier global automotive electronics supplier.',
      relatedEntityId: 'sam-harman',
    },
    {
      id: 'sam-ev-hbm',
      date: '2024-04',
      displayDate: 'Apr 2024',
      year: 2024,
      category: 'milestone',
      title: 'Mass Production of 12-High HBM3E AI Memory & Taylor Foundry',
      counterparty: 'Device Solutions Division',
      dealValue: '$44B U.S. Fab Plan',
      summary:
        'Expanded U.S. semiconductor fab investments in Taylor, Texas under CHIPS Act incentives while ramping high-bandwidth AI memory.',
      strategicImpact: 'Positions Samsung across hyperscale AI compute and advanced 2nm GAA foundry.',
      relatedEntityId: 'sam-root',
    },
  ],

  siemens: [
    {
      id: 'sie-ev-mentor',
      date: '2017-03',
      displayDate: 'Mar 2017',
      year: 2017,
      category: 'acquisition',
      title: 'Acquisition of Mentor Graphics EDA Software',
      counterparty: 'Mentor Graphics Corp.',
      dealValue: '$4.5B',
      summary:
        'Acquired U.S. electronic design automation leader Mentor Graphics to integrate IC and PCB design into Siemens Digital Industries.',
      strategicImpact: 'Extended Siemens’s industrial digital twin into semiconductor design.',
      relatedEntityId: 'sie-digital',
    },
    {
      id: 'sie-ev-health-ipo',
      date: '2018-03',
      displayDate: 'Mar 2018',
      year: 2018,
      category: 'milestone',
      title: 'Frankfurt Stock Exchange Listing of Siemens Healthineers',
      counterparty: 'Frankfurt IPO (SHL.DE)',
      dealValue: '€4.2B IPO',
      summary:
        'Listed a minority stake in its medical technology subsidiary while retaining a ~75% controlling majority interest.',
      strategicImpact: 'Gave Healthineers independent acquisition currency for medical M&A.',
      relatedEntityId: 'sie-health',
    },
    {
      id: 'sie-ev-energy-spin',
      date: '2020-09',
      displayDate: 'Sep 2020',
      year: 2020,
      category: 'divestiture',
      title: 'Spin-Off & Divestiture of Siemens Energy AG',
      counterparty: 'Shareholder Spin-Off',
      dealValue: '€16B Spin-Off',
      summary:
        'Spun off gas turbines, grid infrastructure, and wind-power business into standalone listed company Siemens Energy AG.',
      strategicImpact: 'Transformed Siemens AG into a focused high-margin industrial technology group.',
      relatedEntityId: 'sie-root',
    },
    {
      id: 'sie-ev-varian',
      date: '2021-04',
      displayDate: 'Apr 2021',
      year: 2021,
      category: 'acquisition',
      title: 'Siemens Healthineers Acquisition of Varian Medical Systems',
      counterparty: 'Varian Medical Systems',
      dealValue: '$16.4B',
      summary:
        'Combined Siemens’s diagnostic imaging portfolio with global radiation-oncology leader Varian to deliver end-to-end cancer care.',
      strategicImpact: 'Created the global benchmark platform spanning imaging and oncology therapy.',
      relatedEntityId: 'sie-health',
    },
    {
      id: 'sie-ev-innomotics',
      date: '2024-05',
      displayDate: 'May 2024',
      year: 2024,
      category: 'divestiture',
      title: 'Divestiture of Innomotics Electric Motors & Large Drives',
      counterparty: 'KPS Capital Partners',
      dealValue: '€3.5B',
      summary:
        'Divested carved-out heavy electric motor and large-drive systems unit Innomotics to private equity firm KPS Capital Partners.',
      strategicImpact: 'Completed portfolio simplification toward industrial software and smart grids.',
      relatedEntityId: 'sie-root',
    },
    {
      id: 'sie-ev-altair',
      date: '2024-10',
      displayDate: 'Oct 2024',
      year: 2024,
      category: 'acquisition',
      title: 'Agreement to Acquire Altair Engineering',
      counterparty: 'Altair Engineering Inc.',
      dealValue: '$10.6B',
      summary:
        'Announced landmark acquisition of industrial simulation, HPC, and AI analytics software leader Altair to expand Siemens Xcelerator.',
      strategicImpact: 'Expected to expand high-margin digital software revenue by ~8%.',
      relatedEntityId: 'sie-digital',
    },
  ],
  ...GLOBAL_PEER_TIMELINES,
  ...SOUTH_AFRICA_TIMELINES,
};

export function getUpcomingCorporateEvents(corporationId: string): CorporateTimelineEvent[] {
  return (
    UPCOMING_CORPORATE_EVENTS[corporationId] ??
    GLOBAL_PEER_UPCOMING_EVENTS[corporationId] ??
    []
  );
}

export function getAllTimelineEvents(corporationId: string): CorporateTimelineEvent[] {
  const merged = [
    ...(CORPORATION_TIMELINES[corporationId] ?? []),
    ...(HISTORICAL_MA_TRANSACTIONS[corporationId] ?? []),
    ...getUpcomingCorporateEvents(corporationId),
  ];
  const seen = new Set<string>();
  const deduped: CorporateTimelineEvent[] = [];
  for (const ev of merged) {
    if (seen.has(ev.id)) continue;
    seen.add(ev.id);
    const maDetails = inferMaDetails(ev);
    deduped.push(maDetails ? { ...ev, maDetails } : ev);
  }
  return deduped;
}
