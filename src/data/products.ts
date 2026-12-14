import { GLOBAL_PEER_PRODUCTS } from './globalPeerCorporations.ts';
import { SOUTH_AFRICA_PRODUCTS } from './southAfricaProducts.ts';

export interface ProductOffering {
  id: string;
  name: string;
  category: string;
  summary: string;
  scaleMetric: string;
  launched?: number;
}

export interface ProductDivision {
  id: string;
  subsidiaryEntityId: string;
  subsidiaryName: string;
  divisionName: string;
  segmentRevenue?: string;
  summary: string;
  offerings: ProductOffering[];
}

export interface CorporationProducts {
  corporationId: string;
  headline: string;
  divisions: ProductDivision[];
}

export const CORPORATION_PRODUCTS: Record<string, CorporationProducts> = {
  alphabet: {
    corporationId: 'alphabet',
    headline: 'Search, Cloud, AI Foundation Models, Video & Autonomous Systems',
    divisions: [
      {
        id: 'alph-div-search',
        subsidiaryEntityId: 'alph-google',
        subsidiaryName: 'Google LLC',
        divisionName: 'Search, Advertising & Geo',
        segmentRevenue: '$206.4B',
        summary: 'Core consumer information retrieval, performance advertising, and global mapping platforms.',
        offerings: [
          {
            id: 'prod-gsearch',
            name: 'Google Search & AI Overviews',
            category: 'Information Retrieval',
            summary: 'Global web index and generative AI overview engine serving billions of daily queries.',
            scaleMetric: '8.5B+ daily queries',
            launched: 1998,
          },
          {
            id: 'prod-gads',
            name: 'Google Ads & AdSense',
            category: 'Digital Advertising',
            summary: 'Automated auction marketplace spanning search, display, shopping, and performance campaigns.',
            scaleMetric: '~76% of Alphabet revenue',
            launched: 2000,
          },
          {
            id: 'prod-gmaps',
            name: 'Google Maps & Waze',
            category: 'Geospatial & Navigation',
            summary: 'Real-time routing, Street View, local commerce discovery, and enterprise Maps APIs.',
            scaleMetric: '2B+ monthly users',
            launched: 2005,
          },
        ],
      },
      {
        id: 'alph-div-cloud',
        subsidiaryEntityId: 'alph-google',
        subsidiaryName: 'Google LLC',
        divisionName: 'Google Cloud & Workspace',
        segmentRevenue: '$43.2B',
        summary: 'Enterprise hyperscale cloud infrastructure, custom TPU silicon, and collaborative productivity suites.',
        offerings: [
          {
            id: 'prod-gcp',
            name: 'Google Cloud Platform (GCP)',
            category: 'Cloud Infrastructure',
            summary: 'Global compute, BigQuery data analytics, Kubernetes orchestration, and custom Trillium TPUs.',
            scaleMetric: '40+ cloud regions',
            launched: 2008,
          },
          {
            id: 'prod-vertex',
            name: 'Vertex AI & Enterprise Gemini',
            category: 'Enterprise AI Platform',
            summary: 'Managed ML and foundation-model deployment platform for training, tuning, and serving AI agents.',
            scaleMetric: '150+ foundation models',
            launched: 2021,
          },
          {
            id: 'prod-workspace',
            name: 'Google Workspace',
            category: 'Productivity Suite',
            summary: 'Gmail, Docs, Drive, Meet, and Calendar serving enterprise organizations and consumers.',
            scaleMetric: '3B+ users · 10M+ paying orgs',
            launched: 2006,
          },
        ],
      },
      {
        id: 'alph-div-platforms',
        subsidiaryEntityId: 'alph-google',
        subsidiaryName: 'Google LLC',
        divisionName: 'Platforms, OS & Devices',
        segmentRevenue: '$40.3B',
        summary: 'Open mobile operating systems, browser runtime, app distribution, and first-party hardware.',
        offerings: [
          {
            id: 'prod-android',
            name: 'Android OS & Google Play',
            category: 'Mobile Ecosystem',
            summary: 'World’s most widely deployed mobile and connected-device operating system and app store.',
            scaleMetric: '3B+ active devices',
            launched: 2008,
          },
          {
            id: 'prod-chrome',
            name: 'Google Chrome & ChromeOS',
            category: 'Web & Computing',
            summary: 'Leading cross-platform web browser and cloud-first operating system for education and enterprise.',
            scaleMetric: '~65% browser share',
            launched: 2008,
          },
          {
            id: 'prod-pixel',
            name: 'Google Pixel & Tensor Hardware',
            category: 'Consumer Hardware',
            summary: 'First-party smartphones, watches, earbuds, and Nest home devices powered by Google Tensor SoCs.',
            scaleMetric: '10M+ annual units',
            launched: 2016,
          },
        ],
      },
      {
        id: 'alph-div-youtube',
        subsidiaryEntityId: 'alph-youtube',
        subsidiaryName: 'YouTube LLC',
        divisionName: 'YouTube Video & Subscriptions',
        segmentRevenue: '$36.1B (Ads)',
        summary: 'Global long-form, short-form, live television, and music streaming video network.',
        offerings: [
          {
            id: 'prod-yt-core',
            name: 'YouTube & YouTube Shorts',
            category: 'Streaming Video',
            summary: 'Creator-driven video platform and vertical short-form feed across mobile and living-room TVs.',
            scaleMetric: '2.5B+ monthly users',
            launched: 2005,
          },
          {
            id: 'prod-yt-tv',
            name: 'YouTube TV & NFL Sunday Ticket',
            category: 'Live Pay-TV',
            summary: 'Leading U.S. virtual multichannel live TV bundle with live sports distribution.',
            scaleMetric: '8M+ paid subscribers',
            launched: 2017,
          },
          {
            id: 'prod-yt-music',
            name: 'YouTube Music & Premium',
            category: 'Subscription Media',
            summary: 'Ad-free streaming and music catalog subscription bundled across the YouTube ecosystem.',
            scaleMetric: '100M+ paid members',
            launched: 2018,
          },
        ],
      },
      {
        id: 'alph-div-deepmind',
        subsidiaryEntityId: 'alph-deepmind',
        subsidiaryName: 'Google DeepMind',
        divisionName: 'Frontier AI & Scientific Discovery',
        summary: 'Multimodal reasoning models, video/image synthesis, and Nobel-winning structural biology AI.',
        offerings: [
          {
            id: 'prod-gemini',
            name: 'Gemini Model Family',
            category: 'Multimodal AI',
            summary: 'Native multimodal reasoning models powering consumer assistants, Workspace, Android, and Vertex AI.',
            scaleMetric: '2M+ token context',
            launched: 2023,
          },
          {
            id: 'prod-alphafold',
            name: 'AlphaFold 3',
            category: 'Computational Biology',
            summary: 'Molecular structure prediction engine modeling proteins, DNA, RNA, and small-molecule ligands.',
            scaleMetric: '200M+ protein structures',
            launched: 2020,
          },
          {
            id: 'prod-veo',
            name: 'Veo & Imagen',
            category: 'Generative Media',
            summary: 'High-definition video and photorealistic image generation models integrated across YouTube and Cloud.',
            scaleMetric: 'Enterprise & Creator API',
            launched: 2024,
          },
        ],
      },
      {
        id: 'alph-div-waymo',
        subsidiaryEntityId: 'alph-waymo',
        subsidiaryName: 'Waymo LLC',
        divisionName: 'Autonomous Ride-Hailing',
        summary: 'Fully driverless commercial robotaxi service and sixth-generation perception sensor suite.',
        offerings: [
          {
            id: 'prod-waymo-one',
            name: 'Waymo One',
            category: 'Autonomous Mobility',
            summary: '24/7 driverless public ride-hailing fleets operating across San Francisco, Phoenix, Los Angeles, and Austin.',
            scaleMetric: '150K+ weekly paid rides',
            launched: 2018,
          },
          {
            id: 'prod-waymo-driver',
            name: 'Waymo Driver (6th Gen)',
            category: 'Autonomy Hardware/SW',
            summary: 'Integrated LiDAR, radar, vision, and onboard planning stack licensed across OEM vehicle platforms.',
            scaleMetric: '25M+ driverless miles',
            launched: 2016,
          },
        ],
      },
      {
        id: 'alph-div-verily',
        subsidiaryEntityId: 'alph-verily',
        subsidiaryName: 'Verily Life Sciences',
        divisionName: 'Precision Health & Clinical Data Platforms',
        segmentRevenue: '$0.8B',
        summary: 'Precision health software, clinical trial telemetry, and connected medical sensing hardware.',
        offerings: [
          {
            id: 'prod-verily-viewpoint',
            name: 'Verily Viewpoint & Onduo Care',
            category: 'Healthcare Software & Services',
            summary: 'Clinical trial evidence platform and chronic care management suite serving life-sciences sponsors and health plans.',
            scaleMetric: '40+ biopharma trial sponsors',
            launched: 2019,
          },
          {
            id: 'prod-verily-watch',
            name: 'Verily Study Watch & Retinal Sensing',
            category: 'Medical Hardware',
            summary: 'FDA-cleared physiological research wearable and diabetic retinopathy screening hardware.',
            scaleMetric: 'Clinical & FDA 510(k) cleared',
            launched: 2017,
          },
        ],
      },
    ],
  },
  stellantis: {
    corporationId: 'stellantis',
    headline: '14 Global Automotive Marques, STLA Electrified Platforms & Battery Consortia',
    divisions: [
      {
        id: 'stla-div-na',
        subsidiaryEntityId: 'stla-fca-us',
        subsidiaryName: 'FCA US LLC (North America)',
        divisionName: 'North American Trucks, SUVs & Muscle',
        segmentRevenue: '€63.5B',
        summary: 'High-margin North American off-road SUV, pickup truck, and commercial van portfolio.',
        offerings: [
          {
            id: 'prod-jeep',
            name: 'Jeep (Wrangler, Grand Cherokee, Wagoneer S)',
            category: 'Global SUV Marque',
            summary: 'Iconic 4x4 SUV brand spanning plug-in hybrid 4xe leaders and the all-electric Wagoneer S.',
            scaleMetric: '1.0M+ annual vehicles',
            launched: 1941,
          },
          {
            id: 'prod-ram',
            name: 'Ram Trucks (1500, Heavy Duty, Ramcharger)',
            category: 'Pickup & Commercial',
            summary: 'Full-size light-duty, heavy-duty, and range-extended electric pickup trucks plus ProMaster vans.',
            scaleMetric: '540K+ annual units',
            launched: 2009,
          },
          {
            id: 'prod-dodge',
            name: 'Dodge & Chrysler',
            category: 'Performance & Family',
            summary: 'Dodge Charger Daytona EV muscle car, Durango SUV, and Chrysler Pacifica plug-in hybrid minivan.',
            scaleMetric: 'North America Core',
            launched: 1914,
          },
        ],
      },
      {
        id: 'stla-div-psa',
        subsidiaryEntityId: 'stla-psa',
        subsidiaryName: 'PSA Europe (Peugeot · Citroën · Opel)',
        divisionName: 'European Core & Commercial Fleet',
        segmentRevenue: '€59.0B',
        summary: 'Multi-energy European passenger vehicles and Stellantis Pro One commercial vans built on STLA Medium.',
        offerings: [
          {
            id: 'prod-peugeot',
            name: 'Peugeot (208, E-3008, E-5008)',
            category: 'Upper Mainstream Auto',
            summary: 'French flagship marque pioneering the STLA Medium electric architecture with 700km WLTP range.',
            scaleMetric: '1.1M+ annual vehicles',
            launched: 1889,
          },
          {
            id: 'prod-citroen',
            name: 'Citroën & DS Automobiles',
            category: 'Accessible EV & French Luxury',
            summary: 'Citroën ë-C3 affordable European EV and Ami micro-mobility alongside DS Automobiles premium sedans.',
            scaleMetric: '650K+ annual units',
            launched: 1919,
          },
          {
            id: 'prod-opel',
            name: 'Opel / Vauxhall',
            category: 'German & UK Mainstream',
            summary: 'German-engineered Corsa, Astra, and Grandland SUV lineups serving Continental Europe and the UK.',
            scaleMetric: '670K+ annual units',
            launched: 1862,
          },
        ],
      },
      {
        id: 'stla-div-italy',
        subsidiaryEntityId: 'stla-italy',
        subsidiaryName: 'Fiat, Alfa Romeo & Lancia',
        divisionName: 'Italian Urban & Sport Marques',
        segmentRevenue: '€24.8B',
        summary: 'Global volume leader in South America and European urban EVs paired with Italian sport heritage.',
        offerings: [
          {
            id: 'prod-fiat',
            name: 'Fiat & Abarth (500e, Grande Panda, Strada)',
            category: 'Global Volume & Urban EV',
            summary: 'Stellantis’s highest-volume global brand leading Brazil/South America and European city cars.',
            scaleMetric: '1.35M+ annual vehicles',
            launched: 1899,
          },
          {
            id: 'prod-alfa',
            name: 'Alfa Romeo & Lancia',
            category: 'Premium Sport Heritage',
            summary: 'Alfa Romeo Giulia, Tonale, and Junior compact EV alongside the revitalized Lancia Ypsilon.',
            scaleMetric: 'Global Premium Tier',
            launched: 1910,
          },
        ],
      },
      {
        id: 'stla-div-maserati',
        subsidiaryEntityId: 'stla-maserati',
        subsidiaryName: 'Maserati S.p.A.',
        divisionName: 'Modena Luxury & Folgore EVs',
        segmentRevenue: '€1.6B',
        summary: 'Stellantis’s standalone luxury house engineering Italian grand tourers and mid-engine supercars.',
        offerings: [
          {
            id: 'prod-mc20',
            name: 'MC20 & GranTurismo Folgore',
            category: 'Luxury Supercar & GT',
            summary: 'Nettuno twin-turbo V6 supercar and tri-motor 800V all-electric Folgore grand tourer.',
            scaleMetric: 'Hand-built in Modena',
            launched: 2020,
          },
          {
            id: 'prod-grecale',
            name: 'Maserati Grecale',
            category: 'Luxury SUV',
            summary: 'Compact luxury performance SUV offered in mild-hybrid, Trofeo V6, and Folgore electric trims.',
            scaleMetric: 'Core Luxury Volume',
            launched: 2022,
          },
        ],
      },
      {
        id: 'stla-div-leapmotor',
        subsidiaryEntityId: 'stla-leapmotor',
        subsidiaryName: 'Leapmotor International',
        divisionName: 'Export EV Joint Venture & Battery Tech',
        summary: '51%-owned export partnership distributing cost-competitive EVs globally plus ACC European gigafactories.',
        offerings: [
          {
            id: 'prod-c10',
            name: 'Leapmotor C10 & T03',
            category: 'Value Electric Vehicles',
            summary: 'D-segment electric SUV and compact city EV sold through Stellantis’s European & global dealer networks.',
            scaleMetric: '350+ European dealers',
            launched: 2024,
          },
          {
            id: 'prod-stla-arch',
            name: 'STLA Platforms & Free2move',
            category: 'EV Architecture & Mobility',
            summary: 'Four modular BEV-by-design platforms (Small, Medium, Large, Frame) plus Free2move fleet services.',
            scaleMetric: 'Up to 800km BEV range',
            launched: 2023,
          },
        ],
      },
    ],
  },
  lvmh: {
    corporationId: 'lvmh',
    headline: '75 Heritage Maisons Across Couture, Jewelry, Spirits & Prestige Beauty',
    divisions: [
      {
        id: 'lvmh-div-lv',
        subsidiaryEntityId: 'lvmh-lv',
        subsidiaryName: 'Louis Vuitton Malletier',
        divisionName: 'Leather Goods, Trunks & Ready-to-Wear',
        segmentRevenue: '€21.5B (Est.)',
        summary: 'Flagship Maison combining French artisanal leather ateliers with global direct-to-consumer boutiques.',
        offerings: [
          {
            id: 'prod-lv-leather',
            name: 'Iconic Leather Goods & Trunks',
            category: 'Luxury Leather',
            summary: 'Monogram, Damier, and Capucines leather collections produced across European and U.S. workshops.',
            scaleMetric: '460+ global boutiques',
            launched: 1854,
          },
          {
            id: 'prod-lv-watch',
            name: 'La Fabrique du Temps Horology',
            category: 'High Watchmaking',
            summary: 'Geneva-crafted Tambour mechanical timepieces and high-complication watches.',
            scaleMetric: 'Geneva Manufacture',
            launched: 2002,
          },
        ],
      },
      {
        id: 'lvmh-div-dior',
        subsidiaryEntityId: 'lvmh-dior',
        subsidiaryName: 'Christian Dior Couture',
        divisionName: 'Haute Couture & Accessories',
        summary: 'Parisian couture house anchoring Avenue Montaigne fashion, leather goods, and Dior Joaillerie.',
        offerings: [
          {
            id: 'prod-dior-couture',
            name: 'Lady Dior & Haute Couture',
            category: 'Couture & Leather',
            summary: 'Signature saddlery leather silhouettes, seasonal runway collections, and bespoke couture ateliers.',
            scaleMetric: 'Flagship 30 Montaigne',
            launched: 1946,
          },
        ],
      },
      {
        id: 'lvmh-div-tiffany',
        subsidiaryEntityId: 'lvmh-tiffany',
        subsidiaryName: 'Tiffany & Co.',
        divisionName: 'High Jewelry & Bridal Icons',
        summary: 'American luxury jeweler expanding high-jewelry collections and global Landmark flagships.',
        offerings: [
          {
            id: 'prod-tiffany-hj',
            name: 'Blue Book High Jewelry & Lock / HardWear',
            category: 'Fine & High Jewelry',
            summary: 'Iconic diamond collections and contemporary gold jewelry anchored by Fifth Avenue Landmark.',
            scaleMetric: '300+ global stores',
            launched: 1837,
          },
        ],
      },
      {
        id: 'lvmh-div-sephora',
        subsidiaryEntityId: 'lvmh-sephora',
        subsidiaryName: 'Sephora SAS',
        divisionName: 'Prestige Beauty Omnichannel',
        summary: 'World’s leading curated beauty retailer blending physical boutiques, Kohl’s shop-in-shops, and digital.',
        offerings: [
          {
            id: 'prod-sephora-retail',
            name: 'Sephora Global Retail & Collection',
            category: 'Selective Retailing',
            summary: '340+ prestige skincare, fragrance, and cosmetics brands distributed across 35 markets.',
            scaleMetric: '3,000+ retail doors',
            launched: 1969,
          },
        ],
      },
    ],
  },
  toyota: {
    corporationId: 'toyota',
    headline: 'Multi-Pathway Hybrids, Luxury Mobility, Automotive OS & Keiretsu Components',
    divisions: [
      {
        id: 'toy-div-core',
        subsidiaryEntityId: 'toy-root',
        subsidiaryName: 'Toyota Motor Corp.',
        divisionName: 'Toyota & Lexus Global Vehicles',
        segmentRevenue: '¥41.2T',
        summary: 'High-efficiency hybrid electric, plug-in hybrid, hydrogen fuel-cell, and battery electric lineups.',
        offerings: [
          {
            id: 'prod-toy-hybrid',
            name: 'RAV4, Corolla & Camry Hybrid (HEV)',
            category: 'Electrified Passenger',
            summary: 'Global best-selling fifth-generation hybrid powertrains representing over 40% of global deliveries.',
            scaleMetric: '4.1M+ electrified/yr',
            launched: 1997,
          },
          {
            id: 'prod-lexus',
            name: 'Lexus Luxury Portfolio (RX, NX, RZ)',
            category: 'Luxury Automotive',
            summary: 'Premium electrified SUVs and flagship sedans leading luxury reliability benchmarks.',
            scaleMetric: '825K+ annual units',
            launched: 1989,
          },
        ],
      },
      {
        id: 'toy-div-woven',
        subsidiaryEntityId: 'toy-woven',
        subsidiaryName: 'Woven by Toyota, Inc.',
        divisionName: 'Software-Defined Vehicles & Mobility OS',
        summary: 'Next-generation vehicle operating system and autonomous safety platforms.',
        offerings: [
          {
            id: 'prod-arene',
            name: 'Arene Automotive OS',
            category: 'Vehicle Software',
            summary: 'Modular software development platform decoupling vehicle hardware from over-the-air features.',
            scaleMetric: 'Next-gen BEV Rollout',
            launched: 2025,
          },
        ],
      },
    ],
  },
  airbus: {
    corporationId: 'airbus',
    headline: 'Commercial Airliners, Rotorcraft, Defense Aviation & Orbital Launch Systems',
    divisions: [
      {
        id: 'air-div-comm',
        subsidiaryEntityId: 'air-commercial',
        subsidiaryName: 'Airbus Commercial Aircraft',
        divisionName: 'Single-Aisle & Widebody Jets',
        segmentRevenue: '€50.6B',
        summary: 'Fuel-efficient commercial aircraft families spanning regional jets to ultra-long-range widebodies.',
        offerings: [
          {
            id: 'prod-a320',
            name: 'A320neo & A321XLR Family',
            category: 'Single-Aisle Airliner',
            summary: 'World’s highest-backlog narrowbody family including the 4,700nm trans-Atlantic A321XLR.',
            scaleMetric: '7,000+ aircraft backlog',
            launched: 2016,
          },
          {
            id: 'prod-a350',
            name: 'A350 Widebody & A350F Freighter',
            category: 'Long-Haul Widebody',
            summary: 'Carbon-composite twin-engine long-haul airliner and next-generation dedicated cargo freighter.',
            scaleMetric: '1,300+ firm orders',
            launched: 2015,
          },
        ],
      },
      {
        id: 'air-div-space',
        subsidiaryEntityId: 'air-defence',
        subsidiaryName: 'Airbus Defence & Space',
        divisionName: 'Space Systems & Orbital Launch',
        segmentRevenue: '€12.1B',
        summary: 'European sovereign satellite constellations, military transport, and Ariane 6 orbital launchers.',
        offerings: [
          {
            id: 'prod-ariane6',
            name: 'Ariane 6 Launch System (ArianeGroup)',
            category: 'Orbital Launch',
            summary: 'Heavy-lift European orbital rocket operated via the 50/50 Airbus-Safran ArianeGroup JV.',
            scaleMetric: 'European Space Access',
            launched: 2024,
          },
        ],
      },
    ],
  },
  berkshire: {
    corporationId: 'berkshire',
    headline: 'Direct Insurance, Class I Freight Rail, Regulated Energy & Industrial Metallurgy',
    divisions: [
      {
        id: 'brk-div-ins',
        subsidiaryEntityId: 'brk-geico',
        subsidiaryName: 'GEICO Corporation',
        divisionName: 'Direct Personal Lines Insurance',
        segmentRevenue: '$42.3B',
        summary: 'Low-cost direct-to-consumer private passenger auto and multi-line underwriting.',
        offerings: [
          {
            id: 'prod-geico-auto',
            name: 'GEICO Direct Auto & Telematics',
            category: 'Auto Insurance',
            summary: 'Nationwide personal auto coverage powered by DriveEasy telematics and digital claims.',
            scaleMetric: '16M+ policies in force',
            launched: 1936,
          },
        ],
      },
      {
        id: 'brk-div-rail',
        subsidiaryEntityId: 'brk-bnsf',
        subsidiaryName: 'BNSF Railway Company',
        divisionName: 'North American Freight Corridors',
        segmentRevenue: '$23.6B',
        summary: 'Intermodal container corridors, agricultural grain hauling, and industrial freight rail.',
        offerings: [
          {
            id: 'prod-bnsf-intermodal',
            name: 'BNSF Intermodal & Consumer Freight',
            category: 'Freight Logistics',
            summary: 'West Coast port-to-Midwest transcontinental rail network moving 5M+ intermodal units annually.',
            scaleMetric: '32,500 route miles',
            launched: 1995,
          },
        ],
      },
    ],
  },
  samsung: {
    corporationId: 'samsung',
    headline: 'HBM AI Memory, Foundry Silicon, Galaxy Ecosystem, OLED Panels & Automotive Audio',
    divisions: [
      {
        id: 'sam-div-ds',
        subsidiaryEntityId: 'sam-root',
        subsidiaryName: 'Samsung Electronics',
        divisionName: 'Device Solutions (Memory & Foundry)',
        segmentRevenue: '₩111.1T',
        summary: 'High-bandwidth memory (HBM3E), enterprise SSDs, and gate-all-around (GAA) semiconductor fabrication.',
        offerings: [
          {
            id: 'prod-hbm',
            name: 'HBM3E & DDR5 DRAM',
            category: 'AI Data Center Memory',
            summary: 'Stacked high-bandwidth memory modules engineered for hyperscale AI training accelerators.',
            scaleMetric: '#1 Global DRAM Maker',
            launched: 2024,
          },
          {
            id: 'prod-galaxy',
            name: 'Galaxy S / Z Fold & Galaxy AI',
            category: 'Mobile Devices',
            summary: 'Flagship smartphones, foldables, and wearables integrating on-device multimodal AI.',
            scaleMetric: '220M+ annual shipments',
            launched: 2010,
          },
        ],
      },
      {
        id: 'sam-div-display',
        subsidiaryEntityId: 'sam-display',
        subsidiaryName: 'Samsung Display Co.',
        divisionName: 'Flexible OLED & QD-OLED',
        segmentRevenue: '₩29.2T',
        summary: 'Precision display panels powering flagship smartphones, IT laptops, and reference monitors.',
        offerings: [
          {
            id: 'prod-qdoled',
            name: 'LTPO Flexible OLED & QD-OLED',
            category: 'Display Technology',
            summary: 'Variable-refresh OLED panels supplied to Apple, Samsung MX, and automotive cockpit makers.',
            scaleMetric: '>45% global OLED share',
            launched: 2012,
          },
        ],
      },
    ],
  },
  siemens: {
    corporationId: 'siemens',
    headline: 'Industrial Automation, Xcelerator Digital Twins, Medical Imaging & High-Speed Rail',
    divisions: [
      {
        id: 'sie-div-di',
        subsidiaryEntityId: 'sie-digital',
        subsidiaryName: 'Siemens Digital Industries',
        divisionName: 'Factory Automation & Industrial Software',
        segmentRevenue: '€18.5B',
        summary: 'Programmable logic controllers, industrial digital twins, and semiconductor EDA design suites.',
        offerings: [
          {
            id: 'prod-xcelerator',
            name: 'Siemens Xcelerator & Teamcenter PLM',
            category: 'Industrial Software',
            summary: 'Open digital business platform unifying CAD, simulation, and shop-floor IoT telemetry.',
            scaleMetric: '100K+ enterprise clients',
            launched: 2022,
          },
          {
            id: 'prod-simatic',
            name: 'SIMATIC Industrial PLC Suite',
            category: 'Factory Automation',
            summary: 'Global benchmark industrial controllers running automotive, pharma, and logistics lines.',
            scaleMetric: 'Global #1 PLC Share',
            launched: 1958,
          },
        ],
      },
      {
        id: 'sie-div-health',
        subsidiaryEntityId: 'sie-health',
        subsidiaryName: 'Siemens Healthineers AG',
        divisionName: 'Medical Imaging & Oncology',
        segmentRevenue: '€22.4B',
        summary: 'Photon-counting CT scanners, 7-Tesla MRI systems, and Varian radiation oncology platforms.',
        offerings: [
          {
            id: 'prod-magnetom',
            name: 'MAGNETOM MRI & NAEOTOM Alpha CT',
            category: 'Diagnostic Imaging',
            summary: 'Clinical photon-counting CT and ultra-high-field MRI deployed in research hospitals worldwide.',
            scaleMetric: '70%+ clinical decisions touched',
            launched: 2021,
          },
        ],
      },
    ],
  },
  ...GLOBAL_PEER_PRODUCTS,
  ...SOUTH_AFRICA_PRODUCTS,
};
