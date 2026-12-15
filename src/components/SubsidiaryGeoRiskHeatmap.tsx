import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { ArrowUpRight, FileText, Globe2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlasRaw from 'world-atlas/countries-110m.json';
import type { Corporation } from '../types/corporate';
import type { AggregatedCorporationRisk } from '../utils/aggregatedRisk';
import {
  buildSubsidiaryJvGeoHeatmap,
  type GeoRiskIntensityBand,
  type OperatingGeoHub,
  type OperatingUnitFilter,
} from '../utils/subsidiaryGeoHeatmap';

interface SubsidiaryGeoRiskHeatmapProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  simulatedRisk?: AggregatedCorporationRisk;
  onInspectEntityOnMap: (corporationId: string, entityId: string) => void;
  onOpenEntityReport?: (corporationId: string, entityId: string) => void;
}

type HeatmapScope = 'active' | 'global';

interface CountryProperties {
  name?: string;
}

const MAP_WIDTH = 840;
const MAP_HEIGHT = 420;

const WORLD_TOPOLOGY = worldAtlasRaw as unknown as Topology<{
  countries: GeometryCollection<CountryProperties>;
}>;

const WORLD_FEATURES: Array<Feature<Geometry, CountryProperties>> = (
  feature(
    WORLD_TOPOLOGY,
    WORLD_TOPOLOGY.objects.countries
  ) as unknown as FeatureCollection<Geometry, CountryProperties>
).features.filter((f) => String(f.id) !== '010');

const MAP_PROJECTION = geoNaturalEarth1().fitExtent(
  [
    [14, 14],
    [MAP_WIDTH - 14, MAP_HEIGHT - 14],
  ],
  {
    type: 'FeatureCollection',
    features: WORLD_FEATURES,
  }
);

const PATH_GENERATOR = geoPath(MAP_PROJECTION);
const GRATICULE_PATH = PATH_GENERATOR(geoGraticule10()) ?? '';

const PRECOMPUTED_COUNTRY_PATHS = WORLD_FEATURES.map((feat, idx) => {
  const isoNumeric = feat.id != null ? String(feat.id).padStart(3, '0') : '';
  return {
    featureKey: isoNumeric ? `${isoNumeric}-${idx}` : `unassigned-${idx}`,
    isoNumeric,
    name: feat.properties?.name ?? 'Unknown',
    d: PATH_GENERATOR(feat) ?? '',
  };
}).filter((c) => c.d.length > 0);

const PLUME_GRADIENTS: Array<{
  band: GeoRiskIntensityBand;
  id: string;
  coreHex: string;
  midHex: string;
}> = [
  { band: 'low', id: 'sub-jv-plume-low', coreHex: '#0D9488', midHex: '#34D399' },
  { band: 'moderate', id: 'sub-jv-plume-moderate', coreHex: '#D97706', midHex: '#FBBF24' },
  { band: 'high', id: 'sub-jv-plume-high', coreHex: '#EA580C', midHex: '#FB923C' },
  { band: 'critical', id: 'sub-jv-plume-critical', coreHex: '#B91C1C', midHex: '#EF4444' },
];

function buildGeodesicArcPath(
  from: [number, number],
  to: [number, number],
  steps = 28
): string {
  const dist = Math.hypot(from[0] - to[0], from[1] - to[1]);
  if (dist < 1.2) return '';
  const interpolator = geoInterpolate(from, to);
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const coord = interpolator(i / steps);
    const projected = MAP_PROJECTION(coord);
    if (projected) {
      points.push([projected[0], projected[1]]);
    }
  }
  if (points.length < 2) return '';

  // Split path if it crosses the antimeridian jump (> 45% of map width)
  const segments: string[] = [];
  let current = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (Math.abs(curr[0] - prev[0]) > MAP_WIDTH * 0.42) {
      segments.push(current);
      current = `M ${curr[0].toFixed(1)} ${curr[1].toFixed(1)}`;
    } else {
      current += ` L ${curr[0].toFixed(1)} ${curr[1].toFixed(1)}`;
    }
  }
  segments.push(current);
  return segments.join(' ');
}

export function SubsidiaryGeoRiskHeatmap({
  corporation,
  allCorporations,
  simulatedRisk,
  onInspectEntityOnMap,
  onOpenEntityReport,
}: SubsidiaryGeoRiskHeatmapProps) {
  const [scope, setScope] = useState<HeatmapScope>('active');
  const [unitFilter, setUnitFilter] = useState<OperatingUnitFilter>('all');
  const [selectedHubId, setSelectedHubId] = useState<string | null>(null);
  const [hoveredHubId, setHoveredHubId] = useState<string | null>(null);
  const [hoveredCountryIso, setHoveredCountryIso] = useState<string | null>(null);

  useEffect(() => {
    setSelectedHubId(null);
    setHoveredHubId(null);
    setHoveredCountryIso(null);
  }, [corporation.id]);

  const model = useMemo(
    () =>
      buildSubsidiaryJvGeoHeatmap(corporation, allCorporations, {
        scope,
        unitFilter,
        simulatedRisk,
      }),
    [corporation, allCorporations, scope, unitFilter, simulatedRisk]
  );

  const selectedHub: OperatingGeoHub | null = useMemo(
    () => (selectedHubId ? model.hubs.find((h) => h.id === selectedHubId) ?? null : null),
    [model.hubs, selectedHubId]
  );

  const hoveredHub: OperatingGeoHub | null = useMemo(
    () => (hoveredHubId ? model.hubs.find((h) => h.id === hoveredHubId) ?? null : null),
    [model.hubs, hoveredHubId]
  );

  const hoveredCountry = hoveredCountryIso
    ? model.byIsoNumeric.get(hoveredCountryIso) ?? null
    : null;

  const activeHubReadout = hoveredHub ?? selectedHub;

  const parentProjected = useMemo(
    () => MAP_PROJECTION(model.parentHeadquarters.coordinates),
    [model.parentHeadquarters.coordinates]
  );

  const geodesicArcs = useMemo(() => {
    if (scope !== 'active') return [];
    return model.hubs
      .map((hub) => ({
        hub,
        d: buildGeodesicArcPath(hub.parentCoordinates, hub.coordinates),
      }))
      .filter((item) => item.d.length > 0);
  }, [model.hubs, scope]);

  const riskTextColor = (score: number) => {
    if (score >= 82) return 'text-red-700';
    if (score >= 70) return 'text-orange-700';
    if (score >= 40) return 'text-amber-700';
    return 'text-teal-700';
  };

  return (
    <section
      id="subsidiary-jv-geo-heatmap"
      data-testid="subsidiary-jv-geo-heatmap"
      aria-labelledby="subsidiary-jv-geo-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Top Header + Controls */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <Globe2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums">{model.totals.countriesCount} countries</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {model.totals.subsidiaries}{' '}
              {model.totals.subsidiaries === 1 ? 'subsidiary' : 'subsidiaries'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {model.totals.jointVentures}{' '}
              {model.totals.jointVentures === 1 ? 'joint venture' : 'joint ventures'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Weighted Risk{' '}
              <strong className={`font-semibold ${riskTextColor(model.totals.weightedRiskIntensity)}`}>
                {model.totals.weightedRiskIntensity.toFixed(1)}
              </strong>
              /100
            </span>
          </div>

          <h2
            id="subsidiary-jv-geo-heading"
            className="mt-1 font-display text-sm font-semibold text-slate-950"
          >
            Subsidiary &amp; Joint Venture Geospatial Risk Heatmap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Geographical distribution and continuous regulatory risk intensity (0-100) across
            operating subsidiaries and cross-border joint ventures
          </p>
        </div>

        {/* Scope & Unit Type Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Filter operating unit category"
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
          >
            <button
              type="button"
              data-testid="geo-filter-all"
              aria-pressed={unitFilter === 'all'}
              onClick={() => {
                setUnitFilter('all');
                setSelectedHubId(null);
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                unitFilter === 'all'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({model.totals.allUnits})
            </button>
            <button
              type="button"
              data-testid="geo-filter-subsidiary"
              aria-pressed={unitFilter === 'subsidiary'}
              onClick={() => {
                setUnitFilter('subsidiary');
                setSelectedHubId(null);
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                unitFilter === 'subsidiary'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Subsidiaries ({model.totals.subsidiaries})
            </button>
            <button
              type="button"
              data-testid="geo-filter-joint-venture"
              aria-pressed={unitFilter === 'joint-venture'}
              onClick={() => {
                setUnitFilter('joint-venture');
                setSelectedHubId(null);
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                unitFilter === 'joint-venture'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Joint Ventures ({model.totals.jointVentures})
            </button>
          </div>

          <div
            role="group"
            aria-label="Geospatial heatmap scope"
            className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md"
          >
            <button
              type="button"
              data-testid="geo-scope-active"
              aria-pressed={scope === 'active'}
              onClick={() => {
                setScope('active');
                setSelectedHubId(null);
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === 'active'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {corporation.shortName}
            </button>
            <button
              type="button"
              data-testid="geo-scope-global"
              aria-pressed={scope === 'global'}
              onClick={() => {
                setScope('global');
                setSelectedHubId(null);
              }}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scope === 'global'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All {allCorporations.length} Corps
            </button>
          </div>
        </div>
      </div>

      {/* Continuous Regulatory Risk Intensity Scale + Symbology Legend */}
      <div className="px-5 py-2.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium text-slate-700">Regulatory Risk Intensity:</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-teal-800 tabular-nums">0 Low</span>
            <div
              aria-hidden="true"
              className="w-36 sm:w-44 h-2.5 rounded-xs border border-slate-200/80"
              style={{
                background:
                  'linear-gradient(90deg, #0D9488 0%, #D97706 45%, #EA580C 73%, #B91C1C 100%)',
              }}
            />
            <span className="font-mono text-[11px] text-red-800 tabular-nums">100 Critical</span>
          </div>
          {simulatedRisk && scope === 'active' && (
            <span className="font-mono text-[11px] text-indigo-700 tabular-nums">
              · Policy Simulation Synced
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
          {scope === 'active' && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rounded-full border-2 border-indigo-700 bg-white inline-block"
                aria-hidden="true"
              />
              <span>Parent HQ</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 rounded-full bg-slate-800 inline-block"
              aria-hidden="true"
            />
            <span>Subsidiary</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 bg-indigo-700 rotate-45 inline-block"
              aria-hidden="true"
            />
            <span>Joint Venture</span>
          </span>
        </div>
      </div>

      {/* Main 12-Column Split: World Thermal Risk Map (8 cols) + Operating Hub Risk Ledger (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Left: Natural Earth SVG Map with Country Choropleth, Geodesic Links & Radial Thermal Plumes */}
        <div className="xl:col-span-8 relative bg-slate-50/50 border-b xl:border-b-0 xl:border-r border-slate-200 flex flex-col justify-between">
          <div className="w-full px-3 pt-3 pb-2">
            <svg
              role="img"
              aria-label={`Geospatial regulatory risk heatmap of ${
                scope === 'active' ? corporation.name : 'all tracked corporations'
              } subsidiaries and joint ventures`}
              data-testid="subsidiary-jv-world-svg"
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className="w-full h-auto block select-none"
            >
              <defs>
                {PLUME_GRADIENTS.map((grad) => (
                  <radialGradient key={grad.id} id={grad.id} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={grad.coreHex} stopOpacity={0.58} />
                    <stop offset="48%" stopColor={grad.midHex} stopOpacity={0.26} />
                    <stop offset="100%" stopColor={grad.midHex} stopOpacity={0} />
                  </radialGradient>
                ))}
              </defs>

              <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="transparent" />
              <path
                d={GRATICULE_PATH}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={0.5}
                strokeDasharray="2 3"
              />

              {/* Country Choropleth Shading */}
              <g data-testid="sub-jv-country-choropleth">
                {PRECOMPUTED_COUNTRY_PATHS.map((geo) => {
                  const countrySummary = geo.isoNumeric
                    ? model.byIsoNumeric.get(geo.isoNumeric)
                    : undefined;
                  const isCountryHovered =
                    Boolean(geo.isoNumeric) && hoveredCountryIso === geo.isoNumeric;

                  const fill = countrySummary ? countrySummary.choroplethFillHex : '#EFF3F8';
                  const stroke = countrySummary
                    ? isCountryHovered
                      ? '#0F172A'
                      : countrySummary.choroplethStrokeHex
                    : '#CBD5E1';
                  const strokeWidth = countrySummary ? (isCountryHovered ? 1.3 : 0.75) : 0.45;

                  return (
                    <path
                      key={geo.featureKey}
                      d={geo.d}
                      fill={fill}
                      fillOpacity={countrySummary ? 0.62 : 1}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      data-active-country={countrySummary ? geo.isoNumeric : undefined}
                      onMouseEnter={
                        countrySummary ? () => setHoveredCountryIso(geo.isoNumeric) : undefined
                      }
                      onMouseLeave={
                        countrySummary ? () => setHoveredCountryIso(null) : undefined
                      }
                      onClick={
                        countrySummary && countrySummary.hubs[0]
                          ? () =>
                              setSelectedHubId((prev) =>
                                prev === countrySummary.hubs[0].id
                                  ? null
                                  : countrySummary.hubs[0].id
                              )
                          : undefined
                      }
                      className={
                        countrySummary
                          ? 'cursor-pointer transition-colors duration-150'
                          : 'pointer-events-none'
                      }
                    />
                  );
                })}
              </g>

              {/* Geodesic Parent HQ -> Subsidiary / Joint Venture Arcs (Active Corp Scope) */}
              {scope === 'active' && (
                <g data-testid="sub-jv-geodesic-arcs" className="pointer-events-none">
                  {geodesicArcs.map(({ hub, d }) => {
                    const isFocused = selectedHubId === hub.id || hoveredHubId === hub.id;
                    return (
                      <path
                        key={`arc-${hub.id}`}
                        d={d}
                        fill="none"
                        stroke={hub.markerStrokeHex}
                        strokeWidth={isFocused ? 1.75 : 1.05}
                        strokeOpacity={isFocused ? 0.85 : 0.36}
                        strokeDasharray={hub.unitKind === 'joint-venture' ? '4 3' : undefined}
                      />
                    );
                  })}
                </g>
              )}

              {/* Radial Thermal Plumes (Heatmap Layer) */}
              <g data-testid="sub-jv-heat-plumes" className="pointer-events-none">
                {model.hubs.map((hub) => {
                  const projected = MAP_PROJECTION(hub.coordinates);
                  if (!projected) return null;
                  const [cx, cy] = projected;
                  const basePlume = scope === 'global' ? 14 : 18;
                  const scaleFactor = scope === 'global' ? 20 : 28;
                  const plumeRadius =
                    basePlume + Math.round((hub.riskIntensity / 100) * scaleFactor);
                  const isFocused = selectedHubId === hub.id || hoveredHubId === hub.id;

                  return (
                    <circle
                      key={`plume-${hub.id}`}
                      cx={cx}
                      cy={cy}
                      r={isFocused ? plumeRadius + 6 : plumeRadius}
                      fill={`url(#sub-jv-plume-${hub.riskBand})`}
                    />
                  );
                })}
              </g>

              {/* Parent Headquarters Anchor Ring (Active Scope) */}
              {scope === 'active' && parentProjected && (
                <g
                  transform={`translate(${parentProjected[0]}, ${parentProjected[1]})`}
                  data-testid="sub-jv-parent-hq-marker"
                  className="pointer-events-none"
                >
                  <circle r={9.5} fill="#FFFFFF" fillOpacity={0.92} stroke="#4338CA" strokeWidth={2} />
                  <circle r={3.5} fill="#4338CA" />
                </g>
              )}

              {/* Subsidiary (Circle) & Joint Venture (Rotated Diamond) Hub Nodes */}
              <g data-testid="sub-jv-hub-markers">
                {model.hubs.map((hub) => {
                  const projected = MAP_PROJECTION(hub.coordinates);
                  if (!projected) return null;
                  const [cx, cy] = projected;
                  const isSelected = selectedHubId === hub.id;
                  const isHovered = hoveredHubId === hub.id;
                  const nodeRadius =
                    scope === 'global'
                      ? isSelected || isHovered
                        ? 6.2
                        : 4.5
                      : isSelected || isHovered
                        ? 7.5
                        : 5.8;

                  return (
                    <g
                      key={hub.id}
                      transform={`translate(${cx}, ${cy})`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${hub.name} (${hub.unitKindLabel}, ${hub.cityOrRegionLabel}): Regulatory risk ${hub.riskIntensity} out of 100`}
                      data-testid={`geo-hub-marker-${hub.entityId}`}
                      data-unit-kind={hub.unitKind}
                      onMouseEnter={() => setHoveredHubId(hub.id)}
                      onMouseLeave={() => setHoveredHubId(null)}
                      onClick={() =>
                        setSelectedHubId((prev) => (prev === hub.id ? null : hub.id))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedHubId((prev) => (prev === hub.id ? null : hub.id));
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {hub.unitKind === 'joint-venture' ? (
                        <rect
                          x={-nodeRadius}
                          y={-nodeRadius}
                          width={nodeRadius * 2}
                          height={nodeRadius * 2}
                          rx={1.4}
                          transform="rotate(45)"
                          fill={hub.plumeCoreHex}
                          stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={isSelected ? 2.1 : 1.4}
                        />
                      ) : (
                        <circle
                          r={nodeRadius}
                          fill={hub.plumeCoreHex}
                          stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={isSelected ? 2.1 : 1.5}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Interactive Bottom Readout Bar */}
          <div className="px-5 py-3 bg-white border-t border-slate-200 min-h-[60px] flex flex-wrap items-center justify-between gap-3 text-xs">
            {activeHubReadout ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-950">{activeHubReadout.name}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-700">{activeHubReadout.unitKindLabel}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-slate-600">{activeHubReadout.cityOrRegionLabel}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${riskTextColor(
                        activeHubReadout.riskIntensity
                      )}`}
                    >
                      Risk {activeHubReadout.riskIntensity} / 100
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {activeHubReadout.rationale}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onOpenEntityReport && (
                    <button
                      type="button"
                      data-testid="geo-readout-open-report-btn"
                      onClick={() =>
                        onOpenEntityReport(
                          activeHubReadout.corporationId,
                          activeHubReadout.entityId
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 bg-indigo-50/80 hover:bg-indigo-100/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" aria-hidden="true" />
                      <span>Dossier PDF</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onInspectEntityOnMap(
                        activeHubReadout.corporationId,
                        activeHubReadout.entityId
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-950 bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Inspect Map</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : hoveredCountry ? (
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-slate-950">{hoveredCountry.countryName}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {hoveredCountry.subsidiaryCount} Sub · {hoveredCountry.jointVentureCount} JV
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${riskTextColor(
                      hoveredCountry.avgRiskIntensity
                    )}`}
                  >
                    Avg Risk {hoveredCountry.avgRiskIntensity.toFixed(1)} / 100
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {hoveredCountry.rationale}
                </p>
              </div>
            ) : (
              <p className="text-slate-500">
                Click or hover any Subsidiary circle, Joint Venture diamond, or shaded jurisdiction
                to inspect its regulatory risk intensity and export its entity dossier.
              </p>
            )}
          </div>
        </div>

        {/* Right: Subsidiary & Joint Venture Risk Intensity Ledger */}
        <div
          data-testid="geo-hub-ledger"
          className="xl:col-span-4 flex flex-col bg-white max-h-[456px] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 flex items-baseline justify-between gap-2 shrink-0">
            <h3 className="font-display text-xs font-semibold text-slate-900">
              Subsidiaries &amp; Joint Ventures by Risk
            </h3>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {model.hubs.length} {model.hubs.length === 1 ? 'unit' : 'units'}
            </span>
          </div>

          {model.hubs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2">
              <p className="text-xs text-slate-500">
                No operating units match the active filter.
              </p>
              <button
                type="button"
                onClick={() => setUnitFilter('all')}
                className="px-3 py-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-900 bg-indigo-50 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Show All Units
              </button>
            </div>
          ) : (
            <ul className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {model.hubs.map((hub) => {
                const isSelected = selectedHubId === hub.id;
                return (
                  <li
                    key={hub.id}
                    onMouseEnter={() => setHoveredHubId(hub.id)}
                    onMouseLeave={() => setHoveredHubId(null)}
                    className={`px-4 py-3 transition-colors ${
                      isSelected ? 'bg-indigo-50/45' : 'hover:bg-slate-50/90'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        data-testid={`geo-ledger-unit-${hub.entityId}`}
                        onClick={() =>
                          setSelectedHubId((prev) => (prev === hub.id ? null : hub.id))
                        }
                        className="min-w-0 text-left group cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-slate-950 group-hover:text-indigo-700 truncate block">
                          {hub.name}
                        </span>
                      </button>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${riskTextColor(
                          hub.riskIntensity
                        )}`}
                      >
                        {hub.riskIntensity}
                        <span className="text-[10px] font-normal text-slate-400">/100</span>
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                      {scope === 'global' && (
                        <>
                          <span className="font-medium text-slate-700">
                            {hub.corporationShortName}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span className="text-slate-700">{hub.unitKindLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{hub.cityOrRegionLabel}</span>
                      {hub.effectiveOwnershipPct !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {hub.effectiveOwnershipPct}%
                          </span>
                        </>
                      )}
                    </div>

                    {/* Continuous Risk Bar */}
                    <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full rounded-xs transition-transform duration-150 origin-left"
                        style={{
                          width: `${Math.max(8, Math.min(100, hub.riskIntensity))}%`,
                          backgroundColor: hub.plumeCoreHex,
                        }}
                      />
                    </div>

                    {/* Row Quick Actions */}
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-500 truncate">{hub.relationshipLabel}</span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {onOpenEntityReport && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenEntityReport(hub.corporationId, hub.entityId)
                            }
                            className="font-medium text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Dossier PDF
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onInspectEntityOnMap(hub.corporationId, hub.entityId)
                          }
                          className="font-medium text-slate-700 hover:text-slate-950 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Map →
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
