import {
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  Check,
  Cpu,
  Factory,
  FileSpreadsheet,
  Globe2,
  Leaf,
  MapPin,
  Plus,
  Search,
  Table2,
  Trash2,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  INITIAL_CORPORATE_FACILITIES,
  type CorporateFacility,
  type FacilityCategory,
  type FacilityRegion,
} from '../data/corporateOffices';
import type { Corporation } from '../types/corporate';
import { triggerCsvDownload } from '../utils/directoryExport';
import {
  buildFacilitiesCsv,
  computeFacilityMetrics,
  CUSTOM_FACILITIES_STORAGE_KEY,
  filterCorporateFacilities,
  formatCoordinates,
  formatHeadcountCompact,
  parseCustomFacilitiesJson,
  projectFacilitiesWithOverlapSpread,
  projectLatLonToSvg,
  sortCorporateFacilities,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_WIDTH,
  type FacilitySortField,
} from '../utils/corporateOffices';

interface CorporateOfficesViewProps {
  corporations: Corporation[];
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

const CATEGORY_META: Record<
  FacilityCategory,
  {
    label: string;
    shortLabel: string;
    fillHex: string;
    strokeHex: string;
    badgeClass: string;
    textClass: string;
  }
> = {
  hq: {
    label: 'Global Headquarters',
    shortLabel: 'HQ',
    fillHex: '#3730A3',
    strokeHex: '#FFFFFF',
    badgeClass: 'bg-indigo-50 border-indigo-300/80 text-indigo-900',
    textClass: 'text-indigo-800',
  },
  office: {
    label: 'Corporate Office',
    shortLabel: 'Office',
    fillHex: '#2563EB',
    strokeHex: '#FFFFFF',
    badgeClass: 'bg-sky-50 border-sky-300/80 text-sky-900',
    textClass: 'text-sky-800',
  },
  'it-hub': {
    label: 'IT & R&D Hub',
    shortLabel: 'IT Hub',
    fillHex: '#7C3AED',
    strokeHex: '#FFFFFF',
    badgeClass: 'bg-violet-50 border-violet-300/80 text-violet-900',
    textClass: 'text-violet-800',
  },
  plant: {
    label: 'Manufacturing Plant',
    shortLabel: 'Plant',
    fillHex: '#047857',
    strokeHex: '#FFFFFF',
    badgeClass: 'bg-emerald-50 border-emerald-300/80 text-emerald-900',
    textClass: 'text-emerald-800',
  },
  logistics: {
    label: 'Robotics & Logistics Hub',
    shortLabel: 'Logistics',
    fillHex: '#B45309',
    strokeHex: '#FFFFFF',
    badgeClass: 'bg-amber-50 border-amber-300/80 text-amber-900',
    textClass: 'text-amber-800',
  },
};

const QUICK_COMPANY_CHIPS = [
  'all',
  'BMW Group',
  'Amazon',
  'Alphabet',
  'Stellantis Group',
  'Airbus Consortium',
  'Siemens Group',
  'Toyota Keiretsu',
  'Samsung Chaebol',
] as const;

/**
 * Stylized low-poly continental polygons mapped in exact WGS84 (lon, lat) coordinates
 * and projected through projectLatLonToSvg so every facility pin aligns accurately with its continent.
 */
const CONTINENT_POLYGONS_LON_LAT: Array<{ id: string; points: Array<[number, number]> }> = [
  {
    id: 'north-america',
    points: [
      [-165, 65], [-140, 70], [-110, 70], [-82, 63], [-60, 52], [-53, 47],
      [-67, 45], [-75, 35], [-81, 25], [-88, 29], [-97, 26], [-96, 19],
      [-83, 10], [-78, 8], [-86, 11], [-105, 20], [-115, 31], [-125, 42],
      [-128, 52], [-145, 60], [-162, 58],
    ],
  },
  {
    id: 'greenland',
    points: [[-54, 60], [-42, 60], [-22, 72], [-35, 78], [-60, 76], [-56, 68]],
  },
  {
    id: 'south-america',
    points: [
      [-78, 9], [-62, 10], [-50, 1], [-35, -6], [-39, -18], [-48, -28],
      [-58, -38], [-67, -54], [-74, -52], [-72, -35], [-71, -18], [-81, -5],
    ],
  },
  {
    id: 'uk-ireland',
    points: [[-10, 52], [-6, 51], [1.5, 51], [-1, 58], [-6, 58], [-10, 54]],
  },
  {
    id: 'europe',
    points: [
      [-9, 37], [3, 36], [10, 44], [15, 38], [23, 37], [29, 41], [40, 47],
      [48, 52], [44, 66], [28, 71], [15, 69], [5, 61], [11, 58], [8, 54],
      [1, 51], [-5, 48], [-9, 43],
    ],
  },
  {
    id: 'africa',
    points: [
      [-17, 15], [-13, 28], [-6, 36], [10, 37], [25, 32], [33, 31], [43, 12],
      [51, 12], [41, -2], [39, -15], [33, -26], [28, -33], [18, -34.5],
      [15, -24], [12, -12], [9, 4], [-5, 5], [-16, 11],
    ],
  },
  {
    id: 'madagascar',
    points: [[44, -25], [47, -25], [50, -13], [46, -15]],
  },
  {
    id: 'asia',
    points: [
      [27, 41], [40, 41], [48, 30], [56, 25], [60, 22], [68, 24], [77, 8],
      [81, 16], [89, 22], [98, 16], [103, 2], [108, 11], [109, 21], [121, 24],
      [122, 32], [129, 35], [131, 43], [141, 52], [160, 62], [176, 66],
      [140, 73], [100, 75], [65, 71], [44, 66], [48, 52], [40, 47],
    ],
  },
  {
    id: 'japan',
    points: [[130, 31], [136, 34], [141, 36], [145, 44], [140, 42], [136, 37], [130, 33]],
  },
  {
    id: 'australia',
    points: [
      [114, -22], [129, -14], [142, -11], [153, -26], [150, -37], [138, -35],
      [124, -33], [115, -34], [113, -26],
    ],
  },
  {
    id: 'new-zealand',
    points: [[167, -46], [174, -41], [178, -37], [173, -35], [170, -43]],
  },
];

function CategoryIcon({
  category,
  className = 'w-3.5 h-3.5',
}: {
  category: FacilityCategory;
  className?: string;
}) {
  if (category === 'it-hub') return <Cpu className={className} aria-hidden="true" />;
  if (category === 'plant') return <Factory className={className} aria-hidden="true" />;
  if (category === 'logistics') return <Warehouse className={className} aria-hidden="true" />;
  return <Building2 className={className} aria-hidden="true" />;
}

export function CorporateOfficesView({
  corporations,
  onJumpToEntity,
}: CorporateOfficesViewProps) {
  const [customFacilities, setCustomFacilities] = useState<CorporateFacility[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return parseCustomFacilitiesJson(
        window.localStorage.getItem(CUSTOM_FACILITIES_STORAGE_KEY)
      );
    } catch {
      return [];
    }
  });

  const [query, setQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | FacilityCategory>('all');
  const [regionFilter, setRegionFilter] = useState<'all' | FacilityRegion>('all');
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  const [sortBy, setSortBy] = useState<FacilitySortField>('headcount');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>(
    INITIAL_CORPORATE_FACILITIES[0].id
  );
  const [hoveredFacilityId, setHoveredFacilityId] = useState<string | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);

  // Add Facility Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [newCompany, setNewCompany] = useState('BMW Group');
  const [newTicker, setNewTicker] = useState('BMW.DE');
  const [newFacilityName, setNewFacilityName] = useState('');
  const [newCategory, setNewCategory] = useState<FacilityCategory>('it-hub');
  const [newCity, setNewCity] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newRegion, setNewRegion] = useState<FacilityRegion>('Europe');
  const [newAddress, setNewAddress] = useState('');
  const [newLat, setNewLat] = useState('48.1351');
  const [newLon, setNewLon] = useState('11.5820');
  const [newHeadcount, setNewHeadcount] = useState('1500');
  const [newOpenedYear, setNewOpenedYear] = useState('2025');
  const [newFocus, setNewFocus] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CUSTOM_FACILITIES_STORAGE_KEY,
        JSON.stringify(customFacilities)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customFacilities]);

  const allFacilities = useMemo(
    () => [...customFacilities, ...INITIAL_CORPORATE_FACILITIES],
    [customFacilities]
  );

  const companies = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const fac of allFacilities) {
      if (!seen.has(fac.companyShortName)) {
        seen.add(fac.companyShortName);
        list.push(fac.companyShortName);
      }
    }
    return list;
  }, [allFacilities]);

  const filteredFacilities = useMemo(() => {
    const filtered = filterCorporateFacilities(allFacilities, {
      query,
      company: companyFilter,
      category: categoryFilter,
      region: regionFilter,
    });
    return sortCorporateFacilities(filtered, sortBy, sortAsc);
  }, [allFacilities, categoryFilter, companyFilter, query, regionFilter, sortAsc, sortBy]);

  const metrics = useMemo(
    () => computeFacilityMetrics(filteredFacilities),
    [filteredFacilities]
  );

  const selectedFacility = useMemo(() => {
    const found = filteredFacilities.find((f) => f.id === selectedFacilityId);
    if (found) return found;
    return filteredFacilities[0] ?? null;
  }, [filteredFacilities, selectedFacilityId]);

  const continentSvgPaths = useMemo(() => {
    return CONTINENT_POLYGONS_LON_LAT.map((poly) => {
      const d =
        poly.points
          .map(([lon, lat], idx) => {
            const pt = projectLatLonToSvg(lat, lon);
            return `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`;
          })
          .join(' ') + ' Z';
      return { id: poly.id, d };
    });
  }, []);

  const projectedFacilities = useMemo(
    () => projectFacilitiesWithOverlapSpread(filteredFacilities),
    [filteredFacilities]
  );

  const handleSort = (field: FacilitySortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(field === 'company');
    }
  };

  const handleExportCsv = () => {
    if (filteredFacilities.length === 0) return;
    const csv = buildFacilitiesCsv(filteredFacilities);
    triggerCsvDownload(csv, 'consortia-global-offices-hubs-plants.csv');
    setCsvFeedback(`Exported ${filteredFacilities.length} sites`);
    window.setTimeout(() => setCsvFeedback(null), 3200);
  };

  const handleAddFacility = (e: React.FormEvent) => {
    e.preventDefault();
    const company = newCompany.trim();
    const name = newFacilityName.trim();
    const city = newCity.trim();
    const country = newCountry.trim();
    const lat = Number(newLat);
    const lon = Number(newLon);
    const headcount = Number(newHeadcount);
    const opened = Number(newOpenedYear);

    if (!company) {
      setFormError('Company name is required.');
      return;
    }
    if (!name) {
      setFormError('Facility name is required.');
      return;
    }
    if (!city || !country) {
      setFormError('City and country are required.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setFormError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
      setFormError('Longitude must be between -180 and 180.');
      return;
    }
    if (!Number.isFinite(headcount) || headcount <= 0) {
      setFormError('Estimated headcount must be a positive number.');
      return;
    }

    const matchedCorp = corporations.find(
      (c) =>
        c.shortName.toLowerCase() === company.toLowerCase() ||
        c.name.toLowerCase().includes(company.toLowerCase())
    );

    const created: CorporateFacility = {
      id: `fac-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyName: matchedCorp?.name ?? company,
      companyShortName: company,
      ticker: newTicker.trim().toUpperCase() || matchedCorp?.ticker || 'PRIVATE',
      linkedCorporationId: matchedCorp?.id,
      linkedEntityId: matchedCorp?.rootEntityId,
      facilityName: name,
      category: newCategory,
      city,
      country,
      region: newRegion,
      address: newAddress.trim() || `${city}, ${country}`,
      latitude: lat,
      longitude: lon,
      headcountEstimate: Math.round(headcount),
      headcountLabel: Math.round(headcount).toLocaleString('en-US'),
      openedYear: Number.isFinite(opened) && opened > 1850 ? Math.round(opened) : 2025,
      primaryFocus:
        newFocus.trim() ||
        `${CATEGORY_META[newCategory].label} operations in ${city}`,
      summary: `Custom-logged ${CATEGORY_META[newCategory].label.toLowerCase()} for ${company} located in ${city}, ${country}.`,
      keyTeamsOrOutput: [
        newFocus.trim() || 'Regional Operations & Engineering',
        `${city} Corporate Footprint`,
      ],
      sustainabilityProfile: 'Custom tracked facility · Renewable energy profile pending',
      renewableEnergyPct: 85,
      isCustom: true,
    };

    setCustomFacilities((prev) => [created, ...prev]);
    setSelectedFacilityId(created.id);
    setCompanyFilter('all');
    setCategoryFilter('all');
    setRegionFilter('all');
    setQuery('');
    setFormError(null);
    setNewFacilityName('');
    setNewCity('');
    setNewCountry('');
    setNewAddress('');
    setNewFocus('');
    setIsAddModalOpen(false);
  };

  const handleDeleteCustomFacility = (id: string) => {
    setCustomFacilities((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div
      data-testid="corporate-offices-view"
      className="flex-1 flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden p-2.5 lg:p-3.5 gap-2.5 lg:gap-3 bg-transparent"
    >
      {/* Top Header + 4-Column KPI Strip + Filter Controls */}
      <section className="m3-glass-card px-4 sm:px-5 py-2.5 sm:py-3 shrink-0 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-950">
              Global Offices, IT Hubs &amp; Manufacturing Plants
            </h1>
            <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-1.5">
              <span>Corporate HQs, software IT hubs, factories &amp; logistics campuses worldwide</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-indigo-800 font-semibold">
                {metrics.totalCount} sites across {metrics.countriesCount} countries
              </span>
              {csvFeedback && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-emerald-700">{csvFeedback}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="offices-open-add-modal-btn"
              onClick={() => {
                setFormError(null);
                setIsAddModalOpen(true);
              }}
              className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log Facility</span>
            </button>

            <button
              type="button"
              data-testid="offices-export-csv-btn"
              disabled={filteredFacilities.length === 0}
              onClick={handleExportCsv}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-40"
            >
              {csvFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>CSV Saved</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Column Tabular KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-slate-200/65">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Tracked Footprint</div>
            <div
              data-testid="offices-kpi-total"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-slate-950 tabular-nums"
            >
              {metrics.totalCount}
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                {metrics.hqAndOfficeCount} HQ &amp; offices
              </span>
            </div>
          </div>

          <div className="lg:border-l lg:border-slate-200/65 lg:pl-3">
            <div className="text-[11px] font-medium text-slate-500">IT &amp; Software Hubs</div>
            <div
              data-testid="offices-kpi-ithubs"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-violet-800 tabular-nums"
            >
              {metrics.itHubCount}
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                engineering &amp; AI
              </span>
            </div>
          </div>

          <div className="lg:border-l lg:border-slate-200/65 lg:pl-3">
            <div className="text-[11px] font-medium text-slate-500">Plants &amp; Logistics</div>
            <div
              data-testid="offices-kpi-plants"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-emerald-800 tabular-nums"
            >
              {metrics.plantCount + metrics.logisticsCount}
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                {metrics.plantCount} plants · {metrics.logisticsCount} hubs
              </span>
            </div>
          </div>

          <div className="lg:border-l lg:border-slate-200/65 lg:pl-3">
            <div className="text-[11px] font-medium text-slate-500">Estimated Site Workforce</div>
            <div
              data-testid="offices-kpi-headcount"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-indigo-900 tabular-nums"
            >
              {formatHeadcountCompact(metrics.totalHeadcount)}
              <span className="ml-1.5 text-xs font-sans font-normal text-emerald-700 font-medium">
                {metrics.averageRenewablePct}% green avg
              </span>
            </div>
          </div>
        </div>

        {/* Search, Category Filter, Company/Region Selects & View Switcher */}
        <div className="pt-2 border-t border-slate-200/65 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] max-w-[260px]">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="offices-search-input" className="sr-only">
                Search offices, IT hubs, plants, cities, or companies
              </label>
              <input
                id="offices-search-input"
                data-testid="offices-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search BMW Munich, AWS, plant, city..."
                className="m3-glass-input w-full pl-9 pr-3 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div
              role="group"
              aria-label="Filter facilities by type"
              className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 overflow-x-auto max-w-full"
            >
              {(
                [
                  { id: 'all', label: 'All Sites' },
                  { id: 'office', label: 'HQ & Offices' },
                  { id: 'it-hub', label: 'IT Hubs' },
                  { id: 'plant', label: 'Plants' },
                  { id: 'logistics', label: 'Logistics' },
                ] as const
              ).map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`offices-category-${tab.id}`}
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'm3-glass-pill-active'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="offices-company-filter" className="sr-only">
                Filter by company
              </label>
              <select
                id="offices-company-filter"
                data-testid="offices-company-filter"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="m3-glass-input px-3 py-1.5 text-xs font-medium rounded-full text-slate-800 cursor-pointer"
              >
                <option value="all">All Companies</option>
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <label htmlFor="offices-region-filter" className="sr-only">
                Filter by global region
              </label>
              <select
                id="offices-region-filter"
                data-testid="offices-region-filter"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as 'all' | FacilityRegion)}
                className="m3-glass-input px-3 py-1.5 text-xs font-medium rounded-full text-slate-800 cursor-pointer"
              >
                <option value="all">All Regions</option>
                <option value="Europe">Europe</option>
                <option value="North America">North America</option>
                <option value="Asia-Pacific">Asia-Pacific</option>
                <option value="Africa & Middle East">Africa &amp; Middle East</option>
                <option value="Latin America">Latin America</option>
              </select>
            </div>
          </div>

          <div
            role="group"
            aria-label="Facilities workspace view mode"
            className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="offices-view-map-btn"
              aria-pressed={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'map'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Map &amp; Cards</span>
            </button>
            <button
              type="button"
              data-testid="offices-view-table-btn"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Directory Table</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Interactive World Footprint Map + Cards/Table | Facility Dossier */}
      <div className="flex flex-col lg:flex-row gap-3 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {/* Left/Center Main Pane */}
        <section className="m3-glass-card shrink-0 lg:shrink lg:flex-1 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden">
          {/* Quick Company Spotlight Bar */}
          <div className="px-3.5 py-2 border-b border-slate-200/65 flex items-center gap-1.5 overflow-x-auto shrink-0">
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap mr-1">
              Spotlight:
            </span>
            {QUICK_COMPANY_CHIPS.map((chip) => {
              const isSelected = companyFilter === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  data-testid={`offices-spotlight-${chip.toLowerCase().replace(/\s+/g, '-')}`}
                  aria-pressed={isSelected}
                  onClick={() => setCompanyFilter(chip)}
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-700 text-white shadow-xs'
                      : 'bg-white/75 border border-slate-200/80 text-slate-700 hover:bg-white'
                  }`}
                >
                  {chip === 'all' ? 'All Companies' : chip}
                </button>
              );
            })}
          </div>

          {filteredFacilities.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No offices, IT hubs, or plants match your active filters.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Clear your search or company/category filters to view the global corporate footprint.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCompanyFilter('all');
                  setCategoryFilter('all');
                  setRegionFilter('all');
                }}
                className="mt-4 m3-expressive-btn-tonal px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Reset Facility Filters
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
              {/* Interactive World Footprint SVG Map */}
              <div className="px-3 pt-2.5 pb-2 border-b border-slate-200/60 shrink-0 bg-gradient-to-b from-indigo-50/35 to-white/25">
                <div className="relative rounded-2xl overflow-hidden border border-white/85 bg-gradient-to-br from-slate-50/90 via-indigo-50/45 to-sky-50/60">
                  <svg
                    data-testid="offices-world-map"
                    viewBox={`0 0 ${WORLD_MAP_WIDTH} ${WORLD_MAP_HEIGHT}`}
                    role="img"
                    aria-label="Global map of corporate offices, IT hubs, and manufacturing plants"
                    className="w-full h-auto max-h-[240px] xl:max-h-[265px] block select-none"
                  >
                    {/* Subtle Lat/Lon Graticule Lines */}
                    <g stroke="rgba(148, 163, 184, 0.22)" strokeWidth={0.8} strokeDasharray="3 3">
                      {[110, 220, 330].map((y) => (
                        <line key={`lat-${y}`} x1={0} y1={y} x2={WORLD_MAP_WIDTH} y2={y} />
                      ))}
                      {[160, 320, 480, 640, 800].map((x) => (
                        <line key={`lon-${x}`} x1={x} y1={0} x2={x} y2={WORLD_MAP_HEIGHT} />
                      ))}
                    </g>

                    {/* Stylized Continental Silhouettes */}
                    <g>
                      {continentSvgPaths.map((poly) => (
                        <path
                          key={poly.id}
                          d={poly.d}
                          fill="rgba(226, 232, 240, 0.78)"
                          stroke="rgba(148, 163, 184, 0.55)"
                          strokeWidth={1.1}
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>

                    {/* Interactive Category-Coded Facility Pins */}
                    <g>
                      {projectedFacilities.map(({ facility, point }) => {
                        const meta = CATEGORY_META[facility.category];
                        const isSelected = selectedFacility?.id === facility.id;
                        const isHovered = hoveredFacilityId === facility.id;
                        const scale = isSelected ? 1.32 : isHovered ? 1.18 : 1;

                        return (
                          <g
                            key={facility.id}
                            data-testid={`office-map-pin-${facility.id}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`${facility.facilityName} - ${facility.city}, ${facility.country} (${meta.label})`}
                            aria-pressed={isSelected}
                            transform={`translate(${point.x}, ${point.y})`}
                            className="cursor-pointer outline-none"
                            onClick={() => setSelectedFacilityId(facility.id)}
                            onMouseEnter={() => setHoveredFacilityId(facility.id)}
                            onMouseLeave={() => setHoveredFacilityId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedFacilityId(facility.id);
                              }
                            }}
                          >
                            {isSelected && (
                              <circle
                                r={14}
                                fill={meta.fillHex}
                                fillOpacity={0.22}
                                stroke={meta.fillHex}
                                strokeWidth={1.4}
                              />
                            )}

                            <g transform={`scale(${scale})`}>
                              {facility.category === 'it-hub' ? (
                                <circle
                                  r={5.5}
                                  fill={meta.fillHex}
                                  stroke={meta.strokeHex}
                                  strokeWidth={1.6}
                                />
                              ) : facility.category === 'plant' ? (
                                <polygon
                                  points="0,-6.5 6.5,0 0,6.5 -6.5,0"
                                  fill={meta.fillHex}
                                  stroke={meta.strokeHex}
                                  strokeWidth={1.5}
                                />
                              ) : facility.category === 'logistics' ? (
                                <polygon
                                  points="0,-6.5 6,5 -6,5"
                                  fill={meta.fillHex}
                                  stroke={meta.strokeHex}
                                  strokeWidth={1.5}
                                />
                              ) : (
                                <rect
                                  x={-5.2}
                                  y={-5.2}
                                  width={10.4}
                                  height={10.4}
                                  rx={2.5}
                                  fill={meta.fillHex}
                                  stroke={meta.strokeHex}
                                  strokeWidth={1.5}
                                />
                              )}
                            </g>
                          </g>
                        );
                      })}
                    </g>

                    {/* Active / Hovered Pin Callout Label */}
                    {(() => {
                      const activeId = hoveredFacilityId ?? selectedFacility?.id;
                      const match = projectedFacilities.find(
                        (item) => item.facility.id === activeId
                      );
                      if (!match) return null;
                      const { facility, point } = match;
                      const label = `${facility.city} · ${facility.companyShortName}`;
                      const boxW = Math.min(240, Math.max(120, label.length * 6.5 + 20));
                      const placeLeft = point.x > WORLD_MAP_WIDTH - boxW - 24;
                      const boxX = placeLeft ? point.x - boxW - 12 : point.x + 12;
                      const boxY = Math.max(10, Math.min(WORLD_MAP_HEIGHT - 32, point.y - 13));

                      return (
                        <g transform={`translate(${boxX}, ${boxY})`} pointerEvents="none">
                          <rect
                            x={0}
                            y={0}
                            width={boxW}
                            height={24}
                            rx={12}
                            fill="rgba(15, 23, 42, 0.9)"
                            stroke="rgba(255, 255, 255, 0.4)"
                            strokeWidth={1}
                          />
                          <text
                            x={boxW / 2}
                            y={12.5}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fontSize="10.5"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                            fontWeight="600"
                            fill="#FFFFFF"
                          >
                            {label.length > 34 ? `${label.slice(0, 33)}…` : label}
                          </text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>

                {/* Compact Shape + Color Legend */}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 px-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-2.5 h-2.5 rounded-xs bg-indigo-800 inline-block" aria-hidden="true" />
                      HQ / Office
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-2.5 h-2.5 rounded-full bg-violet-600 inline-block" aria-hidden="true" />
                      IT &amp; R&amp;D Hub
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-2.5 h-2.5 rotate-45 bg-emerald-700 inline-block" aria-hidden="true" />
                      Manufacturing Plant
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-700 inline-block" aria-hidden="true" />
                      Robotics &amp; Logistics
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500">
                    Click any pin or card to inspect site dossier
                  </span>
                </div>
              </div>

              {/* Facility Directory Cards Grid */}
              <div
                data-testid="offices-cards-grid"
                className="p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5"
              >
                {filteredFacilities.map((fac) => {
                  const meta = CATEGORY_META[fac.category];
                  const isSelected = selectedFacility?.id === fac.id;
                  return (
                    <button
                      key={fac.id}
                      type="button"
                      data-testid={`office-card-${fac.id}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedFacilityId(fac.id)}
                      className={`text-left rounded-2xl p-3 border transition-all cursor-pointer flex flex-col gap-1.5 ${
                        isSelected
                          ? 'bg-indigo-50/90 border-indigo-400/90 ring-1 ring-indigo-400/35 shadow-xs'
                          : 'bg-white/75 border-white/90 hover:bg-white hover:border-indigo-200/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] font-bold text-indigo-800 shrink-0">
                            {fac.ticker}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[11px] font-semibold text-slate-700 truncate">
                            {fac.companyShortName}
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                        >
                          <CategoryIcon category={fac.category} className="w-3 h-3" />
                          <span>{meta.shortLabel}</span>
                        </span>
                      </div>

                      <div className="font-display text-sm font-bold text-slate-950 leading-snug">
                        {fac.facilityName}
                      </div>

                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {fac.city}, {fac.country}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 line-clamp-1">
                        {fac.primaryFocus}
                      </p>

                      <div className="pt-1.5 mt-auto border-t border-slate-200/55 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          <span className="font-semibold text-slate-800">{fac.headcountLabel}</span>
                        </span>
                        <span>Est. {fac.openedYear}</span>
                        <span className="text-emerald-700 font-semibold">
                          {fac.renewableEnergyPct}% green
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* High-Density Sortable Facilities Table */
            <div className="lg:flex-1 overflow-x-auto lg:overflow-auto">
              <table
                data-testid="offices-table"
                className="w-full text-left border-collapse min-w-[720px]"
              >
                <thead className="bg-white/85 backdrop-blur-xl sticky top-0 z-10 border-b border-slate-200/75 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="py-3 pl-4 pr-3">
                      <button
                        type="button"
                        onClick={() => handleSort('company')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Facility / Company</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Location</th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('headcount')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Headcount</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('opened')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Opened</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 pl-3 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('renewable')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Green %</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 text-xs">
                  {filteredFacilities.map((fac) => {
                    const meta = CATEGORY_META[fac.category];
                    const isSelected = selectedFacility?.id === fac.id;
                    return (
                      <tr
                        key={fac.id}
                        data-testid={`office-table-row-${fac.id}`}
                        onClick={() => setSelectedFacilityId(fac.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-indigo-50/80' : 'hover:bg-white/65'
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-3">
                          <div className="font-semibold text-slate-950">{fac.facilityName}</div>
                          <div className="text-[11px] text-slate-500">
                            <span className="font-mono font-bold text-indigo-700 mr-1.5">
                              {fac.ticker}
                            </span>
                            {fac.companyShortName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            <CategoryIcon category={fac.category} className="w-3 h-3" />
                            <span>{meta.shortLabel}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          <div>{fac.city}</div>
                          <div className="text-[11px] text-slate-500">
                            {fac.country} · {fac.region}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {fac.headcountLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {fac.openedYear}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          {fac.renewableEnergyPct}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Pane: Selected Facility Dossier */}
        <aside
          data-testid="office-facility-dossier"
          aria-label="Selected facility dossier"
          className="w-full lg:w-[360px] xl:w-[390px] shrink-0 m3-glass-card p-5 flex flex-col lg:overflow-y-auto"
        >
          {selectedFacility ? (
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200/70">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-xs font-mono">
                    <span className="font-bold text-indigo-700">{selectedFacility.ticker}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className={`font-sans font-semibold ${CATEGORY_META[selectedFacility.category].textClass}`}>
                      {CATEGORY_META[selectedFacility.category].label}
                    </span>
                  </div>
                  <h2
                    data-testid="office-dossier-title"
                    className="mt-1 font-display text-lg font-bold text-slate-950 leading-snug"
                  >
                    {selectedFacility.facilityName}
                  </h2>
                  <div className="mt-0.5 text-xs text-slate-600">
                    {selectedFacility.companyName}
                  </div>
                </div>

                {selectedFacility.isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCustomFacility(selectedFacility.id)}
                    aria-label={`Delete custom facility ${selectedFacility.facilityName}`}
                    className="p-1.5 rounded-full text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Address & Coordinates */}
              <div className="space-y-1.5 pb-3.5 border-b border-slate-200/70 text-xs">
                <div className="flex items-start gap-2 text-slate-800">
                  <MapPin className="w-3.5 h-3.5 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">
                      {selectedFacility.city}, {selectedFacility.country}
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      {selectedFacility.address}
                    </div>
                  </div>
                </div>
                <div className="pl-5.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  GPS: {formatCoordinates(selectedFacility.latitude, selectedFacility.longitude)}
                </div>
              </div>

              {/* Key Operational Metrics */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs pb-3.5 border-b border-slate-200/70">
                <div>
                  <div className="text-[11px] text-slate-500">Estimated Workforce</div>
                  <div className="mt-0.5 font-mono font-bold text-slate-950 tabular-nums">
                    {selectedFacility.headcountLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Year Established</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-950 tabular-nums">
                    {selectedFacility.openedYear}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Renewable Electricity</div>
                  <div className="mt-0.5 font-mono font-bold text-emerald-700 tabular-nums">
                    {selectedFacility.renewableEnergyPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Operating Region</div>
                  <div className="mt-0.5 font-semibold text-slate-800">
                    {selectedFacility.region}
                  </div>
                </div>
              </div>

              {/* Cross-Link to Structure Map (when company is tracked in Consortia) */}
              {selectedFacility.linkedCorporationId && (
                <div className="pb-3.5 border-b border-slate-200/70 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">Consortia Structure Map</div>
                    <div className="text-xs font-semibold text-slate-800">
                      {selectedFacility.companyShortName} Hierarchy
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="office-jump-to-map-btn"
                    onClick={() => {
                      const corp = corporations.find(
                        (c) => c.id === selectedFacility.linkedCorporationId
                      );
                      onJumpToEntity(
                        selectedFacility.linkedCorporationId!,
                        selectedFacility.linkedEntityId ?? corp?.rootEntityId ?? ''
                      );
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <span>Inspect on Map</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Primary Mission & Overview */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-slate-900">Site Mission &amp; Profile</h3>
                <div className="text-xs font-semibold text-indigo-900">
                  {selectedFacility.primaryFocus}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {selectedFacility.summary}
                </p>
              </div>

              {/* Key Teams / Production Lines */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200/65">
                <h3 className="text-xs font-bold text-slate-900">
                  Key Teams, Programs &amp; Output
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {selectedFacility.keyTeamsOrOutput.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-indigo-600 mt-1.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Sustainability & Energy */}
              <div className="pt-2 border-t border-slate-200/65">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Leaf className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Sustainability &amp; Energy Profile</span>
                </div>
                <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                  {selectedFacility.sustainabilityProfile}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center p-6">
              Select any office, IT hub, or plant to inspect its detailed site dossier.
            </div>
          )}
        </aside>
      </div>

      {/* Add Custom Facility Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-facility-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-sm"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            data-testid="offices-add-modal"
            className="m3-glass-card w-full max-w-lg p-5 sm:p-6 shadow-2xl max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
              <div>
                <h2
                  id="add-facility-modal-title"
                  className="font-display text-base font-bold text-slate-950"
                >
                  Log Corporate Office, IT Hub, or Plant
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pin a new global office, engineering hub, or manufacturing plant onto the footprint map.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddFacility} className="mt-4 space-y-3 text-xs">
              {formError && (
                <div
                  role="alert"
                  data-testid="offices-form-error"
                  className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fac-company" className="block font-semibold text-slate-700 mb-1">
                    Company *
                  </label>
                  <input
                    id="fac-company"
                    data-testid="offices-input-company"
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="e.g. BMW Group or Amazon"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-ticker" className="block font-semibold text-slate-700 mb-1">
                    Ticker
                  </label>
                  <input
                    id="fac-ticker"
                    data-testid="offices-input-ticker"
                    type="text"
                    value={newTicker}
                    onChange={(e) => setNewTicker(e.target.value)}
                    placeholder="e.g. BMW.DE"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fac-name" className="block font-semibold text-slate-700 mb-1">
                    Facility Name *
                  </label>
                  <input
                    id="fac-name"
                    data-testid="offices-input-name"
                    type="text"
                    value={newFacilityName}
                    onChange={(e) => setNewFacilityName(e.target.value)}
                    placeholder="e.g. BMW CarIT Ulm Hub"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-category" className="block font-semibold text-slate-700 mb-1">
                    Facility Type
                  </label>
                  <select
                    id="fac-category"
                    data-testid="offices-input-category"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as FacilityCategory)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  >
                    <option value="hq">Global Headquarters</option>
                    <option value="office">Corporate Office</option>
                    <option value="it-hub">IT &amp; R&amp;D Hub</option>
                    <option value="plant">Manufacturing Plant</option>
                    <option value="logistics">Robotics &amp; Logistics Hub</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="fac-city" className="block font-semibold text-slate-700 mb-1">
                    City *
                  </label>
                  <input
                    id="fac-city"
                    data-testid="offices-input-city"
                    type="text"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="e.g. Ulm"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-country" className="block font-semibold text-slate-700 mb-1">
                    Country *
                  </label>
                  <input
                    id="fac-country"
                    data-testid="offices-input-country"
                    type="text"
                    value={newCountry}
                    onChange={(e) => setNewCountry(e.target.value)}
                    placeholder="e.g. Germany"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-region" className="block font-semibold text-slate-700 mb-1">
                    Region
                  </label>
                  <select
                    id="fac-region"
                    value={newRegion}
                    onChange={(e) => setNewRegion(e.target.value as FacilityRegion)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  >
                    <option value="Europe">Europe</option>
                    <option value="North America">North America</option>
                    <option value="Asia-Pacific">Asia-Pacific</option>
                    <option value="Africa & Middle East">Africa &amp; Middle East</option>
                    <option value="Latin America">Latin America</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="fac-lat" className="block font-semibold text-slate-700 mb-1">
                    Latitude
                  </label>
                  <input
                    id="fac-lat"
                    type="number"
                    step="0.0001"
                    value={newLat}
                    onChange={(e) => setNewLat(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-lon" className="block font-semibold text-slate-700 mb-1">
                    Longitude
                  </label>
                  <input
                    id="fac-lon"
                    type="number"
                    step="0.0001"
                    value={newLon}
                    onChange={(e) => setNewLon(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-hc" className="block font-semibold text-slate-700 mb-1">
                    Headcount
                  </label>
                  <input
                    id="fac-hc"
                    data-testid="offices-input-headcount"
                    type="number"
                    min="1"
                    value={newHeadcount}
                    onChange={(e) => setNewHeadcount(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="fac-year" className="block font-semibold text-slate-700 mb-1">
                    Opened
                  </label>
                  <input
                    id="fac-year"
                    type="number"
                    min="1850"
                    max="2035"
                    value={newOpenedYear}
                    onChange={(e) => setNewOpenedYear(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fac-address" className="block font-semibold text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  id="fac-address"
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="Optional street address or district"
                  className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="fac-focus" className="block font-semibold text-slate-700 mb-1">
                  Primary Focus / Output
                </label>
                <input
                  id="fac-focus"
                  data-testid="offices-input-focus"
                  type="text"
                  value={newFocus}
                  onChange={(e) => setNewFocus(e.target.value)}
                  placeholder="e.g. Embedded Linux, Autonomous Driving & Cloud Services"
                  className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="offices-submit-btn"
                  className="m3-expressive-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Add Facility to Footprint
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
