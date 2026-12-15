import { ArrowUpRight, Layers, PieChart as PieChartIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, Tooltip, Treemap } from 'recharts';
import type { CorporationProducts } from '../data/products';
import type { Corporation } from '../types/corporate';
import {
  buildProductTreemapData,
  type ProductMacroCategory,
  type ProductTreemapItem,
  type TreemapMetricMode,
} from '../utils/productPortfolioMetrics';

interface ProductContributionTreemapProps {
  corporation: Corporation;
  catalog?: CorporationProducts;
  onSelectSubsidiary?: (entityId: string) => void;
  onInspectEntityOnMap: (entityId: string) => void;
}

interface CustomTreemapCellProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depth?: number;
  name?: string;
  shortName?: string;
  fill?: string;
  revenueUsdB?: number;
  revenueSharePct?: number;
  marketShareContributionPct?: number;
  macroCategory?: ProductMacroCategory;
  id?: string;
  metricMode: TreemapMetricMode;
  selectedItemId: string | null;
  activeCategoryFilter: ProductMacroCategory | 'all';
  onSelectItem: (itemId: string) => void;
}

function CustomTreemapTile(props: CustomTreemapCellProps) {
  const {
    x = 0,
    y = 0,
    width = 0,
    height = 0,
    depth = 0,
    shortName,
    name,
    fill = '#4F46E5',
    revenueUsdB = 0,
    revenueSharePct = 0,
    marketShareContributionPct = 0,
    macroCategory,
    id,
    metricMode,
    selectedItemId,
    activeCategoryFilter,
    onSelectItem,
  } = props;

  // Skip root container node rendered by Recharts at depth 0
  if (depth === 0 || width <= 4 || height <= 4) {
    return <g />;
  }

  const isSelected = id !== undefined && selectedItemId === id;
  const isDimmed =
    activeCategoryFilter !== 'all' &&
    macroCategory !== undefined &&
    macroCategory !== activeCategoryFilter;

  const displayName = shortName || name || '';
  const formattedDollars = `$${revenueUsdB >= 10 ? revenueUsdB.toFixed(1) : revenueUsdB.toFixed(2)}B`;
  const primaryMetricText =
    metricMode === 'revenue'
      ? width >= 116
        ? `${formattedDollars} · ${revenueSharePct.toFixed(1)}%`
        : formattedDollars
      : width >= 112
        ? `${marketShareContributionPct.toFixed(1)}% share`
        : `${marketShareContributionPct.toFixed(1)}%`;

  const canShowTitle = width >= 66 && height >= 34;
  const canShowMetric = width >= 76 && height >= 52;
  const canShowCategory = width >= 132 && height >= 76;

  // Fit character count proportionally to tile width
  const maxChars = Math.max(7, Math.floor((width - 20) / 6.9));
  const clippedTitle =
    displayName.length > maxChars ? `${displayName.slice(0, maxChars - 1).trim()}…` : displayName;
  const clipId = `treemap-clip-${(id ?? 'node').replace(/[^a-zA-Z0-9_-]/g, '-')}`;

  return (
    <g
      onClick={() => {
        if (id) onSelectItem(id);
      }}
      style={{ cursor: id ? 'pointer' : 'default' }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={x + 6}
            y={y + 4}
            width={Math.max(0, width - 12)}
            height={Math.max(0, height - 8)}
            rx={4}
          />
        </clipPath>
      </defs>

      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={8}
        ry={8}
        fill={fill}
        fillOpacity={isDimmed ? 0.28 : isSelected ? 1 : 0.9}
        stroke={isSelected ? '#0F172A' : '#FFFFFF'}
        strokeWidth={isSelected ? 2.5 : 1.5}
      />

      <g clipPath={`url(#${clipId})`}>
        {canShowTitle && (
          <text
            x={x + 10}
            y={y + 20}
            fill="#FFFFFF"
            fontSize={width >= 150 ? 12 : 11}
            fontWeight={600}
            fontFamily="Plus Jakarta Sans, sans-serif"
            style={{ pointerEvents: 'none', opacity: isDimmed ? 0.55 : 1 }}
          >
            {clippedTitle}
          </text>
        )}

        {canShowMetric && (
          <text
            x={x + 10}
            y={y + 38}
            fill="rgba(255, 255, 255, 0.92)"
            fontSize={11}
            fontWeight={500}
            fontFamily="IBM Plex Mono, monospace"
            style={{ pointerEvents: 'none', opacity: isDimmed ? 0.55 : 1 }}
          >
            {primaryMetricText}
          </text>
        )}

        {canShowCategory && macroCategory && (
          <text
            x={x + 10}
            y={y + height - 10}
            fill="rgba(255, 255, 255, 0.78)"
            fontSize={10}
            fontWeight={500}
            fontFamily="Plus Jakarta Sans, sans-serif"
            style={{ pointerEvents: 'none', opacity: isDimmed ? 0.55 : 1 }}
          >
            {macroCategory}
          </text>
        )}
      </g>
    </g>
  );
}

interface TreemapTooltipPayloadItem {
  payload?: ProductTreemapItem;
}

function CustomTreemapTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TreemapTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const item = payload[0].payload;
  if (!item.name || item.revenueUsdB === undefined) return null;

  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/85 shadow-lg px-3.5 py-2.5 text-xs max-w-[280px]">
      <div className="font-display font-semibold text-slate-950 leading-snug">{item.name}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">
        <span>{item.macroCategory}</span>
        <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
        <span>{item.subsidiaryName}</span>
      </div>
      <dl className="mt-2 pt-1.5 border-t border-slate-100 space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600">Est. Revenue</dt>
          <dd className="font-semibold text-slate-950">
            ${item.revenueUsdB.toFixed(2)}B ({item.revenueSharePct.toFixed(1)}%)
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600">Market Share Contrib.</dt>
          <dd className="font-semibold text-indigo-700">
            {item.marketShareContributionPct.toFixed(1)}%
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="font-sans text-slate-600">Operating Scale</dt>
          <dd className="font-medium text-slate-800">{item.scaleMetric}</dd>
        </div>
      </dl>
    </div>
  );
}

export function ProductContributionTreemap({
  corporation,
  catalog,
  onSelectSubsidiary,
  onInspectEntityOnMap,
}: ProductContributionTreemapProps) {
  const [metricMode, setMetricMode] = useState<TreemapMetricMode>('revenue');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<ProductMacroCategory | 'all'>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const summary = useMemo(
    () => buildProductTreemapData(corporation, catalog, metricMode),
    [corporation, catalog, metricMode]
  );

  // Keep selected item synced to active corporation
  useEffect(() => {
    setActiveCategoryFilter('all');
    setSelectedItemId(summary.items[0]?.id ?? null);
  }, [corporation.id, summary.items]);

  const selectedItem = useMemo(
    () => summary.items.find((i) => i.id === selectedItemId) ?? summary.items[0] ?? null,
    [summary.items, selectedItemId]
  );

  return (
    <section
      data-testid="product-contribution-treemap"
      aria-labelledby="product-treemap-heading"
      className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <PieChartIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
            <span>{summary.items.length} product &amp; service lines</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {metricMode === 'revenue'
                ? `$${summary.totalTrackedRevenueUsdB.toFixed(1)}B tracked base`
                : `${summary.corporateMarketSharePct.toFixed(1)}% segment share`}
            </span>
          </div>
          <h2
            id="product-treemap-heading"
            className="mt-1 font-display text-sm font-semibold text-slate-950"
          >
            Product &amp; Service Line Contribution Treemap
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Proportional {metricMode === 'revenue' ? 'revenue contribution ($B & %)' : 'market share contribution (%)'} across {corporation.shortName} lines
          </p>
        </div>

        {/* Controls: Metric Switcher + Category Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Treemap contribution metric"
            className="m3-glass-pill-group p-0.5 inline-flex items-center gap-0.5 text-xs"
          >
            <button
              type="button"
              data-testid="treemap-metric-revenue"
              aria-pressed={metricMode === 'revenue'}
              onClick={() => setMetricMode('revenue')}
              className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${
                metricMode === 'revenue'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Revenue Contribution
            </button>
            <button
              type="button"
              data-testid="treemap-metric-market-share"
              aria-pressed={metricMode === 'market-share'}
              onClick={() => setMetricMode('market-share')}
              className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${
                metricMode === 'market-share'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Market Share
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      {summary.categoryTotals.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div
            role="group"
            aria-label="Filter treemap by product category"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setActiveCategoryFilter('all')}
              aria-pressed={activeCategoryFilter === 'all'}
              className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                activeCategoryFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              All Categories
            </button>
            {summary.categoryTotals.map((cat) => {
              const isActive = activeCategoryFilter === cat.category;
              const pct =
                metricMode === 'revenue' ? cat.revenueSharePct : cat.marketShareContributionPct;
              return (
                <button
                  key={cat.category}
                  type="button"
                  data-testid={`treemap-cat-${cat.category.toLowerCase()}`}
                  aria-pressed={isActive}
                  onClick={() => setActiveCategoryFilter(isActive ? 'all' : cat.category)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-950 border-indigo-400'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span>{cat.category}</span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {pct.toFixed(1)}%
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-[11px] text-slate-500">Click any tile to inspect product line</span>
        </div>
      )}

      {/* Treemap Canvas */}
      {summary.items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-500">
          No product or service line breakdown available for {corporation.shortName}.
        </div>
      ) : (
        <>
          <div className="mt-3 w-full h-[300px]" data-testid="chart-product-treemap">
            <ResponsiveContainer width="100%" height="100%">
              <Treemap
                data={summary.items}
                dataKey="value"
                nameKey="name"
                aspectRatio={4 / 3}
                nodeGap={3}
                isAnimationActive={false}
                content={
                  <CustomTreemapTile
                    metricMode={metricMode}
                    selectedItemId={selectedItem?.id ?? null}
                    activeCategoryFilter={activeCategoryFilter}
                    onSelectItem={(itemId) => {
                      setSelectedItemId(itemId);
                      const matched = summary.items.find((i) => i.id === itemId);
                      if (matched && onSelectSubsidiary) {
                        onSelectSubsidiary(matched.subsidiaryEntityId);
                      }
                    }}
                  />
                }
              >
                <Tooltip content={<CustomTreemapTooltip />} />
              </Treemap>
            </ResponsiveContainer>
          </div>

          {/* Selected Product Line Detail Strip */}
          {selectedItem && (
            <div
              data-testid="treemap-selected-detail"
              className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-950">
                    <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                    <span>{selectedItem.name}</span>
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-600">{selectedItem.macroCategory}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-600">{selectedItem.subsidiaryName}</span>
                </div>
                <p className="mt-1 text-slate-600 line-clamp-1">{selectedItem.summary}</p>
              </div>

              <div className="flex flex-wrap items-center gap-4 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Est. Revenue</div>
                  <div className="font-mono font-semibold text-slate-950 tabular-nums">
                    ${selectedItem.revenueUsdB.toFixed(2)}B ({selectedItem.revenueSharePct.toFixed(1)}%)
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Share Contrib.</div>
                  <div className="font-mono font-semibold text-indigo-700 tabular-nums">
                    {selectedItem.marketShareContributionPct.toFixed(1)}%
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectEntityOnMap(selectedItem.subsidiaryEntityId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-xs font-medium text-slate-800 hover:text-indigo-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Inspect {selectedItem.subsidiaryName.split(' ')[0]}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
