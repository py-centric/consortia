import { ArrowUpRight, ChevronLeft, ChevronRight, Layers, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CorporationProducts, ProductDivision, ProductOffering } from '../data/products';
import type { Corporation } from '../types/corporate';
import { groupDivisionsIntoMacroTree } from '../utils/productPortfolioMetrics';
import { EntityOfferingsTree } from './EntityOfferingsTree';

interface ProductsDrilldownProps {
  corporation: Corporation;
  catalog?: CorporationProducts;
  focusedSubsidiaryId: string | null;
  onClearSubsidiaryFilter: () => void;
  onInspectEntityOnMap: (entityId: string) => void;
}

interface FlattenedOffering {
  offering: ProductOffering;
  division: ProductDivision;
}

export function ProductsDrilldown({
  corporation,
  catalog,
  focusedSubsidiaryId,
  onClearSubsidiaryFilter,
  onInspectEntityOnMap,
}: ProductsDrilldownProps) {
  const [viewMode, setViewMode] = useState<'all' | 'categories' | 'divisions'>('all');
  const [selectedDivisionId, setSelectedDivisionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Reset drill-down when switching corporations
  useEffect(() => {
    setSelectedDivisionId(null);
    setSearchQuery('');
    setViewMode('all');
  }, [corporation.id]);

  const allDivisions = useMemo(() => catalog?.divisions ?? [], [catalog]);

  const focusedEntity = useMemo(
    () =>
      focusedSubsidiaryId
        ? corporation.entities.find((e) => e.id === focusedSubsidiaryId) ?? null
        : null,
    [corporation.entities, focusedSubsidiaryId]
  );

  // Filter divisions when a subsidiary slice is selected from the Sunburst
  const visibleDivisions = useMemo(() => {
    if (!focusedSubsidiaryId || focusedSubsidiaryId === corporation.rootEntityId) {
      return allDivisions;
    }

    // Direct match on subsidiaryEntityId
    const direct = allDivisions.filter((d) => d.subsidiaryEntityId === focusedSubsidiaryId);
    if (direct.length > 0) return direct;

    // Also include child subsidiaries under the focused entity (e.g., Google LLC -> YouTube / DeepMind)
    const childIds = new Set(
      corporation.edges
        .filter((e) => e.source === focusedSubsidiaryId && (e.kind === 'owns' || e.kind === 'joint-venture'))
        .map((e) => e.target)
    );
    const nested = allDivisions.filter((d) => childIds.has(d.subsidiaryEntityId));
    return nested.length > 0 ? nested : allDivisions;
  }, [allDivisions, focusedSubsidiaryId, corporation.rootEntityId, corporation.edges]);

  // If sunburst filter narrows down to a single division, open it directly for effortless drill-down
  const activeDivision: ProductDivision | null = useMemo(() => {
    if (selectedDivisionId) {
      return allDivisions.find((d) => d.id === selectedDivisionId) ?? null;
    }
    if (
      focusedSubsidiaryId &&
      focusedSubsidiaryId !== corporation.rootEntityId &&
      visibleDivisions.length === 1
    ) {
      return visibleDivisions[0];
    }
    return null;
  }, [selectedDivisionId, allDivisions, focusedSubsidiaryId, corporation.rootEntityId, visibleDivisions]);

  const flattenedOfferings: FlattenedOffering[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: FlattenedOffering[] = [];
    for (const division of visibleDivisions) {
      for (const offering of division.offerings) {
        if (q.length > 0) {
          const hay = `${offering.name} ${offering.category} ${offering.summary} ${division.divisionName} ${division.subsidiaryName}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({ offering, division });
      }
    }
    return list;
  }, [visibleDivisions, searchQuery]);

  const totalOfferings = useMemo(
    () => allDivisions.reduce((sum, d) => sum + d.offerings.length, 0),
    [allDivisions]
  );

  const macroCategoryTree = useMemo(
    () =>
      groupDivisionsIntoMacroTree(
        corporation,
        catalog,
        visibleDivisions,
        focusedEntity && focusedEntity.id !== corporation.rootEntityId
          ? `${focusedEntity.name} Portfolio`
          : `${corporation.shortName} Consolidated Portfolio`
      ),
    [corporation, catalog, visibleDivisions, focusedEntity]
  );

  return (
    <section
      id="products-drilldown-section"
      data-testid="products-drilldown"
      className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>{allDivisions.length} operating divisions</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{totalOfferings} tracked offerings</span>
          </div>
          <h2 className="mt-1 font-display text-sm font-semibold text-slate-950">
            Products, Services &amp; Flagship Offerings
          </h2>
          {catalog?.headline && (
            <p className="text-xs text-slate-500 mt-0.5">{catalog.headline}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {focusedEntity && focusedEntity.id !== corporation.rootEntityId && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-600">
                Filtered: <strong className="font-medium text-slate-900">{focusedEntity.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDivisionId(null);
                  onClearSubsidiaryFilter();
                }}
                className="text-blue-700 hover:text-blue-800 font-medium underline underline-offset-2 whitespace-nowrap"
              >
                Show all
              </button>
            </div>
          )}

          {allDivisions.length > 0 && (
            <div
              role="group"
              aria-label="Products display mode"
              className="m3-glass-pill-group p-0.5 inline-flex items-center gap-0.5 text-xs"
            >
              <button
                type="button"
                data-testid="products-mode-all"
                aria-pressed={viewMode === 'all' && !activeDivision}
                onClick={() => {
                  setSelectedDivisionId(null);
                  setViewMode('all');
                }}
                className={`px-2.5 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                  viewMode === 'all' && !activeDivision
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                All Offerings
              </button>
              <button
                type="button"
                data-testid="products-mode-categories"
                aria-pressed={viewMode === 'categories' && !activeDivision}
                onClick={() => {
                  setSelectedDivisionId(null);
                  setViewMode('categories');
                }}
                className={`px-2.5 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                  viewMode === 'categories' && !activeDivision
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Category Tree
              </button>
              <button
                type="button"
                data-testid="products-mode-divisions"
                aria-pressed={viewMode === 'divisions' || Boolean(activeDivision)}
                onClick={() => {
                  setSelectedDivisionId(null);
                  setViewMode('divisions');
                }}
                className={`px-2.5 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                  viewMode === 'divisions' || Boolean(activeDivision)
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                By Division
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Empty Fallback */}
      {allDivisions.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-500">
          No product or offering catalog recorded for {corporation.shortName}.
        </div>
      ) : activeDivision ? (
        /* Level 2: Drilled Division Offerings */
        <div className="mt-4 flex-1 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedDivisionId(null);
                  if (focusedSubsidiaryId) onClearSubsidiaryFilter();
                }}
                className="inline-flex items-center gap-1 font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>All Divisions</span>
              </button>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 truncate">
                {activeDivision.divisionName}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onInspectEntityOnMap(activeDivision.subsidiaryEntityId)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              <span>Inspect {activeDivision.subsidiaryName}</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="py-3 border-b border-slate-100 flex flex-wrap items-baseline justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs text-slate-500">
                {activeDivision.subsidiaryName}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                {activeDivision.summary}
              </p>
            </div>
            {activeDivision.segmentRevenue && (
              <div className="text-right shrink-0">
                <div className="text-[11px] text-slate-500">Segment Scale</div>
                <div className="font-mono text-sm font-semibold text-slate-950 tabular-nums">
                  {activeDivision.segmentRevenue}
                </div>
              </div>
            )}
          </div>

          <ul
            data-testid="division-offerings-list"
            className="divide-y divide-slate-100 flex-1"
          >
            {activeDivision.offerings.map((offering) => (
              <li key={offering.id} className="py-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-950">
                      {offering.name}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      <span>{offering.category}</span>
                      {offering.launched && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Est. {offering.launched}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-medium text-sky-800 tabular-nums shrink-0">
                    {offering.scaleMetric}
                  </div>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  {offering.summary}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : viewMode === 'all' ? (
        /* Default View: All Products & Services Immediately Visible */
        <div className="mt-3 flex-1 flex flex-col">
          <div className="relative mb-3">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="products-filter-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Filter ${corporation.shortName} products & services (e.g., ${
                allDivisions[0]?.offerings[0]?.name.split(' ')[0] ?? 'flagship'
              })...`}
              aria-label={`Filter ${corporation.shortName} products and services`}
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear product filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-sm text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {flattenedOfferings.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-500">
              No products or services match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <ul
              data-testid="all-offerings-list"
              className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto pr-1 flex-1"
            >
              {flattenedOfferings.map(({ offering, division }) => (
                <li key={offering.id} className="py-3 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-950">
                        {offering.name}
                      </h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                        <span>{offering.category}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onInspectEntityOnMap(division.subsidiaryEntityId)}
                          className="text-indigo-700 hover:text-indigo-900 font-medium hover:underline inline-flex items-center gap-0.5"
                        >
                          <span>{division.subsidiaryName}</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                        {offering.launched && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Est. {offering.launched}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="font-mono text-xs font-semibold text-indigo-800 tabular-nums shrink-0">
                      {offering.scaleMetric}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {offering.summary}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : viewMode === 'categories' ? (
        /* Multi-Level Category Tree: Software / Hardware / Services -> Divisions -> Offerings */
        <div className="mt-3 flex-1 flex flex-col">
          <div className="max-h-[450px] overflow-y-auto pr-0.5">
            <EntityOfferingsTree
              tree={macroCategoryTree}
              onInspectEntityOnMap={onInspectEntityOnMap}
              testIdPrefix="summary-category-tree"
            />
          </div>
        </div>
      ) : (
        /* Level 1: Division Roster */
        <div className="mt-3 flex-1 flex flex-col">
          <div className="text-xs text-slate-500 pb-2">
            Select a division to inspect flagship products, platforms, or vehicle marques:
          </div>
          <ul
            data-testid="product-divisions-list"
            className="divide-y divide-slate-100 -mx-2 flex-1"
          >
            {visibleDivisions.map((division) => (
              <li key={division.id}>
                <button
                  type="button"
                  data-testid={`division-row-${division.id}`}
                  onClick={() => setSelectedDivisionId(division.id)}
                  className="w-full text-left px-2.5 py-3 hover:bg-slate-50 rounded-md transition-colors flex items-center justify-between gap-3 group focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-950 group-hover:text-blue-700 transition-colors truncate">
                      {division.divisionName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      <span>{division.subsidiaryName}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {division.offerings.length}{' '}
                        {division.offerings.length === 1 ? 'offering' : 'offerings'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 truncate">
                      {division.offerings.map((o) => o.name).join(' · ')}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {division.segmentRevenue && (
                      <span className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                        {division.segmentRevenue}
                      </span>
                    )}
                    <ChevronRight
                      className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

