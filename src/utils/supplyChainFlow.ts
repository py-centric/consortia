import type { Corporation } from '../types/corporate.ts';
import {
  CENTS_PER_BILLION,
  applyPctToCents,
  centsRatio,
} from './moneyMinorUnits.ts';
import { parseMoneyToUsdCents } from './portfolioComparison.ts';

export type SupplyChainLens = 'value' | 'material';
export type SupplyChainFlowMedium = 'goods' | 'services';
export type SupplyChainMediumFilter = 'all' | SupplyChainFlowMedium;

export type SupplyChainStage = 0 | 1 | 2 | 3;

export interface SupplyChainNodeData {
  name: string;
  shortName: string;
  stage: SupplyChainStage;
  stageLabel: string;
  entityId?: string;
  jurisdiction: string;
  flowType: string;
}

export interface SupplyChainLinkData {
  source: number;
  target: number;
  value: number;
  flowCategory: string;
  flowMedium: SupplyChainFlowMedium;
  description: string;
}

export interface RegionalTradePartnerSummary {
  name: string;
  shortName: string;
  jurisdiction: string;
  direction: 'upstream' | 'downstream';
  flowType: string;
  totalValue: number;
  formattedValue: string;
}

export interface SupplyChainFlowModel {
  corporationId: string;
  corporationName: string;
  lens: SupplyChainLens;
  unitLabel: string;
  totalThroughputValue: number;
  formattedThroughput: string;
  subsidiaryNodeCount: number;
  interSubsidiaryLinksCount: number;
  corridorCount: number;
  goodsCorridorCount: number;
  servicesCorridorCount: number;
  regionalTradePartners: RegionalTradePartnerSummary[];
  nodes: SupplyChainNodeData[];
  links: SupplyChainLinkData[];
  topCorridors: Array<{
    id: string;
    sourceName: string;
    targetName: string;
    value: number;
    formattedValue: string;
    flowCategory: string;
    flowMedium: SupplyChainFlowMedium;
    description: string;
    targetEntityId?: string;
  }>;
}

interface RawFlowNodeSeed {
  key: string;
  name: string;
  shortName: string;
  stage: SupplyChainStage;
  entityId?: string;
  jurisdiction: string;
  flowType: string;
}

interface RawFlowLinkSeed {
  sourceKey: string;
  targetKey: string;
  valueSharePct: number;
  materialIndex: number;
  flowCategory: string;
  description: string;
}

interface CorporationSupplyChainBlueprint {
  materialUnitLabel: string;
  nodes: RawFlowNodeSeed[];
  links: RawFlowLinkSeed[];
}

const STAGE_LABELS: Record<SupplyChainStage, string> = {
  0: 'Upstream Inputs',
  1: 'Core Operating Units',
  2: 'Downstream Platforms',
  3: 'End-Market Delivery',
};

const SUPPLY_CHAIN_BLUEPRINTS: Record<string, CorporationSupplyChainBlueprint> = {
  alphabet: {
    materialUnitLabel: 'Compute & Data Index',
    nodes: [
      { key: 'up-silicon', name: 'TSMC & TPU Silicon Supply', shortName: 'TPU & Cloud Hardware', stage: 0, jurisdiction: 'Taiwan / U.S.', flowType: 'AI Compute Hardware' },
      { key: 'up-energy', name: '24/7 Clean Grid & Subsea Fiber', shortName: 'Grid & Subsea Fiber', stage: 0, jurisdiction: 'Global Regions', flowType: 'Data-Center Infra' },
      { key: 'sub-deepmind', name: 'Google DeepMind', shortName: 'Google DeepMind', stage: 1, entityId: 'alph-deepmind', jurisdiction: 'London, UK', flowType: 'Foundation Models & IP' },
      { key: 'sub-google', name: 'Google LLC', shortName: 'Google LLC', stage: 1, entityId: 'alph-google', jurisdiction: 'California, U.S.', flowType: 'Search, Cloud & Ad Engine' },
      { key: 'sub-youtube', name: 'YouTube LLC', shortName: 'YouTube LLC', stage: 2, entityId: 'alph-youtube', jurisdiction: 'California, U.S.', flowType: 'Video & Creator Monetization' },
      { key: 'sub-waymo', name: 'Waymo LLC', shortName: 'Waymo LLC', stage: 2, entityId: 'alph-waymo', jurisdiction: 'California, U.S.', flowType: 'Autonomous Mobility' },
      { key: 'sub-verily', name: 'Verily Life Sciences', shortName: 'Verily Biotech', stage: 2, entityId: 'alph-verily', jurisdiction: 'California, U.S.', flowType: 'Precision Health Data' },
      { key: 'mkt-na', name: 'North America Digital & Cloud', shortName: 'North America', stage: 3, jurisdiction: 'United States / Canada', flowType: 'Enterprise & Ads Revenue' },
      { key: 'mkt-emea-apac', name: 'EMEA & APAC Platform Markets', shortName: 'EMEA & APAC', stage: 3, jurisdiction: 'Global', flowType: 'Global Ecosystem Value' },
    ],
    links: [
      { sourceKey: 'up-silicon', targetKey: 'sub-deepmind', valueSharePct: 16, materialIndex: 28, flowCategory: 'AI Training Clusters', description: 'Custom TPU v5/Trillium silicon shipped into frontier Gemini training runs.' },
      { sourceKey: 'up-silicon', targetKey: 'sub-google', valueSharePct: 26, materialIndex: 36, flowCategory: 'Cloud & Search Compute', description: 'Server hardware and accelerator racks deployed across Google Cloud regions.' },
      { sourceKey: 'up-energy', targetKey: 'sub-google', valueSharePct: 24, materialIndex: 34, flowCategory: 'Clean Power & Fiber', description: 'Renewable PPAs and transoceanic subsea cables carrying global Cloud traffic.' },
      { sourceKey: 'sub-deepmind', targetKey: 'sub-google', valueSharePct: 16, materialIndex: 24, flowCategory: 'Gemini Model Integration', description: 'Foundation models licensed into Google Search AI Overviews and Workspace.' },
      { sourceKey: 'sub-deepmind', targetKey: 'sub-waymo', valueSharePct: 4, materialIndex: 9, flowCategory: 'Perception & World Models', description: 'Multimodal simulation and driving policy models transferred to Waymo Driver.' },
      { sourceKey: 'sub-google', targetKey: 'sub-youtube', valueSharePct: 20, materialIndex: 28, flowCategory: 'Ad Stack & CDN Delivery', description: 'Video transcoding infrastructure and AdSense/DV360 monetization rails.' },
      { sourceKey: 'sub-google', targetKey: 'sub-verily', valueSharePct: 3, materialIndex: 7, flowCategory: 'Cloud Bioinformatics', description: 'HIPAA-compliant cloud compute supporting Verily clinical trial platforms.' },
      { sourceKey: 'sub-google', targetKey: 'mkt-na', valueSharePct: 28, materialIndex: 30, flowCategory: 'Direct Cloud & Search', description: 'Enterprise Google Cloud contracts and North American search advertising.' },
      { sourceKey: 'sub-google', targetKey: 'mkt-emea-apac', valueSharePct: 22, materialIndex: 25, flowCategory: 'International Platforms', description: 'EMEA and APAC Android ecosystem, Play Store, and search distribution.' },
      { sourceKey: 'sub-youtube', targetKey: 'mkt-na', valueSharePct: 11, materialIndex: 15, flowCategory: 'YouTube TV & CTV Ads', description: 'Connected TV subscriptions and brand advertising in North America.' },
      { sourceKey: 'sub-youtube', targetKey: 'mkt-emea-apac', valueSharePct: 9, materialIndex: 13, flowCategory: 'Global Creator Revenue', description: 'International YouTube Premium and creator monetization streams.' },
      { sourceKey: 'sub-waymo', targetKey: 'mkt-na', valueSharePct: 4, materialIndex: 9, flowCategory: 'Autonomous Ride-Hailing', description: 'Commercial Waymo One autonomous fleets across U.S. metro corridors.' },
      { sourceKey: 'sub-verily', targetKey: 'mkt-na', valueSharePct: 3, materialIndex: 7, flowCategory: 'Precision Health Delivery', description: 'Health-system data partnerships and clinical study platforms.' },
    ],
  },
  lvmh: {
    materialUnitLabel: 'Artisanal Unit Index',
    nodes: [
      { key: 'up-tanneries', name: 'Métier d’Art Tanneries & Vineyards', shortName: 'Tanneries & Vineyards', stage: 0, jurisdiction: 'France / Italy / Scotland', flowType: 'Exotic Leathers & Terroir' },
      { key: 'up-gems', name: 'High-Jewelry Gem & Watch Supply', shortName: 'Gems & Movements', stage: 0, jurisdiction: 'Switzerland / Botswana', flowType: 'Diamonds & Calibers' },
      { key: 'sub-lv', name: 'Louis Vuitton Malletier', shortName: 'Louis Vuitton', stage: 1, entityId: 'lvmh-lv', jurisdiction: 'Paris, France', flowType: 'Flagship Leather Goods' },
      { key: 'sub-dior', name: 'Christian Dior Couture', shortName: 'Christian Dior', stage: 1, entityId: 'lvmh-dior', jurisdiction: 'Paris, France', flowType: 'Haute Couture & Leather' },
      { key: 'sub-tiffany', name: 'Tiffany & Co.', shortName: 'Tiffany & Co.', stage: 2, entityId: 'lvmh-tiffany', jurisdiction: 'New York, U.S.', flowType: 'High Jewelry Retail' },
      { key: 'sub-sephora', name: 'Sephora SAS', shortName: 'Sephora SAS', stage: 2, entityId: 'lvmh-sephora', jurisdiction: 'Neuilly-sur-Seine, France', flowType: 'Selective Beauty Omnichannel' },
      { key: 'mkt-eu-us', name: 'Europe & North America Boutiques', shortName: 'Europe & U.S. Flagships', stage: 3, jurisdiction: 'France / U.S.', flowType: 'Direct-to-Consumer Flagships' },
      { key: 'mkt-asia', name: 'Asia-Pacific & Travel Retail', shortName: 'APAC & Travel Retail', stage: 3, jurisdiction: 'Japan / China / Singapore', flowType: 'Luxury Boutiques' },
    ],
    links: [
      { sourceKey: 'up-tanneries', targetKey: 'sub-lv', valueSharePct: 34, materialIndex: 38, flowCategory: 'Full-Grain Hides & Textiles', description: 'Vertically controlled French/Italian tannery hides supplied to LV workshops.' },
      { sourceKey: 'up-tanneries', targetKey: 'sub-dior', valueSharePct: 22, materialIndex: 25, flowCategory: 'Atelier Fabrics & Silk', description: 'Couture textiles, botanical extracts, and leather allocated to Dior ateliers.' },
      { sourceKey: 'up-gems', targetKey: 'sub-tiffany', valueSharePct: 20, materialIndex: 22, flowCategory: 'Traceable Diamonds & Gold', description: 'Polished diamonds and recycled precious metals routed to Tiffany workshops.' },
      { sourceKey: 'sub-lv', targetKey: 'sub-sephora', valueSharePct: 7, materialIndex: 10, flowCategory: 'Fragrance & Beauty IP', description: 'Shared Parfums & Cosmetics formulation and selective retail shelf allocation.' },
      { sourceKey: 'sub-dior', targetKey: 'sub-sephora', valueSharePct: 13, materialIndex: 19, flowCategory: 'Dior Beauty Distribution', description: 'Parfums Christian Dior prestige skincare & fragrance fulfilled through Sephora.' },
      { sourceKey: 'sub-lv', targetKey: 'mkt-eu-us', valueSharePct: 16, materialIndex: 18, flowCategory: 'Western Flagship Sales', description: 'Directly operated Louis Vuitton stores across Paris, Milan, and New York.' },
      { sourceKey: 'sub-lv', targetKey: 'mkt-asia', valueSharePct: 14, materialIndex: 16, flowCategory: 'APAC Flagship Sales', description: 'Tokyo, Seoul, and Shanghai flagship leather & trunk collections.' },
      { sourceKey: 'sub-dior', targetKey: 'mkt-asia', valueSharePct: 9, materialIndex: 10, flowCategory: 'Asia Couture & Bags', description: 'Selective Dior boutique distribution in APAC capitals.' },
      { sourceKey: 'sub-tiffany', targetKey: 'mkt-eu-us', valueSharePct: 12, materialIndex: 13, flowCategory: 'Landmark High Jewelry', description: 'Fifth Avenue Landmark and European flagship diamond collections.' },
      { sourceKey: 'sub-tiffany', targetKey: 'mkt-asia', valueSharePct: 8, materialIndex: 9, flowCategory: 'APAC Bridal & High Jewelry', description: 'High-jewelry salons across Japan and Greater China.' },
      { sourceKey: 'sub-sephora', targetKey: 'mkt-eu-us', valueSharePct: 14, materialIndex: 20, flowCategory: 'Omnichannel Beauty', description: 'North American & European Sephora retail network and Kohl’s shop-in-shops.' },
      { sourceKey: 'sub-sephora', targetKey: 'mkt-asia', valueSharePct: 6, materialIndex: 9, flowCategory: 'Asia & Duty-Free Beauty', description: 'APAC prestige beauty stores and airport travel retail.' },
    ],
  },
  toyota: {
    materialUnitLabel: 'Vehicle & Powertrain Index',
    nodes: [
      { key: 'up-steel-lithium', name: 'Aichi Steel, Battery Cells & Denso', shortName: 'Denso & Battery Cells', stage: 0, jurisdiction: 'Japan / Global', flowType: 'Electrified Drivetrains' },
      { key: 'up-semis', name: 'Automotive SoCs & Sensors', shortName: 'Auto Semiconductors', stage: 0, jurisdiction: 'Japan / Taiwan', flowType: 'ADAS & Inverters' },
      { key: 'sub-daihatsu', name: 'Daihatsu Motor Co.', shortName: 'Daihatsu Motor', stage: 1, entityId: 'toy-daihatsu', jurisdiction: 'Osaka, Japan', flowType: 'Compact & Emerging Platforms' },
      { key: 'sub-hino', name: 'Hino Motors, Ltd.', shortName: 'Hino Motors', stage: 1, entityId: 'toy-hino', jurisdiction: 'Tokyo, Japan', flowType: 'Commercial Powertrains' },
      { key: 'sub-woven', name: 'Woven by Toyota, Inc.', shortName: 'Woven by Toyota', stage: 2, entityId: 'toy-woven', jurisdiction: 'Tokyo, Japan', flowType: 'Arene OS & Autonomy Stack' },
      { key: 'sub-tmc', name: 'Toyota Motor Parent Assembly', shortName: 'TMC Global Plants', stage: 2, entityId: 'toy-root', jurisdiction: 'Toyota City, Japan', flowType: 'TNGA Hybrid & BEV Assembly' },
      { key: 'mkt-na', name: 'North America Hybrid & Truck Dealers', shortName: 'North America Dealers', stage: 3, jurisdiction: 'U.S. / Canada / Mexico', flowType: 'Wholesale & Fleet Vehicles' },
      { key: 'mkt-apac-eu', name: 'Japan, APAC & Europe Distribution', shortName: 'Japan, APAC & Europe', stage: 3, jurisdiction: 'Global Export', flowType: 'Global Vehicle Exports' },
    ],
    links: [
      { sourceKey: 'up-steel-lithium', targetKey: 'sub-daihatsu', valueSharePct: 16, materialIndex: 24, flowCategory: 'Kei & Compact Chassis', description: 'Just-in-time compact engines and hybrid battery packs.' },
      { sourceKey: 'up-steel-lithium', targetKey: 'sub-hino', valueSharePct: 12, materialIndex: 16, flowCategory: 'Heavy Axle & Fuel-Cell', description: 'Commercial chassis steel and hydrogen fuel-cell stacks.' },
      { sourceKey: 'up-semis', targetKey: 'sub-woven', valueSharePct: 14, materialIndex: 20, flowCategory: 'Autonomous Compute SoCs', description: 'High-bandwidth vehicle compute silicon powering Arene OS.' },
      { sourceKey: 'up-semis', targetKey: 'sub-tmc', valueSharePct: 24, materialIndex: 32, flowCategory: 'SiC Inverters & ECUs', description: 'Power semiconductors and hybrid control units for Toyota/Lexus.' },
      { sourceKey: 'sub-daihatsu', targetKey: 'sub-tmc', valueSharePct: 16, materialIndex: 24, flowCategory: 'DNGA Small-Car Supply', description: 'Contract-manufactured compact platforms for ASEAN & Japan.' },
      { sourceKey: 'sub-hino', targetKey: 'sub-tmc', valueSharePct: 8, materialIndex: 12, flowCategory: 'Commercial Trucks', description: 'Light & medium-duty commercial chassis supplied to TMC fleets.' },
      { sourceKey: 'sub-woven', targetKey: 'sub-tmc', valueSharePct: 14, materialIndex: 20, flowCategory: 'Arene Software OS', description: 'Unified vehicle operating system and Toyota Safety Sense updates.' },
      { sourceKey: 'sub-tmc', targetKey: 'mkt-na', valueSharePct: 32, materialIndex: 42, flowCategory: 'Hybrid & SUV Exports', description: 'Kentucky, Indiana, and Japanese-built hybrids shipped to U.S. dealers.' },
      { sourceKey: 'sub-tmc', targetKey: 'mkt-apac-eu', valueSharePct: 30, materialIndex: 46, flowCategory: 'APAC & EU Fleet Supply', description: 'Domestic Japan, European hybrid, and ASEAN distribution hubs.' },
      { sourceKey: 'sub-hino', targetKey: 'mkt-apac-eu', valueSharePct: 4, materialIndex: 4, flowCategory: 'Regional Logistics Fleets', description: 'Direct commercial fleet deliveries in Japan and Southeast Asia.' },
    ],
  },
  airbus: {
    materialUnitLabel: 'Aerostructure Tonnage Index',
    nodes: [
      { key: 'up-engines', name: 'Safran, CFM & Rolls-Royce Propulsion', shortName: 'CFM & RR Engines', stage: 0, jurisdiction: 'France / UK / U.S.', flowType: 'Turbofan & Avionics' },
      { key: 'up-composites', name: 'Carbon Composites & Titanium Forgings', shortName: 'Composites & Titanium', stage: 0, jurisdiction: 'Spain / Germany / UK', flowType: 'Aerostructure Materials' },
      { key: 'sub-commercial', name: 'Airbus Commercial Aircraft', shortName: 'Airbus Commercial', stage: 1, entityId: 'air-commercial', jurisdiction: 'Toulouse / Hamburg', flowType: 'A321neo & A350 Assembly' },
      { key: 'sub-helicopters', name: 'Airbus Helicopters SAS', shortName: 'Airbus Helicopters', stage: 1, entityId: 'air-helicopters', jurisdiction: 'Marignane, France', flowType: 'Civil & Parapublic Rotorcraft' },
      { key: 'sub-defence', name: 'Airbus Defence & Space', shortName: 'Defence & Space', stage: 2, entityId: 'air-defence', jurisdiction: 'Ottobrunn, Germany', flowType: 'Satellites & Secure Comms' },
      { key: 'sub-final-fal', name: 'Global Final Assembly & Services', shortName: 'Toulouse / Mobile FAL', stage: 2, entityId: 'air-root', jurisdiction: 'EU / U.S. / China', flowType: 'Delivery & Skywise MRO' },
      { key: 'mkt-airlines', name: 'Global Commercial Airlines', shortName: 'Global Airlines', stage: 3, jurisdiction: 'Global', flowType: 'Backlog Aircraft Deliveries' },
      { key: 'mkt-gov', name: 'NATO & Sovereign Space Operators', shortName: 'Defense & Space Ops', stage: 3, jurisdiction: 'EU / NATO', flowType: 'A400M, Tankers & Satellites' },
    ],
    links: [
      { sourceKey: 'up-engines', targetKey: 'sub-commercial', valueSharePct: 32, materialIndex: 38, flowCategory: 'LEAP-1A & Trent XWB Engines', description: 'Propulsion pods integrated onto A320neo and A350 airframes.' },
      { sourceKey: 'up-engines', targetKey: 'sub-helicopters', valueSharePct: 10, materialIndex: 14, flowCategory: 'Turboshaft Engines', description: 'Safran Arriel & Makila engines fitted into H145/H175 rotorcraft.' },
      { sourceKey: 'up-composites', targetKey: 'sub-commercial', valueSharePct: 26, materialIndex: 34, flowCategory: 'Wings & Fuselage Barrels', description: 'Broughton wings and Hamburg/Getafe composite fuselage sections.' },
      { sourceKey: 'sub-commercial', targetKey: 'sub-defence', valueSharePct: 12, materialIndex: 16, flowCategory: 'A330 MRTT Airframes', description: 'Green A330 commercial airframes converted into military tankers.' },
      { sourceKey: 'sub-commercial', targetKey: 'sub-final-fal', valueSharePct: 46, materialIndex: 56, flowCategory: 'A321neo / A350 Integration', description: 'Completed commercial airframes flowing into flight-test and Skywise MRO.' },
      { sourceKey: 'sub-helicopters', targetKey: 'sub-final-fal', valueSharePct: 10, materialIndex: 14, flowCategory: 'Rotorcraft Support', description: 'Global spare-parts pool and HCare maintenance contracts.' },
      { sourceKey: 'sub-final-fal', targetKey: 'mkt-airlines', valueSharePct: 54, materialIndex: 66, flowCategory: 'Airline Fleet Handovers', description: '760+ annual narrowbody and widebody deliveries worldwide.' },
      { sourceKey: 'sub-final-fal', targetKey: 'mkt-gov', valueSharePct: 2, materialIndex: 4, flowCategory: 'Parapublic Helicopters', description: 'Search-and-rescue and police helicopter deliveries.' },
      { sourceKey: 'sub-defence', targetKey: 'mkt-gov', valueSharePct: 12, materialIndex: 16, flowCategory: 'MRTT, Eurofighter & Satellites', description: 'Defense tanker fleets, A400M airlifters, and orbital constellations.' },
    ],
  },
  berkshire: {
    materialUnitLabel: 'Capital & Freight Throughput Index',
    nodes: [
      { key: 'up-float', name: 'Policyholder Insurance Float Pool', shortName: 'Insurance Float ($170B+)', stage: 0, jurisdiction: 'United States / Global', flowType: 'Low-Cost Capital Float' },
      { key: 'up-industrial', name: 'Superalloy, Fuel & Utility Inputs', shortName: 'Industrial & Grid Inputs', stage: 0, jurisdiction: 'North America', flowType: 'Metals, Wind & Diesel' },
      { key: 'sub-geico', name: 'GEICO Corporation', shortName: 'GEICO Corp', stage: 1, entityId: 'brk-geico', jurisdiction: 'Maryland, U.S.', flowType: 'Auto Underwriting Cash' },
      { key: 'sub-pcc', name: 'Precision Castparts Corp.', shortName: 'Precision Castparts', stage: 1, entityId: 'brk-pcc', jurisdiction: 'Oregon, U.S.', flowType: 'Aerospace Forgings' },
      { key: 'sub-bnsf', name: 'BNSF Railway Company', shortName: 'BNSF Railway', stage: 2, entityId: 'brk-bnsf', jurisdiction: 'Texas, U.S.', flowType: '32,500-Mile Freight Rail' },
      { key: 'sub-bhe', name: 'Berkshire Hathaway Energy', shortName: 'BH Energy', stage: 2, entityId: 'brk-bhe', jurisdiction: 'Iowa, U.S.', flowType: 'Grid & Renewables Capital' },
      { key: 'mkt-us-commerce', name: 'U.S. Freight, Auto & Grid Customers', shortName: 'U.S. Commercial & Retail', stage: 3, jurisdiction: 'United States', flowType: 'Logistics, Power & Claims' },
      { key: 'mkt-global-oem', name: 'Global Aerospace & Reinsurance', shortName: 'Global OEMs & Markets', stage: 3, jurisdiction: 'Global', flowType: 'Turbine Parts & Coverage' },
    ],
    links: [
      { sourceKey: 'up-float', targetKey: 'sub-geico', valueSharePct: 38, materialIndex: 32, flowCategory: 'Underwriting Reserves', description: 'Direct auto premium float reinvested into U.S. Treasuries and subsidiaries.' },
      { sourceKey: 'up-industrial', targetKey: 'sub-pcc', valueSharePct: 16, materialIndex: 28, flowCategory: 'Nickel & Titanium Alloys', description: 'Specialty aerospace billets forged for jet-engine airfoils.' },
      { sourceKey: 'up-industrial', targetKey: 'sub-bnsf', valueSharePct: 16, materialIndex: 26, flowCategory: 'Locomotive & Intermodal Volume', description: 'Agricultural, container, and industrial freight tendered across Western U.S.' },
      { sourceKey: 'sub-geico', targetKey: 'sub-bhe', valueSharePct: 18, materialIndex: 14, flowCategory: 'Internal Tax-Equity Capital', description: 'Retained earnings deployed into PacifiCorp & MidAmerican wind projects.' },
      { sourceKey: 'sub-geico', targetKey: 'sub-bnsf', valueSharePct: 12, materialIndex: 10, flowCategory: 'Group Liquidity Sweep', description: 'Intercompany capital backing rail network CapEx and rolling stock.' },
      { sourceKey: 'sub-pcc', targetKey: 'sub-bnsf', valueSharePct: 6, materialIndex: 12, flowCategory: 'Heavy Rail Freight', description: 'Industrial metals and forged components moved via BNSF corridors.' },
      { sourceKey: 'sub-geico', targetKey: 'mkt-global-oem', valueSharePct: 8, materialIndex: 8, flowCategory: 'Commercial Claims & Float', description: 'Auto & specialty coverage distributed across U.S. households.' },
      { sourceKey: 'sub-pcc', targetKey: 'mkt-global-oem', valueSharePct: 10, materialIndex: 16, flowCategory: 'Jet Engine Castings', description: 'Precision airfoils shipped to GE Aerospace, Pratt & Whitney, and Airbus.' },
      { sourceKey: 'sub-bnsf', targetKey: 'mkt-us-commerce', valueSharePct: 34, materialIndex: 48, flowCategory: 'Intermodal & Bulk Rail', description: 'Port-to-inland container and grain shipments serving U.S. industry.' },
      { sourceKey: 'sub-bhe', targetKey: 'mkt-us-commerce', valueSharePct: 18, materialIndex: 14, flowCategory: 'Regulated Grid Power', description: 'Baseload and renewable electricity delivered across 13M+ end-users.' },
    ],
  },
  samsung: {
    materialUnitLabel: 'Wafer & Device Unit Index',
    nodes: [
      { key: 'up-fab-equip', name: 'EUV Lithography & Wafer Substrates', shortName: 'EUV & Raw Wafers', stage: 0, jurisdiction: 'Netherlands / Japan', flowType: '3nm / HBM3E Inputs' },
      { key: 'up-materials', name: 'OLED Organics & Camera Optics', shortName: 'OLED & Sensor Materials', stage: 0, jurisdiction: 'South Korea / Japan', flowType: 'Display & Optical Stack' },
      { key: 'sub-ds-semi', name: 'Samsung DS (Memory & Foundry)', shortName: 'DS Semiconductors', stage: 1, entityId: 'sam-root', jurisdiction: 'Hwaseong / Pyeongtaek', flowType: 'HBM3E & Exynos Silicon' },
      { key: 'sub-display', name: 'Samsung Display Co.', shortName: 'Samsung Display', stage: 1, entityId: 'sam-display', jurisdiction: 'Asan, South Korea', flowType: 'LTPO AMOLED Panels' },
      { key: 'sub-harman', name: 'Harman International', shortName: 'Harman Automotive', stage: 2, entityId: 'sam-harman', jurisdiction: 'Connecticut, U.S.', flowType: 'Digital Cockpits & Audio' },
      { key: 'sub-sds', name: 'Samsung SDS Co., Ltd.', shortName: 'Samsung SDS', stage: 2, entityId: 'sam-sds', jurisdiction: 'Seoul, South Korea', flowType: 'Cello Logistics & Cloud AI' },
      { key: 'mkt-mobile-oem', name: 'Galaxy Devices & Global AI Hyperscalers', shortName: 'Mobile & AI Data Centers', stage: 3, jurisdiction: 'Global', flowType: 'Smartphones & HBM Chips' },
      { key: 'mkt-auto-ent', name: 'Global Automakers & Enterprise', shortName: 'Auto OEMs & Enterprise', stage: 3, jurisdiction: 'U.S. / EU / APAC', flowType: 'Cockpits & Cloud ERP' },
    ],
    links: [
      { sourceKey: 'up-fab-equip', targetKey: 'sub-ds-semi', valueSharePct: 38, materialIndex: 44, flowCategory: 'Sub-5nm Wafer Processing', description: 'ASML EUV tools and ultra-pure silicon routed into Pyeongtaek memory fabs.' },
      { sourceKey: 'up-materials', targetKey: 'sub-display', valueSharePct: 24, materialIndex: 32, flowCategory: 'OLED Emitters & Glass', description: 'Fine metal masks and flexible polyimide substrates for foldable OLEDs.' },
      { sourceKey: 'sub-ds-semi', targetKey: 'sub-sds', valueSharePct: 10, materialIndex: 14, flowCategory: 'AI Server & Logistics Data', description: 'GPU/HBM infrastructure and global fab shipment coordination via SDS Cello.' },
      { sourceKey: 'sub-ds-semi', targetKey: 'sub-harman', valueSharePct: 8, materialIndex: 12, flowCategory: 'Exynos Auto SoCs', description: 'Automotive processors & memory integrated into Harman Ready Upgrade cockpits.' },
      { sourceKey: 'sub-display', targetKey: 'sub-harman', valueSharePct: 8, materialIndex: 12, flowCategory: 'Curved Auto OLEDs', description: 'Automotive-grade OLED dashboards supplied to Harman cockpit modules.' },
      { sourceKey: 'sub-ds-semi', targetKey: 'mkt-mobile-oem', valueSharePct: 20, materialIndex: 18, flowCategory: 'HBM3E & DRAM Shipments', description: 'High-bandwidth memory and NAND supplied to cloud AI accelerators and OEMs.' },
      { sourceKey: 'sub-display', targetKey: 'mkt-mobile-oem', valueSharePct: 16, materialIndex: 20, flowCategory: 'Smartphone OLED Panels', description: 'Flexible OLED panels powering Galaxy S/Z series and Tier-1 smartphone peers.' },
      { sourceKey: 'sub-harman', targetKey: 'mkt-auto-ent', valueSharePct: 16, materialIndex: 24, flowCategory: 'Connected Car Systems', description: 'Digital cockpits and JBL/Harman Kardon audio delivered to global OEMs.' },
      { sourceKey: 'sub-sds', targetKey: 'mkt-auto-ent', valueSharePct: 10, materialIndex: 14, flowCategory: 'Global Freight & GenAI Cloud', description: 'Enterprise logistics orchestration and Fabrix AI platform deployments.' },
    ],
  },
  siemens: {
    materialUnitLabel: 'Automation & Grid Unit Index',
    nodes: [
      { key: 'up-electronics', name: 'Power Semis & Industrial PCB Supply', shortName: 'Power Electronics', stage: 0, jurisdiction: 'Germany / Asia', flowType: 'IGBTs & Precision Sensors' },
      { key: 'up-steel-copper', name: 'Electrical Steel & Rolling Stock Alloys', shortName: 'Alloys & Copper Windings', stage: 0, jurisdiction: 'EU / Global', flowType: 'Transformer & Rail Cores' },
      { key: 'sub-digital', name: 'Siemens Digital Industries', shortName: 'Digital Industries', stage: 1, entityId: 'sie-digital', jurisdiction: 'Nuremberg, Germany', flowType: 'PLCs & Digital Twin EDA' },
      { key: 'sub-mobility', name: 'Siemens Mobility GmbH', shortName: 'Siemens Mobility', stage: 1, entityId: 'sie-mobility', jurisdiction: 'Munich, Germany', flowType: 'High-Speed Rail & Signaling' },
      { key: 'sub-health', name: 'Siemens Healthineers AG', shortName: 'Healthineers AG', stage: 2, entityId: 'sie-health', jurisdiction: 'Erlangen, Germany', flowType: 'MRI, CT & Diagnostics' },
      { key: 'sub-xcelerator', name: 'Siemens Xcelerator & Smart Infra', shortName: 'Xcelerator & Smart Grid', stage: 2, entityId: 'sie-root', jurisdiction: 'Munich, Germany', flowType: 'Grid Switchgear & SaaS' },
      { key: 'mkt-factories', name: 'Global Factories, Grids & Rail Networks', shortName: 'Industry, Grids & Rail', stage: 3, jurisdiction: 'EU / U.S. / APAC', flowType: 'Factory & Transit Systems' },
      { key: 'mkt-hospitals', name: 'Hospital Systems & Clinical Labs', shortName: 'Global Healthcare', stage: 3, jurisdiction: 'Global', flowType: 'Imaging & Varian Oncology' },
    ],
    links: [
      { sourceKey: 'up-electronics', targetKey: 'sub-digital', valueSharePct: 30, materialIndex: 34, flowCategory: 'PLC Microcontrollers', description: 'Industrial silicon and ruggedized modules assembled in Amberg & Erlangen.' },
      { sourceKey: 'up-steel-copper', targetKey: 'sub-mobility', valueSharePct: 24, materialIndex: 32, flowCategory: 'Bogies & Traction Motors', description: 'Aluminum carbody shells and copper traction coils for Velaro/Vectron trains.' },
      { sourceKey: 'sub-digital', targetKey: 'sub-xcelerator', valueSharePct: 16, materialIndex: 18, flowCategory: 'Xcelerator Industrial SaaS', description: 'Mendix, Teamcenter, and MindSphere software deployed across grid customers.' },
      { sourceKey: 'sub-digital', targetKey: 'sub-health', valueSharePct: 14, materialIndex: 16, flowCategory: 'Precision Motion & EDA', description: 'Digital-twin simulation and motion controllers used in CT/MRI gantry lines.' },
      { sourceKey: 'sub-mobility', targetKey: 'sub-xcelerator', valueSharePct: 8, materialIndex: 10, flowCategory: 'Rail Electrification', description: 'Wayside substations and smart-grid telemetry integrated via Smart Infra.' },
      { sourceKey: 'sub-digital', targetKey: 'mkt-factories', valueSharePct: 14, materialIndex: 16, flowCategory: 'TIA Portal Automation', description: 'Factory PLCs, drives, and CNC controllers shipped to discrete & process plants.' },
      { sourceKey: 'sub-mobility', targetKey: 'mkt-factories', valueSharePct: 16, materialIndex: 22, flowCategory: 'Turnkey Rail & ETCS', description: 'High-speed trains and automated signaling delivered to national railways.' },
      { sourceKey: 'sub-xcelerator', targetKey: 'mkt-factories', valueSharePct: 24, materialIndex: 28, flowCategory: 'Data-Center & Grid Gear', description: 'Medium-voltage switchgear and building automation for hyperscale campuses.' },
      { sourceKey: 'sub-health', targetKey: 'mkt-hospitals', valueSharePct: 24, materialIndex: 26, flowCategory: 'Medical Imaging Systems', description: 'MAGNETOM MRI, NAEOTOM Alpha CT, and Varian radiotherapy installations.' },
    ],
  },
  stellantis: {
    materialUnitLabel: 'Vehicle Assembly Index',
    nodes: [
      { key: 'up-battery-jv', name: 'ACC & StarPlus Battery Gigafactories', shortName: 'ACC & StarPlus Cells', stage: 0, jurisdiction: 'EU / U.S.', flowType: 'EV Battery Modules' },
      { key: 'up-powertrain', name: 'STLA Castings, Steel & Leapmotor Tech', shortName: 'STLA Platforms & Steel', stage: 0, jurisdiction: 'Italy / France / China', flowType: 'Multi-Energy Chassis' },
      { key: 'sub-psa', name: 'PSA Europe (Peugeot · Citroën · Opel)', shortName: 'PSA Europe', stage: 1, entityId: 'stla-psa', jurisdiction: 'Poissy / Rüsselsheim', flowType: 'STLA Medium & Small Vehicles' },
      { key: 'sub-italy', name: 'Fiat, Alfa Romeo & Lancia', shortName: 'Fiat & Alfa Romeo', stage: 1, entityId: 'stla-italy', jurisdiction: 'Turin, Italy', flowType: 'Compact EVs & Powertrains' },
      { key: 'sub-fca', name: 'FCA US LLC (North America)', shortName: 'FCA North America', stage: 2, entityId: 'stla-fca-us', jurisdiction: 'Michigan, U.S.', flowType: 'Jeep, Ram & STLA Large' },
      { key: 'sub-maserati', name: 'Maserati S.p.A.', shortName: 'Maserati Luxury', stage: 2, entityId: 'stla-maserati', jurisdiction: 'Modena, Italy', flowType: 'Folgore EV & Nettuno V6' },
      { key: 'mkt-na', name: 'North American Dealer Network', shortName: 'North America Dealers', stage: 3, jurisdiction: 'U.S. / Canada / Mexico', flowType: 'Trucks, SUVs & Fleet' },
      { key: 'mkt-eu-latam', name: 'Europe, LatAm & Export Markets', shortName: 'EMEA & South America', stage: 3, jurisdiction: 'EU / Brazil / Africa', flowType: 'Mass-Market & LCVs' },
    ],
    links: [
      { sourceKey: 'up-battery-jv', targetKey: 'sub-psa', valueSharePct: 20, materialIndex: 24, flowCategory: 'European EV Packs', description: 'ACC gigafactory battery modules routed into Sochaux and Eisenach plants.' },
      { sourceKey: 'up-battery-jv', targetKey: 'sub-fca', valueSharePct: 22, materialIndex: 24, flowCategory: 'Kokomo Battery Modules', description: 'North American battery cells allocated to STLA Large Jeep & Ram models.' },
      { sourceKey: 'up-powertrain', targetKey: 'sub-psa', valueSharePct: 18, materialIndex: 22, flowCategory: 'Leapmotor & Hybrid Kits', description: 'Cost-optimized EV subassemblies and hybrid e-DCT transmissions.' },
      { sourceKey: 'up-powertrain', targetKey: 'sub-italy', valueSharePct: 16, materialIndex: 20, flowCategory: 'Mirafiori Powertrain Supply', description: 'Stamped steel and small-car electric drive modules for Fiat & Jeep Avenger.' },
      { sourceKey: 'sub-psa', targetKey: 'sub-fca', valueSharePct: 10, materialIndex: 12, flowCategory: 'Shared STLA Architecture', description: 'Cross-border engineering & Pro One commercial van IP transferred to U.S.' },
      { sourceKey: 'sub-italy', targetKey: 'sub-maserati', valueSharePct: 6, materialIndex: 8, flowCategory: 'Modena Powertrains & Chassis', description: 'Shared Italian assembly tooling and Folgore high-voltage inverters.' },
      { sourceKey: 'sub-psa', targetKey: 'mkt-eu-latam', valueSharePct: 28, materialIndex: 34, flowCategory: 'European & LCV Sales', description: 'Peugeot, Citroën, and Opel passenger cars and commercial vans.' },
      { sourceKey: 'sub-italy', targetKey: 'mkt-eu-latam', valueSharePct: 10, materialIndex: 12, flowCategory: 'Italy & Brazil Flagships', description: 'Fiat brand leadership across Southern Europe and South America.' },
      { sourceKey: 'sub-fca', targetKey: 'mkt-na', valueSharePct: 32, materialIndex: 36, flowCategory: 'Jeep & Ram Wholesale', description: 'High-margin North American SUV, pickup, and fleet deliveries.' },
      { sourceKey: 'sub-maserati', targetKey: 'mkt-na', valueSharePct: 3, materialIndex: 4, flowCategory: 'U.S. Luxury Sports Cars', description: 'GranTurismo Folgore and Grecale deliveries to U.S. luxury dealers.' },
      { sourceKey: 'sub-maserati', targetKey: 'mkt-eu-latam', valueSharePct: 3, materialIndex: 4, flowCategory: 'EMEA & APAC Luxury', description: 'Modena-built luxury models exported to Europe and Asia.' },
    ],
  },
  naspers: {
    materialUnitLabel: 'Parcel & Payment Volume Index',
    nodes: [
      { key: 'up-merchants', name: 'Global Suppliers & SA Marketplace Sellers', shortName: 'Merchants & Publishers', stage: 0, jurisdiction: 'South Africa / India / China', flowType: 'Inventory & Ad Content' },
      { key: 'up-tencent', name: 'Tencent Dividends & Share Buyback Capital', shortName: 'Tencent Capital Engine', stage: 0, jurisdiction: 'Hong Kong / Shenzhen', flowType: 'Dividend & Equity Capital' },
      { key: 'sub-prosus', name: 'Prosus N.V.', shortName: 'Prosus N.V.', stage: 1, entityId: 'npn-prosus', jurisdiction: 'Amsterdam, Netherlands', flowType: 'Capital & AI Tech Stack' },
      { key: 'sub-payu', name: 'PayU Payments', shortName: 'PayU Payments', stage: 1, entityId: 'npn-payu', jurisdiction: 'Mumbai / Amsterdam', flowType: 'Checkout & Credit Rails' },
      { key: 'sub-takealot', name: 'Takealot Group', shortName: 'Takealot Group', stage: 2, entityId: 'npn-takealot', jurisdiction: 'Cape Town, SA', flowType: 'DC Fulfillment & Mr D' },
      { key: 'sub-media24', name: 'Media24 Holdings', shortName: 'Media24 Holdings', stage: 2, entityId: 'npn-media24', jurisdiction: 'Cape Town, SA', flowType: 'Digital Media & On the Dot' },
      { key: 'mkt-sa', name: 'South African E-Commerce Shoppers', shortName: 'SA Consumers & SMEs', stage: 3, jurisdiction: 'South Africa', flowType: 'Last-Mile Retail & Subscriptions' },
      { key: 'mkt-em', name: 'India, LatAm & EU Digital Ecosystems', shortName: 'India, LatAm & EU', stage: 3, jurisdiction: 'Emerging Markets', flowType: 'Payments & Food Delivery' },
    ],
    links: [
      { sourceKey: 'up-tencent', targetKey: 'sub-prosus', valueSharePct: 48, materialIndex: 30, flowCategory: 'Capital Allocation & AI', description: 'Tencent cash dividends & share-trim proceeds funding Prosus growth & buybacks.' },
      { sourceKey: 'up-merchants', targetKey: 'sub-payu', valueSharePct: 18, materialIndex: 28, flowCategory: 'Merchant TPV Volume', description: 'Digital transaction flows routed across India and emerging-market gateways.' },
      { sourceKey: 'up-merchants', targetKey: 'sub-takealot', valueSharePct: 24, materialIndex: 34, flowCategory: 'Marketplace SKUs', description: '10,000+ third-party sellers and wholesale stock entering Takealot DCs.' },
      { sourceKey: 'sub-prosus', targetKey: 'sub-takealot', valueSharePct: 12, materialIndex: 14, flowCategory: 'AI Recommendations & Capital', description: 'Prosus central AI search models and warehouse expansion capital.' },
      { sourceKey: 'sub-prosus', targetKey: 'sub-media24', valueSharePct: 6, materialIndex: 8, flowCategory: 'Shared Group Services', description: 'Digital subscription analytics and corporate treasury backing.' },
      { sourceKey: 'sub-payu', targetKey: 'sub-takealot', valueSharePct: 8, materialIndex: 12, flowCategory: 'Payment Gateway Processing', description: 'Seamless card, EFT, and BNPL checkout clearing for Takealot & Mr D.' },
      { sourceKey: 'sub-prosus', targetKey: 'mkt-em', valueSharePct: 30, materialIndex: 16, flowCategory: 'iFood, OLX & Buybacks', description: 'International classifieds, food delivery, and Euronext shareholder returns.' },
      { sourceKey: 'sub-payu', targetKey: 'mkt-em', valueSharePct: 10, materialIndex: 16, flowCategory: 'Emerging Fintech Credit', description: 'Instant merchant settlement and LazyPay consumer credit in India.' },
      { sourceKey: 'sub-takealot', targetKey: 'mkt-sa', valueSharePct: 44, materialIndex: 58, flowCategory: 'Nationwide Last-Mile', description: 'Takealot Delivery Team parcels and Mr D on-demand restaurant deliveries.' },
      { sourceKey: 'sub-media24', targetKey: 'mkt-sa', valueSharePct: 6, materialIndex: 8, flowCategory: 'News24 & Print Logistics', description: '16M+ monthly digital readers and On the Dot regional parcel drops.' },
    ],
  },
  'standard-bank': {
    materialUnitLabel: 'Liquidity & Credit Index',
    nodes: [
      { key: 'up-deposits', name: 'Retail, Sovereign & Corporate Deposits', shortName: 'African Deposit Base', stage: 0, jurisdiction: '20 African Markets', flowType: 'R2.0T+ Funding Pool' },
      { key: 'up-icbc', name: 'ICBC & Global Capital Market Corridors', shortName: 'ICBC & Global Markets', stage: 0, jurisdiction: 'China / London', flowType: 'Trade Finance & FX' },
      { key: 'sub-sbsa', name: 'Standard Bank of South Africa', shortName: 'SBSA (South Africa)', stage: 1, entityId: 'sbk-sbsa', jurisdiction: 'Johannesburg, SA', flowType: 'Wholesale & Retail Balance Sheet' },
      { key: 'sub-kenya', name: 'Stanbic Bank Kenya', shortName: 'Stanbic Kenya', stage: 1, entityId: 'sbk-kenya', jurisdiction: 'Nairobi, Kenya', flowType: 'East Africa Trade Corridor' },
      { key: 'sub-nigeria', name: 'Stanbic IBTC Holdings', shortName: 'Stanbic IBTC (Nigeria)', stage: 2, entityId: 'sbk-nigeria', jurisdiction: 'Lagos, Nigeria', flowType: 'West Africa Custody & CIB' },
      { key: 'sub-liberty', name: 'Liberty Holdings Limited', shortName: 'Liberty Bancassurance', stage: 2, entityId: 'sbk-liberty', jurisdiction: 'Johannesburg, SA', flowType: 'Wealth & Life Risk Coverage' },
      { key: 'mkt-sa-retail', name: 'SA Corporates, Infrastructure & Households', shortName: 'SA Economy & Grids', stage: 3, jurisdiction: 'South Africa', flowType: 'Renewable PPA & Mortgages' },
      { key: 'mkt-pan-africa', name: 'Pan-African & Sino-Africa Trade Flows', shortName: 'Rest of Africa & Trade', stage: 3, jurisdiction: 'Sub-Saharan Africa', flowType: 'Cross-Border Settlement' },
    ],
    links: [
      { sourceKey: 'up-deposits', targetKey: 'sub-sbsa', valueSharePct: 48, materialIndex: 48, flowCategory: 'ZAR Treasury & Deposits', description: 'Core South African retail and institutional deposit liquidity.' },
      { sourceKey: 'up-deposits', targetKey: 'sub-kenya', valueSharePct: 14, materialIndex: 16, flowCategory: 'East Africa Funding', description: 'KES/USD liquidity supporting East African infrastructure syndications.' },
      { sourceKey: 'up-icbc', targetKey: 'sub-sbsa', valueSharePct: 16, materialIndex: 18, flowCategory: 'RMB / USD Clearing', description: 'ICBC strategic trade-finance credit lines and commodity hedging.' },
      { sourceKey: 'up-icbc', targetKey: 'sub-nigeria', valueSharePct: 8, materialIndex: 10, flowCategory: 'West Africa Trade Lines', description: 'Cross-border letters of credit and energy project finance.' },
      { sourceKey: 'sub-sbsa', targetKey: 'sub-liberty', valueSharePct: 20, materialIndex: 20, flowCategory: 'Bancassurance Origination', description: 'SBSA branch & digital channels distributing Liberty wealth and life policies.' },
      { sourceKey: 'sub-sbsa', targetKey: 'sub-nigeria', valueSharePct: 8, materialIndex: 10, flowCategory: 'CIB Risk & Tech Platforms', description: 'Centralized Johannesburg treasury, FX desk, and core-banking systems.' },
      { sourceKey: 'sub-sbsa', targetKey: 'mkt-sa-retail', valueSharePct: 36, materialIndex: 36, flowCategory: 'SA Credit & Renewables', description: 'Home loans, vehicle finance, and utility-scale solar/wind project debt.' },
      { sourceKey: 'sub-liberty', targetKey: 'mkt-sa-retail', valueSharePct: 20, materialIndex: 20, flowCategory: 'Pensions & Life Claims', description: 'STANLIB asset management and Liberty insurance payouts.' },
      { sourceKey: 'sub-kenya', targetKey: 'mkt-pan-africa', valueSharePct: 14, materialIndex: 16, flowCategory: 'EAC Regional Banking', description: 'Cross-border logistics finance across Kenya, Uganda, and Tanzania.' },
      { sourceKey: 'sub-nigeria', targetKey: 'mkt-pan-africa', valueSharePct: 16, materialIndex: 20, flowCategory: 'Pension Custody & CIB', description: 'Nigeria asset management, FX clearing, and corporate debt.' },
    ],
  },
  'mtn-group': {
    materialUnitLabel: 'Data & MoMo Traffic Index',
    nodes: [
      { key: 'up-towers', name: 'IHS / ATC Towers & Spectrum Assets', shortName: 'Towers & 5G Spectrum', stage: 0, jurisdiction: 'Pan-African', flowType: 'RAN & Solar Power' },
      { key: 'up-subsea', name: '2Africa Subsea & Core Network Gear', shortName: 'Subsea & Core Optical', stage: 0, jurisdiction: 'Global / Coastal Africa', flowType: 'International Bandwidth' },
      { key: 'sub-bayobab', name: 'Bayobab (Digital InfraCo)', shortName: 'Bayobab Fibre', stage: 1, entityId: 'mtn-bayobab', jurisdiction: 'Johannesburg, SA', flowType: '114,000km Fibre Backbone' },
      { key: 'sub-sa', name: 'MTN South Africa', shortName: 'MTN South Africa', stage: 1, entityId: 'mtn-sa', jurisdiction: 'Johannesburg, SA', flowType: '5G & Enterprise Connectivity' },
      { key: 'sub-nigeria', name: 'MTN Nigeria Communications', shortName: 'MTN Nigeria', stage: 2, entityId: 'mtn-nigeria', jurisdiction: 'Lagos, Nigeria', flowType: '80M+ Mobile Subscribers' },
      { key: 'sub-momo', name: 'MTN Group Fintech (MoMo)', shortName: 'MoMo Fintech', stage: 2, entityId: 'mtn-momo', jurisdiction: 'Pan-African', flowType: '65M+ Mobile Money Wallets' },
      { key: 'mkt-subs', name: '290M+ African Mobile & Data Users', shortName: 'Consumer Data & Voice', stage: 3, jurisdiction: '19 African Markets', flowType: 'Prepaid Data & Content' },
      { key: 'mkt-merchants', name: 'Merchants, Banks & Hyperscalers', shortName: 'Fintech & Enterprise', stage: 3, jurisdiction: 'Africa / Global', flowType: 'MoMo TPV & Wholesale Fibre' },
    ],
    links: [
      { sourceKey: 'up-subsea', targetKey: 'sub-bayobab', valueSharePct: 24, materialIndex: 32, flowCategory: 'Subsea Terabit Capacity', description: '2Africa & WACS subsea landings terminated into Bayobab terrestrial fibre.' },
      { sourceKey: 'up-towers', targetKey: 'sub-sa', valueSharePct: 30, materialIndex: 30, flowCategory: '5G Radio & Solar Sites', description: 'Battery-backed SA tower infrastructure keeping 99%+ network resilience.' },
      { sourceKey: 'up-towers', targetKey: 'sub-nigeria', valueSharePct: 24, materialIndex: 28, flowCategory: 'Nigeria RAN Footprint', description: 'High-density urban and rural base stations across Nigeria.' },
      { sourceKey: 'sub-bayobab', targetKey: 'sub-nigeria', valueSharePct: 12, materialIndex: 16, flowCategory: 'Cross-Border Fibre Backhaul', description: 'Dedicated wholesale capacity linking Lagos to European/SA POPs.' },
      { sourceKey: 'sub-sa', targetKey: 'sub-momo', valueSharePct: 14, materialIndex: 16, flowCategory: 'Airtime & Wallet Rails', description: 'Mobile identity, USSD/app rails, and enterprise merchant onboarding.' },
      { sourceKey: 'sub-bayobab', targetKey: 'mkt-merchants', valueSharePct: 12, materialIndex: 16, flowCategory: 'Hyperscaler Dark Fibre', description: 'Long-haul terrestrial fibre sold to global cloud providers and carriers.' },
      { sourceKey: 'sub-sa', targetKey: 'mkt-subs', valueSharePct: 16, materialIndex: 14, flowCategory: '5G Consumer & SME Plans', description: 'Postpaid, prepaid data, and fixed-wireless 5G across South Africa.' },
      { sourceKey: 'sub-nigeria', targetKey: 'mkt-subs', valueSharePct: 36, materialIndex: 44, flowCategory: 'High-Growth Data Traffic', description: 'Voice and 4G/5G mobile broadband across Africa’s largest telecom market.' },
      { sourceKey: 'sub-momo', targetKey: 'mkt-merchants', valueSharePct: 14, materialIndex: 16, flowCategory: 'Remittances & Micro-Loans', description: 'P2P transfers, merchant QR payments, and MoMo Advance credit.' },
    ],
  },
  sasol: {
    materialUnitLabel: 'Feedstock & Chemical Tonnage Index',
    nodes: [
      { key: 'up-coal-seam', name: 'Mpumalanga Coal Seams & Imported Crude', shortName: 'Coal & Gas Feedstock', stage: 0, jurisdiction: 'South Africa / Mozambique', flowType: 'Raw Carbon & Methane' },
      { key: 'up-renewables', name: '750MW+ Renewable PPAs & Catalysts', shortName: 'Clean Power & Catalysts', stage: 0, jurisdiction: 'SA / U.S.', flowType: 'Power & Synthesis Catalysts' },
      { key: 'sub-mining', name: 'Sasol Mining', shortName: 'Sasol Mining', stage: 1, entityId: 'sol-mining', jurisdiction: 'Secunda, SA', flowType: '35Mt+ Annual Coal Feed' },
      { key: 'sub-mozambique', name: 'Sasol Petroleum Temane', shortName: 'Temane Gas (Mozambique)', stage: 1, entityId: 'sol-mozambique', jurisdiction: 'Inhambane, Mozambique', flowType: 'Natural Gas via ROMPCO' },
      { key: 'sub-secunda', name: 'Sasol South Africa (Secunda Ops)', shortName: 'Secunda Synfuels', stage: 2, entityId: 'sol-secunda', jurisdiction: 'Secunda, SA', flowType: 'Fischer-Tropsch Fuels & Chem' },
      { key: 'sub-chemicals-us', name: 'Sasol Chemicals (USA) LLC', shortName: 'Lake Charles Chemicals', stage: 2, entityId: 'sol-chemicals-us', jurisdiction: 'Louisiana, U.S.', flowType: 'Specialty Surfactants & Polymers' },
      { key: 'mkt-sa-fuel', name: 'SA Aviation, Retail Fuel & Industry', shortName: 'SA Energy & Fuel Market', stage: 3, jurisdiction: 'South Africa', flowType: 'Jet Fuel, Diesel & Solvents' },
      { key: 'mkt-global-chem', name: 'Global Care, Pharma & Packaging Buyers', shortName: 'Global Specialty Chemicals', stage: 3, jurisdiction: 'U.S. / EU / Asia', flowType: 'Alcohols, Wax & Ethylene' },
    ],
    links: [
      { sourceKey: 'up-coal-seam', targetKey: 'sub-mining', valueSharePct: 36, materialIndex: 48, flowCategory: 'Underground Seam Extraction', description: 'Captive Secunda coal mines supplying dedicated gasification feedstock.' },
      { sourceKey: 'up-coal-seam', targetKey: 'sub-mozambique', valueSharePct: 18, materialIndex: 24, flowCategory: 'Pande & Temane Gas Wells', description: 'Upstream natural gas processed at Temane central facility.' },
      { sourceKey: 'up-renewables', targetKey: 'sub-secunda', valueSharePct: 14, materialIndex: 12, flowCategory: 'Green PPAs & Cobalt Catalysts', description: 'Wheeled wind/solar power reducing Scope 2 emissions at Secunda.' },
      { sourceKey: 'up-renewables', targetKey: 'sub-chemicals-us', valueSharePct: 16, materialIndex: 16, flowCategory: 'Ethane & Catalyst Feed', description: 'U.S. Gulf Coast ethane crackers feeding Lake Charles units.' },
      { sourceKey: 'sub-mining', targetKey: 'sub-secunda', valueSharePct: 36, materialIndex: 48, flowCategory: 'Gasifier Coal Conveyance', description: 'Direct conveyor-belt coal feed into Secunda syngas reactors.' },
      { sourceKey: 'sub-mozambique', targetKey: 'sub-secunda', valueSharePct: 18, materialIndex: 24, flowCategory: 'ROMPCO Pipeline Gas', description: '865km cross-border pipeline delivering gas to Secunda & Sasolburg.' },
      { sourceKey: 'sub-secunda', targetKey: 'sub-chemicals-us', valueSharePct: 12, materialIndex: 14, flowCategory: 'Comonomer & Wax Intermediates', description: 'Fischer-Tropsch alpha olefins and hard waxes upgraded into specialty grades.' },
      { sourceKey: 'sub-secunda', targetKey: 'mkt-sa-fuel', valueSharePct: 56, materialIndex: 70, flowCategory: 'Synfuels & Industrial Solvents', description: 'Supplying ~25% of South Africa’s liquid fuels, jet fuel, and solvents.' },
      { sourceKey: 'sub-chemicals-us', targetKey: 'mkt-global-chem', valueSharePct: 28, materialIndex: 30, flowCategory: 'Surfactants & Essential Chem', description: 'Linear alkylbenzene and fatty alcohols exported to global FMCG firms.' },
    ],
  },
  firstrand: {
    materialUnitLabel: 'Capital & Origination Index',
    nodes: [
      { key: 'up-funding', name: 'Retail Deposits & Institutional Debt', shortName: 'Deposit & Wholesale Pool', stage: 0, jurisdiction: 'SA / UK', flowType: 'Core Funding Base' },
      { key: 'up-tech', name: 'FNB Digital Platform & Treasury Risk', shortName: 'Digital App & Treasury', stage: 0, jurisdiction: 'Johannesburg, SA', flowType: 'eBucks & Risk Pricing' },
      { key: 'sub-fnb', name: 'First National Bank (FNB)', shortName: 'FNB Retail & SME', stage: 1, entityId: 'fsr-fnb', jurisdiction: 'Johannesburg, SA', flowType: 'Mass-Affluent & SME Flow' },
      { key: 'sub-rmb', name: 'Rand Merchant Bank (RMB)', shortName: 'RMB Corporate & IB', stage: 1, entityId: 'fsr-rmb', jurisdiction: 'Sandton, SA', flowType: 'Advisory & Debt Markets' },
      { key: 'sub-wesbank', name: 'WesBank', shortName: 'WesBank Asset Finance', stage: 2, entityId: 'fsr-wesbank', jurisdiction: 'Johannesburg, SA', flowType: 'Auto & Fleet Leasing' },
      { key: 'sub-aldermore', name: 'Aldermore Group PLC', shortName: 'Aldermore UK', stage: 2, entityId: 'fsr-aldermore', jurisdiction: 'London, UK', flowType: 'UK Specialist Lending' },
      { key: 'mkt-sa-households', name: 'SA Households, Corporates & Auto Buyers', shortName: 'SA Retail & Corporate', stage: 3, jurisdiction: 'South Africa / SADC', flowType: 'Credit & Advisory' },
      { key: 'mkt-uk', name: 'UK SMEs & MotoNovo Auto Dealers', shortName: 'UK Specialist Markets', stage: 3, jurisdiction: 'United Kingdom', flowType: 'UK Mortgages & Auto' },
    ],
    links: [
      { sourceKey: 'up-funding', targetKey: 'sub-fnb', valueSharePct: 40, materialIndex: 42, flowCategory: 'Transactional Deposit Base', description: 'Low-cost current & savings balances anchored in FNB digital accounts.' },
      { sourceKey: 'up-funding', targetKey: 'sub-rmb', valueSharePct: 26, materialIndex: 24, flowCategory: 'Wholesale Funding & FX', description: 'Institutional deposits and capital-markets liquidity.' },
      { sourceKey: 'up-tech', targetKey: 'sub-fnb', valueSharePct: 16, materialIndex: 20, flowCategory: 'eBucks Ecosystem Engine', description: 'Behavioral loyalty scoring driving cross-sell and low credit-loss ratios.' },
      { sourceKey: 'up-tech', targetKey: 'sub-aldermore', valueSharePct: 10, materialIndex: 12, flowCategory: 'MotoNovo Risk Analytics', description: 'Shared vehicle-finance credit scoring exported from WesBank to UK.' },
      { sourceKey: 'sub-fnb', targetKey: 'sub-wesbank', valueSharePct: 16, materialIndex: 18, flowCategory: 'Retail Auto Referrals', description: 'In-app vehicle pre-approvals routed directly from FNB clients to WesBank.' },
      { sourceKey: 'sub-rmb', targetKey: 'sub-aldermore', valueSharePct: 8, materialIndex: 10, flowCategory: 'Sterling Capital & Treasury', description: 'Cross-border UK capital optimization and corporate syndication.' },
      { sourceKey: 'sub-fnb', targetKey: 'mkt-sa-households', valueSharePct: 40, materialIndex: 44, flowCategory: 'Digital Banking & SME Loans', description: '11M+ active clients across SA and broader Africa.' },
      { sourceKey: 'sub-rmb', targetKey: 'mkt-sa-households', valueSharePct: 18, materialIndex: 14, flowCategory: 'Infrastructure & M&A Debt', description: 'Renewable energy, mining, and JSE corporate financing.' },
      { sourceKey: 'sub-wesbank', targetKey: 'mkt-sa-households', valueSharePct: 16, materialIndex: 18, flowCategory: 'Dealership Vehicle Finance', description: 'Joint-venture auto finance across major OEM dealerships in SA.' },
      { sourceKey: 'sub-aldermore', targetKey: 'mkt-uk', valueSharePct: 18, materialIndex: 22, flowCategory: 'UK Buy-to-Let & MotoNovo', description: 'Specialist SME asset finance, mortgages, and UK motor loans.' },
    ],
  },
  shoprite: {
    materialUnitLabel: 'Cold-Chain Pallet Index',
    nodes: [
      { key: 'up-agri', name: 'Freshmark Farms & FMCG Manufacturers', shortName: 'Freshmark & FMCG Supply', stage: 0, jurisdiction: 'South Africa / SADC', flowType: 'Produce & Packaged Goods' },
      { key: 'up-coldchain', name: 'Automated Cilmor / Brackenfell DCs', shortName: 'Automated Cold DCs', stage: 0, jurisdiction: 'Western Cape / Gauteng', flowType: 'Temperature-Controlled Logistics' },
      { key: 'sub-checkers', name: 'Checkers & Sixty60', shortName: 'Checkers & Sixty60', stage: 1, entityId: 'shp-checkers', jurisdiction: 'Cape Town, SA', flowType: 'Premium & Quick-Commerce' },
      { key: 'sub-usave', name: 'Shoprite & Usave Supermarkets', shortName: 'Shoprite & Usave', stage: 1, entityId: 'shp-usave', jurisdiction: 'Nationwide, SA', flowType: 'High-Volume Value Grocery' },
      { key: 'sub-sadc', name: 'Shoprite Non-RSA (SADC Ops)', shortName: 'SADC Supermarkets', stage: 2, entityId: 'shp-sadc', jurisdiction: '9 SADC Nations', flowType: 'Cross-Border Export Cold-Chain' },
      { key: 'sub-shopritex', name: 'ShopriteX & Rainmaker Media', shortName: 'ShopriteX & Rainmaker', stage: 2, entityId: 'shp-shopritex', jurisdiction: 'Cape Town, SA', flowType: 'Xtra Savings & Retail Media' },
      { key: 'mkt-sa-shoppers', name: 'SA Households & Sixty60 Bikes', shortName: 'SA Consumers & Sixty60', stage: 3, jurisdiction: 'South Africa', flowType: '3,500+ Stores & 60-Min Drops' },
      { key: 'mkt-sadc-brands', name: 'SADC Consumers & CPG Advertisers', shortName: 'SADC & Brand Media', stage: 3, jurisdiction: 'Southern Africa', flowType: 'Regional Retail & Data Ads' },
    ],
    links: [
      { sourceKey: 'up-agri', targetKey: 'sub-usave', valueSharePct: 36, materialIndex: 42, flowCategory: 'R5-Value Staple Inventory', description: 'Bulk maize, dairy, and staple FMCG lines routed to Shoprite/Usave.' },
      { sourceKey: 'up-coldchain', targetKey: 'sub-checkers', valueSharePct: 34, materialIndex: 36, flowCategory: 'Fresh Cold-Chain Drops', description: 'Automated DC replenishment feeding Checkers FreshX and Forage & Feast.' },
      { sourceKey: 'up-coldchain', targetKey: 'sub-usave', valueSharePct: 14, materialIndex: 16, flowCategory: 'National DC Trunking', description: '1,400+ solar-equipped refrigerated trucks serving nationwide stores.' },
      { sourceKey: 'sub-checkers', targetKey: 'sub-shopritex', valueSharePct: 10, materialIndex: 12, flowCategory: 'Xtra Savings & Sixty60 Telemetry', description: '31M+ loyalty card baskets powering Rainmaker precision retail media.' },
      { sourceKey: 'sub-usave', targetKey: 'sub-sadc', valueSharePct: 12, materialIndex: 14, flowCategory: 'Cross-Border SADC Exports', description: 'Consolidated South African dry & chilled grocery pallets shipped north.' },
      { sourceKey: 'sub-usave', targetKey: 'sub-shopritex', valueSharePct: 4, materialIndex: 6, flowCategory: 'Mass-Market Basket Data', description: 'High-frequency FMCG price-elasticity data fed into ShopriteX.' },
      { sourceKey: 'sub-checkers', targetKey: 'mkt-sa-shoppers', valueSharePct: 24, materialIndex: 24, flowCategory: 'Sixty60 & FreshX Retail', description: '550+ Sixty60 dark-store & supermarket fulfillment hubs across SA.' },
      { sourceKey: 'sub-usave', targetKey: 'mkt-sa-shoppers', valueSharePct: 34, materialIndex: 38, flowCategory: 'Mass Grocery & Money Market', description: 'Core affordable food retail and K’nect financial services.' },
      { sourceKey: 'sub-sadc', targetKey: 'mkt-sadc-brands', valueSharePct: 12, materialIndex: 14, flowCategory: 'SADC Store Network', description: 'Regional supermarket supply across Namibia, Botswana, and Zambia.' },
      { sourceKey: 'sub-shopritex', targetKey: 'mkt-sadc-brands', valueSharePct: 14, materialIndex: 18, flowCategory: 'CPG Retail Media Campaigns', description: 'High-margin targeted supplier promotions sold via Rainmaker Media.' },
    ],
  },
  'anglo-american-sa': {
    materialUnitLabel: 'Ore & Mineral Tonnage Index',
    nodes: [
      { key: 'up-mines', name: 'Northern Cape & Bushveld Ore Bodies', shortName: 'Sishen & Mogalakwena Ore', stage: 0, jurisdiction: 'Northern Cape / Limpopo', flowType: 'Iron Ore & PGM Reef' },
      { key: 'up-envusa', name: 'Envusa Clean Energy & Rail Corridors', shortName: 'Envusa Power & Rail', stage: 0, jurisdiction: 'South Africa', flowType: 'Wheeled Renewables & Freight' },
      { key: 'sub-kumba', name: 'Kumba Iron Ore Limited', shortName: 'Kumba Iron Ore', stage: 1, entityId: 'agl-kumba', jurisdiction: 'Northern Cape, SA', flowType: '64% Fe Lump Iron Ore' },
      { key: 'sub-amplats', name: 'Anglo American Platinum (Valterra)', shortName: 'Valterra Platinum', stage: 1, entityId: 'agl-amplats', jurisdiction: 'Limpopo / Rustenburg', flowType: 'PGM Concentrate & Smelting' },
      { key: 'sub-debeers', name: 'De Beers Group', shortName: 'De Beers Group', stage: 2, entityId: 'agl-debeers', jurisdiction: 'Botswana / Namibia / SA', flowType: 'Rough & Polished Diamonds' },
      { key: 'sub-marketing', name: 'Anglo Marketing & Saldanha Export Hub', shortName: 'Saldanha & Global Trading', stage: 2, entityId: 'agl-root', jurisdiction: 'Saldanha Bay / London / SG', flowType: 'Blending, Shipping & Sales' },
      { key: 'mkt-steel', name: 'Asian & European Low-Carbon Steelmakers', shortName: 'Global Steelmakers', stage: 3, jurisdiction: 'China / Japan / EU', flowType: 'DRI-Grade Iron Ore' },
      { key: 'mkt-auto-luxury', name: 'Global Autocatalyst, Hydrogen & Jewelry', shortName: 'Auto, Hydrogen & Luxury', stage: 3, jurisdiction: 'Global', flowType: 'Platinum, Rhodium & Diamonds' },
    ],
    links: [
      { sourceKey: 'up-mines', targetKey: 'sub-kumba', valueSharePct: 32, materialIndex: 44, flowCategory: 'Sishen & Kolomela Extraction', description: 'High-grade hematite ore sorted via FutureSmart bulk ore sorting.' },
      { sourceKey: 'up-mines', targetKey: 'sub-amplats', valueSharePct: 34, materialIndex: 30, flowCategory: 'Mogalakwena Open-Pit Reef', description: 'Mechanized PGM ore milled and smelted at Polokwane & Waterval.' },
      { sourceKey: 'up-envusa', targetKey: 'sub-amplats', valueSharePct: 10, materialIndex: 8, flowCategory: 'Grid & Rail Logistics', description: 'Clean power PPAs decarbonizing concentrators and smelters.' },
      { sourceKey: 'up-envusa', targetKey: 'sub-debeers', valueSharePct: 16, materialIndex: 12, flowCategory: 'Venetia & Marine Recovery', description: 'Power & specialized recovery vessels off Namibia and Limpopo.' },
      { sourceKey: 'sub-kumba', targetKey: 'sub-marketing', valueSharePct: 32, materialIndex: 44, flowCategory: 'Sishen-Saldanha Iron Line', description: '861km heavy-haul rail delivering lump ore to Saldanha Bay port.' },
      { sourceKey: 'sub-amplats', targetKey: 'sub-marketing', valueSharePct: 30, materialIndex: 26, flowCategory: 'Refined PGM Bars', description: 'Rustenburg Precious Metals Refinery platinum, palladium, and rhodium.' },
      { sourceKey: 'sub-amplats', targetKey: 'sub-debeers', valueSharePct: 14, materialIndex: 12, flowCategory: 'Shared SA Logistics & Tech', description: 'Joint FutureSmart geological telemetry and SA supply-chain services.' },
      { sourceKey: 'sub-marketing', targetKey: 'mkt-steel', valueSharePct: 32, materialIndex: 44, flowCategory: 'Capesize Ore Cargoes', description: 'Premium low-impurity iron ore priced at benchmark + lump premium.' },
      { sourceKey: 'sub-marketing', targetKey: 'mkt-auto-luxury', valueSharePct: 30, materialIndex: 26, flowCategory: 'Industrial & PEM Electrolysers', description: 'PGMs supplied to automotive catalysts, fuel cells, and glassmakers.' },
      { sourceKey: 'sub-debeers', targetKey: 'mkt-auto-luxury', valueSharePct: 30, materialIndex: 24, flowCategory: 'Sightholder & Forevermark', description: 'Tracr-verified natural diamonds distributed globally from Gaborone.' },
    ],
  },
  vodacom: {
    materialUnitLabel: 'Network & M-Pesa Volume Index',
    nodes: [
      { key: 'up-ran', name: 'Sub-6GHz / 5G Spectrum & Solar Sites', shortName: '5G RAN & Solar Sites', stage: 0, jurisdiction: 'SA / Egypt / East Africa', flowType: 'Network Capacity' },
      { key: 'up-partners', name: 'Safaricom & Alipay+ Cloud Infrastructure', shortName: 'Safaricom & Cloud Stack', stage: 0, jurisdiction: 'Kenya / Global', flowType: 'Super-App Platform' },
      { key: 'sub-sa', name: 'Vodacom South Africa', shortName: 'Vodacom SA', stage: 1, entityId: 'vod-sa', jurisdiction: 'Midrand, SA', flowType: 'SA Mobile & Fibre' },
      { key: 'sub-egypt', name: 'Vodafone Egypt', shortName: 'Vodafone Egypt', stage: 1, entityId: 'vod-egypt', jurisdiction: 'Cairo, Egypt', flowType: '48M+ Subscribers & Cash' },
      { key: 'sub-fintech', name: 'Vodacom Financial Services', shortName: 'VodaPay & M-Pesa', stage: 2, entityId: 'vod-fintech', jurisdiction: 'Pan-African', flowType: 'Digital Wallets & Lending' },
      { key: 'sub-iot', name: 'Vodacom Business & IoT Africa', shortName: 'Enterprise & IoT Hub', stage: 2, entityId: 'vod-root', jurisdiction: 'Midrand / Cairo', flowType: 'Managed Cloud & M2M' },
      { key: 'mkt-consumers', name: '200M+ African Consumers & Wallets', shortName: 'Consumers & Wallets', stage: 3, jurisdiction: '8 African Markets', flowType: 'Data, Voice & M-Pesa' },
      { key: 'mkt-enterprise', name: 'African Enterprises & Public Sector', shortName: 'Enterprise & Merchants', stage: 3, jurisdiction: 'SA / Egypt / DRC / TZ', flowType: 'IoT, Cloud & VodaLend' },
    ],
    links: [
      { sourceKey: 'up-ran', targetKey: 'sub-sa', valueSharePct: 36, materialIndex: 34, flowCategory: 'R6B+ SA Battery & 5G Rollout', description: 'Load-shedding resilient 5G base stations across Gauteng, WC, and KZN.' },
      { sourceKey: 'up-ran', targetKey: 'sub-egypt', valueSharePct: 28, materialIndex: 32, flowCategory: 'Cairo & Nile 4G/5G Grid', description: 'High-capacity spectrum supporting Egypt’s leading mobile network.' },
      { sourceKey: 'up-partners', targetKey: 'sub-fintech', valueSharePct: 26, materialIndex: 28, flowCategory: 'Alipay+ Mini-Program Rails', description: 'Super-app microservices powering VodaPay and M-Pesa Africa.' },
      { sourceKey: 'sub-sa', targetKey: 'sub-fintech', valueSharePct: 12, materialIndex: 14, flowCategory: 'Airtime Advance & Insurance', description: 'Subscriber credit scoring feeding VodaLend and VodaSure.' },
      { sourceKey: 'sub-sa', targetKey: 'sub-iot', valueSharePct: 12, materialIndex: 14, flowCategory: 'Mezzanine & Enterprise Fibre', description: 'Managed SD-WAN, agritech, and smart-utility IoT connectivity.' },
      { sourceKey: 'sub-egypt', targetKey: 'sub-fintech', valueSharePct: 10, materialIndex: 12, flowCategory: 'Vodafone Cash Volume', description: 'Fast-growing Egyptian mobile wallet volume consolidated into FinTech.' },
      { sourceKey: 'sub-sa', targetKey: 'mkt-consumers', valueSharePct: 12, materialIndex: 6, flowCategory: 'Consumer 5G & Prepaid', description: 'Smart-device bundles and personalized Just4You data offers.' },
      { sourceKey: 'sub-egypt', targetKey: 'mkt-consumers', valueSharePct: 18, materialIndex: 20, flowCategory: 'Egypt Mobile Connectivity', description: '48M+ retail voice, mobile broadband, and digital entertainment users.' },
      { sourceKey: 'sub-fintech', targetKey: 'mkt-consumers', valueSharePct: 28, materialIndex: 36, flowCategory: '80M+ Wallet Transactions', description: 'P2P remittances, merchant settlement, and microloans.' },
      { sourceKey: 'sub-fintech', targetKey: 'mkt-enterprise', valueSharePct: 20, materialIndex: 18, flowCategory: 'SME VodaLend & POS', description: 'Working-capital loans and digital merchant acquiring across SA & East Africa.' },
      { sourceKey: 'sub-iot', targetKey: 'mkt-enterprise', valueSharePct: 12, materialIndex: 14, flowCategory: 'Pan-African Cloud & IoT', description: 'Connected fleet telemetry and enterprise cloud migration.' },
    ],
  },
  discovery: {
    materialUnitLabel: 'Behavioral Data & Claims Index',
    nodes: [
      { key: 'up-clinical', name: 'Hospital Networks, Wearables & Actuarial Data', shortName: 'Clinical & Wearable Data', stage: 0, jurisdiction: 'SA / UK / Global', flowType: 'Live Health Telemetry' },
      { key: 'up-capital', name: 'Reinsurance & Policyholder Premiums', shortName: 'Premium & Capital Pool', stage: 0, jurisdiction: 'Johannesburg / London', flowType: 'Underwriting Reserves' },
      { key: 'sub-health', name: 'Discovery Health', shortName: 'Discovery Health', stage: 1, entityId: 'dsy-health', jurisdiction: 'Sandton, SA', flowType: 'DHMS Administration (3.7M Lives)' },
      { key: 'sub-vitality-uk', name: 'Vitality UK (Health & Life)', shortName: 'Vitality UK', stage: 1, entityId: 'dsy-vitality-uk', jurisdiction: 'London, UK', flowType: 'UK Shared-Value Insurance' },
      { key: 'sub-bank', name: 'Discovery Bank', shortName: 'Discovery Bank', stage: 2, entityId: 'dsy-bank', jurisdiction: 'Sandton, SA', flowType: 'Behavioral Retail Banking' },
      { key: 'sub-vitality-net', name: 'Vitality Network IP Licensing', shortName: 'Vitality Global Network', stage: 2, entityId: 'dsy-root', jurisdiction: '40+ Global Markets', flowType: 'Ping An / AIA / John Hancock IP' },
      { key: 'mkt-sa', name: 'SA Members, Schemes & Depositors', shortName: 'SA Health & Bank Clients', stage: 3, jurisdiction: 'South Africa', flowType: 'Claims, Miles & Credit' },
      { key: 'mkt-global', name: 'UK Policyholders & Global Insurer Partners', shortName: 'UK & Global Partner Lives', stage: 3, jurisdiction: 'UK / Asia / U.S.', flowType: '40M+ Vitality Lives' },
    ],
    links: [
      { sourceKey: 'up-clinical', targetKey: 'sub-health', valueSharePct: 32, materialIndex: 38, flowCategory: 'Claims & Wearable Metrics', description: 'Real-time fitness, pharmacy, and hospital tariff telemetry.' },
      { sourceKey: 'up-capital', targetKey: 'sub-vitality-uk', valueSharePct: 34, materialIndex: 30, flowCategory: 'UK Health & Life Premiums', description: 'Underwriting reserves backing VitalityHealth and VitalityLife.' },
      { sourceKey: 'up-capital', targetKey: 'sub-bank', valueSharePct: 24, materialIndex: 22, flowCategory: 'Retail Deposit Base', description: 'Affluent South African client deposits funding behavioral lending.' },
      { sourceKey: 'sub-health', targetKey: 'sub-bank', valueSharePct: 16, materialIndex: 18, flowCategory: 'Vitality Money Cross-Sell', description: 'Healthy-living members onboarded into Discovery Bank dynamic rates.' },
      { sourceKey: 'sub-health', targetKey: 'sub-vitality-net', valueSharePct: 16, materialIndex: 20, flowCategory: 'Actuarial Behavioral IP', description: 'Longitudinal wellness risk models exported to global insurer partners.' },
      { sourceKey: 'sub-vitality-uk', targetKey: 'sub-vitality-net', valueSharePct: 10, materialIndex: 10, flowCategory: 'International Wellness Tech', description: 'UK partner integrations (Apple Watch, Virgin Active) shared globally.' },
      { sourceKey: 'sub-bank', targetKey: 'mkt-sa', valueSharePct: 40, materialIndex: 40, flowCategory: 'Discovery Miles & Cards', description: 'Integrated health-wealth rewards and retail banking across 1M+ clients.' },
      { sourceKey: 'sub-vitality-uk', targetKey: 'mkt-global', valueSharePct: 24, materialIndex: 20, flowCategory: 'UK Insurance Coverage', description: '1.9M+ UK health and life policyholders served from London & Bournemouth.' },
      { sourceKey: 'sub-vitality-net', targetKey: 'mkt-global', valueSharePct: 26, materialIndex: 30, flowCategory: 'Global SaaS & Royalty Fees', description: 'Vitality platform licensing across Ping An Health, AIA, and Sumitomo Life.' },
    ],
  },
  bidvest: {
    materialUnitLabel: 'Port Tonnage & Service Volume Index',
    nodes: [
      { key: 'up-cargo', name: 'Bulk Export Minerals, Grain & Pharma APIs', shortName: 'Bulk Cargo & Pharma APIs', stage: 0, jurisdiction: 'SADC / India / EU', flowType: 'Port Bulk & Active Ingredients' },
      { key: 'up-service-inputs', name: 'Facility Supplies, Tools & Equipment', shortName: 'Industrial & Hygiene Inputs', stage: 0, jurisdiction: 'SA / UK / Singapore', flowType: 'Consumables & MRO Stock' },
      { key: 'sub-freight', name: 'Bidvest Freight', shortName: 'Bidvest Freight', stage: 1, entityId: 'bvt-freight', jurisdiction: 'Durban / Richards Bay', flowType: 'Port Terminals & Stevedoring' },
      { key: 'sub-adcock', name: 'Adcock Ingram Holdings', shortName: 'Adcock Ingram', stage: 1, entityId: 'bvt-adcock', jurisdiction: 'Midrand, SA', flowType: 'OTC & Hospital Pharma' },
      { key: 'sub-services', name: 'Bidvest Services International', shortName: 'Services International', stage: 2, entityId: 'bvt-services-intl', jurisdiction: 'UK / Ireland / Singapore', flowType: 'Hygiene & Facility Ops' },
      { key: 'sub-commercial', name: 'Bidvest Commercial Products', shortName: 'Commercial Products', stage: 2, entityId: 'bvt-commercial', jurisdiction: 'Johannesburg, SA', flowType: 'Industrial & Electrical Supply' },
      { key: 'mkt-sa-ind', name: 'SA Ports, Hospitals, Pharmacies & Mines', shortName: 'SA Export & Healthcare', stage: 3, jurisdiction: 'South Africa / SADC', flowType: 'Export Handling & Medicines' },
      { key: 'mkt-intl', name: 'UK, Europe & APAC Facilities', shortName: 'International B2B Clients', stage: 3, jurisdiction: 'UK / EU / Australia / SG', flowType: 'Hygiene & FM Contracts' },
    ],
    links: [
      { sourceKey: 'up-cargo', targetKey: 'sub-freight', valueSharePct: 30, materialIndex: 42, flowCategory: 'Bulk & Liquid Port Cargo', description: 'Chrome, manganese, grain, and LPG routed into Durban & Richards Bay berths.' },
      { sourceKey: 'up-cargo', targetKey: 'sub-adcock', valueSharePct: 16, materialIndex: 18, flowCategory: 'Active Pharmaceutical APIs', description: 'WHO-certified active ingredients compounded at Clayville & Wadeville.' },
      { sourceKey: 'up-service-inputs', targetKey: 'sub-services', valueSharePct: 26, materialIndex: 24, flowCategory: 'Hygiene Systems & Consumables', description: 'Washroom dispensers and commercial cleaning gear for international fleets.' },
      { sourceKey: 'up-service-inputs', targetKey: 'sub-commercial', valueSharePct: 18, materialIndex: 20, flowCategory: 'Electrical, Tools & Packaging', description: 'Plumbing, industrial bearings, and office equipment distribution.' },
      { sourceKey: 'sub-freight', targetKey: 'sub-commercial', valueSharePct: 8, materialIndex: 10, flowCategory: 'Customs Clearing & Warehousing', description: 'Port clearing and bonded inland container movement for Commercial Products.' },
      { sourceKey: 'sub-freight', targetKey: 'mkt-sa-ind', valueSharePct: 22, materialIndex: 32, flowCategory: 'Port Terminal Exports', description: 'High-volume bulk mineral, agricultural, and liquid terminal exports.' },
      { sourceKey: 'sub-adcock', targetKey: 'mkt-sa-ind', valueSharePct: 16, materialIndex: 18, flowCategory: 'Hospital IV & OTC Supply', description: 'Panado, critical-care IV fluids, and prescription drugs across SA pharmacies.' },
      { sourceKey: 'sub-commercial', targetKey: 'mkt-sa-ind', valueSharePct: 26, materialIndex: 30, flowCategory: 'Industrial & Mining Supplies', description: 'B2B tools, safety gear, and catering hardware distributed nationwide.' },
      { sourceKey: 'sub-services', targetKey: 'mkt-intl', valueSharePct: 26, materialIndex: 24, flowCategory: 'Global Hygiene & FM Services', description: 'PHS (UK), Noonan, and BIC Services recurring facility contracts.' },
    ],
  },
  softbank: {
    materialUnitLabel: 'Capital & Compute Value Index',
    nodes: [
      { key: 'up-lp', name: 'PIF, Mubadala & Global Bond Markets', shortName: 'Sovereign LPs & Capital', stage: 0, jurisdiction: 'Tokyo / Riyadh / Global', flowType: 'Permanent Equity & Bond Pools' },
      { key: 'up-silicon', name: 'TSMC Fab Partners & SB Energy Grid', shortName: 'Silicon Foundry & Power', stage: 0, jurisdiction: 'Taiwan / U.S. / Japan', flowType: 'Arm IP & Clean Data Power' },
      { key: 'sub-arm', name: 'Arm Holdings plc', shortName: 'Arm Holdings IP', stage: 1, entityId: 'sft-arm', jurisdiction: 'Cambridge, UK', flowType: 'Armv9 & Neoverse Silicon IP' },
      { key: 'sub-svf', name: 'SoftBank Vision Fund 1 & 2', shortName: 'Vision Funds 1 & 2', stage: 1, entityId: 'sft-vision-fund', jurisdiction: 'London, UK', flowType: 'Late-Stage AI Equity Capital' },
      { key: 'sub-telecom', name: 'SoftBank Corp. (Japan Telecom)', shortName: 'SoftBank Telecom', stage: 2, entityId: 'sft-telecom', jurisdiction: 'Tokyo, Japan', flowType: '5G & Sovereign AI Cloud' },
      { key: 'sub-paypay', name: 'PayPay Corporation', shortName: 'PayPay FinTech', stage: 2, entityId: 'sft-paypay', jurisdiction: 'Tokyo, Japan', flowType: '65M+ QR & Digital Banking' },
      { key: 'mkt-hyperscale', name: 'Global Chipmakers & AI Cloud Hyperscalers', shortName: 'Hyperscalers & OEMs', stage: 3, jurisdiction: 'Global (US / EU / Asia)', flowType: 'Royalties & AI Compute' },
      { key: 'mkt-japan', name: 'Japanese Consumers & Enterprise Networks', shortName: 'Japan Digital Ecosystem', stage: 3, jurisdiction: 'Japan', flowType: '5G, Cloud & Cashless Pay' },
    ],
    links: [
      { sourceKey: 'up-lp', targetKey: 'sub-svf', valueSharePct: 34, materialIndex: 38, flowCategory: 'SVF Fund Commitments', description: 'Sovereign LP equity & HoldCo capital deployed into AI & robotics ventures.' },
      { sourceKey: 'up-silicon', targetKey: 'sub-arm', valueSharePct: 38, materialIndex: 42, flowCategory: 'EDA, Foundry & AI R&D', description: 'Reference silicon ecosystems validating Neoverse & Cortex architectures.' },
      { sourceKey: 'up-silicon', targetKey: 'sub-telecom', valueSharePct: 28, materialIndex: 20, flowCategory: 'SB Energy & GPU Clusters', description: 'Clean grid capacity and liquid-cooled GPU infrastructure in Japan.' },
      { sourceKey: 'sub-arm', targetKey: 'mkt-hyperscale', valueSharePct: 38, materialIndex: 42, flowCategory: 'Armv9 Licensing & Royalties', description: 'CPU & AI accelerator designs licensed across Apple, NVIDIA, AWS & Qualcomm.' },
      { sourceKey: 'sub-svf', targetKey: 'sub-telecom', valueSharePct: 12, materialIndex: 10, flowCategory: 'AI Enterprise Joint Ventures', description: 'Portfolio enterprise AI software localized for Japanese corporates.' },
      { sourceKey: 'sub-svf', targetKey: 'mkt-hyperscale', valueSharePct: 22, materialIndex: 28, flowCategory: 'Frontier AI Equity & Exits', description: 'Autonomous mobility, robotics, and Stargate compute investments.' },
      { sourceKey: 'sub-telecom', targetKey: 'sub-paypay', valueSharePct: 16, materialIndex: 18, flowCategory: '50M+ Mobile Subscriber Funnel', description: 'Carrier billing and LY Corp ecosystem traffic converted into PayPay wallets.' },
      { sourceKey: 'sub-telecom', targetKey: 'mkt-japan', valueSharePct: 24, materialIndex: 12, flowCategory: '5G & Sovereign AI Cloud', description: 'Enterprise connectivity, sovereign generative AI compute, and YAHOO! JAPAN.' },
      { sourceKey: 'sub-paypay', targetKey: 'mkt-japan', valueSharePct: 16, materialIndex: 18, flowCategory: 'Cashless QR & Credit Volume', description: 'Dominant consumer wallet and PayPay Card/Bank retail transactions.' },
    ],
  },
  brookfield: {
    materialUnitLabel: 'AUM & Infrastructure Output Index',
    nodes: [
      { key: 'up-inst', name: 'Sovereign Wealth, Pension & Annuity Float', shortName: 'Institutional & Float Pool', stage: 0, jurisdiction: 'Global / New York', flowType: 'Long-Dated Permanent Capital' },
      { key: 'up-dev', name: 'Hydro, Nuclear & Hyperscale Power Supply', shortName: 'Grid & Real-Asset Pipeline', stage: 0, jurisdiction: 'North America / EU / APAC', flowType: 'Clean Generation & Land' },
      { key: 'sub-bam', name: 'Brookfield Asset Management (BAM)', shortName: 'Brookfield BAM', stage: 1, entityId: 'bn-bam', jurisdiction: 'New York, US', flowType: '$530B+ Fee-Bearing AUM' },
      { key: 'sub-wealth', name: 'Brookfield Wealth Solutions', shortName: 'Wealth Reinsurance', stage: 1, entityId: 'bn-wealth', jurisdiction: 'New York, US', flowType: '$115B+ Insurance Float' },
      { key: 'sub-bep', name: 'Brookfield Renewable Partners', shortName: 'Brookfield Renewable', stage: 2, entityId: 'bn-bep', jurisdiction: 'Toronto / Global', flowType: '37 GW Clean Power & Nuclear' },
      { key: 'sub-bip', name: 'Brookfield Infrastructure Partners', shortName: 'Brookfield Infra', stage: 2, entityId: 'bn-bip', jurisdiction: 'Global', flowType: 'Data Centers, Rail & Ports' },
      { key: 'mkt-hyperscalers', name: 'Big Tech AI Data Centers & Utilities', shortName: 'AI Cloud & Power Offtakers', stage: 3, jurisdiction: 'U.S. / Europe', flowType: '10.5 GW+ Clean PPAs & Fabs' },
      { key: 'mkt-institutions', name: 'Global Freight, Telecom & Credit Borrowers', shortName: 'Real-Economy Networks', stage: 3, jurisdiction: '30+ Countries', flowType: 'Rail, Fibre & Private Credit' },
    ],
    links: [
      { sourceKey: 'up-inst', targetKey: 'sub-bam', valueSharePct: 38, materialIndex: 44, flowCategory: 'Flagship Transition & Infra Funds', description: 'Institutional LP commitments deployed by Brookfield Asset Management.' },
      { sourceKey: 'up-inst', targetKey: 'sub-wealth', valueSharePct: 24, materialIndex: 22, flowCategory: 'Annuity & Pension Transfer', description: 'Long-duration policyholder float invested alongside Oaktree credit.' },
      { sourceKey: 'up-dev', targetKey: 'sub-bep', valueSharePct: 22, materialIndex: 20, flowCategory: 'Hydro, Wind & Westinghouse Fuel', description: 'Baseload clean generation capacity and nuclear engineering assets.' },
      { sourceKey: 'up-dev', targetKey: 'sub-bip', valueSharePct: 16, materialIndex: 14, flowCategory: 'Tower, Fab & Fibre Sites', description: 'Critical utility corridors, container fleets, and hyperscale campus sites.' },
      { sourceKey: 'sub-bam', targetKey: 'sub-bep', valueSharePct: 18, materialIndex: 20, flowCategory: 'Global Transition Fund Capital', description: 'Co-investment equity scaling renewable megaprojects.' },
      { sourceKey: 'sub-bam', targetKey: 'sub-bip', valueSharePct: 20, materialIndex: 24, flowCategory: 'Infra Fund Co-Investment', description: 'Joint equity supporting Intel fab SCIP & Data4 European campuses.' },
      { sourceKey: 'sub-wealth', targetKey: 'mkt-institutions', valueSharePct: 24, materialIndex: 22, flowCategory: 'Oaktree & Private Credit Yield', description: 'Investment-grade infrastructure debt and direct corporate lending.' },
      { sourceKey: 'sub-bep', targetKey: 'mkt-hyperscalers', valueSharePct: 40, materialIndex: 40, flowCategory: 'Microsoft 10.5 GW PPA & Nuclear', description: 'Zero-carbon power supply powering hyperscale AI training clusters.' },
      { sourceKey: 'sub-bip', targetKey: 'mkt-institutions', valueSharePct: 36, materialIndex: 38, flowCategory: 'Ports, Pipelines & Data4 Cloud', description: 'Inflation-linked utility, freight rail, and colocation infrastructure.' },
    ],
  },
  sony: {
    materialUnitLabel: 'IP & Semiconductor Output Index',
    nodes: [
      { key: 'up-foundry', name: 'Kumamoto JASM Fab & Wafer Supply', shortName: 'CMOS Wafers & R&D', stage: 0, jurisdiction: 'Kumamoto / Nagasaki', flowType: 'Stacked Image Silicon' },
      { key: 'up-creators', name: 'Game Studios, Artists & Anime Creators', shortName: 'Global Creative Talent', stage: 0, jurisdiction: 'US / Japan / UK', flowType: 'First-Party & Music IP' },
      { key: 'sub-semi', name: 'Sony Semiconductor Solutions', shortName: 'Sony CMOS Sensors', stage: 1, entityId: 'sny-semi', jurisdiction: 'Kumamoto, Japan', flowType: '45% Global CMOS Share' },
      { key: 'sub-sie', name: 'Sony Interactive Entertainment', shortName: 'PlayStation (SIE)', stage: 1, entityId: 'sny-sie', jurisdiction: 'California / Tokyo', flowType: 'PS5 & 116M+ PSN MAUs' },
      { key: 'sub-music', name: 'Sony Music Group', shortName: 'Sony Music', stage: 2, entityId: 'sny-music', jurisdiction: 'New York / Tokyo', flowType: '5.5M+ Music Copyrights' },
      { key: 'sub-pictures', name: 'Sony Pictures & Crunchyroll', shortName: 'Pictures & Crunchyroll', stage: 2, entityId: 'sny-pictures', jurisdiction: 'California / Japan', flowType: 'Film, TV & Anime Streaming' },
      { key: 'mkt-oems', name: 'Global Smartphone & Automotive OEMs', shortName: 'Mobile & EV Sensor OEMs', stage: 3, jurisdiction: 'Global', flowType: 'Flagship Camera & ADAS' },
      { key: 'mkt-fans', name: 'Global Gamers, Streamers & Cinema', shortName: 'Global Entertainment Fans', stage: 3, jurisdiction: 'Global', flowType: 'PSN, Music & Anime IP' },
    ],
    links: [
      { sourceKey: 'up-foundry', targetKey: 'sub-semi', valueSharePct: 34, materialIndex: 36, flowCategory: '2-Layer Transistor Pixel Wafers', description: 'High-yield CMOS imaging wafers manufactured across Kumamoto & Oita.' },
      { sourceKey: 'up-creators', targetKey: 'sub-sie', valueSharePct: 32, materialIndex: 30, flowCategory: 'PlayStation Studios & 3P Titles', description: 'First-party AAA blockbusters and third-party storefront publishing.' },
      { sourceKey: 'up-creators', targetKey: 'sub-music', valueSharePct: 20, materialIndex: 18, flowCategory: 'Recording & Publishing Catalog', description: 'Global artist rosters, EMI catalog, and Aniplex anime soundtracks.' },
      { sourceKey: 'up-creators', targetKey: 'sub-pictures', valueSharePct: 14, materialIndex: 16, flowCategory: 'Film & Crunchyroll Production', description: 'Columbia Pictures franchises and Japanese anime theatrical slates.' },
      { sourceKey: 'sub-semi', targetKey: 'mkt-oems', valueSharePct: 34, materialIndex: 36, flowCategory: 'Smartphone & LiDAR Image Sensors', description: 'Flagship mobile camera sensors and automotive ADAS vision silicon.' },
      { sourceKey: 'sub-sie', targetKey: 'sub-pictures', valueSharePct: 8, materialIndex: 8, flowCategory: 'PlayStation IP Screen Adaptations', description: 'Cross-media film/TV conversions (The Last of Us, Uncharted, Gran Turismo).' },
      { sourceKey: 'sub-sie', targetKey: 'mkt-fans', valueSharePct: 24, materialIndex: 22, flowCategory: 'PS5 Hardware & PSN Subscriptions', description: 'Recurring digital store, PS Plus tiers, and live-service gaming revenue.' },
      { sourceKey: 'sub-music', targetKey: 'mkt-fans', valueSharePct: 20, materialIndex: 18, flowCategory: 'Streaming Royalties & Licensing', description: 'Spotify/Apple Music streaming and sync licensing across global markets.' },
      { sourceKey: 'sub-pictures', targetKey: 'mkt-fans', valueSharePct: 22, materialIndex: 24, flowCategory: 'Box Office, Licensing & Anime', description: '15M+ paid Crunchyroll subscribers and theatrical/streaming content sales.' },
    ],
  },
  openai: {
    materialUnitLabel: 'Compute & Token Value Index',
    nodes: [
      { key: 'up-gpu', name: 'NVIDIA H200 / Blackwell & Azure Clusters', shortName: 'GPU Clusters & Azure', stage: 0, jurisdiction: 'U.S. / Global', flowType: 'AI Training & Inference Compute' },
      { key: 'up-capital', name: 'SoftBank, Microsoft & Stargate Grid Power', shortName: 'Stargate Power & Capital', stage: 0, jurisdiction: 'Texas / Tokyo / Redmond', flowType: '$40B+ Capital & GW Power' },
      { key: 'sub-research', name: 'OpenAI Frontier Research Labs', shortName: 'Frontier Research (GPT/o3)', stage: 1, entityId: 'oai-research', jurisdiction: 'San Francisco, US', flowType: 'Pre-Training & RL Reasoning' },
      { key: 'sub-rockset', name: 'Rockset Real-Time Indexing', shortName: 'Rockset Vector Search', stage: 1, entityId: 'oai-rockset', jurisdiction: 'San Mateo, US', flowType: 'Low-Latency RAG Retrieval' },
      { key: 'sub-opco', name: 'OpenAI OpCo LLC (ChatGPT & API)', shortName: 'ChatGPT & API Ops', stage: 2, entityId: 'oai-opco', jurisdiction: 'San Francisco, US', flowType: '400M+ WAU & Enterprise API' },
      { key: 'sub-io', name: 'io Products (AI Hardware)', shortName: 'io AI Hardware', stage: 2, entityId: 'oai-io', jurisdiction: 'San Francisco, US', flowType: 'Ambient Companion Devices' },
      { key: 'mkt-consumers', name: '400M+ Weekly ChatGPT & Sora Users', shortName: 'Consumer ChatGPT & Sora', stage: 3, jurisdiction: 'Global (160+ Countries)', flowType: 'Plus, Pro & Media Subscriptions' },
      { key: 'mkt-enterprise', name: 'Fortune 500 Enterprises & 3M+ Developers', shortName: 'Enterprise & API Developers', stage: 3, jurisdiction: 'Global', flowType: 'ChatGPT Enterprise & Codex API' },
    ],
    links: [
      { sourceKey: 'up-gpu', targetKey: 'sub-research', valueSharePct: 38, materialIndex: 42, flowCategory: 'Frontier Model Training Runs', description: 'Multi-hundred-thousand GPU training fabrics for GPT-4o, o3, and Sora.' },
      { sourceKey: 'up-capital', targetKey: 'sub-research', valueSharePct: 24, materialIndex: 20, flowCategory: 'Stargate Compute & R&D Funding', description: 'Long-term compute capacity financing and gigawatt data-center power.' },
      { sourceKey: 'up-gpu', targetKey: 'sub-opco', valueSharePct: 24, materialIndex: 26, flowCategory: 'Global Inference Serving', description: 'Low-latency Azure & Stargate GPU inference hosting ChatGPT & API.' },
      { sourceKey: 'up-capital', targetKey: 'sub-io', valueSharePct: 14, materialIndex: 12, flowCategory: 'Custom Edge Silicon & Design', description: 'All-stock hardware studio capital and edge AI prototyping.' },
      { sourceKey: 'sub-research', targetKey: 'sub-opco', valueSharePct: 48, materialIndex: 50, flowCategory: 'Model Checkpoints (GPT-4o, o3, Sora)', description: 'Safety-evaluated foundation weights deployed into ChatGPT and API endpoints.' },
      { sourceKey: 'sub-rockset', targetKey: 'sub-opco', valueSharePct: 14, materialIndex: 12, flowCategory: 'Enterprise Search & Vector Index', description: 'Real-time workspace connectors and memory retrieval.' },
      { sourceKey: 'sub-opco', targetKey: 'mkt-consumers', valueSharePct: 46, materialIndex: 44, flowCategory: 'ChatGPT & Sora Subscriptions', description: '400M+ weekly active users across Free, Plus, and Pro consumer tiers.' },
      { sourceKey: 'sub-opco', targetKey: 'mkt-enterprise', valueSharePct: 40, materialIndex: 44, flowCategory: 'OpenAI API, Codex & Enterprise', description: '92% Fortune 500 penetration and 3M+ developers building AI agents.' },
      { sourceKey: 'sub-io', targetKey: 'mkt-consumers', valueSharePct: 14, materialIndex: 12, flowCategory: 'Ambient AI Hardware Ecosystem', description: 'Upcoming ChatGPT-native personal AI devices.' },
    ],
  },
};

function buildGenericBlueprint(corporation: Corporation): CorporationSupplyChainBlueprint {
  const subs = corporation.entities.filter((e) => e.type === 'subsidiary');
  const firstSub = subs[0] ?? corporation.entities[0];
  const secondSub = subs[1] ?? firstSub;
  const thirdSub = subs[2] ?? secondSub;
  const fourthSub = subs[3] ?? thirdSub;

  const nodes: RawFlowNodeSeed[] = [
    {
      key: 'up-1',
      name: `${corporation.sector} Upstream Inputs`,
      shortName: 'Tier-1 Suppliers',
      stage: 0,
      jurisdiction: corporation.country,
      flowType: 'Core Inputs & Capital',
    },
    {
      key: 'up-2',
      name: 'Technology, R&D & Logistics',
      shortName: 'R&D & Logistics',
      stage: 0,
      jurisdiction: 'Global',
      flowType: 'Platform & Freight',
    },
    {
      key: 's1-a',
      name: firstSub.name,
      shortName: firstSub.name.slice(0, 24),
      stage: 1,
      entityId: firstSub.id,
      jurisdiction: firstSub.jurisdiction,
      flowType: firstSub.roleOrSector,
    },
    {
      key: 's1-b',
      name: secondSub.id !== firstSub.id ? secondSub.name : `${corporation.shortName} Core Ops`,
      shortName:
        secondSub.id !== firstSub.id
          ? secondSub.name.slice(0, 24)
          : `${corporation.shortName} Core`,
      stage: 1,
      entityId: secondSub.id !== firstSub.id ? secondSub.id : undefined,
      jurisdiction: secondSub.jurisdiction,
      flowType: secondSub.roleOrSector,
    },
    {
      key: 's2-a',
      name: thirdSub.id !== secondSub.id && thirdSub.id !== firstSub.id ? thirdSub.name : `${corporation.shortName} Distribution`,
      shortName:
        thirdSub.id !== secondSub.id && thirdSub.id !== firstSub.id
          ? thirdSub.name.slice(0, 24)
          : 'Group Distribution',
      stage: 2,
      entityId:
        thirdSub.id !== secondSub.id && thirdSub.id !== firstSub.id ? thirdSub.id : undefined,
      jurisdiction: thirdSub.jurisdiction,
      flowType: 'Downstream Packaging & Sales',
    },
    {
      key: 's2-b',
      name: fourthSub.id !== thirdSub.id && fourthSub.id !== firstSub.id ? fourthSub.name : `${corporation.shortName} Platforms`,
      shortName:
        fourthSub.id !== thirdSub.id && fourthSub.id !== firstSub.id
          ? fourthSub.name.slice(0, 24)
          : 'Commercial Channels',
      stage: 2,
      entityId:
        fourthSub.id !== thirdSub.id && fourthSub.id !== firstSub.id ? fourthSub.id : undefined,
      jurisdiction: fourthSub.jurisdiction,
      flowType: 'Enterprise & Retail',
    },
    {
      key: 'mkt-1',
      name: `${corporation.country} Domestic Market`,
      shortName: 'Domestic Market',
      stage: 3,
      jurisdiction: corporation.country,
      flowType: 'End-Customer Revenue',
    },
    {
      key: 'mkt-2',
      name: 'International & Export Corridors',
      shortName: 'International Markets',
      stage: 3,
      jurisdiction: 'Global',
      flowType: 'Cross-Border Delivery',
    },
  ];

  const links: RawFlowLinkSeed[] = [
    { sourceKey: 'up-1', targetKey: 's1-a', valueSharePct: 45, materialIndex: 45, flowCategory: 'Primary Inputs', description: 'Raw inputs & capital routed into primary operating subsidiary.' },
    { sourceKey: 'up-2', targetKey: 's1-b', valueSharePct: 35, materialIndex: 35, flowCategory: 'Tech & Logistics', description: 'Systems and logistics feeding secondary operating unit.' },
    { sourceKey: 's1-a', targetKey: 's2-a', valueSharePct: 30, materialIndex: 30, flowCategory: 'Inter-Subsidiary Transfer', description: 'Internal value & semi-finished goods passed downstream.' },
    { sourceKey: 's1-a', targetKey: 's2-b', valueSharePct: 15, materialIndex: 15, flowCategory: 'Shared Services', description: 'Shared infrastructure & commercial bundling.' },
    { sourceKey: 's1-b', targetKey: 's2-b', valueSharePct: 35, materialIndex: 35, flowCategory: 'Channel Integration', description: 'Operating output distributed to enterprise & retail customers.' },
    { sourceKey: 's2-a', targetKey: 'mkt-1', valueSharePct: 30, materialIndex: 30, flowCategory: 'Domestic Fulfillment', description: 'Core domestic deliveries and customer billing.' },
    { sourceKey: 's2-b', targetKey: 'mkt-1', valueSharePct: 22, materialIndex: 22, flowCategory: 'Local Enterprise', description: 'Domestic commercial contracts.' },
    { sourceKey: 's2-b', targetKey: 'mkt-2', valueSharePct: 28, materialIndex: 28, flowCategory: 'Global Exports', description: 'Cross-border subsidiary sales.' },
  ];

  return {
    materialUnitLabel: 'Operational Flow Index',
    nodes,
    links,
  };
}

export function formatSupplyChainFlowValue(value: number, lens: SupplyChainLens): string {
  if (lens === 'value') {
    if (value >= 100) return `$${value.toFixed(1)}B`;
    if (value >= 1) return `$${value.toFixed(2)}B`;
    return `$${Math.round(value * 1000)}M`;
  }
  return `${Math.round(value)} idx`;
}

export function classifySupplyChainMedium(
  flowCategory: string,
  description: string,
  targetFlowType = ''
): SupplyChainFlowMedium {
  const catAndDesc = `${flowCategory} ${description}`.toLowerCase();
  const hay = `${catAndDesc} ${targetFlowType}`.toLowerCase();
  const explicitPhysicalGoods =
    /\b(silicon|hardware|tpu|gpu|chip|semiconductor|server hardware|accelerator racks|wafer|euv|steel|battery|chassis|vehicle|truck|aircraft|airframe|jet|engine|turbine|hides|leather|textile|silk|diamond|gold|jewelry|fragrance|ore|coal|chemical|fuel|gas|refin|grocery|merchandise|handset|device|console|sensor|powertrain|subsea cable|cable|fiber|fibre|switchgear|machinery|physical|cargo|freight|commodity|goods|assembly|bogies|castings|alloy|forgings)\b/;
  const serviceSignals =
    /cloud|search|ads|advertising|software|model|licensing|subscription|payment|banking|insurance|telecom|roaming|fintech|streaming|creator|ride-hailing|consulting|shared services|data|digital|asset management|advisory|health|actuarial|mobile money|bioinformatics|os|platform|cdn|network|billing/;

  const isPhysicalGoods = explicitPhysicalGoods.test(catAndDesc);
  const isService = serviceSignals.test(hay);
  if (isPhysicalGoods) return 'goods';
  if (isService) return 'services';
  return explicitPhysicalGoods.test(hay) ? 'goods' : 'services';
}

export function buildSupplyChainFlow(
  corporation: Corporation,
  lens: SupplyChainLens = 'value'
): SupplyChainFlowModel {
  const blueprint = SUPPLY_CHAIN_BLUEPRINTS[corporation.id] ?? buildGenericBlueprint(corporation);
  const minRevenueCents = 2n * CENTS_PER_BILLION;
  const parsedRevenueCents = parseMoneyToUsdCents(corporation.annualRevenue);
  const revenueCents =
    parsedRevenueCents > minRevenueCents ? parsedRevenueCents : minRevenueCents;

  const indexByKey = new Map<string, number>();
  const nodes: SupplyChainNodeData[] = blueprint.nodes.map((seed, idx) => {
    indexByKey.set(seed.key, idx);
    return {
      name: seed.name,
      shortName: seed.shortName,
      stage: seed.stage,
      stageLabel: STAGE_LABELS[seed.stage],
      entityId: seed.entityId,
      jurisdiction: seed.jurisdiction,
      flowType: seed.flowType,
    };
  });

  // Ensure strict DAG ordering (source stage < target stage) and positive weights
  const links: SupplyChainLinkData[] = blueprint.links
    .map((l) => {
      const sIdx = indexByKey.get(l.sourceKey);
      const tIdx = indexByKey.get(l.targetKey);
      if (sIdx === undefined || tIdx === undefined || sIdx === tIdx) {
        return null;
      }
      if (nodes[sIdx].stage >= nodes[tIdx].stage) {
        return null;
      }
      const linkCents = applyPctToCents(revenueCents, l.valueSharePct);
      const rawValue =
        lens === 'value'
          ? Math.max(0.15, centsRatio(linkCents, CENTS_PER_BILLION, 2))
          : Math.max(2, l.materialIndex);

      const flowMedium = classifySupplyChainMedium(
        l.flowCategory,
        l.description,
        nodes[tIdx].flowType
      );

      return {
        source: sIdx,
        target: tIdx,
        value: rawValue,
        flowCategory: l.flowCategory,
        flowMedium,
        description: l.description,
      };
    })
    .filter((x): x is SupplyChainLinkData => x !== null);

  // Sum incoming flows to Stage 3 (End-Market Delivery) as total net throughput
  const endMarketThroughput = links
    .filter((l) => nodes[l.target]?.stage === 3)
    .reduce((sum, l) => sum + l.value, 0);

  const subsidiaryNodeCount = nodes.filter((n) => Boolean(n.entityId)).length;
  const interSubsidiaryLinksCount = links.filter(
    (l) => nodes[l.source]?.stage === 1 && nodes[l.target]?.stage === 2
  ).length;
  const goodsCorridorCount = links.filter((l) => l.flowMedium === 'goods').length;
  const servicesCorridorCount = links.filter((l) => l.flowMedium === 'services').length;

  const regionalTradePartners: RegionalTradePartnerSummary[] = nodes
    .map((node, idx): RegionalTradePartnerSummary | null => {
      if (node.stage !== 0 && node.stage !== 3) return null;
      const direction: 'upstream' | 'downstream' = node.stage === 0 ? 'upstream' : 'downstream';
      const totalValue = links
        .filter((l) => (direction === 'upstream' ? l.source === idx : l.target === idx))
        .reduce((sum, l) => sum + l.value, 0);
      return {
        name: node.name,
        shortName: node.shortName,
        jurisdiction: node.jurisdiction,
        direction,
        flowType: node.flowType,
        totalValue: Math.round(totalValue * 100) / 100,
        formattedValue: formatSupplyChainFlowValue(totalValue, lens),
      };
    })
    .filter((p): p is RegionalTradePartnerSummary => p !== null);

  const topCorridors = [...links]
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)
    .map((l, idx) => ({
      id: `corridor-${corporation.id}-${idx}`,
      sourceName: nodes[l.source].shortName,
      targetName: nodes[l.target].shortName,
      value: l.value,
      formattedValue: formatSupplyChainFlowValue(l.value, lens),
      flowCategory: l.flowCategory,
      flowMedium: l.flowMedium,
      description: l.description,
      targetEntityId: nodes[l.target].entityId ?? nodes[l.source].entityId,
    }));

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    lens,
    unitLabel: lens === 'value' ? 'Annual Value ($B USD)' : blueprint.materialUnitLabel,
    totalThroughputValue: Math.round(endMarketThroughput * 100) / 100,
    formattedThroughput: formatSupplyChainFlowValue(endMarketThroughput, lens),
    subsidiaryNodeCount,
    interSubsidiaryLinksCount,
    corridorCount: links.length,
    goodsCorridorCount,
    servicesCorridorCount,
    regionalTradePartners,
    nodes,
    links,
    topCorridors,
  };
}

export function filterSupplyChainByMedium(
  model: SupplyChainFlowModel,
  mediumFilter: SupplyChainMediumFilter
): SupplyChainFlowModel {
  if (mediumFilter === 'all') return model;

  const filteredLinksRaw = model.links.filter((l) => l.flowMedium === mediumFilter);
  if (filteredLinksRaw.length === 0) {
    return {
      ...model,
      corridorCount: 0,
      nodes: [],
      links: [],
      topCorridors: [],
    };
  }

  const usedOldIndices = Array.from(
    new Set(filteredLinksRaw.flatMap((l) => [l.source, l.target]))
  ).sort((a, b) => a - b);

  const remap = new Map<number, number>();
  const nodes = usedOldIndices.map((oldIdx, newIdx) => {
    remap.set(oldIdx, newIdx);
    return model.nodes[oldIdx];
  });

  const links: SupplyChainLinkData[] = filteredLinksRaw.map((l) => ({
    ...l,
    source: remap.get(l.source) ?? 0,
    target: remap.get(l.target) ?? 0,
  }));

  const topCorridors = [...links]
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)
    .map((l, idx) => ({
      id: `corridor-${model.corporationId}-${mediumFilter}-${idx}`,
      sourceName: nodes[l.source].shortName,
      targetName: nodes[l.target].shortName,
      value: l.value,
      formattedValue: formatSupplyChainFlowValue(l.value, model.lens),
      flowCategory: l.flowCategory,
      flowMedium: l.flowMedium,
      description: l.description,
      targetEntityId: nodes[l.target].entityId ?? nodes[l.source].entityId,
    }));

  return {
    ...model,
    corridorCount: links.length,
    nodes,
    links,
    topCorridors,
  };
}
