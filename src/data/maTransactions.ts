import type { CorporateTimelineEvent, MaTransactionDetails } from '../types/corporate.ts';

/**
 * Supplemental major historical M&A transactions enriching the vertical TimelineView
 * across global and South African corporations so corporate growth history is visualized
 * with distinct M&A deal nodes alongside milestones and upcoming catalysts.
 */
export const HISTORICAL_MA_TRANSACTIONS: Record<string, CorporateTimelineEvent[]> = {
  alphabet: [
    {
      id: 'alph-ma-android',
      date: '2005-08',
      displayDate: 'Aug 2005',
      year: 2005,
      category: 'acquisition',
      title: 'Acquisition of Android Inc. Mobile Operating System',
      counterparty: 'Android Inc. (Andy Rubin et al.)',
      dealValue: '$50M',
      summary:
        'Acquired early-stage mobile operating system developer Android Inc. to build an open-source smartphone platform for global OEMs.',
      strategicImpact: 'Scaled to 3B+ active Android devices and anchored Google Play.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Android Inc.',
        growthImpactMetric: '3B+ active Android OS devices globally',
      },
    },
    {
      id: 'alph-ma-doubleclick',
      date: '2008-03',
      displayDate: 'Mar 2008',
      year: 2008,
      category: 'acquisition',
      title: 'Acquisition of DoubleClick Ad-Serving Technology',
      counterparty: 'DoubleClick Inc. (Hellman & Friedman)',
      dealValue: '$3.1B',
      summary:
        'Acquired enterprise display-ad serving and publisher monetization suite DoubleClick after FTC and European Commission clearance.',
      strategicImpact: 'Formed the backbone of Google Display Network and Ad Manager.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'DoubleClick Inc.',
        valuationMultiple: '~10.3x Revenue',
        growthImpactMetric: '+$30B+ annual display ad ecosystem scale',
      },
    },
    {
      id: 'alph-ma-admob',
      date: '2010-05',
      displayDate: 'May 2010',
      year: 2010,
      category: 'acquisition',
      title: 'Acquisition of AdMob Mobile Advertising Network',
      counterparty: 'AdMob, Inc.',
      dealValue: '$750M',
      summary:
        'Purchased mobile in-app advertising pioneer AdMob to monetize the rapid global adoption of Android and iOS smartphones.',
      strategicImpact: 'Established early mobile app-monetization leadership across Play.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'AdMob, Inc.',
        growthImpactMetric: 'Anchored global mobile app ad SDK',
      },
    },
    {
      id: 'alph-ma-waze',
      date: '2013-06',
      displayDate: 'Jun 2013',
      year: 2013,
      category: 'acquisition',
      title: 'Acquisition of Waze Crowdsourced Navigation',
      counterparty: 'Waze Mobile Ltd.',
      dealValue: '$1.1B',
      summary:
        'Integrated Israeli real-time traffic and community navigation platform Waze into Google Geo and Maps data pipelines.',
      strategicImpact: 'Deepened live traffic telemetry across 2B+ Maps users.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Waze Mobile Ltd.',
        growthImpactMetric: '+150M active navigation contributors',
      },
    },
    {
      id: 'alph-ma-nest',
      date: '2014-02',
      displayDate: 'Feb 2014',
      year: 2014,
      category: 'acquisition',
      title: 'Acquisition of Nest Labs Connected Home Systems',
      counterparty: 'Nest Labs, Inc.',
      dealValue: '$3.2B',
      summary:
        'Acquired smart thermostat and connected home hardware maker Nest Labs, later integrated into Google Devices & Services.',
      strategicImpact: 'Launched Google’s ambient smart-home hardware division.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Nest Labs',
        growthImpactMetric: 'Seeded Google Nest & Matter ecosystem',
      },
    },
    {
      id: 'alph-ma-htc-pixel',
      date: '2018-01',
      displayDate: 'Jan 2018',
      year: 2018,
      category: 'acquisition',
      title: 'Acquisition of HTC Smartphone Engineering & Pixel IP License',
      counterparty: 'HTC Corporation',
      dealValue: '$1.1B',
      summary:
        'Integrated ~2,000 HTC smartphone engineers and non-exclusive IP licenses to scale first-party Google Pixel & Tensor hardware.',
      strategicImpact: 'Accelerated Google Pixel smartphone R&D and custom silicon roadmap.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Carve-Out / Spin-Off',
        targetOrPartner: 'HTC Pixel Hardware Team',
        growthImpactMetric: 'Scaled Google Pixel & Tensor SoC devices',
      },
    },
    {
      id: 'alph-ma-looker',
      date: '2020-02',
      displayDate: 'Feb 2020',
      year: 2020,
      category: 'acquisition',
      title: 'Acquisition of Looker Enterprise BI Platform',
      counterparty: 'Looker Data Sciences',
      dealValue: '$2.6B',
      summary:
        'Acquired cloud-native business intelligence and semantic data-modeling platform Looker to pair with BigQuery.',
      strategicImpact: 'Accelerated enterprise Google Cloud data warehouse adoption.',
      relatedEntityId: 'alph-google',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Looker Data Sciences',
        valuationMultiple: '~18x ARR',
        growthImpactMetric: 'Unified BigQuery + enterprise BI layer',
      },
    },
    {
      id: 'alph-ma-fitbit',
      date: '2021-01',
      displayDate: 'Jan 2021',
      year: 2021,
      category: 'acquisition',
      title: 'Acquisition of Fitbit Wearables & Health Telemetry',
      counterparty: 'Fitbit, Inc.',
      dealValue: '$2.1B',
      summary:
        'Completed acquisition of wearable health pioneer Fitbit following EU behavioral data-siloing commitments.',
      strategicImpact: 'Enabled Pixel Watch health sensors and Verily research telemetry.',
      relatedEntityId: 'alph-verily',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Fitbit, Inc.',
        growthImpactMetric: '+30M active wearable users',
      },
    },
  ],
  lvmh: [
    {
      id: 'lvmh-ma-bulgari',
      date: '2011-03',
      displayDate: 'Mar 2011',
      year: 2011,
      category: 'acquisition',
      title: 'Acquisition of Roman High Jeweler Bulgari S.p.A.',
      counterparty: 'Bulgari Family',
      dealValue: '€4.3B',
      summary:
        'Acquired controlling and full equity in Italian jewelry house Bulgari in a cash-and-share transaction.',
      strategicImpact: 'Scaled LVMH Watches & Jewelry into a premier global pillar.',
      relatedEntityId: 'lvmh-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Bulgari S.p.A.',
        valuationMultiple: '~24x EBITDA',
        growthImpactMetric: 'Tripled jewelry revenue within 7 years',
      },
    },
    {
      id: 'lvmh-ma-loro-piana',
      date: '2013-07',
      displayDate: 'Jul 2013',
      year: 2013,
      category: 'acquisition',
      title: 'Majority Acquisition of Loro Piana Cashmere Maison',
      counterparty: 'Loro Piana Family',
      dealValue: '€2.0B (80% Stake)',
      summary:
        'Acquired an 80% controlling stake in ultra-luxury Italian textile and quiet-luxury fashion house Loro Piana.',
      strategicImpact: 'Captured ultra-high-net-worth quiet luxury segment.',
      relatedEntityId: 'lvmh-root',
      maDetails: {
        transactionType: 'Majority Acquisition',
        targetOrPartner: 'Loro Piana S.p.A.',
        growthImpactMetric: 'Became fastest-growing Fashion Group maison',
      },
    },
    {
      id: 'lvmh-ma-belmond',
      date: '2019-04',
      displayDate: 'Apr 2019',
      year: 2019,
      category: 'acquisition',
      title: 'Acquisition of Belmond Luxury Hospitality Group',
      counterparty: 'Belmond Ltd.',
      dealValue: '$3.2B',
      summary:
        'Acquired 46 iconic hotels, Venice Simplon-Orient-Express trains, and river cruises to expand experiential luxury.',
      strategicImpact: 'Added ultra-luxury hospitality properties across 24 countries.',
      relatedEntityId: 'lvmh-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Belmond Ltd.',
        growthImpactMetric: '+46 ultra-luxury hospitality assets',
      },
    },
  ],
  stellantis: [
    {
      id: 'stla-ma-chrysler',
      date: '2014-01',
      displayDate: 'Jan 2014',
      year: 2014,
      category: 'acquisition',
      title: 'Fiat Completes 100% Buyout of Chrysler Group LLC',
      counterparty: 'VEBA Trust (UAW)',
      dealValue: '$4.35B',
      summary:
        'Fiat S.p.A. acquired the remaining 41.5% VEBA stake in Chrysler, forming Fiat Chrysler Automobiles (FCA).',
      strategicImpact: 'Created the North American Jeep/Ram profit engine.',
      relatedEntityId: 'stla-fca-us',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Chrysler Group LLC',
        growthImpactMetric: 'Unlocked Jeep & Ram global scale',
      },
    },
    {
      id: 'stla-ma-share-now',
      date: '2022-07',
      displayDate: 'Jul 2022',
      year: 2022,
      category: 'acquisition',
      title: 'Free2move Acquisition of Share Now Car-Sharing',
      counterparty: 'BMW Group · Mercedes-Benz',
      dealValue: '€300M+ Fleet Deal',
      summary:
        'Acquired European urban car-sharing leader Share Now to expand Stellantis Free2move mobility services across 14 cities.',
      strategicImpact: 'Added 10,000+ shared urban EVs & mobility subscribers.',
      relatedEntityId: 'stla-psa',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Share Now GmbH',
        growthImpactMetric: '+3.4M urban mobility users',
      },
    },
  ],
  berkshire: [
    {
      id: 'brk-ma-lubrizol',
      date: '2011-09',
      displayDate: 'Sep 2011',
      year: 2011,
      category: 'acquisition',
      title: 'Acquisition of Lubrizol Specialty Chemicals',
      counterparty: 'The Lubrizol Corporation',
      dealValue: '$9.7B',
      summary:
        'Acquired global specialty lubricant additives and industrial fluids manufacturer Lubrizol in an all-cash buyout.',
      strategicImpact: 'Expanded Berkshire’s industrial chemical earnings pillar.',
      relatedEntityId: 'brk-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Lubrizol Corp.',
        growthImpactMetric: '+$1.5B annual pre-tax industrial EBIT',
      },
    },
    {
      id: 'brk-ma-pilot',
      date: '2024-01',
      displayDate: 'Jan 2024',
      year: 2024,
      category: 'acquisition',
      title: 'Berkshire Completes 100% Ownership of Pilot Travel Centers',
      counterparty: 'Haslam Family',
      dealValue: '$13.6B Total Valuation',
      summary:
        'Purchased the final 20% stake in North America’s largest highway travel center operator after initial 2017-2023 tranches.',
      strategicImpact: 'Added $40B+ annual fuel & retail network revenue.',
      relatedEntityId: 'brk-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Pilot Flying J',
        growthImpactMetric: '750+ North American travel centers',
      },
    },
  ],
  siemens: [
    {
      id: 'sie-ma-ugs',
      date: '2007-05',
      displayDate: 'May 2007',
      year: 2007,
      category: 'acquisition',
      title: 'Acquisition of UGS Corp. PLM Software (Teamcenter / NX)',
      counterparty: 'Bain · Silver Lake · Warburg Pincus',
      dealValue: '$3.5B',
      summary:
        'Acquired U.S. product lifecycle management leader UGS to unite CAD/CAM digital engineering with shop-floor automation.',
      strategicImpact: 'Became the cornerstone of Siemens Digital Industries Software.',
      relatedEntityId: 'sie-digital',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'UGS Corp.',
        growthImpactMetric: 'Launched Siemens Teamcenter & NX digital twin',
      },
    },
    {
      id: 'sie-ma-brightly',
      date: '2022-08',
      displayDate: 'Aug 2022',
      year: 2022,
      category: 'acquisition',
      title: 'Acquisition of Brightly Software SaaS Asset Management',
      counterparty: 'Clearlake Capital',
      dealValue: '$1.58B',
      summary:
        'Acquired U.S. cloud-based building and infrastructure asset-management SaaS platform to accelerate Smart Infrastructure ARR.',
      strategicImpact: 'Lifted high-margin recurring SaaS mix across Smart Infrastructure.',
      relatedEntityId: 'sie-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Brightly Software',
        valuationMultiple: '~8.8x Revenue',
        growthImpactMetric: '+$180M recurring building SaaS ARR',
      },
    },
  ],
  samsung: [
    {
      id: 'sam-ma-looppay',
      date: '2015-02',
      displayDate: 'Feb 2015',
      year: 2015,
      category: 'acquisition',
      title: 'Acquisition of LoopPay Mobile Payments (Samsung Pay)',
      counterparty: 'LoopPay, Inc.',
      dealValue: '~$250M',
      summary:
        'Acquired magnetic secure transmission (MST) fintech pioneer LoopPay to power Galaxy mobile contactless payments.',
      strategicImpact: 'Enabled global launch of Samsung Wallet / Samsung Pay.',
      relatedEntityId: 'sam-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'LoopPay',
        growthImpactMetric: '100M+ global Samsung Wallet users',
      },
    },
    {
      id: 'sam-ma-viv',
      date: '2016-10',
      displayDate: 'Oct 2016',
      year: 2016,
      category: 'acquisition',
      title: 'Acquisition of Viv Labs Conversational AI Platform',
      counterparty: 'Viv Labs (Siri Founders)',
      dealValue: '~$215M',
      summary:
        'Acquired San Jose AI assistant developer Viv Labs to build cross-device voice and contextual Galaxy AI intelligence.',
      strategicImpact: 'Laid the architectural groundwork for on-device Galaxy AI.',
      relatedEntityId: 'sam-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Viv Labs',
        growthImpactMetric: 'Seeded Samsung cross-device AI engine',
      },
    },
  ],
  toyota: [
    {
      id: 'toy-ma-misawa',
      date: '2019-05',
      displayDate: 'May 2019',
      year: 2019,
      category: 'joint-venture',
      title: 'Prime Life Technologies Smart-City Housing JV with Panasonic',
      counterparty: 'Panasonic Holdings · Mitsui',
      dealValue: '50/50 Merger',
      summary:
        'Merged Toyota Housing and Misawa Homes with Panasonic Homes to build connected mobility and Woven City urban habitats.',
      strategicImpact: 'Integrated residential energy storage with EV vehicle-to-home tech.',
      relatedEntityId: 'toy-woven',
      maDetails: {
        transactionType: 'Joint Venture',
        targetOrPartner: 'Panasonic Homes JV',
        growthImpactMetric: 'Supports Woven City urban mobility lab',
      },
    },
    {
      id: 'toy-ma-subaru',
      date: '2019-09',
      displayDate: 'Sep 2019',
      year: 2019,
      category: 'acquisition',
      title: 'Strategic Stake Expansion to 20.0% in Subaru Corporation',
      counterparty: 'Subaru Corporation',
      dealValue: '¥80B ($740M)',
      summary:
        'Increased Toyota’s equity ownership in Subaru from 16.8% to 20.0%, converting Subaru into an equity-method affiliate for AWD EVs.',
      strategicImpact: 'Co-developed bZ4X / Solterra BEV platform and AWD hybrids.',
      relatedEntityId: 'toy-root',
      maDetails: {
        transactionType: 'Majority Acquisition',
        targetOrPartner: 'Subaru Corp. (20% Affiliate)',
        growthImpactMetric: 'Joint e-TNGA EV platform scale',
      },
    },
  ],
  airbus: [
    {
      id: 'air-ma-stelia',
      date: '2022-01',
      displayDate: 'Jan 2022',
      year: 2022,
      category: 'acquisition',
      title: 'Integration of Aerostructures & Stelia into Airbus Atlantic',
      counterparty: 'Internal Tier-1 Consolidation',
      dealValue: '€3.5B Revenue Unit',
      summary:
        'Consolidated internal aerostructures sites in France with Stelia Aerospace to vertically integrate fuselage and pilot seat manufacturing.',
      strategicImpact: 'Secured A320neo & A350 fuselage supply chain throughput.',
      relatedEntityId: 'air-commercial',
      maDetails: {
        transactionType: 'Strategic Merger',
        targetOrPartner: 'Stelia Aerospace',
        growthImpactMetric: '12,000+ Tier-1 aerostructures workforce',
      },
    },
    {
      id: 'air-ma-spirit',
      date: '2024-07',
      displayDate: 'Jul 2024',
      year: 2024,
      category: 'acquisition',
      title: 'Carve-Out Agreement for Spirit AeroSystems A350/A220 Work Packages',
      counterparty: 'Spirit AeroSystems Holdings',
      dealValue: '$439M Compensation Carve-Out',
      summary:
        'Entered definitive carve-out to acquire Spirit AeroSystems European and North Carolina plants producing A350 fuselage and A220 wings.',
      strategicImpact: 'Insulates Airbus widebody and A220 production ramp.',
      relatedEntityId: 'air-commercial',
      maDetails: {
        transactionType: 'Carve-Out / Spin-Off',
        targetOrPartner: 'Spirit AeroSystems Work Packages',
        growthImpactMetric: 'Protects A350 & A220 rate ramp',
      },
    },
  ],
  softbank: [
    {
      id: 'sft-ma-sprint',
      date: '2013-07',
      displayDate: 'Jul 2013',
      year: 2013,
      category: 'acquisition',
      title: 'Controlling Acquisition of Sprint Nextel Corp.',
      counterparty: 'Sprint Nextel Shareholders',
      dealValue: '$21.6B (78% Stake)',
      summary:
        'Acquired a controlling 78% stake in U.S. wireless carrier Sprint, establishing SoftBank’s North American spectrum footprint.',
      strategicImpact: 'Paved the way for the transformative 2020 T-Mobile US merger.',
      relatedEntityId: 'sft-root',
      maDetails: {
        transactionType: 'Majority Acquisition',
        targetOrPartner: 'Sprint Nextel Corp.',
        growthImpactMetric: 'Later merged into $160B+ T-Mobile US',
      },
    },
    {
      id: 'sft-ma-fortress',
      date: '2017-12',
      displayDate: 'Dec 2017',
      year: 2017,
      category: 'acquisition',
      title: 'Acquisition of Fortress Investment Group',
      counterparty: 'Fortress Shareholders',
      dealValue: '$3.3B',
      summary:
        'Acquired alternative credit and real-assets manager Fortress before subsequently divesting controlling equity to Mubadala in 2024.',
      strategicImpact: 'Expanded credit asset management capabilities during Vision Fund ramp.',
      relatedEntityId: 'sft-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Fortress Investment Group',
        growthImpactMetric: '$46B AUM alternative credit platform',
      },
    },
  ],
  brookfield: [
    {
      id: 'bn-ma-triton',
      date: '2023-09',
      displayDate: 'Sep 2023',
      year: 2023,
      category: 'acquisition',
      title: 'Take-Private Buyout of Triton International Containers',
      counterparty: 'Triton International Ltd.',
      dealValue: '$13.3B EV',
      summary:
        'Brookfield Infrastructure acquired the world’s largest lessor of intermodal shipping containers in a cash-and-unit transaction.',
      strategicImpact: 'Anchored global maritime trade cash flows inside BIP.',
      relatedEntityId: 'bn-bip',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Triton International',
        growthImpactMetric: '7M+ TEU global container fleet',
      },
    },
  ],
  sony: [
    {
      id: 'sny-ma-insomniac',
      date: '2019-11',
      displayDate: 'Nov 2019',
      year: 2019,
      category: 'acquisition',
      title: 'Acquisition of Insomniac Games Studio',
      counterparty: 'Insomniac Games, Inc.',
      dealValue: '$229M',
      summary:
        'Acquired longtime Marvel’s Spider-Man and Ratchet & Clank developer Insomniac Games into PlayStation Studios.',
      strategicImpact: 'Delivered multi-million-unit flagship PS5 exclusives.',
      relatedEntityId: 'sny-sie',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Insomniac Games',
        growthImpactMetric: '50M+ Spider-Man franchise units sold',
      },
    },
  ],
  naspers: [
    {
      id: 'npn-ma-olx',
      date: '2010-08',
      displayDate: 'Aug 2010',
      year: 2010,
      category: 'acquisition',
      title: 'Majority Acquisition of OLX Global Classifieds',
      counterparty: 'OLX Founders',
      dealValue: '~$140M Initial',
      summary:
        'Acquired majority control of online classifieds marketplace OLX, scaling it across 30+ emerging & European markets.',
      strategicImpact: 'Grew into Prosus’s multi-billion-dollar core classifieds profit engine.',
      relatedEntityId: 'npn-prosus',
      maDetails: {
        transactionType: 'Majority Acquisition',
        targetOrPartner: 'OLX Group',
        growthImpactMetric: 'Core profit driver of Prosus e-commerce',
      },
    },
  ],
  'mtn-group': [
    {
      id: 'mtn-ma-investcom',
      date: '2006-07',
      displayDate: 'Jul 2006',
      year: 2006,
      category: 'acquisition',
      title: 'Acquisition of Investcom MENA & West Africa Telecoms',
      counterparty: 'Investcom LLC (Mikati Family)',
      dealValue: '$5.5B',
      summary:
        'Completed transformative acquisition adding 10 African and Middle Eastern mobile licenses across Ghana, Côte d’Ivoire, and Sudan.',
      strategicImpact: 'Doubled MTN’s subscriber footprint across 21 countries.',
      relatedEntityId: 'mtn-root',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'Investcom LLC',
        growthImpactMetric: '+10 national telecom operating licenses',
      },
    },
  ],
  vodacom: [
    {
      id: 'vod-ma-egypt',
      date: '2022-12',
      displayDate: 'Dec 2022',
      year: 2022,
      category: 'acquisition',
      title: 'Acquisition of 55% Controlling Stake in Vodafone Egypt',
      counterparty: 'Vodafone Group plc',
      dealValue: 'R43.6B ($2.4B)',
      summary:
        'Acquired Vodafone Group’s 55% majority interest in Egypt’s largest telecom & Vodafone Cash mobile-money operator.',
      strategicImpact: 'Expanded Vodacom’s addressable population past 500M.',
      relatedEntityId: 'vod-egypt',
      maDetails: {
        transactionType: 'Majority Acquisition',
        targetOrPartner: 'Vodafone Egypt',
        growthImpactMetric: '+48M mobile subscribers added',
      },
    },
  ],
  bidvest: [
    {
      id: 'bvt-ma-phs',
      date: '2020-01',
      displayDate: 'Jan 2020',
      year: 2020,
      category: 'acquisition',
      title: 'Acquisition of UK Hygiene Specialist PHS Group',
      counterparty: 'PHS Group Ltd.',
      dealValue: '£495M (R9.4B)',
      summary:
        'Acquired UK and Ireland’s market-leading workplace hygiene services provider to scale international hard-currency earnings.',
      strategicImpact: 'Lifted Bidvest Services International GBP/EUR profit share.',
      relatedEntityId: 'bvt-services-intl',
      maDetails: {
        transactionType: 'Full Buyout',
        targetOrPartner: 'PHS Group (UK)',
        growthImpactMetric: '+300,000 UK/Ireland commercial sites',
      },
    },
  ],
};

export function inferMaDetails(event: CorporateTimelineEvent): MaTransactionDetails | undefined {
  if (event.maDetails) return event.maDetails;
  if (event.category === 'milestone') return undefined;

  const transactionType =
    event.category === 'acquisition'
      ? event.dealValue?.includes('%')
        ? 'Majority Acquisition'
        : 'Full Buyout'
      : event.category === 'divestiture'
        ? 'Carve-Out / Spin-Off'
        : 'Joint Venture';

  return {
    transactionType,
    targetOrPartner: event.counterparty ?? 'Strategic Counterparty',
    growthImpactMetric: event.strategicImpact,
  };
}
