import { Pin, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Corporation, GlobalSearchResult } from '../types/corporate';
import type { AggregatedCorporationRisk } from '../utils/aggregatedRisk';
import { ENTITY_VISUALS } from '../utils/entityStyles';
import { countEntitiesByType, searchGlobalEntities } from '../utils/graphQueries';
import {
  CANONICAL_SECTORS,
  countPinnedMatches,
  isCorporationPinnedOrInPinnedSector,
  sortCorporationsWithPins,
  type CanonicalSectorKey,
  type PinnedWatchlistState,
} from '../utils/pinnedWatchlist';

interface CorporationSidebarProps {
  corporations: Corporation[];
  activeCorporationId: string;
  aggregatedRiskByCorp?: Record<string, AggregatedCorporationRisk>;
  pinnedWatchlist: PinnedWatchlistState;
  onTogglePinCorporation: (corporationId: string) => void;
  onTogglePinSector: (sectorKey: CanonicalSectorKey) => void;
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  onSelectCorporation: (corporationId: string) => void;
  onJumpToEntity: (corporationId: string, entityId: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  desktopWidth?: number;
}

export function CorporationSidebar({
  corporations,
  activeCorporationId,
  aggregatedRiskByCorp,
  pinnedWatchlist,
  onTogglePinCorporation,
  onTogglePinSector,
  globalSearch,
  onGlobalSearchChange,
  onSelectCorporation,
  onJumpToEntity,
  isOpenMobile,
  onCloseMobile,
  desktopWidth = 272,
}: CorporationSidebarProps) {
  const [regionFilter, setRegionFilter] = useState<'all' | 'pinned' | 'south-africa' | 'global'>(
    'all'
  );
  const [showSectorPins, setShowSectorPins] = useState<boolean>(false);

  const activeCorp =
    corporations.find((c) => c.id === activeCorporationId) ?? corporations[0];
  const activeRisk = aggregatedRiskByCorp?.[activeCorp.id];

  const southAfricaCount = useMemo(
    () => corporations.filter((c) => c.country === 'South Africa').length,
    [corporations]
  );

  const pinnedMatchCount = useMemo(
    () => countPinnedMatches(corporations, pinnedWatchlist),
    [corporations, pinnedWatchlist]
  );

  const visibleCorporations = useMemo(() => {
    let base = corporations;
    if (regionFilter === 'pinned') {
      base = corporations.filter(
        (c) => isCorporationPinnedOrInPinnedSector(c, pinnedWatchlist).isMatched
      );
    } else if (regionFilter === 'south-africa') {
      base = corporations.filter((c) => c.country === 'South Africa');
    } else if (regionFilter === 'global') {
      base = corporations.filter((c) => c.country !== 'South Africa');
    }
    return sortCorporationsWithPins(base, pinnedWatchlist);
  }, [corporations, pinnedWatchlist, regionFilter]);

  const searchResults: GlobalSearchResult[] = useMemo(
    () => searchGlobalEntities(corporations, globalSearch, 10),
    [corporations, globalSearch]
  );

  const activeCounts = useMemo(
    () => countEntitiesByType(activeCorp.entities),
    [activeCorp.entities]
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-transparent">
      {/* Mobile Drawer Close Header */}
      <div className="flex lg:hidden items-center justify-between px-4 h-14 border-b border-white/60 shrink-0">
        <span className="font-display text-base font-bold text-slate-950">
          Corporations
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close corporations menu"
          className="inline-flex items-center justify-center w-10 h-10 -mr-2 rounded-full text-slate-600 hover:text-slate-950 hover:bg-white/60 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Global Search */}
      <div className="p-3.5 border-b border-white/65 shrink-0">
        <label htmlFor="global-entity-search" className="sr-only">
          Search corporations, subsidiaries, executives, or board members
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="global-entity-search"
            type="text"
            role="searchbox"
            value={globalSearch}
            onChange={(e) => onGlobalSearchChange(e.target.value)}
            placeholder="Search entities or people"
            className={`m3-glass-input w-full pl-9 ${globalSearch.length > 0 ? 'pr-8' : 'pr-3.5'} py-2 text-sm rounded-full text-slate-900 placeholder:text-slate-400`}
          />
          {globalSearch.length > 0 && (
            <button
              type="button"
              onClick={() => onGlobalSearchChange('')}
              aria-label="Clear global search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-800 hover:bg-white/70"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Search Results OR Corporations List */}
      <div className="flex-1 overflow-y-auto">
        {globalSearch.trim().length > 0 ? (
          <div className="py-3">
            <div className="px-4 pb-2 flex items-center justify-between text-xs text-slate-500">
              <span>Search matches</span>
              <span className="font-mono tabular-nums">{searchResults.length}</span>
            </div>
            {searchResults.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm text-slate-600">
                  No entities match &ldquo;{globalSearch}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => onGlobalSearchChange('')}
                  className="mt-3 text-xs font-medium text-blue-700 hover:underline"
                >
                  Reset search
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {searchResults.map((result) => (
                  <li key={`${result.corporationId}-${result.entity.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToEntity(result.corporationId, result.entity.id);
                        onCloseMobile();
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700"
                    >
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {result.entity.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">
                        <span>{ENTITY_VISUALS[result.entity.type].shortLabel}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{result.corporationName}</span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="py-3">
            {/* Compact Regional & Pinned Library Switcher */}
            <div className="px-3 pb-2">
              <div
                role="group"
                aria-label="Filter corporations by region or pinned status"
                className="m3-glass-pill-group grid grid-cols-4 gap-0.5 p-0.5 rounded-full"
              >
                <button
                  type="button"
                  data-testid="region-filter-all"
                  onClick={() => setRegionFilter('all')}
                  aria-pressed={regionFilter === 'all'}
                  className={`py-1 text-[11px] font-medium rounded-full transition-all whitespace-nowrap tabular-nums cursor-pointer ${
                    regionFilter === 'all'
                      ? 'm3-glass-pill-active font-semibold'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  All ({corporations.length})
                </button>
                <button
                  type="button"
                  data-testid="region-filter-pinned"
                  onClick={() => setRegionFilter('pinned')}
                  aria-pressed={regionFilter === 'pinned'}
                  className={`py-1 text-[11px] font-medium rounded-full transition-all whitespace-nowrap tabular-nums cursor-pointer ${
                    regionFilter === 'pinned'
                      ? 'm3-glass-pill-active font-semibold'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Pinned ({pinnedMatchCount})
                </button>
                <button
                  type="button"
                  data-testid="region-filter-za"
                  onClick={() => setRegionFilter('south-africa')}
                  aria-pressed={regionFilter === 'south-africa'}
                  className={`py-1 text-[11px] font-medium rounded-full transition-all whitespace-nowrap tabular-nums cursor-pointer ${
                    regionFilter === 'south-africa'
                      ? 'm3-glass-pill-active font-semibold'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  SA ({southAfricaCount})
                </button>
                <button
                  type="button"
                  data-testid="region-filter-global"
                  onClick={() => setRegionFilter('global')}
                  aria-pressed={regionFilter === 'global'}
                  className={`py-1 text-[11px] font-medium rounded-full transition-all whitespace-nowrap tabular-nums cursor-pointer ${
                    regionFilter === 'global'
                      ? 'm3-glass-pill-active font-semibold'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Global ({corporations.length - southAfricaCount})
                </button>
              </div>
            </div>

            {/* Pin Sectors Bar */}
            <div className="px-3.5 pb-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  data-testid="toggle-sector-pins-panel"
                  aria-expanded={showSectorPins || pinnedWatchlist.pinnedSectorKeys.length > 0}
                  onClick={() => setShowSectorPins((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-900 transition-colors cursor-pointer"
                >
                  <Pin className="w-3 h-3" aria-hidden="true" />
                  <span>
                    Pin Sectors
                    {pinnedWatchlist.pinnedSectorKeys.length > 0
                      ? ` (${pinnedWatchlist.pinnedSectorKeys.length})`
                      : ''}
                  </span>
                </button>
                {pinnedMatchCount > 0 && (
                  <span className="text-slate-500 font-mono tabular-nums">
                    {pinnedMatchCount} surfaced
                  </span>
                )}
              </div>

              {(showSectorPins || pinnedWatchlist.pinnedSectorKeys.length > 0) && (
                <div
                  role="group"
                  aria-label="Pin industry sectors"
                  className="mt-2 flex flex-wrap gap-1"
                >
                  {CANONICAL_SECTORS.map((sector) => {
                    const isPinned = pinnedWatchlist.pinnedSectorKeys.includes(sector.key);
                    return (
                      <button
                        key={sector.key}
                        type="button"
                        data-testid={`pin-sector-${sector.key}`}
                        aria-pressed={isPinned}
                        onClick={() => onTogglePinSector(sector.key)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isPinned
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white/75 text-slate-600 hover:text-slate-950 hover:bg-white border border-slate-200/80'
                        }`}
                      >
                        <Pin
                          className={`w-2.5 h-2.5 ${isPinned ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                        <span>{sector.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-4 pb-2 flex items-center justify-between text-xs font-medium text-slate-500">
              <span>
                {regionFilter === 'pinned'
                  ? 'Pinned Watchlist'
                  : regionFilter === 'south-africa'
                    ? 'South Africa (JSE)'
                    : regionFilter === 'global'
                      ? 'Global Corporations'
                      : 'Corporations Library'}
              </span>
              <span className="font-mono tabular-nums">{visibleCorporations.length}</span>
            </div>

            {visibleCorporations.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2">
                <p className="text-xs text-slate-600">
                  No companies or sectors pinned yet. Click the pin icon next to any corporation or pin a sector above.
                </p>
                <button
                  type="button"
                  onClick={() => setRegionFilter('all')}
                  className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                >
                  Show all corporations
                </button>
              </div>
            ) : (
              <nav aria-label="Global corporations list" className="px-2">
                <ul className="space-y-1">
                  {visibleCorporations.map((corp) => {
                    const isActive = corp.id === activeCorp.id;
                    const pinMeta = isCorporationPinnedOrInPinnedSector(corp, pinnedWatchlist);
                    return (
                      <li
                        key={corp.id}
                        className={`group flex items-stretch gap-1 rounded-2xl transition-all duration-150 ${
                          isActive
                            ? 'bg-purple-600/12 text-purple-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2px_10px_-4px_rgba(124,58,237,0.22)] ring-1 ring-purple-500/22'
                            : pinMeta.isMatched
                              ? 'bg-indigo-50/65 hover:bg-white/80 ring-1 ring-indigo-200/70'
                              : 'text-slate-700 hover:bg-white/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCorporation(corp.id);
                            onCloseMobile();
                          }}
                          aria-current={isActive ? 'true' : undefined}
                          className="flex-1 min-w-0 text-left pl-3 pr-1 py-2.5 rounded-l-2xl focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-purple-600 cursor-pointer"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`text-sm truncate ${
                                isActive ? 'font-bold text-purple-950' : 'font-semibold text-slate-800'
                              }`}
                            >
                              {corp.shortName}
                            </span>
                            <span
                              className={`font-mono text-[11px] tabular-nums shrink-0 ${
                                isActive ? 'text-purple-700 font-semibold' : 'text-slate-500'
                              }`}
                            >
                              {corp.ticker}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="truncate">
                              {corp.country}
                              {pinMeta.isSectorPinned && !pinMeta.isDirectlyPinned
                                ? ` · ${pinMeta.sector.shortLabel}`
                                : ''}
                            </span>
                            <span className="font-mono tabular-nums shrink-0">
                              {corp.entities.length} nodes
                            </span>
                          </div>
                        </button>

                        <button
                          type="button"
                          data-testid={`pin-corp-${corp.id}`}
                          aria-label={
                            pinMeta.isDirectlyPinned
                              ? `Unpin ${corp.shortName}`
                              : `Pin ${corp.shortName}`
                          }
                          aria-pressed={pinMeta.isDirectlyPinned}
                          onClick={() => onTogglePinCorporation(corp.id)}
                          className={`px-2.5 flex items-center justify-center rounded-r-2xl transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-600 cursor-pointer ${
                            pinMeta.isDirectlyPinned
                              ? 'text-indigo-700 hover:text-indigo-950'
                              : pinMeta.isSectorPinned
                                ? 'text-indigo-400 hover:text-indigo-700'
                                : 'text-slate-400 opacity-75 group-hover:opacity-100 hover:text-indigo-700'
                          }`}
                        >
                          <Pin
                            className={`w-3.5 h-3.5 ${
                              pinMeta.isDirectlyPinned ? 'fill-current' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}
          </div>
        )}
      </div>

      {/* Active Corporation Fact Sheet (Translucent Liquid Glass Footer - auto-collapsed in short mobile landscape so list scrolls freely) */}
      <div className="mobile-landscape-compact-hide border-t border-white/75 p-4 bg-white/45 backdrop-blur-md shrink-0">
        <div className="text-xs font-medium text-purple-700/85">
          {activeCorp.structureType}
        </div>
        <div className="mt-0.5 font-display text-sm font-bold text-slate-950 truncate">
          {activeCorp.name}
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs border-t border-slate-200/60 pt-3">
          {activeCorp.isPublic && activeCorp.publicMarketData && (
            <div>
              <dt className="text-slate-500">Market Cap</dt>
              <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                {activeCorp.publicMarketData.marketCap}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-slate-500">Revenue</dt>
            <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
              {activeCorp.annualRevenue}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Headcount</dt>
            <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
              {activeCorp.employees}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Composition</dt>
            <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
              {activeCounts.subsidiary} sub · {activeCounts.executive + activeCounts.board} ldr
            </dd>
          </div>
          <div className="col-span-2 pt-2 border-t border-slate-200/70 flex items-baseline justify-between gap-2">
            <dt className="text-slate-500 truncate">
              Market Share <span className="text-[11px] text-slate-400">({activeCorp.marketShareSegment})</span>
            </dt>
            <dd
              data-testid="sidebar-market-share"
              className="font-mono font-semibold text-blue-700 tabular-nums shrink-0"
            >
              {activeCorp.marketSharePct.toFixed(1)}%
            </dd>
          </div>
          {activeRisk && (
            <div className="col-span-2 pt-2 border-t border-slate-200/70 flex items-baseline justify-between gap-2">
              <dt className="text-slate-500">Agg. Jurisdiction Risk</dt>
              <dd
                data-testid="sidebar-aggregated-risk"
                className={`font-mono font-semibold tabular-nums ${
                  activeRisk.band === 'elevated'
                    ? 'text-red-700'
                    : activeRisk.band === 'moderate'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {activeRisk.aggregatedScore.toFixed(1)}{' '}
                <span className="font-normal text-slate-400">/ 100</span>
              </dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Liquid Glass Sidebar */}
      <aside
        data-testid="left-sidebar-panel"
        aria-label="Corporation directory sidebar"
        style={{ width: `${desktopWidth}px` }}
        className="hidden lg:flex lg:flex-col shrink-0 m3-glass-sheet rounded-[24px] overflow-hidden"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Frosted Glass Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/30 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Corporation directory drawer"
            className="relative w-[300px] max-w-[85vw] h-full m3-glass-modal rounded-l-none rounded-r-[28px] z-10 overflow-hidden"
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
