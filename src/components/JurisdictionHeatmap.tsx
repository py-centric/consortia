import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { ArrowUpRight, ChevronLeft, Globe2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlasRaw from 'world-atlas/countries-110m.json';
import type { Corporation } from '../types/corporate';
import { ENTITY_VISUALS } from '../utils/entityStyles';
import {
  buildJurisdictionHeatmap,
  RISK_HEAT_RAMP,
  type CountryRiskEntry,
  type RiskLevelKey,
} from '../utils/geospatialHeatmap';

interface JurisdictionHeatmapProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  onInspectEntityOnMap: (corporationId: string, entityId: string) => void;
}

type HeatmapScope = 'active' | 'global';

interface CountryProperties {
  name?: string;
}

const MAP_WIDTH = 840;
const MAP_HEIGHT = 410;

const RISK_TIERS: RiskLevelKey[] = ['risk-low', 'risk-moderate', 'risk-elevated'];

// Build static Natural Earth world polygons once at module scope (excluding Antarctica '010')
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

export function JurisdictionHeatmap({
  corporation,
  allCorporations,
  onInspectEntityOnMap,
}: JurisdictionHeatmapProps) {
  const [scope, setScope] = useState<HeatmapScope>('active');
  const [spotlightRisk, setSpotlightRisk] = useState<RiskLevelKey | null>(null);
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  useEffect(() => {
    setSelectedIso(null);
    setHoveredIso(null);
    setSpotlightRisk(null);
  }, [corporation.id]);

  const targetCorporations = useMemo(
    () => (scope === 'active' ? [corporation] : allCorporations),
    [scope, corporation, allCorporations]
  );

  const heatmap = useMemo(
    () => buildJurisdictionHeatmap(targetCorporations),
    [targetCorporations]
  );

  const visibleCountries = useMemo(() => {
    if (!spotlightRisk) return heatmap.countries;
    return heatmap.countries.filter((c) => c.dominantRisk === spotlightRisk);
  }, [heatmap.countries, spotlightRisk]);

  const selectedCountry: CountryRiskEntry | null = selectedIso
    ? heatmap.byIsoNumeric.get(selectedIso) ?? null
    : null;

  const hoveredCountry: CountryRiskEntry | null = hoveredIso
    ? heatmap.byIsoNumeric.get(hoveredIso) ?? null
    : null;

  const readoutCountry = hoveredCountry ?? selectedCountry;

  return (
    <section
      data-testid="jurisdiction-heatmap"
      aria-labelledby="jurisdiction-heatmap-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header + Scope Toggle */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Globe2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span className="font-mono tabular-nums">
              {heatmap.countries.length}{' '}
              {heatmap.countries.length === 1 ? 'country' : 'countries'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{heatmap.totalEntities} mapped entities</span>
          </div>
          <h2
            id="jurisdiction-heatmap-heading"
            className="mt-1 font-display text-sm font-semibold text-slate-950"
          >
            Geospatial Jurisdictional Risk Heatmap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Country entity concentration shaded by regulatory risk tier - deeper intensity marks
            higher concentration
          </p>
        </div>

        <div
          role="group"
          aria-label="Geospatial heatmap scope"
          className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md shrink-0"
        >
          <button
            type="button"
            data-testid="heatmap-scope-active"
            aria-pressed={scope === 'active'}
            onClick={() => {
              setScope('active');
              setSelectedIso(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
              scope === 'active'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {corporation.shortName}
          </button>
          <button
            type="button"
            data-testid="heatmap-scope-global"
            aria-pressed={scope === 'global'}
            onClick={() => {
              setScope('global');
              setSelectedIso(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
              scope === 'global'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All {allCorporations.length} Corporations
          </button>
        </div>
      </div>

      {/* Risk Tier Interactive Filter & Heat Intensity Ramp */}
      <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Spotlight jurisdictional risk tier on map"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5"
        >
          {RISK_TIERS.map((tierKey) => {
            const ramp = RISK_HEAT_RAMP[tierKey];
            const totals = heatmap.riskTotals[tierKey];
            const isActive = spotlightRisk === tierKey;
            return (
              <button
                key={tierKey}
                type="button"
                data-testid={`heatmap-tier-${tierKey}`}
                aria-pressed={isActive}
                onClick={() =>
                  setSpotlightRisk((prev) => (prev === tierKey ? null : tierKey))
                }
                className={`inline-flex items-center gap-2 text-xs py-0.5 transition-opacity ${
                  spotlightRisk && !isActive ? 'opacity-45 hover:opacity-80' : 'opacity-100'
                }`}
              >
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  <span
                    className="w-2 h-2.5 rounded-l-xs"
                    style={{ backgroundColor: ramp.shades[0] }}
                  />
                  <span
                    className="w-2 h-2.5"
                    style={{ backgroundColor: ramp.shades[2] }}
                  />
                  <span
                    className="w-2 h-2.5 rounded-r-xs"
                    style={{ backgroundColor: ramp.shades[3] }}
                  />
                </span>
                <span className={isActive ? 'font-semibold text-slate-950' : 'text-slate-700'}>
                  {ramp.label}
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {totals.entities} ({totals.countries}c)
                </span>
              </button>
            );
          })}

          {spotlightRisk && (
            <button
              type="button"
              onClick={() => setSpotlightRisk(null)}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2"
            >
              Show all tiers
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span>Concentration:</span>
          <span className="font-mono text-slate-600">Low</span>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            <span className="w-3 h-2 rounded-l-xs bg-slate-200" />
            <span className="w-3 h-2 bg-slate-400" />
            <span className="w-3 h-2 rounded-r-xs bg-slate-700" />
          </span>
          <span className="font-mono text-slate-600">High</span>
        </div>
      </div>

      {/* Main 12-Column Split: World Choropleth Heatmap (8 cols) + Country Breakdown / Dossier (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Vector Natural Earth World Heatmap */}
        <div className="xl:col-span-8 relative bg-slate-50/60 border-b xl:border-b-0 xl:border-r border-slate-200 flex flex-col justify-between">
          <div className="w-full px-3 pt-3 pb-2">
            <svg
              role="img"
              aria-label={`World geospatial heatmap of ${scope === 'active' ? corporation.name : 'all tracked corporations'} entity concentration by jurisdictional risk`}
              data-testid="geospatial-world-svg"
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className="w-full h-auto block select-none"
            >
              {/* Ocean background & subtle graticule */}
              <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="transparent" />
              <path
                d={GRATICULE_PATH}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth={0.5}
                strokeDasharray="2 3"
              />

              {/* Country Polygons */}
              <g data-testid="heatmap-country-polygons">
                {PRECOMPUTED_COUNTRY_PATHS.map((geo) => {
                  const entry = geo.isoNumeric
                    ? heatmap.byIsoNumeric.get(geo.isoNumeric)
                    : undefined;
                  const isDimmed =
                    Boolean(spotlightRisk) &&
                    (!entry || entry.dominantRisk !== spotlightRisk);
                  const isSelected = Boolean(geo.isoNumeric) && selectedIso === geo.isoNumeric;
                  const isHovered = Boolean(geo.isoNumeric) && hoveredIso === geo.isoNumeric;

                  const fill = entry
                    ? isDimmed
                      ? '#E2E8F0'
                      : entry.fillHex
                    : '#EFF3F8';
                  const stroke =
                    entry && !isDimmed
                      ? isSelected || isHovered
                        ? '#0F172A'
                        : entry.strokeHex
                      : '#CBD5E1';
                  const strokeWidth =
                    entry && !isDimmed
                      ? isSelected
                        ? 1.6
                        : isHovered
                          ? 1.25
                          : 0.8
                      : 0.5;

                  return (
                    <path
                      key={geo.featureKey}
                      d={geo.d}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      data-active-country={entry ? geo.isoNumeric : undefined}
                      onMouseEnter={entry ? () => setHoveredIso(geo.isoNumeric) : undefined}
                      onMouseLeave={entry ? () => setHoveredIso(null) : undefined}
                      onClick={
                        entry
                          ? () =>
                              setSelectedIso((prev) =>
                                prev === geo.isoNumeric ? null : geo.isoNumeric
                              )
                          : undefined
                      }
                      className={
                        entry
                          ? 'cursor-pointer transition-colors duration-150'
                          : 'pointer-events-none'
                      }
                    />
                  );
                })}
              </g>

              {/* Proportional Geospatial Heat Halos & Centroid Concentration Markers */}
              <g data-testid="heatmap-centroid-markers">
                {visibleCountries.map((country) => {
                  const projected = MAP_PROJECTION(country.coordinates);
                  if (!projected) return null;
                  const [cx, cy] = projected;
                  const haloRadius = 11 + Math.round(country.intensity * 18);
                  const coreRadius = 8 + Math.round(country.intensity * 4);
                  const isSelected = selectedIso === country.isoNumeric;
                  const isHovered = hoveredIso === country.isoNumeric;

                  return (
                    <g
                      key={country.isoNumeric}
                      transform={`translate(${cx}, ${cy})`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${country.countryName}: ${country.entityCount} entities, ${country.riskLabel}`}
                      data-testid={`heatmap-marker-${country.isoAlpha2}`}
                      onMouseEnter={() => setHoveredIso(country.isoNumeric)}
                      onMouseLeave={() => setHoveredIso(null)}
                      onClick={() =>
                        setSelectedIso((prev) =>
                          prev === country.isoNumeric ? null : country.isoNumeric
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedIso((prev) =>
                            prev === country.isoNumeric ? null : country.isoNumeric
                          );
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {/* Outer heat halo */}
                      <circle
                        r={haloRadius}
                        fill={country.haloHex}
                        fillOpacity={isSelected || isHovered ? 0.34 : 0.2}
                      />
                      {/* Inner concentration node */}
                      <circle
                        r={coreRadius}
                        fill={country.strokeHex}
                        stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2.2 : 1.5}
                      />
                      {/* Numeric entity count */}
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#FFFFFF"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="IBM Plex Mono, monospace"
                        className="pointer-events-none"
                      >
                        {country.entityCount}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Bottom Interactive Readout Footer */}
          <div className="px-5 py-3 bg-white border-t border-slate-200 min-h-[54px] flex flex-wrap items-center justify-between gap-2 text-xs">
            {readoutCountry ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-950">
                      {readoutCountry.countryName}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span
                      className="font-medium"
                      style={{ color: readoutCountry.strokeHex }}
                    >
                      {readoutCountry.riskLabel}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700 tabular-nums">
                      {readoutCountry.entityCount}{' '}
                      {readoutCountry.entityCount === 1 ? 'entity' : 'entities'} (
                      {readoutCountry.sharePct}%)
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {readoutCountry.rationale}
                  </p>
                </div>
                {selectedCountry && (
                  <button
                    type="button"
                    onClick={() => setSelectedIso(null)}
                    className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                  >
                    Clear selection
                  </button>
                )}
              </>
            ) : (
              <p className="text-slate-500">
                Hover or click any highlighted country or heat marker to inspect its regulatory risk
                profile and mapped entities.
              </p>
            )}
          </div>
        </div>

        {/* Right Side: Country Concentration Ranking OR Selected Country Entity Drill-Down */}
        <div className="xl:col-span-4 flex flex-col bg-white max-h-[430px] overflow-hidden">
          {selectedCountry ? (
            <div data-testid="heatmap-country-detail" className="flex flex-col h-full">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedIso(null)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All Countries</span>
                </button>
                <span
                  className="text-xs font-semibold"
                  style={{ color: selectedCountry.strokeHex }}
                >
                  {selectedCountry.riskLabel}
                </span>
              </div>

              <div className="px-4 py-3 border-b border-slate-100 shrink-0">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-950">
                    {selectedCountry.countryName}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {selectedCountry.entityCount} ({selectedCountry.sharePct}%)
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  {selectedCountry.rationale}
                </p>
              </div>

              <ul className="flex-1 overflow-y-auto divide-y divide-slate-100">
                {selectedCountry.entities.map((ref) => (
                  <li key={`${ref.corporationId}-${ref.entity.id}`}>
                    <button
                      type="button"
                      onClick={() => onInspectEntityOnMap(ref.corporationId, ref.entity.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-2 group"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-950 group-hover:text-blue-700 truncate">
                          {ref.entity.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {scope === 'global' && (
                            <>
                              <span className="font-medium text-slate-700">
                                {ref.corporationShortName}
                              </span>
                              <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
                            </>
                          )}
                          <span>{ENTITY_VISUALS[ref.entity.type].shortLabel}</span>
                          <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
                          <span>{ref.entity.jurisdiction}</span>
                        </div>
                      </div>
                      <ArrowUpRight
                        className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div data-testid="heatmap-country-ranking" className="flex flex-col h-full">
              <div className="px-4 py-3 border-b border-slate-200 flex items-baseline justify-between gap-2 shrink-0">
                <h3 className="font-display text-xs font-semibold text-slate-900">
                  Concentration by Country
                </h3>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {visibleCountries.length} shown
                </span>
              </div>

              {visibleCountries.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500 text-center">
                  No mapped countries fall under this jurisdictional risk tier.
                </div>
              ) : (
                <ul className="flex-1 overflow-y-auto divide-y divide-slate-100">
                  {visibleCountries.map((country) => (
                    <li key={country.isoNumeric}>
                      <button
                        type="button"
                        data-testid={`heatmap-country-row-${country.isoAlpha2}`}
                        onMouseEnter={() => setHoveredIso(country.isoNumeric)}
                        onMouseLeave={() => setHoveredIso(null)}
                        onClick={() => setSelectedIso(country.isoNumeric)}
                        className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="min-w-0 truncate">
                            <span className="font-medium text-slate-900">
                              {country.countryName}
                            </span>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                            <span
                              className="text-[11px] font-medium"
                              style={{ color: country.strokeHex }}
                            >
                              {RISK_HEAT_RAMP[country.dominantRisk].shortLabel}
                            </span>
                          </div>
                          <span className="font-mono text-slate-700 font-medium tabular-nums shrink-0">
                            {country.entityCount}{' '}
                            <span className="text-slate-400 font-normal">
                              ({country.sharePct}%)
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                          <div
                            className="h-full rounded-xs transition-all duration-200"
                            style={{
                              width: `${Math.max(8, Math.round(country.intensity * 100))}%`,
                              backgroundColor: country.strokeHex,
                            }}
                          />
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
