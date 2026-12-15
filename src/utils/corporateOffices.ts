import type {
  CorporateFacility,
  FacilityCategory,
  FacilityRegion,
} from '../data/corporateOffices';

export const CUSTOM_FACILITIES_STORAGE_KEY = 'consortia:custom-corporate-facilities';

export interface FacilityFilterCriteria {
  query: string;
  company: string; // 'all' or companyShortName
  category: 'all' | FacilityCategory;
  region: 'all' | FacilityRegion;
}

export type FacilitySortField = 'headcount' | 'company' | 'opened' | 'renewable';

export interface FacilityMetrics {
  totalCount: number;
  hqAndOfficeCount: number;
  itHubCount: number;
  plantCount: number;
  logisticsCount: number;
  totalHeadcount: number;
  countriesCount: number;
  averageRenewablePct: number;
}

export interface ProjectedMapPoint {
  x: number;
  y: number;
}

export const WORLD_MAP_WIDTH = 960;
export const WORLD_MAP_HEIGHT = 440;

/**
 * Equirectangular projection from WGS84 latitude/longitude into our stylized SVG world map viewport.
 * Latitude is clamped to [-58, 78] to align tightly with inhabited continental landmasses.
 */
export function projectLatLonToSvg(
  latitude: number,
  longitude: number,
  width = WORLD_MAP_WIDTH,
  height = WORLD_MAP_HEIGHT
): ProjectedMapPoint {
  const clampedLon = Math.max(-180, Math.min(180, longitude));
  const clampedLat = Math.max(-58, Math.min(78, latitude));

  const x = ((clampedLon + 180) / 360) * width;
  const y = ((78 - clampedLat) / (78 - -58)) * height;

  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
  };
}

/**
 * Projects facilities onto the SVG world map and gently fans out co-located city pins
 * (e.g., Munich HQ / FIZ IT Hub / Plant Munich) into a crisp mini ring so every pin
 * remains distinctly visible and directly clickable.
 */
export function projectFacilitiesWithOverlapSpread(
  facilities: CorporateFacility[],
  width = WORLD_MAP_WIDTH,
  height = WORLD_MAP_HEIGHT
): Array<{ facility: CorporateFacility; point: ProjectedMapPoint }> {
  const base = facilities.map((facility) => ({
    facility,
    point: projectLatLonToSvg(facility.latitude, facility.longitude, width, height),
  }));

  const visited = new Set<number>();
  const clusterRadius = 11;

  for (let i = 0; i < base.length; i++) {
    if (visited.has(i)) continue;
    const clusterIndices = [i];
    visited.add(i);

    for (let j = i + 1; j < base.length; j++) {
      if (visited.has(j)) continue;
      const dx = base[j].point.x - base[i].point.x;
      const dy = base[j].point.y - base[i].point.y;
      if (Math.hypot(dx, dy) < clusterRadius) {
        clusterIndices.push(j);
        visited.add(j);
      }
    }

    if (clusterIndices.length > 1) {
      const cx =
        clusterIndices.reduce((sum, idx) => sum + base[idx].point.x, 0) /
        clusterIndices.length;
      const cy =
        clusterIndices.reduce((sum, idx) => sum + base[idx].point.y, 0) /
        clusterIndices.length;
      const spreadRadius = Math.min(18, 9.5 + clusterIndices.length * 1.4);

      clusterIndices.forEach((idx, pos) => {
        const angle = (pos / clusterIndices.length) * Math.PI * 2 - Math.PI / 2;
        const nextX = Math.max(12, Math.min(width - 12, cx + Math.cos(angle) * spreadRadius));
        const nextY = Math.max(12, Math.min(height - 12, cy + Math.sin(angle) * spreadRadius));
        base[idx] = {
          facility: base[idx].facility,
          point: {
            x: Number(nextX.toFixed(2)),
            y: Number(nextY.toFixed(2)),
          },
        };
      });
    }
  }

  return base;
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

export function formatHeadcountCompact(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  if (count >= 100000) return `${(count / 1000).toFixed(0)}K`;
  if (count >= 10000) return `${(count / 1000).toFixed(1)}K`;
  return count.toLocaleString('en-US');
}

export function filterCorporateFacilities(
  facilities: CorporateFacility[],
  criteria: FacilityFilterCriteria
): CorporateFacility[] {
  const q = criteria.query.trim().toLowerCase();

  return facilities.filter((fac) => {
    if (criteria.company !== 'all' && fac.companyShortName !== criteria.company) {
      return false;
    }
    if (criteria.category !== 'all') {
      if (criteria.category === 'office') {
        if (fac.category !== 'hq' && fac.category !== 'office') return false;
      } else if (fac.category !== criteria.category) {
        return false;
      }
    }
    if (criteria.region !== 'all' && fac.region !== criteria.region) {
      return false;
    }

    if (q.length > 0) {
      const haystack = [
        fac.facilityName,
        fac.companyName,
        fac.companyShortName,
        fac.ticker,
        fac.city,
        fac.country,
        fac.region,
        fac.address,
        fac.primaryFocus,
        fac.summary,
        ...fac.keyTeamsOrOutput,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function sortCorporateFacilities(
  facilities: CorporateFacility[],
  sortBy: FacilitySortField,
  ascending: boolean
): CorporateFacility[] {
  const dir = ascending ? 1 : -1;
  return [...facilities].sort((a, b) => {
    if (sortBy === 'headcount') {
      return (a.headcountEstimate - b.headcountEstimate) * dir;
    }
    if (sortBy === 'opened') {
      return (a.openedYear - b.openedYear) * dir;
    }
    if (sortBy === 'renewable') {
      return (a.renewableEnergyPct - b.renewableEnergyPct) * dir;
    }
    const comp = a.companyShortName.localeCompare(b.companyShortName);
    if (comp !== 0) return comp * dir;
    return a.facilityName.localeCompare(b.facilityName) * dir;
  });
}

export function computeFacilityMetrics(
  facilities: CorporateFacility[]
): FacilityMetrics {
  let hqAndOfficeCount = 0;
  let itHubCount = 0;
  let plantCount = 0;
  let logisticsCount = 0;
  let totalHeadcount = 0;
  let renewableSum = 0;
  const countries = new Set<string>();

  for (const fac of facilities) {
    if (fac.category === 'hq' || fac.category === 'office') hqAndOfficeCount++;
    else if (fac.category === 'it-hub') itHubCount++;
    else if (fac.category === 'plant') plantCount++;
    else if (fac.category === 'logistics') logisticsCount++;

    totalHeadcount += fac.headcountEstimate;
    renewableSum += fac.renewableEnergyPct;
    countries.add(fac.country);
  }

  return {
    totalCount: facilities.length,
    hqAndOfficeCount,
    itHubCount,
    plantCount,
    logisticsCount,
    totalHeadcount,
    countriesCount: countries.size,
    averageRenewablePct:
      facilities.length > 0 ? Math.round(renewableSum / facilities.length) : 0,
  };
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildFacilitiesCsv(facilities: CorporateFacility[]): string {
  const headers = [
    'Company',
    'Ticker',
    'Facility Name',
    'Category',
    'City',
    'Country',
    'Region',
    'Address',
    'Headcount',
    'Opened',
    'Renewable Energy %',
    'Primary Focus',
  ];

  const rows = facilities.map((f) => [
    f.companyShortName,
    f.ticker,
    f.facilityName,
    f.category,
    f.city,
    f.country,
    f.region,
    f.address,
    f.headcountEstimate,
    f.openedYear,
    `${f.renewableEnergyPct}%`,
    f.primaryFocus,
  ]);

  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\n');
}

export function parseCustomFacilitiesJson(
  raw: string | null
): CorporateFacility[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CorporateFacility =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.id === 'string' &&
        typeof item.facilityName === 'string' &&
        typeof item.companyShortName === 'string' &&
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number'
    );
  } catch {
    return [];
  }
}
