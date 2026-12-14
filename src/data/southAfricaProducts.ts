import type { CorporationProducts } from './products.ts';

export const SOUTH_AFRICA_PRODUCTS: Record<string, CorporationProducts> = {
  naspers: {
    corporationId: 'naspers',
    headline: 'South African E-Commerce, Digital News, Global Payments & Consumer Internet Ventures',
    divisions: [
      {
        id: 'npn-div-takealot',
        subsidiaryEntityId: 'npn-takealot',
        subsidiaryName: 'Takealot Group',
        divisionName: 'SA E-Commerce & On-Demand Delivery',
        segmentRevenue: '$790M',
        summary: 'South Africa’s flagship online marketplace and restaurant/grocery delivery platforms.',
        offerings: [
          {
            id: 'prod-takealot-com',
            name: 'Takealot.com Marketplace',
            category: 'Online Retail',
            summary: 'General merchandise marketplace with 10,000+ third-party SA sellers and pickup points.',
            scaleMetric: '4.2M+ active shoppers',
            launched: 2011,
          },
          {
            id: 'prod-mrd',
            name: 'Mr D Food & Convenience',
            category: 'On-Demand Delivery',
            summary: 'Nationwide food and Pick n Pay grocery delivery platform across 2,600+ SA suburbs.',
            scaleMetric: '11,000+ restaurants',
            launched: 2014,
          },
        ],
      },
      {
        id: 'npn-div-prosus',
        subsidiaryEntityId: 'npn-prosus',
        subsidiaryName: 'Prosus N.V.',
        divisionName: 'Global Internet Ecosystem & Food Delivery',
        segmentRevenue: '$5.5B',
        summary: 'International consumer internet operating units spanning food delivery, classifieds, and edtech.',
        offerings: [
          {
            id: 'prod-ifood',
            name: 'iFood & Delivery Hero Stakes',
            category: 'Food Delivery',
            summary: 'AI-powered restaurant and grocery delivery leadership across Latin America and Europe.',
            scaleMetric: '100M+ monthly orders',
            launched: 2011,
          },
          {
            id: 'prod-olx',
            name: 'OLX Global Classifieds',
            category: 'Digital Marketplaces',
            summary: 'Leading horizontal and automotive classifieds marketplaces across Europe and South Africa.',
            scaleMetric: '300M+ monthly users',
            launched: 2006,
          },
        ],
      },
      {
        id: 'npn-div-media24',
        subsidiaryEntityId: 'npn-media24',
        subsidiaryName: 'Media24 Holdings',
        divisionName: 'South African Digital Publishing',
        segmentRevenue: '$285M',
        summary: 'Digital journalism, financial news, and nationwide subscription platforms.',
        offerings: [
          {
            id: 'prod-news24',
            name: 'News24 & Fin24',
            category: 'Digital Journalism',
            summary: 'South Africa’s most-read breaking news and investigative digital publication.',
            scaleMetric: '16M+ monthly readers',
            launched: 1998,
          },
        ],
      },
    ],
  },

  'standard-bank': {
    corporationId: 'standard-bank',
    headline: 'Pan-African Retail Banking, Corporate Investment Banking & Bancassurance',
    divisions: [
      {
        id: 'sbk-div-sbsa',
        subsidiaryEntityId: 'sbk-sbsa',
        subsidiaryName: 'Standard Bank of South Africa',
        divisionName: 'SA Personal, Business & Corporate Banking',
        segmentRevenue: '$5.8B',
        summary: 'Full-spectrum domestic retail banking, mortgages, SME lending, and corporate treasury.',
        offerings: [
          {
            id: 'prod-sbk-app',
            name: 'Standard Bank Mobile & Shyft',
            category: 'Digital Banking & FX',
            summary: 'Unified retail banking app paired with Shyft global multi-currency wallet and offshore trading.',
            scaleMetric: '11.5M+ SA clients',
            launched: 2017,
          },
          {
            id: 'prod-sbk-cib',
            name: 'Africa-China Trade & Renewable CIB',
            category: 'Investment Banking',
            summary: 'Structured infrastructure, sovereign debt, and green-energy project finance across 20 African markets.',
            scaleMetric: 'R140B+ sustainable finance',
            launched: 2008,
          },
        ],
      },
      {
        id: 'sbk-div-liberty',
        subsidiaryEntityId: 'sbk-liberty',
        subsidiaryName: 'Liberty Holdings Limited',
        divisionName: 'Insurance & STANLIB Asset Management',
        segmentRevenue: '$1.9B',
        summary: 'Long-term life insurance, retirement annuities, and institutional fixed-income asset management.',
        offerings: [
          {
            id: 'prod-stanlib',
            name: 'STANLIB Institutional & Retail Funds',
            category: 'Asset Management',
            summary: 'South African fixed-income, money-market, and infrastructure investment funds.',
            scaleMetric: 'R640B AUM',
            launched: 2002,
          },
        ],
      },
    ],
  },

  'mtn-group': {
    corporationId: 'mtn-group',
    headline: 'Pan-African 5G Connectivity, Mobile Money (MoMo) & Subsea Fibre Infrastructure',
    divisions: [
      {
        id: 'mtn-div-sa',
        subsidiaryEntityId: 'mtn-sa',
        subsidiaryName: 'MTN South Africa',
        divisionName: 'South Africa 5G & Enterprise Connectivity',
        segmentRevenue: '$2.85B',
        summary: 'High-resilience mobile voice, 5G fixed wireless, and enterprise cloud networking.',
        offerings: [
          {
            id: 'prod-mtn-5g',
            name: 'MTN SA 5G & Home Fibre',
            category: 'Mobile & Broadband',
            summary: 'Battery-backed 4G/5G cellular network and uncapped residential fixed-wireless broadband.',
            scaleMetric: '38.4M SA connections',
            launched: 2020,
          },
        ],
      },
      {
        id: 'mtn-div-momo',
        subsidiaryEntityId: 'mtn-momo',
        subsidiaryName: 'MTN Group Fintech (MoMo)',
        divisionName: 'Mobile Money & Digital Payments',
        segmentRevenue: '$1.18B',
        summary: 'Pan-African payments, merchant acquiring, remittances, and micro-insurtech platform.',
        offerings: [
          {
            id: 'prod-momo-wallet',
            name: 'MTN MoMo Wallet & Virtual Card',
            category: 'FinTech',
            summary: 'Instant P2P transfers, utility payments, and Mastercard-powered cross-border virtual cards.',
            scaleMetric: '66M+ active monthly wallets',
            launched: 2009,
          },
        ],
      },
      {
        id: 'mtn-div-bayobab',
        subsidiaryEntityId: 'mtn-bayobab',
        subsidiaryName: 'Bayobab (Digital InfraCo)',
        divisionName: 'Subsea & Terrestrial Fibre Wholesale',
        segmentRevenue: '$410M',
        summary: 'Open-access wholesale fibre networks linking African metros to global subsea cables.',
        offerings: [
          {
            id: 'prod-2africa',
            name: '2Africa Subsea Landing & Fibre',
            category: 'Wholesale Infra',
            summary: 'High-capacity international subsea connectivity landing across South, East, and West Africa.',
            scaleMetric: '114,000 km fibre',
            launched: 2023,
          },
        ],
      },
    ],
  },

  sasol: {
    corporationId: 'sasol',
    headline: 'Synthetic Liquid Fuels, Natural Gas Feedstock & Global Specialty Chemicals',
    divisions: [
      {
        id: 'sol-div-secunda',
        subsidiaryEntityId: 'sol-secunda',
        subsidiaryName: 'Sasol South Africa (Secunda Ops)',
        divisionName: 'Southern Africa Synthetic Fuels & Retail',
        segmentRevenue: '$7.4B',
        summary: 'Fischer-Tropsch synthetic fuels, aviation jet fuel, and domestic fuel retail forecourts.',
        offerings: [
          {
            id: 'prod-sasol-fuels',
            name: 'Sasol Turbo & Low-Sulphur Diesel',
            category: 'Liquid Fuels',
            summary: 'Synthetic petrol, ultra-low-sulphur diesel, and Jet A-1 supplying ~31% of SA demand.',
            scaleMetric: '400+ retail forecourts',
            launched: 1955,
          },
          {
            id: 'prod-sasol-green',
            name: 'Sasol EcoFT Sustainable Aviation Fuel',
            category: 'Decarbonization',
            summary: 'Proprietary Fischer-Tropsch catalyst pathway producing sustainable aviation fuel from green hydrogen.',
            scaleMetric: '700+ MW renewables PPA',
            launched: 2022,
          },
        ],
      },
      {
        id: 'sol-div-chem',
        subsidiaryEntityId: 'sol-chemicals-us',
        subsidiaryName: 'Sasol Chemicals (USA) LLC',
        divisionName: 'Global Performance & Essential Chemicals',
        segmentRevenue: '$4.2B',
        summary: 'Surfactants, Ziegler alcohols, and specialty aluminas for global industrial markets.',
        offerings: [
          {
            id: 'prod-sasol-surfactants',
            name: 'Essential Care Surfactants & Alumina',
            category: 'Specialty Chemicals',
            summary: 'High-purity chemical intermediates for home care, catalysis, and semiconductor polishing.',
            scaleMetric: '22+ countries served',
            launched: 2001,
          },
        ],
      },
    ],
  },

  firstrand: {
    corporationId: 'firstrand',
    headline: 'Digital Retail Banking (FNB), Corporate Investment Banking (RMB) & UK Specialist Lending',
    divisions: [
      {
        id: 'fsr-div-fnb',
        subsidiaryEntityId: 'fsr-fnb',
        subsidiaryName: 'First National Bank (FNB)',
        divisionName: 'Digital Retail & Commercial Banking',
        segmentRevenue: '$4.7B',
        summary: 'South Africa’s integrated digital banking, rewards, insurance, and telecom ecosystem.',
        offerings: [
          {
            id: 'prod-fnb-app',
            name: 'FNB Digital App & eBucks',
            category: 'Digital Banking',
            summary: 'All-in-one banking, stockbroking, insurance, and eBucks loyalty platform.',
            scaleMetric: '11.8M active customers',
            launched: 2011,
          },
        ],
      },
      {
        id: 'fsr-div-rmb',
        subsidiaryEntityId: 'fsr-rmb',
        subsidiaryName: 'Rand Merchant Bank (RMB)',
        divisionName: 'Corporate & Investment Banking',
        segmentRevenue: '$2.2B',
        summary: 'Advisory, debt capital markets, and African energy-transition project finance.',
        offerings: [
          {
            id: 'prod-rmb-infra',
            name: 'RMB Sustainable & Infrastructure Finance',
            category: 'Investment Banking',
            summary: 'Structured funding for SA independent power producers, rail logistics, and sovereign corridors.',
            scaleMetric: 'R110B+ green deals',
            launched: 1977,
          },
        ],
      },
      {
        id: 'fsr-div-wesbank',
        subsidiaryEntityId: 'fsr-wesbank',
        subsidiaryName: 'WesBank',
        divisionName: 'Mobility & Asset Finance',
        segmentRevenue: '$920M',
        summary: 'OEM-integrated vehicle finance and commercial fleet leasing across Southern Africa.',
        offerings: [
          {
            id: 'prod-wesbank-auto',
            name: 'WesBank OEM Finance & Fleet',
            category: 'Asset Finance',
            summary: 'Point-of-sale automotive lending partnered with 60+ global vehicle manufacturers in SA.',
            scaleMetric: 'SA #1 vehicle financier',
            launched: 1966,
          },
        ],
      },
    ],
  },

  shoprite: {
    corporationId: 'shoprite',
    headline: 'South African Grocery Leadership, Checkers Sixty60 Quick-Commerce & Retail Media',
    divisions: [
      {
        id: 'shp-div-checkers',
        subsidiaryEntityId: 'shp-checkers',
        subsidiaryName: 'Checkers & Sixty60',
        divisionName: 'Upscale Grocery & On-Demand Delivery',
        segmentRevenue: '$4.8B',
        summary: 'Fresh-food retail paired with South Africa’s fastest-growing 60-minute delivery engine.',
        offerings: [
          {
            id: 'prod-sixty60',
            name: 'Checkers Sixty60 Quick-Commerce',
            category: 'On-Demand Retail',
            summary: '60-minute grocery and Hyper general-merchandise delivery operating nationwide.',
            scaleMetric: '580+ stores · 50%+ YoY growth',
            launched: 2019,
          },
          {
            id: 'prod-forage',
            name: 'Forage & Feast Private Label',
            category: 'Private Label Grocery',
            summary: 'Premium culinary private-label range driving gross margin expansion.',
            scaleMetric: '1,200+ SKUs',
            launched: 2020,
          },
        ],
      },
      {
        id: 'shp-div-usave',
        subsidiaryEntityId: 'shp-usave',
        subsidiaryName: 'Shoprite & Usave Supermarkets',
        divisionName: 'Value Supermarkets & Financial Services',
        segmentRevenue: '$5.9B',
        summary: 'High-volume affordable supermarkets and zero-fee Money Market accounts.',
        offerings: [
          {
            id: 'prod-money-market',
            name: 'Shoprite Money Market Account',
            category: 'Retail FinTech',
            summary: 'Low-cost transactional, remittance, and SASSA grant payment hub across SA stores.',
            scaleMetric: '4.5M+ account holders',
            launched: 2021,
          },
        ],
      },
    ],
  },

  'anglo-american-sa': {
    corporationId: 'anglo-american-sa',
    headline: 'High-Grade South African Iron Ore, Platinum Group Metals & Natural Diamonds',
    divisions: [
      {
        id: 'agl-div-kumba',
        subsidiaryEntityId: 'agl-kumba',
        subsidiaryName: 'Kumba Iron Ore Limited',
        divisionName: 'Premium Lump Iron Ore',
        segmentRevenue: '$4.4B',
        summary: 'High-Fe-content lump iron ore enabling lower-carbon blast-furnace steelmaking.',
        offerings: [
          {
            id: 'prod-sishen-ore',
            name: 'Sishen & Kolomela Premium Lump Ore',
            category: 'Steelmaking Minerals',
            summary: '64%+ Fe premium lump iron ore exported via the Sishen-Saldanha heavy-haul rail corridor.',
            scaleMetric: '36Mt annual output',
            launched: 1953,
          },
        ],
      },
      {
        id: 'agl-div-amplats',
        subsidiaryEntityId: 'agl-amplats',
        subsidiaryName: 'Anglo American Platinum (Valterra)',
        divisionName: 'Platinum Group Metals & Hydrogen Catalysts',
        segmentRevenue: '$6.8B',
        summary: 'Integrated PGM mining, smelting, and refining supporting automotive catalysis and PEM electrolyzers.',
        offerings: [
          {
            id: 'prod-pgm-suite',
            name: 'Refined Platinum, Palladium & Iridium',
            category: 'Critical Minerals',
            summary: 'High-purity PGMs essential for hybrid catalytic converters and green-hydrogen fuel cells.',
            scaleMetric: '3.6M+ PGM oz/yr',
            launched: 1995,
          },
        ],
      },
      {
        id: 'agl-div-debeers',
        subsidiaryEntityId: 'agl-debeers',
        subsidiaryName: 'De Beers Group',
        divisionName: 'Traceable Natural Diamonds',
        segmentRevenue: '$4.3B',
        summary: 'Mine-to-finger natural diamond production backed by Tracr blockchain provenance.',
        offerings: [
          {
            id: 'prod-tracr',
            name: 'Venetia & Debswana Tracr Diamonds',
            category: 'Luxury Minerals',
            summary: 'End-to-end provenance-verified natural diamonds mined in South Africa and Botswana.',
            scaleMetric: '26M+ carats/yr',
            launched: 2018,
          },
        ],
      },
    ],
  },

  vodacom: {
    corporationId: 'vodacom',
    headline: 'South African 5G Networks, M-Pesa Mobile Money & North African Digital Connectivity',
    divisions: [
      {
        id: 'vod-div-sa',
        subsidiaryEntityId: 'vod-sa',
        subsidiaryName: 'Vodacom South Africa',
        divisionName: 'South Africa Consumer & Enterprise 5G',
        segmentRevenue: '$4.7B',
        summary: 'Nationwide mobile, enterprise cloud, IoT, and battery-hardened 5G connectivity.',
        offerings: [
          {
            id: 'prod-vod-5g',
            name: 'Vodacom 5G & IoT.nxt Platform',
            category: 'Telecom & IoT',
            summary: 'High-speed consumer 5G paired with industrial IoT monitoring for SA mines and fleets.',
            scaleMetric: '51.4M SA customers',
            launched: 2020,
          },
        ],
      },
      {
        id: 'vod-div-fintech',
        subsidiaryEntityId: 'vod-fintech',
        subsidiaryName: 'Vodacom Financial Services',
        divisionName: 'VodaPay & M-Pesa Digital Finance',
        segmentRevenue: '$420M',
        summary: 'South African VodaPay super-app alongside regional M-Pesa cross-border payments.',
        offerings: [
          {
            id: 'prod-vodapay',
            name: 'VodaPay Super-App & Merchant POS',
            category: 'FinTech',
            summary: 'Unified digital wallet, bill payments, SME lending, and retail mini-programs.',
            scaleMetric: '10.6M+ app downloads',
            launched: 2021,
          },
        ],
      },
    ],
  },

  discovery: {
    corporationId: 'discovery',
    headline: 'Shared-Value Healthcare, Behavioral Digital Banking & Global Vitality Insurance',
    divisions: [
      {
        id: 'dsy-div-health',
        subsidiaryEntityId: 'dsy-health',
        subsidiaryName: 'Discovery Health',
        divisionName: 'SA Medical Scheme Admin & HealthTech',
        segmentRevenue: '$1.35B',
        summary: 'Data-driven healthcare administration, Virtual Urgent Care, and employer health plans.',
        offerings: [
          {
            id: 'prod-dhms',
            name: 'Discovery Health Medical Scheme & Vitality',
            category: 'Healthcare',
            summary: 'South Africa’s largest private medical scheme linked to preventive Vitality wellness rewards.',
            scaleMetric: '3.9M covered lives',
            launched: 1992,
          },
        ],
      },
      {
        id: 'dsy-div-bank',
        subsidiaryEntityId: 'dsy-bank',
        subsidiaryName: 'Discovery Bank',
        divisionName: 'Behavioral Digital Banking',
        segmentRevenue: '$480M',
        summary: 'Full-service cloud retail bank rewarding healthy financial habits with Vitality Money.',
        offerings: [
          {
            id: 'prod-vitality-money',
            name: 'Discovery Bank & Vitality Travel',
            category: 'Digital Banking',
            summary: 'Dynamic interest rates, multi-currency forex accounts, and integrated flight discounts.',
            scaleMetric: '1.1M+ retail clients',
            launched: 2019,
          },
        ],
      },
    ],
  },

  bidvest: {
    corporationId: 'bidvest',
    headline: 'South African Port Bulk Terminals, International Facilities Services & Pharmaceuticals',
    divisions: [
      {
        id: 'bvt-div-freight',
        subsidiaryEntityId: 'bvt-freight',
        subsidiaryName: 'Bidvest Freight',
        divisionName: 'Port Terminals & Bulk Logistics',
        segmentRevenue: '$1.45B',
        summary: 'Critical port liquid storage, agricultural bulk terminals, and freight forwarding.',
        offerings: [
          {
            id: 'prod-bvt-terminals',
            name: 'Bidvest Tank Terminals & Grain Elevators',
            category: 'Port Infrastructure',
            summary: 'Specialized LPG, chemical, and grain port handling across Durban and Richards Bay.',
            scaleMetric: 'SA #1 private bulk handler',
            launched: 1995,
          },
        ],
      },
      {
        id: 'bvt-div-intl',
        subsidiaryEntityId: 'bvt-services-intl',
        subsidiaryName: 'Bidvest Services International',
        divisionName: 'UK, Ireland & Australia Facilities Services',
        segmentRevenue: '$2.1B',
        summary: 'Hard-currency hygiene, technical maintenance, and specialized cleaning operations.',
        offerings: [
          {
            id: 'prod-phs-noonan',
            name: 'PHS Hygiene & Bidvest Noonan',
            category: 'Facilities Management',
            summary: 'Commercial hygiene, healthcare support, and security services across UK, Ireland, and Australia.',
            scaleMetric: '120,000+ client sites',
            launched: 2017,
          },
        ],
      },
      {
        id: 'bvt-div-adcock',
        subsidiaryEntityId: 'bvt-adcock',
        subsidiaryName: 'Adcock Ingram Holdings',
        divisionName: 'South African Pharmaceuticals & OTC',
        segmentRevenue: '$540M',
        summary: 'Domestic pharmaceutical manufacturing and critical hospital supply chain.',
        offerings: [
          {
            id: 'prod-adcock-otc',
            name: 'Panado, Corenza & Hospital Care',
            category: 'Pharmaceuticals',
            summary: 'Household South African OTC medicines, ARVs, and intravenous critical care solutions.',
            scaleMetric: 'SA #1 OTC pharma brand',
            launched: 1891,
          },
        ],
      },
    ],
  },
};
