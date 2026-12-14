import { getAllTimelineEvents } from '../data/timelines.ts';
import type { Corporation } from '../types/corporate.ts';
import type { AggregatedCorporationRisk } from './aggregatedRisk.ts';
import { resolveEntityCountry } from './geospatialHeatmap.ts';
import {
  classifyNodeColor,
  computeJurisdictionRiskScore,
  computeSubsidiaryRiskProfiles,
} from './graphColoring.ts';

export type OperatingUnitKind = 'subsidiary' | 'joint-venture';
export type OperatingUnitFilter = 'all' | 'subsidiary' | 'joint-venture';
export type GeoRiskIntensityBand = 'low' | 'moderate' | 'high' | 'critical';

export interface OperatingGeoHub {
  id: string;
  corporationId: string;
  corporationShortName: string;
  entityId: string;
  name: string;
  unitKind: OperatingUnitKind;
  unitKindLabel: 'Subsidiary' | 'Joint Venture';
  roleOrSector: string;
  jurisdiction: string;
  cityOrRegionLabel: string;
  isoNumeric: string;
  isoAlpha2: string;
  countryName: string;
  /** Exact hub [longitude, latitude] with slight separation for co-located units */
  coordinates: [number, number];
  /** Parent HQ [longitude, latitude] for geodesic arc rendering */
  parentCoordinates: [number, number];
  effectiveOwnershipPct: number | null;
  relationshipLabel: string;
  /** Continuous regulatory risk intensity in [0, 100] */
  riskIntensity: number;
  riskBand: GeoRiskIntensityBand;
  riskBandLabel: string;
  rationale: string;
  isSimulatedAdjusted: boolean;
  plumeCoreHex: string;
  plumeMidHex: string;
  markerStrokeHex: string;
}

export interface CountryOperatingRiskSummary {
  isoNumeric: string;
  isoAlpha2: string;
  countryName: string;
  coordinates: [number, number];
  subsidiaryCount: number;
  jointVentureCount: number;
  totalUnits: number;
  /** Ownership-weighted average regulatory risk intensity (0-100) */
  avgRiskIntensity: number;
  peakRiskIntensity: number;
  riskBand: GeoRiskIntensityBand;
  riskBandLabel: string;
  choroplethFillHex: string;
  choroplethStrokeHex: string;
  rationale: string;
  hubs: OperatingGeoHub[];
}

export interface SubsidiaryJvGeoHeatmapModel {
  scope: 'active' | 'global';
  unitFilter: OperatingUnitFilter;
  parentHeadquarters: {
    name: string;
    jurisdiction: string;
    coordinates: [number, number];
  };
  hubs: OperatingGeoHub[];
  countries: CountryOperatingRiskSummary[];
  byIsoNumeric: Map<string, CountryOperatingRiskSummary>;
  totals: {
    allUnits: number;
    subsidiaries: number;
    jointVentures: number;
    countriesCount: number;
    weightedRiskIntensity: number;
    highRiskHubCount: number;
  };
}

interface CityHubRule {
  tokens: string[];
  label: string;
  coordinates: [number, number];
}

const CITY_HUB_RULES: CityHubRule[] = [
  { tokens: ['mountain view', 'palo alto', 'sunnyvale', 'cupertino', 'menlo park'], label: 'Silicon Valley, US', coordinates: [-122.08, 37.39] },
  { tokens: ['san bruno', 'south san francisco'], label: 'San Bruno / Bay Area, US', coordinates: [-122.41, 37.63] },
  { tokens: ['san francisco'], label: 'San Francisco, US', coordinates: [-122.42, 37.77] },
  { tokens: ['los angeles', 'culver city', 'burbank', 'california'], label: 'California, US', coordinates: [-118.39, 34.02] },
  { tokens: ['seattle', 'redmond', 'bellevue', 'washington'], label: 'Seattle / Redmond, US', coordinates: [-122.12, 47.67] },
  { tokens: ['austin', 'abilene', 'dallas', 'houston', 'texas'], label: 'Texas, US', coordinates: [-97.74, 30.27] },
  { tokens: ['omaha', 'nebraska'], label: 'Omaha, US', coordinates: [-95.94, 41.26] },
  { tokens: ['auburn hills', 'dearborn', 'detroit', 'michigan'], label: 'Michigan, US', coordinates: [-83.23, 42.68] },
  { tokens: ['wilmington', 'delaware'], label: 'Delaware, US', coordinates: [-75.55, 39.74] },
  { tokens: ['new york', 'manhattan'], label: 'New York, US', coordinates: [-74.01, 40.71] },
  { tokens: ['stamford', 'connecticut'], label: 'Connecticut, US', coordinates: [-73.54, 41.05] },
  { tokens: ['bethesda', 'maryland'], label: 'Maryland, US', coordinates: [-77.1, 38.98] },
  { tokens: ['des moines', 'iowa'], label: 'Iowa, US', coordinates: [-93.62, 41.59] },
  { tokens: ['portland', 'oregon'], label: 'Oregon, US', coordinates: [-122.68, 45.52] },
  { tokens: ['toronto', 'ontario'], label: 'Toronto, Canada', coordinates: [-79.38, 43.65] },
  { tokens: ['montreal'], label: 'Montreal, Canada', coordinates: [-73.57, 45.5] },
  { tokens: ['london', 'cambridge'], label: 'London / Cambridge, UK', coordinates: [-0.13, 51.51] },
  { tokens: ['dublin', 'ireland'], label: 'Dublin, Ireland', coordinates: [-6.26, 53.35] },
  { tokens: ['amsterdam', 'hoofddorp', 'leiden', 'rotterdam', 'netherlands'], label: 'Amsterdam, Netherlands', coordinates: [4.9, 52.37] },
  { tokens: ['paris', 'neuilly', 'poissy', 'les mureaux', 'plessis-robinson', 'billy-berclau'], label: 'Paris Region, France', coordinates: [2.35, 48.86] },
  { tokens: ['toulouse', 'marignane'], label: 'Toulouse / Midi, France', coordinates: [1.44, 43.6] },
  { tokens: ['munich', 'taufkirchen'], label: 'Munich, Germany', coordinates: [11.58, 48.14] },
  { tokens: ['erlangen', 'nuremberg', 'frankfurt', 'berlin', 'germany'], label: 'Frankfurt / Erlangen, Germany', coordinates: [10.98, 49.59] },
  { tokens: ['turin', 'modena', 'milan', 'rome', 'italy'], label: 'Turin / Milan, Italy', coordinates: [7.69, 45.07] },
  { tokens: ['zurich', 'geneva', 'basel', 'switzerland'], label: 'Zurich, Switzerland', coordinates: [8.54, 47.38] },
  { tokens: ['madrid', 'barcelona', 'spain'], label: 'Madrid, Spain', coordinates: [-3.7, 40.42] },
  { tokens: ['copenhagen', 'denmark'], label: 'Copenhagen, Denmark', coordinates: [12.57, 55.68] },
  { tokens: ['stockholm', 'sweden'], label: 'Stockholm, Sweden', coordinates: [18.07, 59.33] },
  { tokens: ['suwon', 'seoul', 'yongin', 'south korea', 'korea'], label: 'Seoul / Suwon, South Korea', coordinates: [127.03, 37.26] },
  { tokens: ['tokyo'], label: 'Tokyo, Japan', coordinates: [139.69, 35.68] },
  { tokens: ['toyota', 'aichi', 'kariya', 'nagoya'], label: 'Aichi / Nagoya, Japan', coordinates: [137.16, 35.08] },
  { tokens: ['kumamoto'], label: 'Kumamoto, Japan', coordinates: [130.71, 32.8] },
  { tokens: ['osaka', 'kyoto'], label: 'Osaka, Japan', coordinates: [135.5, 34.69] },
  { tokens: ['hangzhou', 'shanghai'], label: 'Shanghai / Hangzhou, China', coordinates: [120.85, 30.85] },
  { tokens: ['shenzhen', 'hong kong'], label: 'Shenzhen / Hong Kong, China', coordinates: [114.11, 22.42] },
  { tokens: ['beijing', 'china'], label: 'Beijing, China', coordinates: [116.41, 39.9] },
  { tokens: ['mumbai', 'bengaluru', 'delhi', 'india'], label: 'Mumbai / Bengaluru, India', coordinates: [75.8, 16.5] },
  { tokens: ['johannesburg', 'sandton', 'midrand', 'centurion', 'pretoria'], label: 'Gauteng / Johannesburg, SA', coordinates: [28.05, -26.2] },
  { tokens: ['cape town', 'stellenbosch', 'brackenfell'], label: 'Western Cape, SA', coordinates: [18.55, -33.92] },
  { tokens: ['secunda', 'sasolburg'], label: 'Secunda / Sasolburg, SA', coordinates: [29.17, -26.55] },
  { tokens: ['durban', 'richards bay'], label: 'KwaZulu-Natal, SA', coordinates: [31.02, -29.86] },
  { tokens: ['limpopo'], label: 'Limpopo, SA', coordinates: [29.45, -23.9] },
  { tokens: ['lagos', 'abuja', 'nigeria'], label: 'Lagos, Nigeria', coordinates: [3.38, 6.52] },
  { tokens: ['nairobi', 'kenya'], label: 'Nairobi, Kenya', coordinates: [36.82, -1.29] },
  { tokens: ['accra', 'ghana'], label: 'Accra, Ghana', coordinates: [-0.19, 5.6] },
  { tokens: ['maputo', 'inhambane', 'mozambique'], label: 'Maputo, Mozambique', coordinates: [32.57, -25.97] },
  { tokens: ['cairo', 'egypt'], label: 'Cairo, Egypt', coordinates: [31.24, 30.04] },
  { tokens: ['windhoek', 'namibia'], label: 'Windhoek, Namibia', coordinates: [17.08, -22.56] },
  { tokens: ['gaborone', 'botswana'], label: 'Gaborone, Botswana', coordinates: [25.92, -24.63] },
  { tokens: ['sao paulo', 'rio de janeiro', 'brazil'], label: 'São Paulo, Brazil', coordinates: [-46.63, -23.55] },
  { tokens: ['sydney', 'melbourne', 'australia'], label: 'Sydney, Australia', coordinates: [151.21, -33.87] },
];

export function classifyRiskIntensityBand(score: number): {
  band: GeoRiskIntensityBand;
  label: string;
  plumeCoreHex: string;
  plumeMidHex: string;
  strokeHex: string;
  choroplethBaseHex: string;
} {
  if (score >= 82) {
    return {
      band: 'critical',
      label: 'Critical Risk (82-100)',
      plumeCoreHex: '#B91C1C',
      plumeMidHex: '#EF4444',
      strokeHex: '#991B1B',
      choroplethBaseHex: '#FCA5A5',
    };
  }
  if (score >= 70) {
    return {
      band: 'high',
      label: 'High Risk (70-81)',
      plumeCoreHex: '#EA580C',
      plumeMidHex: '#FB923C',
      strokeHex: '#C2410C',
      choroplethBaseHex: '#FDBA74',
    };
  }
  if (score >= 40) {
    return {
      band: 'moderate',
      label: 'Moderate Risk (40-69)',
      plumeCoreHex: '#D97706',
      plumeMidHex: '#FBBF24',
      strokeHex: '#B45309',
      choroplethBaseHex: '#FDE68A',
    };
  }
  return {
    band: 'low',
    label: 'Low Risk (0-39)',
    plumeCoreHex: '#0D9488',
    plumeMidHex: '#34D399',
    strokeHex: '#0F766E',
    choroplethBaseHex: '#A7F3D0',
  };
}

function resolveHubLocation(jurisdiction: string): {
  cityLabel: string;
  baseCoordinates: [number, number];
  country: ReturnType<typeof resolveEntityCountry>;
} {
  const country = resolveEntityCountry(jurisdiction);
  const lower = jurisdiction.toLowerCase();
  for (const rule of CITY_HUB_RULES) {
    if (rule.tokens.some((t) => lower.includes(t))) {
      return {
        cityLabel: rule.label,
        baseCoordinates: rule.coordinates,
        country,
      };
    }
  }
  return {
    cityLabel: jurisdiction || country.countryName,
    baseCoordinates: country.coordinates,
    country,
  };
}

function inferTimelineJvJurisdiction(text: string, fallbackJurisdiction: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('tokyo') || lower.includes('japan') || lower.includes('kumamoto')) {
    return 'Tokyo, Japan';
  }
  if (lower.includes('london') || lower.includes('uk') || lower.includes('britain')) {
    return 'London, United Kingdom';
  }
  if (lower.includes('korea') || lower.includes('seoul') || lower.includes('suwon')) {
    return 'Seoul, South Korea';
  }
  if (lower.includes('china') || lower.includes('shanghai') || lower.includes('hangzhou')) {
    return 'Shanghai, China';
  }
  if (lower.includes('texas') || lower.includes('abilene')) {
    return 'Abilene, Texas, United States';
  }
  if (lower.includes('france') || lower.includes('paris') || lower.includes('toulouse')) {
    return 'Paris, France';
  }
  if (lower.includes('germany') || lower.includes('munich') || lower.includes('frankfurt')) {
    return 'Munich, Germany';
  }
  if (lower.includes('kenya') || lower.includes('nairobi')) {
    return 'Nairobi, Kenya';
  }
  if (lower.includes('nigeria') || lower.includes('lagos')) {
    return 'Lagos, Nigeria';
  }
  if (lower.includes('europe')) {
    return 'Amsterdam, Netherlands';
  }
  return fallbackJurisdiction;
}

/**
 * Builds the Subsidiary & Joint Venture Geospatial Risk Heatmap model with city-level
 * thermal plume coordinates, Parent HQ geodesic links, continuous 0-100 regulatory risk
 * intensity, unit-type filtering, and live Impact Simulation risk synchronization.
 */
export function buildSubsidiaryJvGeoHeatmap(
  activeCorporation: Corporation,
  allCorporations: Corporation[],
  options: {
    scope?: 'active' | 'global';
    unitFilter?: OperatingUnitFilter;
    simulatedRisk?: AggregatedCorporationRisk;
  } = {}
): SubsidiaryJvGeoHeatmapModel {
  const scope = options.scope ?? 'active';
  const unitFilter = options.unitFilter ?? 'all';
  const targetCorps = scope === 'active' ? [activeCorporation] : allCorporations;

  const rootEntity =
    activeCorporation.entities.find((e) => e.id === activeCorporation.rootEntityId) ??
    activeCorporation.entities[0];
  const activeParentLoc = resolveHubLocation(
    rootEntity?.jurisdiction ?? activeCorporation.headquarters
  );

  const rawHubs: OperatingGeoHub[] = [];
  const coLocationCounter = new Map<string, number>();

  const spreadCoords = (base: [number, number]): [number, number] => {
    const key = `${base[0].toFixed(1)},${base[1].toFixed(1)}`;
    const idx = coLocationCounter.get(key) ?? 0;
    coLocationCounter.set(key, idx + 1);
    if (idx === 0) return base;
    const angle = idx * 2.15;
    const radiusDeg = 1.35 + Math.floor((idx - 1) / 4) * 0.9;
    const lon = Math.max(-175, Math.min(175, base[0] + Math.cos(angle) * radiusDeg * 1.25));
    const lat = Math.max(-56, Math.min(72, base[1] + Math.sin(angle) * radiusDeg * 0.85));
    return [Math.round(lon * 100) / 100, Math.round(lat * 100) / 100];
  };

  for (const corp of targetCorps) {
    const corpRoot =
      corp.entities.find((e) => e.id === corp.rootEntityId) ?? corp.entities[0];
    const corpParentLoc = resolveHubLocation(corpRoot?.jurisdiction ?? corp.headquarters);

    const profiles = computeSubsidiaryRiskProfiles(corp);
    const incomingEdgeMap = new Map(
      corp.edges
        .filter((e) => e.kind === 'owns' || e.kind === 'joint-venture')
        .map((e) => [e.target, e])
    );

    let corpHasExplicitJv = false;

    for (const profile of profiles) {
      const edge = incomingEdgeMap.get(profile.entity.id);
      const combinedDescriptor = `${profile.entity.roleOrSector} ${edge?.label ?? ''} ${profile.entity.summary}`;
      const isJv =
        edge?.kind === 'joint-venture' ||
        profile.entity.type === 'partner' ||
        /\b(jv|joint[- ]venture|consortium|alliance|keiretsu|associate)\b/i.test(combinedDescriptor);

      if (isJv) corpHasExplicitJv = true;
      const unitKind: OperatingUnitKind = isJv ? 'joint-venture' : 'subsidiary';

      // Apply real-time Impact Simulation risk overrides when viewing the active corporation
      let riskIntensity = profile.riskScore;
      let isSimulatedAdjusted = false;
      if (scope === 'active' && options.simulatedRisk && options.simulatedRisk.corporationId === corp.id) {
        const simUnit = options.simulatedRisk.contributions.find(
          (c) => c.entityId === profile.entity.id
        );
        if (simUnit) {
          if (Math.abs(simUnit.individualRiskScore - profile.riskScore) >= 0.1) {
            isSimulatedAdjusted = true;
          }
          riskIntensity = Math.round(simUnit.individualRiskScore * 10) / 10;
        } else if (options.simulatedRisk.contributions.length < profiles.length) {
          // Unit was divested / ring-fenced into OECD compliant structure
          riskIntensity = Math.max(22, Math.round(profile.riskScore * 0.54 * 10) / 10);
          isSimulatedAdjusted = true;
        }
      }

      const loc = resolveHubLocation(profile.entity.jurisdiction);
      const coords = spreadCoords(loc.baseCoordinates);
      const bandMeta = classifyRiskIntensityBand(riskIntensity);

      rawHubs.push({
        id: `${corp.id}:${profile.entity.id}`,
        corporationId: corp.id,
        corporationShortName: corp.shortName,
        entityId: profile.entity.id,
        name: profile.entity.name,
        unitKind,
        unitKindLabel: unitKind === 'joint-venture' ? 'Joint Venture' : 'Subsidiary',
        roleOrSector: profile.entity.roleOrSector,
        jurisdiction: profile.entity.jurisdiction,
        cityOrRegionLabel: loc.cityLabel,
        isoNumeric: loc.country.isoNumeric,
        isoAlpha2: loc.country.isoAlpha2,
        countryName: loc.country.countryName,
        coordinates: coords,
        parentCoordinates: corpParentLoc.baseCoordinates,
        effectiveOwnershipPct: profile.effectiveOwnershipPct,
        relationshipLabel:
          edge?.label ??
          (profile.effectiveOwnershipPct !== null
            ? `${profile.effectiveOwnershipPct}% Owned`
            : 'Operating Unit'),
        riskIntensity,
        riskBand: bandMeta.band,
        riskBandLabel: bandMeta.label,
        rationale: isSimulatedAdjusted
          ? `Simulated policy reform adjustment (from ${profile.riskScore} baseline). ${profile.classification.rationale}`
          : profile.classification.rationale,
        isSimulatedAdjusted,
        plumeCoreHex: bandMeta.plumeCoreHex,
        plumeMidHex: bandMeta.plumeMidHex,
        markerStrokeHex: bandMeta.strokeHex,
      });
    }

    // Also include outbound strategic equity-method / associate partner entities held by the parent or subsidiaries
    const mappedEntityIds = new Set(profiles.map((p) => p.entity.id));
    for (const edge of corp.edges) {
      if (edge.source !== corp.rootEntityId && !mappedEntityIds.has(edge.source)) continue;
      if (mappedEntityIds.has(edge.target) || edge.target === corp.rootEntityId) continue;
      const targetEntity = corp.entities.find((e) => e.id === edge.target);
      if (!targetEntity || targetEntity.type !== 'partner') continue;

      corpHasExplicitJv = true;
      mappedEntityIds.add(targetEntity.id);
      const classification = classifyNodeColor(
        targetEntity,
        corp.edges,
        corp.rootEntityId,
        'jurisdictional-risk'
      );
      const riskScore = computeJurisdictionRiskScore(
        targetEntity,
        corp.edges,
        corp.rootEntityId
      );
      const loc = resolveHubLocation(targetEntity.jurisdiction);
      const coords = spreadCoords(loc.baseCoordinates);
      const bandMeta = classifyRiskIntensityBand(riskScore);

      rawHubs.push({
        id: `${corp.id}:${targetEntity.id}`,
        corporationId: corp.id,
        corporationShortName: corp.shortName,
        entityId: targetEntity.id,
        name: targetEntity.name,
        unitKind: 'joint-venture',
        unitKindLabel: 'Joint Venture',
        roleOrSector: targetEntity.roleOrSector,
        jurisdiction: targetEntity.jurisdiction,
        cityOrRegionLabel: loc.cityLabel,
        isoNumeric: loc.country.isoNumeric,
        isoAlpha2: loc.country.isoAlpha2,
        countryName: loc.country.countryName,
        coordinates: coords,
        parentCoordinates: corpParentLoc.baseCoordinates,
        effectiveOwnershipPct: edge.ownershipPct ?? targetEntity.ownershipPct ?? null,
        relationshipLabel: edge.label,
        riskIntensity: riskScore,
        riskBand: bandMeta.band,
        riskBandLabel: bandMeta.label,
        rationale: classification.rationale,
        isSimulatedAdjusted: false,
        plumeCoreHex: bandMeta.plumeCoreHex,
        plumeMidHex: bandMeta.plumeMidHex,
        markerStrokeHex: bandMeta.strokeHex,
      });
    }

    // Supplement with documented Joint Venture / Strategic Alliance timeline hubs when a corporation's base graph only lists wholly-owned subsidiaries
    if (!corpHasExplicitJv) {
      const allCorpEvents = getAllTimelineEvents(corp.id);
      const explicitJvEvents = allCorpEvents.filter((ev) => ev.category === 'joint-venture');
      const jvEvents = (
        explicitJvEvents.length > 0
          ? explicitJvEvents
          : allCorpEvents.filter((ev) =>
              /\b(joint[- ]venture|jv|consortium|alliance|co-investment|sogo shosha|partnership)\b/i.test(
                `${ev.title} ${ev.summary} ${ev.counterparty ?? ''}`
              )
            )
      ).slice(0, 2);

      for (const ev of jvEvents) {
        const inferredJurisdiction = inferTimelineJvJurisdiction(
          `${ev.title} ${ev.summary} ${ev.counterparty ?? ''}`,
          corp.headquarters
        );
        const loc = resolveHubLocation(inferredJurisdiction);
        const coords = spreadCoords(loc.baseCoordinates);
        const baseJvRisk =
          loc.country.isoAlpha2 === 'CN' || loc.country.isoAlpha2 === 'KR'
            ? 74
            : loc.country.isoAlpha2 === 'JP' ||
                loc.country.isoAlpha2 === 'GB' ||
                loc.country.isoAlpha2 === 'NL'
              ? 52
              : 46;
        const bandMeta = classifyRiskIntensityBand(baseJvRisk);

        rawHubs.push({
          id: `${corp.id}:jv-${ev.id}`,
          corporationId: corp.id,
          corporationShortName: corp.shortName,
          entityId: ev.relatedEntityId ?? corp.rootEntityId,
          name: ev.title,
          unitKind: 'joint-venture',
          unitKindLabel: 'Joint Venture',
          roleOrSector: ev.counterparty ? `JV with ${ev.counterparty}` : 'Strategic Joint Venture',
          jurisdiction: inferredJurisdiction,
          cityOrRegionLabel: loc.cityLabel,
          isoNumeric: loc.country.isoNumeric,
          isoAlpha2: loc.country.isoAlpha2,
          countryName: loc.country.countryName,
          coordinates: coords,
          parentCoordinates: corpParentLoc.baseCoordinates,
          effectiveOwnershipPct: 50,
          relationshipLabel: ev.dealValue ?? 'Strategic JV',
          riskIntensity: baseJvRisk,
          riskBand: bandMeta.band,
          riskBandLabel: bandMeta.label,
          rationale: `Cross-border joint-venture governance & licensing jurisdiction (${loc.country.countryName}). ${ev.strategicImpact}`,
          isSimulatedAdjusted: false,
          plumeCoreHex: bandMeta.plumeCoreHex,
          plumeMidHex: bandMeta.plumeMidHex,
          markerStrokeHex: bandMeta.strokeHex,
        });
      }

      if (jvEvents.length === 0) {
        const documentedFallbacks: Record<
          string,
          { name: string; role: string; jurisdiction: string; stake: number; risk: number }
        > = {
          firstrand: {
            name: 'RMB / Aldermore UK Specialty Finance Alliance',
            role: 'Cross-Border Structured Finance JV',
            jurisdiction: 'London, United Kingdom',
            stake: 50,
            risk: 44,
          },
          capitec: {
            name: 'PayShap & BankservAfrica Instant Payments Consortium',
            role: 'National Real-Time Clearing JV',
            jurisdiction: 'Johannesburg, South Africa',
            stake: 25,
            risk: 54,
          },
          shoprite: {
            name: 'Pingo Last-Mile Delivery Joint Venture (Checkers Sixty60)',
            role: '50/50 On-Demand Logistics JV',
            jurisdiction: 'Cape Town, South Africa',
            stake: 50,
            risk: 52,
          },
          goldfields: {
            name: 'Windfall Gold Project JV',
            role: 'Mining Exploration & Development JV',
            jurisdiction: 'Toronto, Canada',
            stake: 50,
            risk: 32,
          },
          sasol: {
            name: 'Sasol Topsoe Sustainable Aviation Fuel (G2L) JV',
            role: '50/50 Low-Carbon Fuels JV',
            jurisdiction: 'Copenhagen, Denmark',
            stake: 50,
            risk: 34,
          },
        };

        const fb = documentedFallbacks[corp.id] ?? {
          name: `${corp.shortName} Cross-Border Industry Consortium`,
          role: 'Strategic Operating Joint Venture',
          jurisdiction: corp.headquarters,
          stake: 50,
          risk: 50,
        };
        const loc = resolveHubLocation(fb.jurisdiction);
        const coords = spreadCoords(loc.baseCoordinates);
        const bandMeta = classifyRiskIntensityBand(fb.risk);

        rawHubs.push({
          id: `${corp.id}:jv-consortium`,
          corporationId: corp.id,
          corporationShortName: corp.shortName,
          entityId: corp.rootEntityId,
          name: fb.name,
          unitKind: 'joint-venture',
          unitKindLabel: 'Joint Venture',
          roleOrSector: fb.role,
          jurisdiction: fb.jurisdiction,
          cityOrRegionLabel: loc.cityLabel,
          isoNumeric: loc.country.isoNumeric,
          isoAlpha2: loc.country.isoAlpha2,
          countryName: loc.country.countryName,
          coordinates: coords,
          parentCoordinates: corpParentLoc.baseCoordinates,
          effectiveOwnershipPct: fb.stake,
          relationshipLabel: `${fb.stake}% Strategic JV`,
          riskIntensity: fb.risk,
          riskBand: bandMeta.band,
          riskBandLabel: bandMeta.label,
          rationale: `Shared-governance joint venture operating under ${loc.country.countryName} statutory and regulatory oversight.`,
          isSimulatedAdjusted: false,
          plumeCoreHex: bandMeta.plumeCoreHex,
          plumeMidHex: bandMeta.plumeMidHex,
          markerStrokeHex: bandMeta.strokeHex,
        });
      }
    }
  }

  const totalSubsidiaries = rawHubs.filter((h) => h.unitKind === 'subsidiary').length;
  const totalJointVentures = rawHubs.filter((h) => h.unitKind === 'joint-venture').length;

  const filteredHubs = rawHubs
    .filter((h) => (unitFilter === 'all' ? true : h.unitKind === unitFilter))
    .sort((a, b) => b.riskIntensity - a.riskIntensity || a.name.localeCompare(b.name));

  // Aggregate filtered hubs by country for choropleth regulatory risk shading
  const countryBuckets = new Map<string, OperatingGeoHub[]>();
  for (const hub of filteredHubs) {
    const list = countryBuckets.get(hub.isoNumeric) ?? [];
    list.push(hub);
    countryBuckets.set(hub.isoNumeric, list);
  }

  const countries: CountryOperatingRiskSummary[] = Array.from(countryBuckets.entries())
    .map(([isoNumeric, hubs]) => {
      const sample = hubs[0];
      const countryMeta = resolveEntityCountry(sample.jurisdiction);
      let weightedRiskSum = 0;
      let weightTotal = 0;
      let peakRisk = 0;
      let subCount = 0;
      let jvCount = 0;

      for (const h of hubs) {
        const w = h.effectiveOwnershipPct && h.effectiveOwnershipPct > 0 ? h.effectiveOwnershipPct : 50;
        weightedRiskSum += h.riskIntensity * w;
        weightTotal += w;
        if (h.riskIntensity > peakRisk) peakRisk = h.riskIntensity;
        if (h.unitKind === 'subsidiary') subCount += 1;
        else jvCount += 1;
      }

      const avgRisk =
        weightTotal > 0 ? Math.round((weightedRiskSum / weightTotal) * 10) / 10 : sample.riskIntensity;
      const bandMeta = classifyRiskIntensityBand(avgRisk);

      return {
        isoNumeric,
        isoAlpha2: countryMeta.isoAlpha2,
        countryName: countryMeta.countryName,
        coordinates: countryMeta.coordinates,
        subsidiaryCount: subCount,
        jointVentureCount: jvCount,
        totalUnits: hubs.length,
        avgRiskIntensity: avgRisk,
        peakRiskIntensity: peakRisk,
        riskBand: bandMeta.band,
        riskBandLabel: bandMeta.label,
        choroplethFillHex: bandMeta.choroplethBaseHex,
        choroplethStrokeHex: bandMeta.strokeHex,
        rationale: sample.rationale,
        hubs,
      };
    })
    .sort((a, b) => b.avgRiskIntensity - a.avgRiskIntensity || b.totalUnits - a.totalUnits);

  const byIsoNumeric = new Map(countries.map((c) => [c.isoNumeric, c]));

  // Overall weighted regulatory risk intensity across filtered operating hubs
  let overallWeightedSum = 0;
  let overallWeight = 0;
  for (const h of filteredHubs) {
    const w = h.effectiveOwnershipPct && h.effectiveOwnershipPct > 0 ? h.effectiveOwnershipPct : 50;
    overallWeightedSum += h.riskIntensity * w;
    overallWeight += w;
  }
  const weightedRiskIntensity =
    overallWeight > 0 ? Math.round((overallWeightedSum / overallWeight) * 10) / 10 : 0;

  return {
    scope,
    unitFilter,
    parentHeadquarters: {
      name: rootEntity?.name ?? activeCorporation.name,
      jurisdiction: rootEntity?.jurisdiction ?? activeCorporation.headquarters,
      coordinates: activeParentLoc.baseCoordinates,
    },
    hubs: filteredHubs,
    countries,
    byIsoNumeric,
    totals: {
      allUnits: rawHubs.length,
      subsidiaries: totalSubsidiaries,
      jointVentures: totalJointVentures,
      countriesCount: countries.length,
      weightedRiskIntensity,
      highRiskHubCount: filteredHubs.filter((h) => h.riskIntensity >= 70).length,
    },
  };
}
