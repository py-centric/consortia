import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  RelationshipKind,
} from '../types/corporate.ts';

export interface CuratedNestedNodeSpec {
  entity: CorporateEntity;
  parentId: string;
  relationshipKind: RelationshipKind;
  relationshipLabel: string;
  ownershipPct?: number;
}

/**
 * Multi-tier nested structure catalog providing recursive sub-entities
 * (Tier 2 -> Tier 3 -> Tier 4) for major corporate divisions such as
 * Groupe PSA (Peugeot -> Peugeot Sport -> E-Lion Lab, Citroën -> Citroën Ami,
 * Opel -> Vauxhall, DS Automobiles), FCA US (Jeep -> Wagoneer / 4xe, Ram, Dodge, Chrysler),
 * Stellantis Italy (Fiat -> Abarth, Alfa Romeo, Lancia), Alphabet (Google LLC ->
 * Google Cloud -> Mandiant / Vertex AI, Google DeepMind -> Isomorphic Labs / AlphaFold,
 * YouTube -> YouTube TV), LVMH Maisons, and Toyota / Naspers / Berkshire sub-tiers.
 */
export const CURATED_NESTED_SUB_ENTITIES: Record<string, CuratedNestedNodeSpec[]> = {
  stellantis: [
    // Tier 2 under PSA Europe (stla-psa)
    {
      parentId: 'stla-psa',
      relationshipKind: 'owns',
      relationshipLabel: '100% Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-peugeot',
        name: 'Automobiles Peugeot',
        type: 'subsidiary',
        roleOrSector: 'French Volume & E-Lion EV Marque',
        jurisdiction: 'Sochaux / Poissy, France',
        summary:
          'Founding PSA marque producing the E-208, E-2008, E-3008, and E-5008 SUVs on STLA Medium architectures alongside commercial vans.',
        ownershipPct: 100,
        revenue: '€24.2B',
        metricLabel: 'Flagships',
        metricValue: 'E-3008 · E-208 · 9X8',
        sinceYear: 1810,
        affiliations: ['Peugeot Sport 9X8', 'Peugeot Motocycles', 'E-Lion Project'],
      },
    },
    {
      parentId: 'stla-psa',
      relationshipKind: 'owns',
      relationshipLabel: '100% Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-citroen',
        name: 'Automobiles Citroën',
        type: 'subsidiary',
        roleOrSector: 'Accessible European Comfort & EV Marque',
        jurisdiction: 'Poissy, France',
        summary:
          'French automotive marque pioneering accessible electric mobility with the ë-C3, ë-C4,Ami micro-EV, and Advanced Comfort suspension systems.',
        ownershipPct: 100,
        revenue: '€13.8B',
        metricLabel: 'Core Lineup',
        metricValue: 'ë-C3 · ë-C4 · Ami',
        sinceYear: 1919,
        affiliations: ['Citroën Ami Micro-Mobility', 'Citroën Pro LCV'],
      },
    },
    {
      parentId: 'stla-psa',
      relationshipKind: 'owns',
      relationshipLabel: '100% Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-opel',
        name: 'Opel Automobile GmbH',
        type: 'subsidiary',
        roleOrSector: 'German Engineering & Vauxhall Group',
        jurisdiction: 'Rüsselsheim, Germany',
        summary:
          'German automotive subsidiary acquired by Groupe PSA in 2017, overseeing Opel across continental Europe and sister brand Vauxhall in the UK.',
        ownershipPct: 100,
        revenue: '€14.6B',
        metricLabel: 'Models',
        metricValue: 'Corsa Electric · Grandland',
        sinceYear: 1862,
        affiliations: ['Vauxhall Motors UK', 'Opel GSe Electrified'],
      },
    },
    {
      parentId: 'stla-psa',
      relationshipKind: 'owns',
      relationshipLabel: '100% Luxury Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-ds',
        name: 'DS Automobiles',
        type: 'subsidiary',
        roleOrSector: 'French Avant-Garde Luxury Marque',
        jurisdiction: 'Paris, France',
        summary:
          'Standalone Parisian luxury marque spun out from Citroën inside Groupe PSA, building the DS 4, DS 7, and DS N°8 flagship electric fastback.',
        ownershipPct: 100,
        revenue: '€3.4B',
        metricLabel: 'Positioning',
        metricValue: 'French Savoir-Faire Luxury',
        sinceYear: 2014,
        affiliations: ['DS Performance Formula E', 'DS Design Studio Paris'],
      },
    },

    // Tier 3 under Automobiles Peugeot (stla-peugeot)
    {
      parentId: 'stla-peugeot',
      relationshipKind: 'owns',
      relationshipLabel: '100% Motorsport & R&D',
      ownershipPct: 100,
      entity: {
        id: 'stla-peugeot-sport',
        name: 'Peugeot Sport & 9X8 Hypercar',
        type: 'subsidiary',
        roleOrSector: 'WEC Hypercar & Hybrid Powertrain Division',
        jurisdiction: 'Versailles-Satory, France',
        summary:
          'High-performance engineering division developing the 9X8 Le Mans Hypercar and transferring high-voltage silicon-carbide inverter technology to road cars.',
        ownershipPct: 100,
        metricLabel: 'Program',
        metricValue: 'FIA WEC 9X8 Hybrid',
        sinceYear: 1981,
        affiliations: ['E-Lion Powertrain Lab', 'FIA WEC Factory Team'],
      },
    },
    {
      parentId: 'stla-peugeot',
      relationshipKind: 'joint-venture',
      relationshipLabel: '50% Two-Wheeler JV',
      ownershipPct: 50,
      entity: {
        id: 'stla-peugeot-motocycles',
        name: 'Peugeot Motocycles',
        type: 'partner',
        roleOrSector: 'Urban Scooters & Electric Two-Wheelers',
        jurisdiction: 'Mandeure, France',
        summary:
          'Historic two-wheeler manufacturer operating under Peugeot brand licensing and joint equity stewardship in Mandeure, Doubs.',
        ownershipPct: 50,
        metricLabel: 'Portfolio',
        metricValue: 'XP400 · e-Streetzone',
        sinceYear: 1898,
      },
    },
    {
      parentId: 'stla-peugeot',
      relationshipKind: 'owns',
      relationshipLabel: '100% Design Studio',
      ownershipPct: 100,
      entity: {
        id: 'stla-peugeot-design',
        name: 'Peugeot Design Lab',
        type: 'subsidiary',
        roleOrSector: 'Global Brand & Industrial Design Studio',
        jurisdiction: 'Vélizy-Villacoublay, France',
        summary:
          'Industrial design studio crafting the Inception Concept, Hypersquare steer-by-wire cabin architecture, and external client mobility products.',
        ownershipPct: 100,
        metricLabel: 'Specialty',
        metricValue: 'Hypersquare & i-Cockpit',
        sinceYear: 2012,
      },
    },

    // Tier 4 under Peugeot Sport (stla-peugeot-sport)
    {
      parentId: 'stla-peugeot-sport',
      relationshipKind: 'owns',
      relationshipLabel: '100% Advanced Lab',
      ownershipPct: 100,
      entity: {
        id: 'stla-peugeot-elion',
        name: 'E-Lion 800V Powertrain Lab',
        type: 'subsidiary',
        roleOrSector: '800V Silicon-Carbide & Battery Telemetry Unit',
        jurisdiction: 'Satory, France',
        summary:
          'Specialized sub-unit translating endurance racing battery management systems (BMS) into next-generation STLA Medium/Large passenger drivetrains.',
        ownershipPct: 100,
        metricLabel: 'Architecture',
        metricValue: '800V SiC Inverter',
        sinceYear: 2023,
      },
    },

    // Tier 3 under Automobiles Citroën (stla-citroen)
    {
      parentId: 'stla-citroen',
      relationshipKind: 'owns',
      relationshipLabel: '100% Micro-Mobility',
      ownershipPct: 100,
      entity: {
        id: 'stla-citroen-ami',
        name: 'Citroën Ami Urban Micro-Mobility',
        type: 'subsidiary',
        roleOrSector: 'Light Electric Quadricycles & Shared Fleet',
        jurisdiction: 'Paris, France',
        summary:
          'Dedicated urban micro-mobility unit commercializing the symmetrical two-seat Citroën Ami electric quadricycle across European city centers.',
        ownershipPct: 100,
        metricLabel: 'Category',
        metricValue: 'L6e Urban Micro-EV',
        sinceYear: 2020,
      },
    },
    {
      parentId: 'stla-citroen',
      relationshipKind: 'owns',
      relationshipLabel: '100% Commercial Fleet',
      ownershipPct: 100,
      entity: {
        id: 'stla-citroen-pro',
        name: 'Citroën Pro Commercial Vans',
        type: 'subsidiary',
        roleOrSector: 'ë-Berlingo, ë-Jumpy & ë-Jumper LCVs',
        jurisdiction: 'Hordain, France',
        summary:
          'Light commercial vehicle unit producing battery-electric and hydrogen fuel-cell delivery vans within the Stellantis Pro One industrial footprint.',
        ownershipPct: 100,
        metricLabel: 'Fleet Line',
        metricValue: 'ë-Berlingo · ë-Jumpy H2',
        sinceYear: 1996,
      },
    },

    // Tier 3 under Opel Automobile GmbH (stla-opel)
    {
      parentId: 'stla-opel',
      relationshipKind: 'owns',
      relationshipLabel: '100% UK Sister Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-vauxhall',
        name: 'Vauxhall Motors Ltd.',
        type: 'subsidiary',
        roleOrSector: 'British Passenger & Electric Van Marque',
        jurisdiction: 'Luton / Ellesmere Port, United Kingdom',
        summary:
          'Historic British automotive brand operating under Opel/PSA Europe, manufacturing electric commercial vans at the Ellesmere Port EV plant.',
        ownershipPct: 100,
        metricLabel: 'UK EV Hub',
        metricValue: 'Ellesmere Port Plant',
        sinceYear: 1857,
      },
    },
    {
      parentId: 'stla-opel',
      relationshipKind: 'owns',
      relationshipLabel: '100% Performance Unit',
      ownershipPct: 100,
      entity: {
        id: 'stla-opel-gse',
        name: 'Opel GSe & Special Vehicles',
        type: 'subsidiary',
        roleOrSector: 'Grand Sport Electric & Authority Fleet Unit',
        jurisdiction: 'Rüsselsheim, Germany',
        summary:
          'German performance and special-purpose engineering subsidiary building Grand Sport Electric (GSe) models and municipal fleet conversions.',
        ownershipPct: 100,
        metricLabel: 'Sub-Brand',
        metricValue: 'Grand Sport Electric',
        sinceYear: 2022,
      },
    },

    // Tier 3 under DS Automobiles (stla-ds)
    {
      parentId: 'stla-ds',
      relationshipKind: 'owns',
      relationshipLabel: '100% Formula E Lab',
      ownershipPct: 100,
      entity: {
        id: 'stla-ds-performance',
        name: 'DS Performance Formula E',
        type: 'subsidiary',
        roleOrSector: 'ABB FIA Formula E Championship Powertrain Unit',
        jurisdiction: 'Satory, France',
        summary:
          'Double championship-winning Formula E electric racing division developing high-efficiency regenerative braking algorithms for DS road models.',
        ownershipPct: 100,
        metricLabel: 'Titles',
        metricValue: '2× Formula E Champions',
        sinceYear: 2015,
      },
    },

    // Tier 2 under FCA US LLC (stla-fca-us)
    {
      parentId: 'stla-fca-us',
      relationshipKind: 'owns',
      relationshipLabel: '100% Global SUV Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-jeep',
        name: 'Jeep Global',
        type: 'subsidiary',
        roleOrSector: '4x4 SUVs, Wagoneer & 4xe Electrified',
        jurisdiction: 'Toledo, Ohio, United States',
        summary:
          'Stellantis’s highest-revenue global SUV marque manufacturing Wrangler, Grand Cherokee, Wagoneer, Avenger, and Recon 4xe.',
        ownershipPct: 100,
        revenue: '€31.0B',
        metricLabel: 'Flagships',
        metricValue: 'Wrangler · Grand Cherokee',
        sinceYear: 1941,
        affiliations: ['Wagoneer Luxury', 'Jeep 4xe Electrification'],
      },
    },
    {
      parentId: 'stla-fca-us',
      relationshipKind: 'owns',
      relationshipLabel: '100% Truck Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-ram',
        name: 'Ram Trucks',
        type: 'subsidiary',
        roleOrSector: 'Full-Size Pickups & ProMaster Commercial',
        jurisdiction: 'Auburn Hills, Michigan, United States',
        summary:
          'Dedicated North American truck marque producing the Ram 1500, Heavy Duty 2500/3500, Ramcharger range-extended EV, and ProMaster vans.',
        ownershipPct: 100,
        revenue: '€21.4B',
        metricLabel: 'Core Line',
        metricValue: 'Ram 1500 · Ramcharger',
        sinceYear: 2009,
      },
    },
    {
      parentId: 'stla-fca-us',
      relationshipKind: 'owns',
      relationshipLabel: '100% Performance Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-dodge',
        name: 'Dodge Performance',
        type: 'subsidiary',
        roleOrSector: 'American Performance & Charger Daytona EV',
        jurisdiction: 'Auburn Hills, Michigan, United States',
        summary:
          'American performance marque launching the multi-energy STLA Large Dodge Charger Daytona Scat Pack EV and SIXPACK twin-turbo lineup.',
        ownershipPct: 100,
        revenue: '€7.8B',
        metricLabel: 'Platform',
        metricValue: 'STLA Large Muscle',
        sinceYear: 1900,
      },
    },
    {
      parentId: 'stla-fca-us',
      relationshipKind: 'owns',
      relationshipLabel: '100% Passenger Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-chrysler',
        name: 'Chrysler Brand',
        type: 'subsidiary',
        roleOrSector: 'Pacifica Hybrid & Halcyon EV Mobility',
        jurisdiction: 'Auburn Hills, Michigan, United States',
        summary:
          'Heritage American marque producing the Pacifica Plug-In Hybrid minivan and developing next-generation STLA Large electric crossovers.',
        ownershipPct: 100,
        revenue: '€3.3B',
        metricLabel: 'Core Model',
        metricValue: 'Pacifica Plug-In Hybrid',
        sinceYear: 1925,
      },
    },

    // Tier 3 under Jeep Global (stla-jeep)
    {
      parentId: 'stla-jeep',
      relationshipKind: 'owns',
      relationshipLabel: '100% Luxury Sub-Brand',
      ownershipPct: 100,
      entity: {
        id: 'stla-jeep-wagoneer',
        name: 'Wagoneer by Jeep',
        type: 'subsidiary',
        roleOrSector: 'Full-Size Luxury SUVs & Wagoneer S EV',
        jurisdiction: 'Warren, Michigan, United States',
        summary:
          'Premium American luxury extension of Jeep building the Grand Wagoneer and the 600-hp all-electric Wagoneer S.',
        ownershipPct: 100,
        metricLabel: 'Flagship EV',
        metricValue: 'Wagoneer S (600 hp)',
        sinceYear: 2021,
      },
    },
    {
      parentId: 'stla-jeep',
      relationshipKind: 'owns',
      relationshipLabel: '100% Off-Road EV Unit',
      ownershipPct: 100,
      entity: {
        id: 'stla-jeep-4xe',
        name: 'Jeep 4xe Electrified Trail',
        type: 'subsidiary',
        roleOrSector: 'Plug-In Hybrid & Solar Trail Charging Network',
        jurisdiction: 'Toledo, Ohio, United States',
        summary:
          'Electrified off-road engineering division behind America’s best-selling PHEV (Wrangler 4xe) and the upcoming Jeep Recon EV.',
        ownershipPct: 100,
        metricLabel: 'Market Position',
        metricValue: '#1 US PHEV Lineup',
        sinceYear: 2020,
      },
    },

    // Tier 2 under Fiat, Alfa Romeo & Lancia (stla-italy)
    {
      parentId: 'stla-italy',
      relationshipKind: 'owns',
      relationshipLabel: '100% Global Volume Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-fiat',
        name: 'Fiat Automobiles S.p.A.',
        type: 'subsidiary',
        roleOrSector: '500e, Grande Panda & LatAm Market Leader',
        jurisdiction: 'Turin, Italy',
        summary:
          'Stellantis’s highest-volume marque globally (>1.3M annual units), leading market share in Brazil, Italy, and Turkey alongside the 500e and Grande Panda.',
        ownershipPct: 100,
        revenue: '€18.5B',
        metricLabel: 'Annual Volume',
        metricValue: '1.35M Vehicles',
        sinceYear: 1899,
      },
    },
    {
      parentId: 'stla-italy',
      relationshipKind: 'owns',
      relationshipLabel: '100% Sport Luxury Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-alfa-romeo',
        name: 'Alfa Romeo S.p.A.',
        type: 'subsidiary',
        roleOrSector: 'Italian Sport Sedans, SUVs & 33 Stradale',
        jurisdiction: 'Turin / Arese, Italy',
        summary:
          'Iconic Milanese sport luxury marque producing the Giulia, Stelvio, Tonale, Junior Elettrica, and custom-built 33 Stradale halo supercar.',
        ownershipPct: 100,
        revenue: '€4.4B',
        metricLabel: 'Halo Model',
        metricValue: '33 Stradale · Junior',
        sinceYear: 1910,
      },
    },
    {
      parentId: 'stla-italy',
      relationshipKind: 'owns',
      relationshipLabel: '100% Premium Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-lancia',
        name: 'Lancia Automobiles',
        type: 'subsidiary',
        roleOrSector: 'European Premium Revival & New Ypsilon',
        jurisdiction: 'Turin, Italy',
        summary:
          'Heritage Italian marque undergoing a European premium renaissance anchored by the new Lancia Ypsilon HF and upcoming Gamma flagship.',
        ownershipPct: 100,
        revenue: '€1.9B',
        metricLabel: 'Revival Model',
        metricValue: 'New Ypsilon HF',
        sinceYear: 1906,
      },
    },

    // Tier 3 under Fiat Automobiles S.p.A. (stla-fiat)
    {
      parentId: 'stla-fiat',
      relationshipKind: 'owns',
      relationshipLabel: '100% Scorpion Sub-Marque',
      ownershipPct: 100,
      entity: {
        id: 'stla-abarth',
        name: 'Abarth & C. S.p.A.',
        type: 'subsidiary',
        roleOrSector: 'Abarth 500e & 600e Performance Hot Hatches',
        jurisdiction: 'Turin, Italy',
        summary:
          'High-performance Scorpion tuning and motorsport subsidiary transforming Fiat 500e and 600e platforms into track-tuned electric hot hatches.',
        ownershipPct: 100,
        metricLabel: 'Flagship',
        metricValue: 'Abarth 600e Scorpionissima',
        sinceYear: 1949,
      },
    },
  ],

  alphabet: [
    // Tier 2 under Google LLC (alph-google)
    {
      parentId: 'alph-google',
      relationshipKind: 'owns',
      relationshipLabel: '100% Cloud Division',
      ownershipPct: 100,
      entity: {
        id: 'alph-cloud',
        name: 'Google Cloud Platform (GCP)',
        type: 'subsidiary',
        roleOrSector: 'Enterprise Cloud, Vertex AI & Workspace',
        jurisdiction: 'Sunnyvale, California, United States',
        summary:
          'Enterprise cloud infrastructure, Vertex AI model platform, custom TPU v5p/Trillium compute clusters, and Google Workspace productivity suite.',
        ownershipPct: 100,
        revenue: '$43.2B',
        metricLabel: 'Growth Driver',
        metricValue: 'Vertex AI & Cloud TPU',
        sinceYear: 2008,
      },
    },
    // Tier 3 under Google Cloud Platform (alph-cloud)
    {
      parentId: 'alph-cloud',
      relationshipKind: 'owns',
      relationshipLabel: '100% Security Unit',
      ownershipPct: 100,
      entity: {
        id: 'alph-mandiant',
        name: 'Mandiant Cybersecurity',
        type: 'subsidiary',
        roleOrSector: 'Nation-State Threat Intelligence & Incident Response',
        jurisdiction: 'Reston, Virginia, United States',
        summary:
          'Cyber defense and threat intelligence subsidiary acquired for $5.4B and integrated into Google Cloud Security Operations.',
        ownershipPct: 100,
        metricLabel: 'Acquisition',
        metricValue: '$5.4B Cloud Security',
        sinceYear: 2022,
      },
    },
    // Tier 3 under Google DeepMind (alph-deepmind)
    {
      parentId: 'alph-deepmind',
      relationshipKind: 'owns',
      relationshipLabel: '100% Bio-AI Spinout',
      ownershipPct: 100,
      entity: {
        id: 'alph-isomorphic',
        name: 'Isomorphic Labs',
        type: 'subsidiary',
        roleOrSector: 'AlphaFold 3 Drug Discovery & Molecular Design',
        jurisdiction: 'London, United Kingdom',
        summary:
          'AI-first drug discovery subsidiary founded by Demis Hassabis applying AlphaFold 3 to small-molecule therapeutics with Eli Lilly and Novartis.',
        ownershipPct: 100,
        metricLabel: 'Platform',
        metricValue: 'AlphaFold 3 Therapeutics',
        sinceYear: 2021,
      },
    },
    // Tier 3 under YouTube LLC (alph-youtube)
    {
      parentId: 'alph-youtube',
      relationshipKind: 'owns',
      relationshipLabel: '100% Subscription Unit',
      ownershipPct: 100,
      entity: {
        id: 'alph-youtube-tv',
        name: 'YouTube TV & NFL Sunday Ticket',
        type: 'subsidiary',
        roleOrSector: 'Live Multichannel Television & Sports Streaming',
        jurisdiction: 'San Bruno, California, United States',
        summary:
          'Over-the-top live television and exclusive NFL Sunday Ticket subscription business serving over 8 million paid US households.',
        ownershipPct: 100,
        metricLabel: 'Subscribers',
        metricValue: '8M+ Live TV Homes',
        sinceYear: 2017,
      },
    },
  ],

  lvmh: [
    // Tier 2 under Fashion & Leather Goods (lvmh-fashion)
    {
      parentId: 'lvmh-fashion',
      relationshipKind: 'owns',
      relationshipLabel: '100% Flagship Maison',
      ownershipPct: 100,
      entity: {
        id: 'lvmh-lv',
        name: 'Louis Vuitton Malletier',
        type: 'subsidiary',
        roleOrSector: 'Trunkmaking, Leather Goods & Couture',
        jurisdiction: 'Paris, France',
        summary:
          'World’s largest luxury fashion brand by revenue and operating profit, operating exclusive direct-to-consumer boutiques globally.',
        ownershipPct: 100,
        revenue: '€21.0B+',
        metricLabel: 'Creative Leads',
        metricValue: 'N. Ghesquière · Pharrell',
        sinceYear: 1854,
      },
    },
    {
      parentId: 'lvmh-fashion',
      relationshipKind: 'owns',
      relationshipLabel: '100% Couture Maison',
      ownershipPct: 100,
      entity: {
        id: 'lvmh-dior',
        name: 'Christian Dior Couture',
        type: 'subsidiary',
        roleOrSector: 'Haute Couture, Leather & Ready-to-Wear',
        jurisdiction: '30 Avenue Montaigne, Paris, France',
        summary:
          'Iconic Parisian couture house wholly consolidated into LVMH Fashion & Leather Goods since 2017.',
        ownershipPct: 100,
        revenue: '€9.5B',
        metricLabel: 'Founded',
        metricValue: '1946 · Avenue Montaigne',
        sinceYear: 1946,
      },
    },
    {
      parentId: 'lvmh-fashion',
      relationshipKind: 'owns',
      relationshipLabel: '100% Roman Maison',
      ownershipPct: 100,
      entity: {
        id: 'lvmh-fendi',
        name: 'Fendi S.r.l.',
        type: 'subsidiary',
        roleOrSector: 'Roman Leather Goods, Baguette & Fur Couture',
        jurisdiction: 'Palazzo della Civiltà Italiana, Rome, Italy',
        summary:
          'Roman luxury house renowned for the Baguette and Peekaboo leather icons and artisanal fur craftsmanship.',
        ownershipPct: 100,
        metricLabel: 'Headquarters',
        metricValue: 'Rome, Italy',
        sinceYear: 1925,
      },
    },
    // Tier 3 under Louis Vuitton Malletier (lvmh-lv)
    {
      parentId: 'lvmh-lv',
      relationshipKind: 'owns',
      relationshipLabel: '100% Artisanal Workshops',
      ownershipPct: 100,
      entity: {
        id: 'lvmh-lv-ateliers',
        name: 'Les Ateliers Louis Vuitton',
        type: 'subsidiary',
        roleOrSector: 'French Leather & High Watchmaking Manufactures',
        jurisdiction: 'Asnières-sur-Seine / Geneva',
        summary:
          'Network of historic French leather goods workshops and La Fabrique du Temps Louis Vuitton high-horology manufacture in Geneva.',
        ownershipPct: 100,
        metricLabel: 'Workshops',
        metricValue: 'Asnières · Geneva',
        sinceYear: 1859,
      },
    },
  ],
};

/**
 * Enriches a corporation with curated multi-tier nested sub-entities (and
 * automatic affiliation sub-nodes for any subsidiary that has affiliations
 * but no explicit child edges yet), without mutating the base corporation.
 */
export function getEnrichedCorporationWithNestedStructure(
  corporation: Corporation
): Corporation {
  const existingEntityIds = new Set(corporation.entities.map((e) => e.id));
  const existingEdgeIds = new Set(corporation.edges.map((e) => e.id));
  const extraEntities: CorporateEntity[] = [];
  const extraEdges: CorporateEdge[] = [];

  const curatedList = CURATED_NESTED_SUB_ENTITIES[corporation.id] ?? [];
  for (const spec of curatedList) {
    const parentExists =
      existingEntityIds.has(spec.parentId) ||
      extraEntities.some((e) => e.id === spec.parentId);
    if (!parentExists) continue;

    if (!existingEntityIds.has(spec.entity.id)) {
      extraEntities.push(spec.entity);
      existingEntityIds.add(spec.entity.id);
    }

    const edgeId = `nested-edge-${spec.parentId}-${spec.entity.id}`;
    if (!existingEdgeIds.has(edgeId)) {
      extraEdges.push({
        id: edgeId,
        source: spec.parentId,
        target: spec.entity.id,
        kind: spec.relationshipKind,
        label: spec.relationshipLabel,
        ownershipPct: spec.ownershipPct ?? spec.entity.ownershipPct,
      });
      existingEdgeIds.add(edgeId);
    }
  }

  // Also synthesize expandable sub-nodes for any Tier-1 subsidiary that has affiliations
  // and does not yet have any child ownership/JV edges, so every corporation supports nesting.
  const allEdgesSoFar = [...corporation.edges, ...extraEdges];
  const parentsWithChildren = new Set<string>();
  for (const edge of allEdgesSoFar) {
    if (edge.kind === 'owns' || edge.kind === 'joint-venture') {
      parentsWithChildren.add(edge.source);
    }
  }

  for (const entity of corporation.entities) {
    if (
      entity.id === corporation.rootEntityId ||
      entity.type !== 'subsidiary' ||
      parentsWithChildren.has(entity.id) ||
      !entity.affiliations ||
      entity.affiliations.length === 0
    ) {
      continue;
    }

    entity.affiliations.slice(0, 3).forEach((affName, idx) => {
      const slug = affName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28);
      const subId = `${entity.id}-sub-${slug || idx + 1}`;
      if (existingEntityIds.has(subId)) return;

      const subEntity: CorporateEntity = {
        id: subId,
        name: affName,
        type: 'subsidiary',
        roleOrSector: `${entity.name} Operating Unit`,
        jurisdiction: entity.jurisdiction,
        summary: `Nested operating brand and business division within ${entity.name} (${corporation.name}).`,
        ownershipPct: 100,
        metricLabel: 'Parent Division',
        metricValue: entity.name,
        sinceYear: entity.sinceYear,
      };
      extraEntities.push(subEntity);
      existingEntityIds.add(subId);

      const edgeId = `nested-aff-edge-${entity.id}-${subId}`;
      extraEdges.push({
        id: edgeId,
        source: entity.id,
        target: subId,
        kind: 'owns',
        label: '100% Operating Unit',
        ownershipPct: 100,
      });
      existingEdgeIds.add(edgeId);
    });
  }

  if (extraEntities.length === 0 && extraEdges.length === 0) {
    return corporation;
  }

  return {
    ...corporation,
    entities: [...corporation.entities, ...extraEntities],
    edges: [...corporation.edges, ...extraEdges],
  };
}

export interface NestedHierarchyIndex {
  parentByEntityId: Map<string, string | null>;
  childrenByEntityId: Map<string, CorporateEntity[]>;
  descendantIdsByEntityId: Map<string, string[]>;
  depthByEntityId: Map<string, number>;
  lineageByEntityId: Map<string, CorporateEntity[]>;
  expandableParentIds: string[];
  maxDepth: number;
}

/**
 * Indexes the full multi-tier ownership/JV hierarchy of a corporation.
 * Depth 0 = rootEntityId
 * Depth 1 = direct subsidiaries/partners/executives/board connected to root
 * Depth 2 = children of Depth 1 (e.g., Peugeot, Citroën, Opel under PSA Europe)
 * Depth 3 = children of Depth 2 (e.g., Peugeot Sport under Peugeot; Vauxhall under Opel)
 * Depth 4+ = deeper nested sub-units ("and so on and so forth")
 */
export function buildNestedHierarchyIndex(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootEntityId: string
): NestedHierarchyIndex {
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const parentByEntityId = new Map<string, string | null>();
  const childrenByEntityId = new Map<string, CorporateEntity[]>();

  for (const entity of entities) {
    parentByEntityId.set(entity.id, null);
    childrenByEntityId.set(entity.id, []);
  }

  // Build directed ownership / JV parent mapping
  // Prefer non-root parent when an entity has a specific division parent, or root if direct
  for (const edge of edges) {
    if (edge.kind !== 'owns' && edge.kind !== 'joint-venture') continue;
    if (!entityMap.has(edge.source) || !entityMap.has(edge.target)) continue;
    if (edge.target === rootEntityId) continue;

    const currentParent = parentByEntityId.get(edge.target);
    // If no parent recorded yet, or currentParent is root and we found a more specific sub-division parent
    if (!currentParent || (currentParent === rootEntityId && edge.source !== rootEntityId)) {
      parentByEntityId.set(edge.target, edge.source);
    }
  }

  for (const [childId, parentId] of parentByEntityId.entries()) {
    if (parentId && childrenByEntityId.has(parentId)) {
      const childEntity = entityMap.get(childId);
      if (childEntity) {
        childrenByEntityId.get(parentId)!.push(childEntity);
      }
    }
  }

  const depthByEntityId = new Map<string, number>();
  const lineageByEntityId = new Map<string, CorporateEntity[]>();
  let maxDepth = 0;

  for (const entity of entities) {
    if (entity.id === rootEntityId) {
      depthByEntityId.set(entity.id, 0);
      lineageByEntityId.set(entity.id, [entity]);
      continue;
    }

    const chain: CorporateEntity[] = [entity];
    const visited = new Set<string>([entity.id]);
    let cursor = parentByEntityId.get(entity.id);

    while (cursor && entityMap.has(cursor) && !visited.has(cursor)) {
      visited.add(cursor);
      chain.unshift(entityMap.get(cursor)!);
      if (cursor === rootEntityId) break;
      cursor = parentByEntityId.get(cursor);
    }

    const rootEntity = entityMap.get(rootEntityId);
    if (rootEntity && chain[0]?.id !== rootEntityId) {
      chain.unshift(rootEntity);
    }

    const depth = Math.max(1, chain.length - 1);
    depthByEntityId.set(entity.id, depth);
    lineageByEntityId.set(entity.id, chain);
    if (depth > maxDepth) {
      maxDepth = depth;
    }
  }

  const descendantIdsByEntityId = new Map<string, string[]>();
  const collectDescendants = (nodeId: string, seen: Set<string>): string[] => {
    const direct = childrenByEntityId.get(nodeId) ?? [];
    const acc: string[] = [];
    for (const child of direct) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      acc.push(child.id);
      acc.push(...collectDescendants(child.id, seen));
    }
    return acc;
  };

  const expandableParentIds: string[] = [];
  for (const entity of entities) {
    const desc = collectDescendants(entity.id, new Set([entity.id]));
    descendantIdsByEntityId.set(entity.id, desc);
    if (entity.id !== rootEntityId && (childrenByEntityId.get(entity.id)?.length ?? 0) > 0) {
      expandableParentIds.push(entity.id);
    }
  }

  return {
    parentByEntityId,
    childrenByEntityId,
    descendantIdsByEntityId,
    depthByEntityId,
    lineageByEntityId,
    expandableParentIds,
    maxDepth,
  };
}

/**
 * Filters a corporation's entities and edges according to which nested parent nodes
 * are currently expanded (`expandedNodeIds`).
 *
 * Rules:
 * - Depth 0 (root) and Depth 1 (direct children of root, board, executives, upstream stakeholders)
 *   are always visible.
 * - Any entity at Depth >= 2 is visible if and only if ALL of its non-root ancestors
 *   in `lineageByEntityId` are in `expandedNodeIds` (or if the entity / one of its descendants
 *   is in `forceRevealEntityIds`, e.g. active selection or search match).
 */
export function filterGraphByNestedExpansion(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootEntityId: string,
  expandedNodeIds: ReadonlySet<string>,
  forceRevealEntityIds: ReadonlySet<string> = new Set()
): {
  visibleEntities: CorporateEntity[];
  visibleEdges: CorporateEdge[];
  hierarchyIndex: NestedHierarchyIndex;
  effectiveExpandedIds: Set<string>;
} {
  const hierarchyIndex = buildNestedHierarchyIndex(entities, edges, rootEntityId);
  const effectiveExpandedIds = new Set<string>(expandedNodeIds);

  // Any entity in forceRevealEntityIds automatically expands its ancestor chain
  for (const revealId of forceRevealEntityIds) {
    const lineage = hierarchyIndex.lineageByEntityId.get(revealId) ?? [];
    // All ancestors except the leaf itself must be expanded to reveal leaf
    for (let i = 0; i < lineage.length - 1; i++) {
      const ancestor = lineage[i];
      if (ancestor.id !== rootEntityId) {
        effectiveExpandedIds.add(ancestor.id);
      }
    }
  }

  const visibleEntities = entities.filter((entity) => {
    const depth = hierarchyIndex.depthByEntityId.get(entity.id) ?? 1;
    if (depth <= 1) return true;

    const lineage = hierarchyIndex.lineageByEntityId.get(entity.id) ?? [];
    // Check that every intermediate ancestor (index 1 .. lineage.length - 2) is expanded
    for (let i = 1; i < lineage.length - 1; i++) {
      if (!effectiveExpandedIds.has(lineage[i].id)) {
        return false;
      }
    }
    return true;
  });

  const visibleIdSet = new Set(visibleEntities.map((e) => e.id));
  const visibleEdges = edges.filter(
    (edge) => visibleIdSet.has(edge.source) && visibleIdSet.has(edge.target)
  );

  return {
    visibleEntities,
    visibleEdges,
    hierarchyIndex,
    effectiveExpandedIds,
  };
}
