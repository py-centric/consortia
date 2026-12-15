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
  computeTaxNexus,
  TAX_BAND_STYLE,
  TAX_TIER_META,
  type TaxJurisdictionBucket,
  type TaxSubBandKey,
  type TaxTierKey,
} from '../utils/taxNexus';

interface TaxNexusViewProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  onInspectEntityOnMap: (corporationId: string, entityId: string) => void;
}

type TaxScopeMode = 'active' | 'global';

interface CountryProperties {
  name?: string;
}

const MAP_WIDTH = 840;
const MAP_HEIGHT = 410;

const TAX_TIERS: TaxTierKey[] = ['haven-conduit', 'moderate-tax', 'high-tax'];
const INTENSITY_STOPS: TaxSubBandKey[] = [
  'offshore-haven',
  'conduit-hub',
  'moderate-cit',
  'high-cit',
  'peak-cit',
];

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

export function TaxNexusView({
  corporation,
  allCorporations,
  onInspectEntityOnMap,
}: TaxNexusViewProps) {
  const [scope, setScope] = useState<TaxScopeMode>('active');
  const [includeAllEntities, setIncludeAllEntities] = useState<boolean>(false);
  const [spotlightTier, setSpotlightTier] = useState<TaxTierKey | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  useEffect(() => {
    setSelectedKey(null);
    setHoveredKey(null);
    setSpotlightTier(null);
  }, [corporation.id]);

  const targetCorporations = useMemo(
    () => (scope === 'active' ? [corporation] : allCorporations),
    [scope, corporation, allCorporations]
  );

  const summary = useMemo(
    () => computeTaxNexus(targetCorporations, includeAllEntities),
    [targetCorporations, includeAllEntities]
  );

  const visibleBuckets = useMemo(() => {
    if (!spotlightTier) return summary.buckets;
    return summary.buckets.filter((b) => b.tier === spotlightTier);
  }, [summary.buckets, spotlightTier]);

  const selectedBucket: TaxJurisdictionBucket | null = selectedKey
    ? summary.byKey.get(selectedKey) ?? null
    : null;
  const hoveredBucket: TaxJurisdictionBucket | null = hoveredKey
    ? summary.byKey.get(hoveredKey) ?? null
    : null;

  const readoutBucket = hoveredBucket ?? selectedBucket;

  return (
    <section
      data-testid="tax-nexus-view"
      aria-labelledby="tax-nexus-heading"
      className="m3-glass-card overflow-hidden flex flex-col"
    >
      {/* Header Row */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <Globe2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>
              {summary.jurisdictionCount}{' '}
              {summary.jurisdictionCount === 1 ? 'tax jurisdiction' : 'tax jurisdictions'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{summary.totalEntities} mapped corporate units</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-800">{summary.nexusPosture}</span>
          </div>
          <h2
            id="tax-nexus-heading"
            className="mt-1 font-display text-base font-semibold text-slate-950"
          >
            Global Tax Nexus &amp; Jurisdiction Footprint
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Distribution across zero-tax havens, treaty conduit hubs, and high-tax statutory jurisdictions
          </p>
        </div>

        {/* Scope & Entity Coverage Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Tax nexus entity filter"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          >
            <button
              type="button"
              data-testid="tax-units-subsidiaries"
              aria-pressed={!includeAllEntities}
              onClick={() => {
                setIncludeAllEntities(false);
                setSelectedKey(null);
              }}
              className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                !includeAllEntities
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Subsidiaries
            </button>
            <button
              type="button"
              data-testid="tax-units-all"
              aria-pressed={includeAllEntities}
              onClick={() => {
                setIncludeAllEntities(true);
                setSelectedKey(null);
              }}
              className={`px-2.5 py-1 rounded-full font-medium transition-all ${
                includeAllEntities
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Entities
            </button>
          </div>

          <div
            role="group"
            aria-label="Tax nexus corporation scope"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          >
            <button
              type="button"
              data-testid="tax-scope-active"
              aria-pressed={scope === 'active'}
              onClick={() => {
                setScope('active');
                setSelectedKey(null);
              }}
              className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                scope === 'active'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {corporation.shortName}
            </button>
            <button
              type="button"
              data-testid="tax-scope-global"
              aria-pressed={scope === 'global'}
              onClick={() => {
                setScope('global');
                setSelectedKey(null);
              }}
              className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                scope === 'global'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All {allCorporations.length} Corps
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Tax Exposure KPI Strip */}
      <dl className="px-6 py-4 grid grid-cols-2 lg:grid-cols-4 gap-4 border-b border-slate-200/70 bg-white/35">
        <div>
          <dt className="text-xs text-slate-500">Weighted Statutory CIT</dt>
          <dd
            data-testid="tax-weighted-rate"
            className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
          >
            {summary.weightedAvgStatutoryRatePct.toFixed(1)}%
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Entity-weighted headline tax rate
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Havens &amp; Conduits</dt>
          <dd
            data-testid="tax-haven-count"
            className="mt-1 font-mono text-xl font-semibold text-amber-700 tabular-nums"
          >
            {summary.havenConduitCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({summary.havenConduitSharePct}%)
            </span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            0% havens &amp; treaty hubs
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">High-Tax Jurisdictions</dt>
          <dd
            data-testid="tax-high-count"
            className="mt-1 font-mono text-xl font-semibold text-teal-800 tabular-nums"
          >
            {summary.highTaxCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({summary.highTaxSharePct}%)
            </span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            25.6%+ statutory CIT domiciles
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Pillar Two (&lt;15% CIT)</dt>
          <dd
            data-testid="tax-pillar-two"
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              summary.pillarTwoFlaggedCount > 0 ? 'text-rose-700' : 'text-slate-950'
            }`}
          >
            {summary.pillarTwoFlaggedCount}{' '}
            <span className="text-sm font-normal text-slate-500">
              {summary.pillarTwoFlaggedCount === 1 ? 'unit' : 'units'}
            </span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            15% global minimum top-up scope
          </div>
        </div>
      </dl>

      {/* Tier Spotlight Filter + Diverging 5-Stop Tax Intensity Scale */}
      <div className="px-6 py-2.5 bg-white/45 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter map by tax tier"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5"
        >
          {TAX_TIERS.map((tierKey) => {
            const meta = TAX_TIER_META[tierKey];
            const totals = summary.tierTotals[tierKey];
            const isActive = spotlightTier === tierKey;
            return (
              <button
                key={tierKey}
                type="button"
                data-testid={`tax-tier-${tierKey}`}
                aria-pressed={isActive}
                onClick={() =>
                  setSpotlightTier((prev) => (prev === tierKey ? null : tierKey))
                }
                className={`inline-flex items-center gap-1.5 text-xs py-0.5 transition-opacity ${
                  spotlightTier && !isActive ? 'opacity-45 hover:opacity-80' : 'opacity-100'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block"
                  style={{ backgroundColor: meta.colorHex }}
                  aria-hidden="true"
                />
                <span className={isActive ? 'font-semibold text-slate-950' : 'text-slate-700'}>
                  {meta.label}
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {totals.entities} ({totals.jurisdictions}j)
                </span>
              </button>
            );
          })}

          {spotlightTier && (
            <button
              type="button"
              onClick={() => setSpotlightTier(null)}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 underline underline-offset-2"
            >
              Show all
            </button>
          )}
        </div>

        {/* Continuous Diverging Intensity Scale */}
        <div
          data-testid="tax-intensity-scale"
          className="flex items-center gap-2 text-[11px] text-slate-600"
        >
          <span className="font-mono text-rose-700 font-medium">Haven 0%</span>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            {INTENSITY_STOPS.map((bandKey, idx) => (
              <span
                key={bandKey}
                title={TAX_BAND_STYLE[bandKey].label}
                className={`w-4 h-2.5 ${
                  idx === 0
                    ? 'rounded-l-xs'
                    : idx === INTENSITY_STOPS.length - 1
                      ? 'rounded-r-xs'
                      : ''
                }`}
                style={{ backgroundColor: TAX_BAND_STYLE[bandKey].haloHex }}
              />
            ))}
          </span>
          <span className="font-mono text-blue-900 font-medium">High-Tax 30%+</span>
        </div>
      </div>

      {/* Main 12-Col Split: World Map Overlay (8 cols) + Jurisdiction Intensity Ranking / Detail (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        <div className="xl:col-span-8 relative bg-slate-50/45 border-b xl:border-b-0 xl:border-r border-slate-200/70 flex flex-col justify-between">
          <div className="w-full px-3 pt-3 pb-2">
            <svg
              role="img"
              aria-label={`World map overlay of ${scope === 'active' ? corporation.name : 'all tracked corporations'} corporate tax havens vs high-tax jurisdictions`}
              data-testid="tax-nexus-world-svg"
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className="w-full h-auto block select-none"
            >
              <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="transparent" />
              <path
                d={GRATICULE_PATH}
                fill="none"
                stroke="#CBD5E1"
                strokeOpacity={0.55}
                strokeWidth={0.5}
                strokeDasharray="2 3"
              />

              {/* Country Polygons Colored by Tax Intensity */}
              <g data-testid="tax-country-polygons">
                {PRECOMPUTED_COUNTRY_PATHS.map((geo) => {
                  const bucket = geo.isoNumeric
                    ? summary.byIsoNumeric.get(geo.isoNumeric)
                    : undefined;
                  const isDimmed =
                    Boolean(spotlightTier) &&
                    (!bucket || bucket.tier !== spotlightTier);
                  const isSelected = Boolean(bucket) && selectedKey === bucket?.key;
                  const isHovered = Boolean(bucket) && hoveredKey === bucket?.key;

                  const fill = bucket
                    ? isDimmed
                      ? '#E2E8F0'
                      : bucket.fillHex
                    : '#EFF3F8';
                  const stroke =
                    bucket && !isDimmed
                      ? isSelected || isHovered
                        ? '#0F172A'
                        : bucket.strokeHex
                      : '#CBD5E1';
                  const strokeWidth =
                    bucket && !isDimmed
                      ? isSelected
                        ? 1.7
                        : isHovered
                          ? 1.3
                          : 0.85
                      : 0.5;

                  return (
                    <path
                      key={geo.featureKey}
                      d={geo.d}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      data-tax-country={bucket ? bucket.key : undefined}
                      onMouseEnter={bucket ? () => setHoveredKey(bucket.key) : undefined}
                      onMouseLeave={bucket ? () => setHoveredKey(null) : undefined}
                      onClick={
                        bucket
                          ? () =>
                              setSelectedKey((prev) =>
                                prev === bucket.key ? null : bucket.key
                              )
                          : undefined
                      }
                      className={
                        bucket
                          ? 'cursor-pointer transition-colors duration-150'
                          : 'pointer-events-none'
                      }
                    />
                  );
                })}
              </g>

              {/* Proportional Nexus Markers (including Offshore Micro-Havens & State Conduit Hubs) */}
              <g data-testid="tax-centroid-markers">
                {visibleBuckets.map((bucket) => {
                  const projected = MAP_PROJECTION(bucket.coordinates);
                  if (!projected) return null;
                  const [cx, cy] = projected;
                  const haloRadius = 9 + Math.min(14, bucket.entityCount * 1.8);
                  const coreRadius = 7.5 + Math.min(4, bucket.entityCount * 0.4);
                  const isSelected = selectedKey === bucket.key;
                  const isHovered = hoveredKey === bucket.key;

                  return (
                    <g
                      key={bucket.key}
                      transform={`translate(${cx}, ${cy})`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${bucket.jurisdictionName}: ${bucket.statutoryRatePct}% statutory CIT, ${bucket.entityCount} units`}
                      data-testid={`tax-marker-${bucket.key}`}
                      onMouseEnter={() => setHoveredKey(bucket.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      onClick={() =>
                        setSelectedKey((prev) =>
                          prev === bucket.key ? null : bucket.key
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedKey((prev) =>
                            prev === bucket.key ? null : bucket.key
                          );
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <circle
                        r={haloRadius}
                        fill={bucket.haloHex}
                        fillOpacity={isSelected || isHovered ? 0.36 : 0.22}
                      />
                      <circle
                        r={coreRadius}
                        fill={bucket.strokeHex}
                        stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={isSelected ? 2.2 : 1.5}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#FFFFFF"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="IBM Plex Mono, monospace"
                        className="pointer-events-none"
                      >
                        {bucket.entityCount}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>

          {/* Bottom Interactive Readout Footer */}
          <div className="px-6 py-3 bg-white/75 border-t border-slate-200/70 min-h-[56px] flex flex-wrap items-center justify-between gap-2 text-xs">
            {readoutBucket ? (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-950">
                      {readoutBucket.jurisdictionName}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span
                      className="font-mono font-semibold tabular-nums"
                      style={{ color: readoutBucket.strokeHex }}
                    >
                      {readoutBucket.statutoryRatePct.toFixed(1)}% CIT
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700 tabular-nums">
                      {readoutBucket.entityCount}{' '}
                      {readoutBucket.entityCount === 1 ? 'unit' : 'units'} ({readoutBucket.sharePct}%)
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                    {readoutBucket.regimeNote}
                  </p>
                </div>
                {selectedBucket && (
                  <button
                    type="button"
                    onClick={() => setSelectedKey(null)}
                    className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0"
                  >
                    Clear selection
                  </button>
                )}
              </>
            ) : (
              <p className="text-slate-500">
                Hover or click any highlighted jurisdiction or marker on the map to inspect statutory CIT rates, conduit status, and mapped subsidiaries.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Jurisdiction Ranking OR Selected Jurisdiction Subsidiary List */}
        <div className="xl:col-span-4 flex flex-col bg-white/55 max-h-[455px] overflow-hidden">
          {selectedBucket ? (
            <div data-testid="tax-jurisdiction-detail" className="flex flex-col h-full">
              <div className="px-4 py-3 border-b border-slate-200/70 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedKey(null)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>All Jurisdictions</span>
                </button>
                <span
                  className="font-mono text-xs font-semibold tabular-nums"
                  style={{ color: selectedBucket.strokeHex }}
                >
                  {selectedBucket.statutoryRatePct.toFixed(1)}% CIT · {selectedBucket.tierLabel}
                </span>
              </div>

              <div className="px-4 py-3 border-b border-slate-200/60 shrink-0">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-slate-950">
                    {selectedBucket.jurisdictionName}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {selectedBucket.entityCount} ({selectedBucket.sharePct}%)
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {selectedBucket.regimeNote}
                </p>
              </div>

              <ul className="flex-1 overflow-y-auto divide-y divide-slate-200/60">
                {selectedBucket.entities.map((ref) => (
                  <li key={`${ref.corporationId}-${ref.entity.id}`}>
                    <button
                      type="button"
                      onClick={() => onInspectEntityOnMap(ref.corporationId, ref.entity.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-white/75 transition-colors flex items-center justify-between gap-2 group"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-950 group-hover:text-indigo-700 truncate">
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
                        className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-700 shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div data-testid="tax-jurisdiction-ranking" className="flex flex-col h-full">
              <div className="px-4 py-3 border-b border-slate-200/70 flex items-baseline justify-between gap-2 shrink-0">
                <h3 className="font-display text-xs font-semibold text-slate-900">
                  Tax Jurisdictions by Footprint
                </h3>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {visibleBuckets.length} shown
                </span>
              </div>

              {visibleBuckets.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500 text-center">
                  No corporate units sit in this tax tier for the selected scope.
                </div>
              ) : (
                <ul className="flex-1 overflow-y-auto divide-y divide-slate-200/60">
                  {visibleBuckets.map((bucket) => (
                    <li key={bucket.key}>
                      <button
                        type="button"
                        data-testid={`tax-row-${bucket.key}`}
                        onMouseEnter={() => setHoveredKey(bucket.key)}
                        onMouseLeave={() => setHoveredKey(null)}
                        onClick={() => setSelectedKey(bucket.key)}
                        className="w-full text-left px-4 py-3 hover:bg-white/80 transition-colors"
                      >
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="min-w-0 truncate">
                            <span className="font-semibold text-slate-900">
                              {bucket.jurisdictionName}
                            </span>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                            <span
                              className="font-mono text-[11px] font-semibold tabular-nums"
                              style={{ color: bucket.strokeHex }}
                            >
                              {bucket.statutoryRatePct.toFixed(1)}%
                            </span>
                          </div>
                          <span className="font-mono text-slate-700 font-medium tabular-nums shrink-0">
                            {bucket.entityCount}{' '}
                            <span className="text-slate-400 font-normal">
                              ({bucket.sharePct}%)
                            </span>
                          </span>
                        </div>

                        <div className="mt-1.5 h-1.5 w-full bg-slate-200/70 rounded-xs overflow-hidden">
                          <div
                            className="h-full rounded-xs transition-all duration-200"
                            style={{
                              width: `${Math.max(10, bucket.intensityScore)}%`,
                              backgroundColor: bucket.haloHex,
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
