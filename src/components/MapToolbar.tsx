import { useState } from 'react';
import {
  Check,
  Download,
  FileDown,
  Flame,
  FolderTree,
  HelpCircle,
  Image as ImageIcon,
  Landmark,
  PanelRight,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import type { EntityType, LayoutMode } from '../types/corporate';
import type { ExposureSeverity } from '../utils/riskHeatmap';
import {
  CRITICAL_RISK_ISOLATION_THRESHOLD,
  DEFAULT_RISK_SCORE_RANGE,
  describeRiskRangeLabel,
  HIGH_RISK_ISOLATION_THRESHOLD,
  isRiskRangeActive,
  RISK_TIER_BANDS,
  type RiskHistogramBucket,
  type RiskScoreRange,
} from '../utils/riskRangeFilter';
import { Tooltip } from './Tooltip';

export type FilterPreset = 'all' | 'subsidiary' | 'executive' | 'board' | 'partner';

interface MapToolbarProps {
  activeFilter: FilterPreset;
  onSelectFilter: (preset: FilterPreset) => void;
  layoutMode: LayoutMode;
  onSelectLayout: (mode: LayoutMode) => void;
  counts: Record<EntityType, number>;
  visibleCount: number;
  totalCount: number;
  selectedEntityName: string;
  onOpenMobileInspector: () => void;
  expandableParentCount?: number;
  expandedParentCount?: number;
  onExpandAllNested?: () => void;
  onCollapseAllNested?: () => void;
  riskHeatmapEnabled?: boolean;
  onToggleRiskHeatmap?: () => void;
  institutionalHighlightEnabled?: boolean;
  onToggleInstitutionalHighlight?: () => void;
  riskScoreRange?: RiskScoreRange;
  onRiskScoreRangeChange?: (range: RiskScoreRange) => void;
  highRiskThreshold?: number;
  highRiskEntityCount?: number;
  criticalRiskEntityCount?: number;
  riskCountsBySeverity?: Record<ExposureSeverity, number>;
  riskHistogramBuckets?: RiskHistogramBucket[];
  onExportGraphDiagram?: (format: 'svg' | 'png') => void;
  exportedDiagramFormat?: 'svg' | 'png' | null;
  exportingDiagramFormat?: 'svg' | 'png' | null;
  onExportHierarchyPdf?: () => void;
  hierarchyPdfExported?: boolean;
}

const FILTER_OPTIONS: Array<{ id: FilterPreset; label: string; tip: string }> = [
  { id: 'all', label: 'All', tip: 'Show every entity category in the active corporation' },
  { id: 'subsidiary', label: 'Subsidiaries', tip: 'Isolate holding company and operating subsidiaries' },
  { id: 'executive', label: 'Executives', tip: 'Show leadership and executive officers' },
  { id: 'board', label: 'Board', tip: 'Show board directors and governance chairs' },
  { id: 'partner', label: 'Partners', tip: 'Show joint ventures and strategic partners' },
];

const LAYOUT_OPTIONS: Array<{ id: LayoutMode; label: string; detail: string }> = [
  {
    id: 'constellation',
    label: 'Constellation',
    detail: 'Radial orbital layout centered on the parent holding entity',
  },
  {
    id: 'hierarchy',
    label: 'Hierarchy',
    detail: 'Top-down ownership tree ordered by corporate tier',
  },
  {
    id: 'clusters',
    label: 'Clusters',
    detail: 'Grouped by entity role: subsidiaries, executives, board & JVs',
  },
  {
    id: 'sector-clusters',
    label: 'Sector Silos',
    detail: 'Segmented into operating industry silos with spring-mass alignment',
  },
];

const HISTOGRAM_SEVERITY_BAR: Record<ExposureSeverity, string> = {
  low: 'bg-emerald-500',
  moderate: 'bg-amber-500',
  elevated: 'bg-orange-500',
  critical: 'bg-rose-600',
};

const TIER_DOT_COLOR: Record<'all' | ExposureSeverity, string> = {
  all: 'bg-slate-400',
  low: 'bg-emerald-500',
  moderate: 'bg-amber-500',
  elevated: 'bg-orange-500',
  critical: 'bg-rose-600',
};

const TIER_ACTIVE_STYLE: Record<'all' | ExposureSeverity, string> = {
  all: 'bg-slate-900 text-white border-slate-900 shadow-xs',
  low: 'bg-emerald-700 text-white border-emerald-700 shadow-xs',
  moderate: 'bg-amber-600 text-white border-amber-600 shadow-xs',
  elevated: 'bg-orange-600 text-white border-orange-600 shadow-xs',
  critical: 'bg-rose-700 text-white border-rose-700 shadow-xs',
};

const SEMANTIC_READOUT_TONE: Record<'neutral' | ExposureSeverity, string> = {
  neutral: 'bg-white/80 text-slate-700 border-slate-200/80',
  low: 'bg-emerald-50/90 text-emerald-900 border-emerald-200/90',
  moderate: 'bg-amber-50/90 text-amber-900 border-amber-200/90',
  elevated: 'bg-orange-50/90 text-orange-900 border-orange-200/90',
  critical: 'bg-rose-100/85 text-rose-900 border-rose-200/90',
};

export function MapToolbar({
  activeFilter,
  onSelectFilter,
  layoutMode,
  onSelectLayout,
  counts,
  visibleCount,
  totalCount,
  selectedEntityName,
  onOpenMobileInspector,
  expandableParentCount = 0,
  expandedParentCount = 0,
  onExpandAllNested,
  onCollapseAllNested,
  riskHeatmapEnabled = false,
  onToggleRiskHeatmap,
  institutionalHighlightEnabled = false,
  onToggleInstitutionalHighlight,
  riskScoreRange = DEFAULT_RISK_SCORE_RANGE,
  onRiskScoreRangeChange,
  highRiskThreshold = HIGH_RISK_ISOLATION_THRESHOLD,
  highRiskEntityCount = 0,
  criticalRiskEntityCount = 0,
  riskCountsBySeverity,
  riskHistogramBuckets = [],
  onExportGraphDiagram,
  exportedDiagramFormat = null,
  exportingDiagramFormat = null,
  onExportHierarchyPdf,
  hierarchyPdfExported = false,
}: MapToolbarProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const getFilterCount = (id: FilterPreset): number => {
    if (id === 'all') return totalCount;
    return counts[id];
  };

  const allNestedExpanded =
    expandableParentCount > 0 && expandedParentCount >= expandableParentCount;
  const riskFilterActive = isRiskRangeActive(riskScoreRange);
  const isHighRiskPreset =
    riskScoreRange.min === highRiskThreshold && riskScoreRange.max === 100;
  const isCriticalPreset =
    riskScoreRange.min === CRITICAL_RISK_ISOLATION_THRESHOLD && riskScoreRange.max === 100;

  const semanticRiskMeta = describeRiskRangeLabel(riskScoreRange);
  const maxBucketCount = Math.max(
    1,
    ...riskHistogramBuckets.map((bucket) => bucket.count)
  );

  const handleMinRiskChange = (nextMin: number) => {
    if (!onRiskScoreRangeChange) return;
    const clampedMin = Math.max(0, Math.min(nextMin, riskScoreRange.max));
    onRiskScoreRangeChange({ min: clampedMin, max: riskScoreRange.max });
  };

  const handleMaxRiskChange = (nextMax: number) => {
    if (!onRiskScoreRangeChange) return;
    const clampedMax = Math.min(100, Math.max(nextMax, riskScoreRange.min));
    onRiskScoreRangeChange({ min: riskScoreRange.min, max: clampedMax });
  };

  const getTierCount = (tierId: 'all' | ExposureSeverity): number => {
    if (tierId === 'all') return totalCount;
    return riskCountsBySeverity?.[tierId] ?? 0;
  };

  return (
    <div
      data-testid="map-toolbar"
      className="bg-white/60 backdrop-blur-2xl border-b border-white/80 shrink-0 z-10"
    >
      {/* Row 1: Category Filter Pills + Layout Mode Selector */}
      <div className="px-2.5 xl:px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
        <div
          role="group"
          aria-label="Filter map by entity category"
          className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 shrink-0"
        >
          {FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            const count = getFilterCount(opt.id);
            return (
              <Tooltip key={opt.id} content={opt.label} detail={opt.tip} placement="bottom">
                <button
                  type="button"
                  onClick={() => onSelectFilter(opt.id)}
                  aria-pressed={isActive}
                  className={`px-2 xl:px-2.5 py-1 text-[11px] xl:text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap shrink-0 inline-flex items-center gap-1 active:scale-[0.97] cursor-pointer ${
                    isActive
                      ? 'm3-glass-pill-active'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-white/45'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`font-mono text-[10px] xl:text-[11px] tabular-nums ${
                      isActive ? 'text-indigo-700' : 'text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              </Tooltip>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <div
            role="group"
            aria-label="Graph layout mode"
            className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 shrink-0"
          >
            {LAYOUT_OPTIONS.map((opt) => {
              const isActive = layoutMode === opt.id;
              return (
                <Tooltip
                  key={opt.id}
                  content={`${opt.label} Layout`}
                  detail={opt.detail}
                  placement="bottom"
                >
                  <button
                    type="button"
                    data-testid={`layout-mode-${opt.id}`}
                    onClick={() => onSelectLayout(opt.id)}
                    aria-pressed={isActive}
                    className={`px-2 xl:px-2.5 py-1 text-[11px] xl:text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.97] cursor-pointer ${
                      isActive
                        ? 'm3-glass-pill-active'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-white/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                </Tooltip>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="mobile-filters-toggle"
            aria-expanded={mobileFiltersOpen}
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="md:hidden m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{mobileFiltersOpen ? 'Hide Tools' : 'Tools'}</span>
          </button>

          <button
            type="button"
            data-testid="mobile-open-dossier-btn"
            onClick={onOpenMobileInspector}
            aria-label={`Inspect dossier for ${selectedEntityName}`}
            className="lg:hidden m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <PanelRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dossier</span>
          </button>
        </div>
      </div>

      {/* Row 2: Nested Tiers, Risk Heatmap Overlay Toggle, Inst. Funds, and Diagram/Report Exports */}
      <div className={`${mobileFiltersOpen ? 'flex' : 'hidden'} md:flex px-2.5 xl:px-3 py-1.5 border-t border-white/70 bg-white/35 flex-wrap xl:flex-nowrap items-center justify-between gap-1.5 overflow-x-auto`}>
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-1 min-w-0 shrink-0">
          {expandableParentCount > 0 && (
            <div
              data-testid="nested-structure-toolbar-controls"
              role="group"
              aria-label="Nested structure expansion controls"
              className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 shrink-0"
            >
              <Tooltip
                content="Expand all nested tiers"
                detail="Reveal nested subsidiaries, marques, and sub-divisions with spring animations"
                placement="bottom"
              >
                <button
                  type="button"
                  data-testid="expand-all-nested-btn"
                  onClick={onExpandAllNested}
                  aria-pressed={allNestedExpanded}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-full transition-all duration-150 whitespace-nowrap shrink-0 inline-flex items-center gap-1 active:scale-[0.97] cursor-pointer ${
                    allNestedExpanded
                      ? 'm3-glass-pill-active'
                      : 'text-indigo-900 hover:text-indigo-950 hover:bg-white/55'
                  }`}
                >
                  <FolderTree className="w-3 h-3 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>Expand Tiers</span>
                  <span className="font-mono text-[10px] text-indigo-700 tabular-nums">
                    ({expandedParentCount}/{expandableParentCount})
                  </span>
                </button>
              </Tooltip>

              {expandedParentCount > 0 && (
                <Tooltip
                  content="Collapse nested tiers"
                  detail="Fold sub-entities back into Tier 1 parent divisions"
                  placement="bottom"
                >
                  <button
                    type="button"
                    data-testid="collapse-all-nested-btn"
                    onClick={onCollapseAllNested}
                    className="px-2 py-1 text-[11px] font-semibold rounded-full text-slate-600 hover:text-slate-950 hover:bg-white/55 transition-all duration-150 whitespace-nowrap shrink-0 active:scale-[0.97] cursor-pointer"
                  >
                    Collapse
                  </button>
                </Tooltip>
              )}
            </div>
          )}

          {onToggleRiskHeatmap && (
            <Tooltip
              content="Risk Exposure Heatmap"
              detail="Color-code nodes by compliance score and regulatory exposure severity"
              placement="bottom"
            >
              <button
                type="button"
                data-testid="toggle-risk-heatmap-btn"
                onClick={onToggleRiskHeatmap}
                aria-pressed={riskHeatmapEnabled}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
                  riskHeatmapEnabled
                    ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white border-rose-500/80 shadow-xs'
                    : 'bg-white/80 text-slate-700 border-white/90 hover:bg-white hover:text-slate-950'
                }`}
              >
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${
                    riskHeatmapEnabled ? 'text-amber-100' : 'text-amber-600'
                  }`}
                  aria-hidden="true"
                />
                <span>Risk Heatmap</span>
              </button>
            </Tooltip>
          )}

          {onToggleInstitutionalHighlight && (
            <Tooltip
              content="Institutional Funds & ETFs"
              detail="Highlight ownership stakes by BlackRock, Vanguard, Berkshire & major ETFs"
              placement="bottom"
            >
              <button
                type="button"
                data-testid="toggle-institutional-funds-btn"
                onClick={onToggleInstitutionalHighlight}
                aria-pressed={institutionalHighlightEnabled}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
                  institutionalHighlightEnabled
                    ? 'bg-gradient-to-r from-emerald-700 to-teal-600 text-white border-emerald-600/80 shadow-xs'
                    : 'bg-white/80 text-slate-700 border-white/90 hover:bg-white hover:text-slate-950'
                }`}
              >
                <Landmark
                  className={`w-3.5 h-3.5 shrink-0 ${
                    institutionalHighlightEnabled ? 'text-emerald-100' : 'text-emerald-700'
                  }`}
                  aria-hidden="true"
                />
                <span>Inst. Funds</span>
              </button>
            </Tooltip>
          )}

          <span
            data-testid="visible-node-counter"
            className="hidden sm:inline text-[11px] text-slate-500 font-mono tabular-nums whitespace-nowrap pl-0.5"
          >
            {visibleCount}/{totalCount}
            <span className="hidden 2xl:inline"> nodes</span>
          </span>
        </div>

        {/* Right: Filtered Graph Diagram Export (PNG / SVG) + Full Hierarchy PDF */}
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-end gap-1 shrink-0">
          {onExportGraphDiagram && (
            <div
              role="group"
              aria-label="Export filtered network graph diagram"
              className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 shrink-0"
            >
              <Tooltip
                content="Export PNG diagram"
                detail="Download current filtered graph as a 2x high-resolution PNG"
                placement="bottom"
              >
                <button
                  type="button"
                  data-testid="map-export-png-btn"
                  disabled={exportingDiagramFormat !== null}
                  onClick={() => onExportGraphDiagram('png')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full text-slate-700 hover:text-indigo-950 hover:bg-white/75 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {exportedDiagramFormat === 'png' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-800">PNG Saved</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-3 h-3 text-indigo-700" aria-hidden="true" />
                      <span>{exportingDiagramFormat === 'png' ? 'Rendering…' : 'PNG'}</span>
                    </>
                  )}
                </button>
              </Tooltip>

              <Tooltip
                content="Export SVG vector"
                detail="Download current filtered graph as crisp scalable SVG markup"
                placement="bottom"
              >
                <button
                  type="button"
                  data-testid="map-export-svg-btn"
                  disabled={exportingDiagramFormat !== null}
                  onClick={() => onExportGraphDiagram('svg')}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full text-slate-700 hover:text-indigo-950 hover:bg-white/75 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {exportedDiagramFormat === 'svg' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                      <span className="text-emerald-800">SVG Saved</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3 text-indigo-700" aria-hidden="true" />
                      <span>SVG</span>
                    </>
                  )}
                </button>
              </Tooltip>
            </div>
          )}

          {onExportHierarchyPdf && (
            <Tooltip
              content="Export Hierarchy PDF"
              detail="Generate a multi-tier corporate governance & compliance report"
              placement="bottom"
            >
              <button
                type="button"
                data-testid="map-export-hierarchy-pdf"
                onClick={onExportHierarchyPdf}
                className="m3-expressive-btn-tonal inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hierarchyPdfExported ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    <span>PDF Saved</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      <span className="hidden 2xl:inline">Hierarchy </span>PDF
                    </span>
                  </>
                )}
              </button>
            </Tooltip>
          )}
        </div>
      </div>

      {/* Row 3: Intuitive Risk Score Filter - Severity Tiers + Distribution Histogram + Dual-Thumb Slider */}
      {onRiskScoreRangeChange && (
        <div
          data-testid="map-risk-range-filter"
          className={`px-2.5 xl:px-3 py-1.5 border-t border-white/70 flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 transition-colors ${
            riskFilterActive ? 'bg-rose-50/55' : 'bg-white/30'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0 flex-1">
            {/* Title + Semantic Readout + How Risk Score Works Info Tooltip */}
            <div className="inline-flex items-center gap-1.5 shrink-0">
              <ShieldAlert
                className={`w-3.5 h-3.5 shrink-0 ${
                  riskFilterActive ? 'text-rose-600' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span className="text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                Risk Score
              </span>
              <Tooltip
                content="How Risk Score Works (0-100)"
                detail="0-20 Low · 21-35 Moderate · 36-55 Elevated · 56-100 Critical. Click a severity tier, click any histogram bar, or drag the range handles."
                placement="bottom"
              >
                <button
                  type="button"
                  data-testid="risk-score-help-btn"
                  aria-label="How Risk Score works"
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </Tooltip>
              <span
                data-testid="risk-range-readout"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border whitespace-nowrap ${SEMANTIC_READOUT_TONE[semanticRiskMeta.tone]}`}
              >
                <span>{semanticRiskMeta.tierName}</span>
                <span className="font-mono font-bold tabular-nums opacity-80">
                  {riskScoreRange.min}-{riskScoreRange.max}
                </span>
              </span>
            </div>

            {/* Interactive Histogram Sparkbar + Dual-Thumb Range Slider + Scale Ticks */}
            <div className="flex flex-col w-40 sm:w-48 md:w-52 shrink-0">
              {riskHistogramBuckets.length > 0 && (
                <div
                  data-testid="risk-histogram-sparkbar"
                  className="flex items-end gap-[2px] h-4 px-0.5 mb-0.5"
                  aria-label="Entity risk score distribution"
                >
                  {riskHistogramBuckets.map((bucket, bucketIdx) => {
                    const inSelectedWindow =
                      bucket.max >= riskScoreRange.min && bucket.min <= riskScoreRange.max;
                    const heightPct =
                      bucket.count === 0
                        ? 14
                        : Math.max(28, Math.round((bucket.count / maxBucketCount) * 100));
                    return (
                      <Tooltip
                        key={bucketIdx}
                        content={`Score ${bucket.min}-${bucket.max}`}
                        detail={`${bucket.count} ${bucket.count === 1 ? 'entity' : 'entities'} · Click to isolate`}
                        placement="top"
                      >
                        <button
                          type="button"
                          data-testid={`risk-histogram-bar-${bucketIdx}`}
                          onClick={() =>
                            onRiskScoreRangeChange({ min: bucket.min, max: bucket.max })
                          }
                          aria-label={`Isolate risk scores ${bucket.min} to ${bucket.max} (${bucket.count} entities)`}
                          className="flex-1 h-full flex items-end cursor-pointer group focus-visible:outline-1 focus-visible:outline-indigo-600 rounded-[2px]"
                        >
                          <span
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-[2px] transition-all duration-150 ${
                              bucket.count === 0
                                ? 'bg-slate-200/75'
                                : inSelectedWindow
                                  ? `${HISTOGRAM_SEVERITY_BAR[bucket.severity]} opacity-90 group-hover:opacity-100`
                                  : 'bg-slate-300/65 group-hover:bg-slate-400/80'
                            }`}
                          />
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>
              )}

              <div className="relative flex items-center h-3.5">
                <div
                  aria-hidden="true"
                  className="w-full h-1.5 rounded-full bg-slate-200/90 overflow-hidden relative"
                >
                  <div
                    className="absolute inset-y-0 rounded-full"
                    style={{
                      left: `${riskScoreRange.min}%`,
                      width: `${Math.max(2, riskScoreRange.max - riskScoreRange.min)}%`,
                      background:
                        riskScoreRange.min >= CRITICAL_RISK_ISOLATION_THRESHOLD
                          ? 'linear-gradient(90deg, #ea580c 0%, #dc2626 100%)'
                          : riskScoreRange.min >= HIGH_RISK_ISOLATION_THRESHOLD
                            ? 'linear-gradient(90deg, #d97706 0%, #dc2626 100%)'
                            : 'linear-gradient(90deg, #10b981 0%, #f59e0b 50%, #dc2626 100%)',
                    }}
                  />
                </div>

                <input
                  type="range"
                  data-testid="risk-range-min-slider"
                  aria-label="Minimum risk score"
                  min={0}
                  max={100}
                  step={1}
                  value={riskScoreRange.min}
                  onChange={(e) => handleMinRiskChange(Number(e.target.value))}
                  style={{ zIndex: riskScoreRange.min > 90 ? 5 : 3 }}
                  className="risk-range-input absolute inset-0 w-full h-4 m-0"
                />
                <input
                  type="range"
                  data-testid="risk-range-max-slider"
                  aria-label="Maximum risk score"
                  min={0}
                  max={100}
                  step={1}
                  value={riskScoreRange.max}
                  onChange={(e) => handleMaxRiskChange(Number(e.target.value))}
                  style={{ zIndex: 4 }}
                  className="risk-range-input absolute inset-0 w-full h-4 m-0"
                />
              </div>

              <div
                aria-hidden="true"
                className="flex items-center justify-between text-[9px] font-mono text-slate-400 tabular-nums leading-none mt-0.5 px-0.5"
              >
                <span>0</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>100</span>
              </div>
            </div>

            {/* One-Click Plain-English Severity Tier Buttons */}
            <div
              role="group"
              aria-label="Risk severity tier presets"
              className="inline-flex items-center gap-1 max-w-full overflow-x-auto pb-0.5 shrink-0"
            >
              {RISK_TIER_BANDS.map((tier) => {
                const isSelected =
                  riskScoreRange.min === tier.min && riskScoreRange.max === tier.max;
                const tierCount = getTierCount(tier.id);
                return (
                  <Tooltip
                    key={tier.id}
                    content={`${tier.label} (${tier.min}-${tier.max})`}
                    detail={`${tier.description} · ${tierCount} matching`}
                    placement="bottom"
                  >
                    <button
                      type="button"
                      data-testid={`risk-tier-btn-${tier.id}`}
                      aria-pressed={isSelected}
                      onClick={() =>
                        onRiskScoreRangeChange(
                          isSelected && tier.id !== 'all'
                            ? DEFAULT_RISK_SCORE_RANGE
                            : { min: tier.min, max: tier.max }
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                        isSelected
                          ? TIER_ACTIVE_STYLE[tier.id]
                          : 'bg-white/80 text-slate-700 border-slate-200/90 hover:bg-white hover:text-slate-950'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSelected ? 'bg-white/90' : TIER_DOT_COLOR[tier.id]
                        }`}
                        aria-hidden="true"
                      />
                      <span>{tier.shortLabel}</span>
                      <span
                        className={`font-mono text-[9.5px] tabular-nums ${
                          isSelected ? 'text-white/85' : 'text-slate-500'
                        }`}
                      >
                        {tierCount}
                      </span>
                    </button>
                  </Tooltip>
                );
              })}

              <Tooltip
                content={`High Risk (≥${highRiskThreshold})`}
                detail={`Isolate elevated & critical entities (${highRiskThreshold}-100)`}
                placement="bottom"
              >
                <button
                  type="button"
                  data-testid="risk-preset-high-btn"
                  aria-pressed={isHighRiskPreset}
                  onClick={() =>
                    onRiskScoreRangeChange(
                      isHighRiskPreset
                        ? DEFAULT_RISK_SCORE_RANGE
                        : { min: highRiskThreshold, max: 100 }
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                    isHighRiskPreset
                      ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                      : 'bg-rose-50/75 text-rose-800 border-rose-200/80 hover:bg-rose-100/80'
                  }`}
                >
                  <span>High ≥{highRiskThreshold}</span>
                  <span
                    className={`font-mono text-[9.5px] tabular-nums ${
                      isHighRiskPreset ? 'text-rose-100' : 'text-rose-700/80'
                    }`}
                  >
                    {highRiskEntityCount}
                  </span>
                </button>
              </Tooltip>

              {criticalRiskEntityCount > 0 && !RISK_TIER_BANDS.some((t) => t.id === 'critical') && (
                <button
                  type="button"
                  data-testid="risk-preset-critical-btn"
                  aria-pressed={isCriticalPreset}
                  onClick={() =>
                    onRiskScoreRangeChange(
                      isCriticalPreset
                        ? DEFAULT_RISK_SCORE_RANGE
                        : { min: CRITICAL_RISK_ISOLATION_THRESHOLD, max: 100 }
                    )
                  }
                  className="hidden"
                >
                  Critical
                </button>
              )}
            </div>
          </div>

          {riskFilterActive && (
            <Tooltip content="Reset risk filter" detail="Restore full 0-100 risk score range" placement="bottom">
              <button
                type="button"
                data-testid="risk-range-reset-btn"
                onClick={() => onRiskScoreRangeChange(DEFAULT_RISK_SCORE_RANGE)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-rose-800 bg-white/90 border border-rose-200 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}
