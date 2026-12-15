import {
  ArrowUpDown,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Layers,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CorporateEntity, Corporation, EntityType } from '../types/corporate';
import {
  BATCH_RISK_CATEGORIES,
  BATCH_RISK_CATEGORY_BY_ID,
  COMPLIANCE_FRAMEWORK_BY_ID,
  COMPLIANCE_FRAMEWORKS,
  getEntityComplianceTag,
  summarizeCorporationComplianceTags,
  type BatchComplianceTagStore,
  type BatchRiskCategory,
  type ComplianceFrameworkId,
} from '../utils/batchComplianceTagging';
import {
  buildDirectoryCsv,
  buildDirectoryCsvFilename,
  triggerCsvDownload,
} from '../utils/directoryExport';
import {
  computeCorporationEntityEsgMap,
  type EntityEsgGrade,
} from '../utils/entityEsgRating';
import { ENTITY_VISUALS } from '../utils/entityStyles';
import { buildNestedHierarchyIndex } from '../utils/nestedStructure';
import { screenCorporationSanctions } from '../utils/sanctionsScreening';

interface DirectoryTableProps {
  corporation: Corporation;
  selectedEntityId: string;
  complianceTagStore: BatchComplianceTagStore;
  onApplyBatchTags: (input: {
    entityIds: string[];
    frameworkIds: ComplianceFrameworkId[];
    riskCategory: BatchRiskCategory;
    mode: 'merge' | 'replace';
  }) => void;
  onRemoveBatchFrameworks: (input: {
    entityIds: string[];
    frameworkIds: ComplianceFrameworkId[];
  }) => void;
  onClearBatchTags: (entityIds: string[]) => void;
  onExportNestedHierarchyPdf: () => {
    filename: string;
    pageCount: number;
    entityCount: number;
    maxDepth: number;
  };
  onSelectEntity: (entityId: string) => void;
  onInspectOnMap: (entityId: string) => void;
}

type SortField = 'name' | 'type' | 'esgScore' | 'ownershipPct' | 'sinceYear';
type FrameworkFilterValue = 'all' | 'tagged' | 'untagged' | ComplianceFrameworkId;
type EsgFilterValue = 'all' | 'leaders' | 'laggards' | EntityEsgGrade;

export function DirectoryTable({
  corporation,
  selectedEntityId,
  complianceTagStore,
  onApplyBatchTags,
  onRemoveBatchFrameworks,
  onClearBatchTags,
  onExportNestedHierarchyPdf,
  onSelectEntity,
  onInspectOnMap,
}: DirectoryTableProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntityType>('all');
  const [frameworkFilter, setFrameworkFilter] = useState<FrameworkFilterValue>('all');
  const [esgFilter, setEsgFilter] = useState<EsgFilterValue>('all');
  const [sortField, setSortField] = useState<SortField>('type');
  const [sortAsc, setSortAsc] = useState(true);

  // Batch Risk Tagging selection & configuration state
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [isWorkbenchOpen, setIsWorkbenchOpen] = useState<boolean>(false);
  const [activeFrameworks, setActiveFrameworks] = useState<ComplianceFrameworkId[]>([
    'oecd-pillar-two',
  ]);
  const [activeRiskCategory, setActiveRiskCategory] =
    useState<BatchRiskCategory>('elevated');
  const [assignmentMode, setAssignmentMode] = useState<'merge' | 'replace'>('merge');
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);

  const [exportStatus, setExportStatus] = useState<{
    kind: 'csv' | 'pdf';
    detail: string;
  } | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const batchFeedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setExportStatus(null);
    setSelectedBatchIds([]);
    setIsWorkbenchOpen(false);
    setBatchFeedback(null);
    setFrameworkFilter('all');
    setEsgFilter('all');
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      if (batchFeedbackTimerRef.current !== null) {
        window.clearTimeout(batchFeedbackTimerRef.current);
      }
    };
  }, [corporation.id]);

  const typeOrder: Record<EntityType, number> = {
    parent: 0,
    subsidiary: 1,
    partner: 2,
    executive: 3,
    board: 4,
  };

  const sanctionsByEntityId = useMemo(
    () => screenCorporationSanctions(corporation).resultsByEntityId,
    [corporation]
  );

  const hierarchyIndex = useMemo(
    () =>
      buildNestedHierarchyIndex(
        corporation.entities,
        corporation.edges,
        corporation.rootEntityId
      ),
    [corporation.edges, corporation.entities, corporation.rootEntityId]
  );

  const tagSummary = useMemo(
    () => summarizeCorporationComplianceTags(complianceTagStore, corporation),
    [complianceTagStore, corporation]
  );

  const entityEsgMap = useMemo(
    () => computeCorporationEntityEsgMap(corporation),
    [corporation]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = corporation.entities.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;

      const entityTag = getEntityComplianceTag(
        complianceTagStore,
        corporation.id,
        e.id
      );
      const hasTags = Boolean(entityTag && entityTag.frameworkIds.length > 0);

      if (frameworkFilter === 'tagged' && !hasTags) return false;
      if (frameworkFilter === 'untagged' && hasTags) return false;
      if (
        frameworkFilter !== 'all' &&
        frameworkFilter !== 'tagged' &&
        frameworkFilter !== 'untagged'
      ) {
        if (!entityTag || !entityTag.frameworkIds.includes(frameworkFilter)) {
          return false;
        }
      }

      const esgRating = entityEsgMap.get(e.id);
      if (esgFilter !== 'all') {
        if (!esgRating) return false;
        if (esgFilter === 'leaders' && esgRating.tier !== 'Leader') return false;
        if (esgFilter === 'laggards' && esgRating.tier !== 'Laggard') return false;
        if (
          esgFilter !== 'leaders' &&
          esgFilter !== 'laggards' &&
          esgRating.grade !== esgFilter
        ) {
          return false;
        }
      }

      if (q) {
        const tagSearchTokens = entityTag
          ? `${entityTag.riskCategory} ${entityTag.frameworkIds
              .map((id) => COMPLIANCE_FRAMEWORK_BY_ID[id]?.shortLabel ?? '')
              .join(' ')}`
          : '';
        const esgTokens = esgRating
          ? `esg ${esgRating.grade} ${esgRating.tier} ${esgRating.primaryDriver}`
          : '';
        const hay =
          `${e.name} ${e.roleOrSector} ${e.jurisdiction} ${e.summary} ${tagSearchTokens} ${esgTokens}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortField === 'type') {
        cmp = typeOrder[a.type] - typeOrder[b.type] || a.name.localeCompare(b.name);
      } else if (sortField === 'esgScore') {
        const aScore = entityEsgMap.get(a.id)?.score ?? -1;
        const bScore = entityEsgMap.get(b.id)?.score ?? -1;
        cmp = bScore - aScore || a.name.localeCompare(b.name);
      } else if (sortField === 'ownershipPct') {
        cmp = (b.ownershipPct ?? -1) - (a.ownershipPct ?? -1);
      } else if (sortField === 'sinceYear') {
        cmp = (a.sinceYear ?? 9999) - (b.sinceYear ?? 9999);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [
    complianceTagStore,
    corporation.entities,
    corporation.id,
    entityEsgMap,
    esgFilter,
    frameworkFilter,
    query,
    sortAsc,
    sortField,
    typeFilter,
  ]);

  const selectedBatchSet = useMemo(
    () => new Set(selectedBatchIds),
    [selectedBatchIds]
  );

  const visibleSubsidiaryIds = useMemo(
    () => rows.filter((e) => e.type === 'subsidiary').map((e) => e.id),
    [rows]
  );

  const allVisibleIds = useMemo(() => rows.map((e) => e.id), [rows]);

  const allVisibleSelected =
    allVisibleIds.length > 0 &&
    allVisibleIds.every((id) => selectedBatchSet.has(id));

  const allVisibleSubsidiariesSelected =
    visibleSubsidiaryIds.length > 0 &&
    visibleSubsidiaryIds.every((id) => selectedBatchSet.has(id));

  const selectedSubsidiaryCount = useMemo(() => {
    const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
    return selectedBatchIds.filter(
      (id) => entityMap.get(id)?.type === 'subsidiary'
    ).length;
  }, [corporation.entities, selectedBatchIds]);

  const showTimedExportStatus = (kind: 'csv' | 'pdf', detail: string) => {
    setExportStatus({ kind, detail });
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setExportStatus(null);
      resetTimerRef.current = null;
    }, 3600);
  };

  const showTimedBatchFeedback = (message: string) => {
    setBatchFeedback(message);
    if (batchFeedbackTimerRef.current !== null) {
      window.clearTimeout(batchFeedbackTimerRef.current);
    }
    batchFeedbackTimerRef.current = window.setTimeout(() => {
      setBatchFeedback(null);
      batchFeedbackTimerRef.current = null;
    }, 4000);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleToggleRowBatchSelect = (entityId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(entityId)
        ? prev.filter((id) => id !== entityId)
        : [...prev, entityId]
    );
  };

  const handleToggleAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(allVisibleIds);
      setSelectedBatchIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedBatchIds((prev) =>
        Array.from(new Set([...prev, ...allVisibleIds]))
      );
    }
  };

  const handleToggleVisibleSubsidiaries = () => {
    if (allVisibleSubsidiariesSelected) {
      const subSet = new Set(visibleSubsidiaryIds);
      setSelectedBatchIds((prev) => prev.filter((id) => !subSet.has(id)));
    } else {
      setSelectedBatchIds((prev) =>
        Array.from(new Set([...prev, ...visibleSubsidiaryIds]))
      );
    }
  };

  const handleToggleFrameworkChoice = (frameworkId: ComplianceFrameworkId) => {
    setActiveFrameworks((prev) =>
      prev.includes(frameworkId)
        ? prev.filter((id) => id !== frameworkId)
        : [...prev, frameworkId]
    );
  };

  const handleApplyBatch = () => {
    if (selectedBatchIds.length === 0 || activeFrameworks.length === 0) return;
    onApplyBatchTags({
      entityIds: selectedBatchIds,
      frameworkIds: activeFrameworks,
      riskCategory: activeRiskCategory,
      mode: assignmentMode,
    });
    const fwLabels = activeFrameworks
      .map((id) => COMPLIANCE_FRAMEWORK_BY_ID[id].shortLabel)
      .join(', ');
    const riskLabel = BATCH_RISK_CATEGORY_BY_ID[activeRiskCategory].shortLabel;
    showTimedBatchFeedback(
      `Tagged ${selectedBatchIds.length} ${
        selectedBatchIds.length === 1 ? 'entity' : 'entities'
      } under ${fwLabels} (${riskLabel})`
    );
  };

  const handleRemoveFrameworksFromBatch = () => {
    if (selectedBatchIds.length === 0 || activeFrameworks.length === 0) return;
    onRemoveBatchFrameworks({
      entityIds: selectedBatchIds,
      frameworkIds: activeFrameworks,
    });
    const fwLabels = activeFrameworks
      .map((id) => COMPLIANCE_FRAMEWORK_BY_ID[id].shortLabel)
      .join(', ');
    showTimedBatchFeedback(
      `Removed ${fwLabels} from ${selectedBatchIds.length} selected ${
        selectedBatchIds.length === 1 ? 'entity' : 'entities'
      }`
    );
  };

  const handleClearTagsFromBatch = () => {
    if (selectedBatchIds.length === 0) return;
    onClearBatchTags(selectedBatchIds);
    showTimedBatchFeedback(
      `Cleared compliance tags on ${selectedBatchIds.length} selected ${
        selectedBatchIds.length === 1 ? 'entity' : 'entities'
      }`
    );
  };

  const handleExportCsv = () => {
    if (rows.length === 0) return;
    const csv = buildDirectoryCsv(corporation, rows, complianceTagStore);
    const filename = buildDirectoryCsvFilename(corporation, typeFilter, query);
    triggerCsvDownload(csv, filename);
    showTimedExportStatus(
      'csv',
      `Downloaded ${filename} (${rows.length} ${rows.length === 1 ? 'row' : 'rows'})`
    );
  };

  const handleExportHierarchyPdf = () => {
    const result = onExportNestedHierarchyPdf();
    showTimedExportStatus(
      'pdf',
      `Downloaded ${result.filename} (${result.entityCount} entities · ${result.maxDepth + 1} tiers)`
    );
  };

  return (
    <div
      data-testid="directory-view"
      className="flex-1 flex flex-col bg-transparent overflow-hidden p-3.5 lg:p-5 gap-3.5"
    >
      {/* Frosted Liquid Glass Toolbar Card */}
      <div className="m3-glass-card px-4 sm:px-5 py-3.5 space-y-3 shrink-0">
        {/* Top Row: Title & Primary Export Actions (Hierarchy PDF + CSV) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-950">
              {corporation.name} Entity Directory
            </h1>
            <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-1.5">
              <span>{corporation.structureType}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums">
                {rows.length} of {corporation.entities.length} records
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="directory-tagged-summary-count"
                className="font-mono tabular-nums text-indigo-800 font-medium"
              >
                {tagSummary.totalTaggedEntities} compliance-tagged
              </span>
              {exportStatus && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    data-testid="directory-export-feedback"
                    className="font-medium text-emerald-700"
                  >
                    {exportStatus.detail}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="directory-export-hierarchy-pdf"
              onClick={handleExportHierarchyPdf}
              aria-label={`Export ${corporation.name} full nested hierarchy report as PDF`}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportStatus?.kind === 'pdf' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Hierarchy PDF Downloaded</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export Hierarchy PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="directory-export-csv"
              data-export-count={rows.length}
              disabled={rows.length === 0}
              onClick={handleExportCsv}
              aria-label={`Export ${rows.length} visible directory records to CSV`}
              className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
            >
              {exportStatus?.kind === 'csv' ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Exported CSV ({rows.length})</span>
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

        {/* Middle Row: Search Input, Category Filter Pills & Compliance Framework Filter */}
        <div className="pt-2.5 border-t border-slate-200/60 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[170px] max-w-[250px]">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="directory-filter-input" className="sr-only">
                Filter entities in directory
              </label>
              <input
                id="directory-filter-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter directory or tags..."
                className="m3-glass-input w-full pl-9 pr-3.5 py-1.5 text-xs sm:text-sm rounded-full text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="directory-framework-filter"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                Framework:
              </label>
              <select
                id="directory-framework-filter"
                data-testid="directory-framework-filter"
                value={frameworkFilter}
                onChange={(e) =>
                  setFrameworkFilter(e.target.value as FrameworkFilterValue)
                }
                className="m3-glass-input px-3 py-1.5 text-xs font-medium rounded-full text-slate-800 cursor-pointer"
              >
                <option value="all">All Frameworks</option>
                <option value="tagged">
                  Tagged Only ({tagSummary.totalTaggedEntities})
                </option>
                <option value="untagged">Untagged Only</option>
                {COMPLIANCE_FRAMEWORKS.map((fw) => (
                  <option key={fw.id} value={fw.id}>
                    {fw.shortLabel} ({tagSummary.countsByFramework[fw.id]})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="directory-esg-filter"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                ESG:
              </label>
              <select
                id="directory-esg-filter"
                data-testid="directory-esg-filter"
                value={esgFilter}
                onChange={(e) => setEsgFilter(e.target.value as EsgFilterValue)}
                className="m3-glass-input px-3 py-1.5 text-xs font-medium rounded-full text-slate-800 cursor-pointer"
              >
                <option value="all">All ESG Grades</option>
                <option value="leaders">Leaders (AAA / AA)</option>
                <option value="AAA">AAA</option>
                <option value="AA">AA</option>
                <option value="A">A</option>
                <option value="BBB">BBB</option>
                <option value="laggards">Laggards (BB / B)</option>
              </select>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter directory by entity type"
            className="m3-glass-pill-group flex items-center gap-0.5 p-1 rounded-full shrink-0 overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'subsidiary', label: 'Subsidiaries' },
                { id: 'executive', label: 'Executives' },
                { id: 'board', label: 'Board' },
                { id: 'partner', label: 'Partners' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`directory-filter-${tab.id}`}
                aria-pressed={typeFilter === tab.id}
                onClick={() => setTypeFilter(tab.id)}
                className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === tab.id
                    ? 'm3-glass-pill-active font-semibold'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Batch Risk & Compliance Framework Tagging Workbench */}
        <div
          data-testid="batch-risk-tagging-panel"
          className="pt-2.5 border-t border-slate-200/60 space-y-2.5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs min-w-0">
              <span className="font-display font-bold text-slate-900 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                <span>Batch Risk &amp; Compliance Tagging</span>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span
                data-testid="batch-selected-counter"
                className="font-mono text-xs font-semibold text-indigo-900 tabular-nums"
              >
                {selectedBatchIds.length} selected
                {selectedSubsidiaryCount > 0
                  ? ` (${selectedSubsidiaryCount} ${
                      selectedSubsidiaryCount === 1 ? 'subsidiary' : 'subsidiaries'
                    })`
                  : ''}
              </span>

              {batchFeedback && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span
                    data-testid="batch-tagging-feedback"
                    className="text-emerald-700 font-medium"
                  >
                    {batchFeedback}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <button
                type="button"
                data-testid="batch-select-subsidiaries-btn"
                disabled={visibleSubsidiaryIds.length === 0}
                onClick={handleToggleVisibleSubsidiaries}
                className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/75 border border-slate-200/90 text-slate-700 hover:text-slate-950 hover:bg-white transition-colors whitespace-nowrap disabled:opacity-45 cursor-pointer"
              >
                {allVisibleSubsidiariesSelected
                  ? `Deselect Subsidiaries (${visibleSubsidiaryIds.length})`
                  : `Select Subsidiaries (${visibleSubsidiaryIds.length})`}
              </button>

              {selectedBatchIds.length > 0 ? (
                <button
                  type="button"
                  data-testid="batch-clear-selection-btn"
                  onClick={() => setSelectedBatchIds([])}
                  className="px-2.5 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-white/70 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Clear Selection
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="toggle-batch-workbench-btn"
                  aria-expanded={isWorkbenchOpen}
                  onClick={() => setIsWorkbenchOpen((prev) => !prev)}
                  className="px-2.5 py-1 rounded-full text-xs font-semibold text-indigo-800 bg-indigo-50/80 border border-indigo-200/70 hover:bg-indigo-100/80 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isWorkbenchOpen ? 'Hide Frameworks' : 'Configure Frameworks'}
                </button>
              )}
            </div>
          </div>

          {(selectedBatchIds.length > 0 || isWorkbenchOpen) && (
            <div className="space-y-2 min-w-0">
              {/* Multi-select Compliance Framework Toggle Buttons */}
              <div
                role="group"
                aria-label="Select compliance frameworks for batch categorization"
                className="flex flex-wrap items-center gap-1.5 min-w-0"
              >
                {COMPLIANCE_FRAMEWORKS.map((fw) => {
                  const isSelected = activeFrameworks.includes(fw.id);
                  return (
                    <button
                      key={fw.id}
                      type="button"
                      data-testid={`batch-framework-${fw.id}`}
                      aria-pressed={isSelected}
                      title={`${fw.fullName} - ${fw.scopeSummary}`}
                      onClick={() => handleToggleFrameworkChoice(fw.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-700 text-white shadow-xs'
                          : 'bg-white/75 border border-slate-200/85 text-slate-700 hover:text-slate-950 hover:bg-white'
                      }`}
                    >
                      {fw.shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Risk Posture Selector, Merge/Replace Mode & Batch Action Buttons (wraps cleanly without clipping) */}
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <label htmlFor="batch-risk-posture-select" className="sr-only">
                    Batch risk categorization posture
                  </label>
                  <select
                    id="batch-risk-posture-select"
                    data-testid="batch-risk-category-select"
                    value={activeRiskCategory}
                    onChange={(e) =>
                      setActiveRiskCategory(e.target.value as BatchRiskCategory)
                    }
                    className="m3-glass-input px-2.5 py-1 text-xs font-semibold rounded-full text-slate-800 cursor-pointer max-w-full"
                  >
                    {BATCH_RISK_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        Risk: {cat.label}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="batch-assignment-mode-select" className="sr-only">
                    Framework tag assignment mode
                  </label>
                  <select
                    id="batch-assignment-mode-select"
                    data-testid="batch-assignment-mode-select"
                    value={assignmentMode}
                    onChange={(e) =>
                      setAssignmentMode(e.target.value as 'merge' | 'replace')
                    }
                    className="m3-glass-input px-2.5 py-1 text-xs font-medium rounded-full text-slate-700 cursor-pointer"
                  >
                    <option value="merge">Merge Tags</option>
                    <option value="replace">Replace Tags</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    data-testid="batch-apply-tags-btn"
                    disabled={
                      selectedBatchIds.length === 0 || activeFrameworks.length === 0
                    }
                    onClick={handleApplyBatch}
                    className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Apply Batch Tags
                      {selectedBatchIds.length > 0
                        ? ` (${selectedBatchIds.length})`
                        : ''}
                    </span>
                  </button>

                  {selectedBatchIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        data-testid="batch-remove-frameworks-btn"
                        disabled={activeFrameworks.length === 0}
                        onClick={handleRemoveFrameworksFromBatch}
                        title="Remove highlighted frameworks from selected entities"
                        className="px-2.5 py-1.5 rounded-full text-xs font-semibold bg-white/80 border border-slate-200 text-slate-700 hover:text-slate-950 hover:bg-white whitespace-nowrap disabled:opacity-40 cursor-pointer"
                      >
                        Remove Framework
                      </button>

                      <button
                        type="button"
                        data-testid="batch-clear-tags-btn"
                        onClick={handleClearTagsFromBatch}
                        aria-label="Clear all compliance tags on selected entities"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-white/80 border border-slate-200 text-red-700 hover:bg-red-50 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Clear Tags</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {activeFrameworks.length === 0 && (
                <p
                  data-testid="batch-framework-validation-msg"
                  className="text-[11px] font-medium text-amber-700"
                >
                  Select at least one compliance framework above to apply batch categorization.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Liquid Glass Data Table Sheet */}
      <div className="m3-glass-card flex-1 overflow-auto">
        {rows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-800">
              No matching directory entries.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setTypeFilter('all');
                setFrameworkFilter('all');
                setEsgFilter('all');
              }}
              className="mt-3 m3-expressive-btn-tonal px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
            >
              Clear directory filters
            </button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead className="bg-white/85 backdrop-blur-xl sticky top-0 z-10 border-b border-slate-200/75">
              <tr className="text-xs font-semibold text-slate-500">
                <th className="py-3 pl-5 pr-2 w-10">
                  <input
                    type="checkbox"
                    data-testid="directory-select-all-checkbox"
                    checked={allVisibleSelected}
                    onChange={handleToggleAllVisible}
                    aria-label="Select all visible directory entities for batch tagging"
                    className="w-4 h-4 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600 cursor-pointer align-middle"
                  />
                </th>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Entity / Individual</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('type')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Category</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    data-testid="directory-sort-esg-btn"
                    onClick={() => toggleSort('esgScore')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>ESG Rating</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-4">Compliance Frameworks &amp; Risk Tag</th>
                <th className="py-3 px-3">Jurisdiction</th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('ownershipPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Stake</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('sinceYear')}
                    className="inline-flex items-center gap-1 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Since</span>
                    <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="py-3 pl-3 pr-5 text-right">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 text-sm">
              {rows.map((entity: CorporateEntity) => {
                const isSelected = entity.id === selectedEntityId;
                const isBatchChecked = selectedBatchSet.has(entity.id);
                const visual = ENTITY_VISUALS[entity.type];
                const sanctions = sanctionsByEntityId[entity.id];
                const depth = hierarchyIndex.depthByEntityId.get(entity.id) ?? 0;
                const parentId = hierarchyIndex.parentByEntityId.get(entity.id);
                const parentName = parentId
                  ? corporation.entities.find((e) => e.id === parentId)?.name
                  : undefined;
                const tagRecord = getEntityComplianceTag(
                  complianceTagStore,
                  corporation.id,
                  entity.id
                );
                const riskMeta = tagRecord
                  ? BATCH_RISK_CATEGORY_BY_ID[tagRecord.riskCategory]
                  : null;
                const esgRating =
                  entity.type === 'subsidiary' || entity.type === 'partner'
                    ? entityEsgMap.get(entity.id)
                    : undefined;

                return (
                  <tr
                    key={entity.id}
                    onClick={() => onSelectEntity(entity.id)}
                    className={`cursor-pointer transition-colors ${
                      isBatchChecked
                        ? 'bg-indigo-100/70'
                        : isSelected
                          ? 'bg-indigo-50/75'
                          : 'hover:bg-white/65'
                    }`}
                  >
                    <td
                      className="py-2.5 pl-5 pr-2 w-10"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        data-testid={`directory-row-checkbox-${entity.id}`}
                        checked={isBatchChecked}
                        onChange={() => handleToggleRowBatchSelect(entity.id)}
                        aria-label={`Select ${entity.name} for batch compliance tagging`}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600 cursor-pointer align-middle"
                      />
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-900">
                          {entity.name}
                        </span>
                        {depth >= 2 && (
                          <span className="font-mono text-[11px] text-indigo-700 tabular-nums">
                            T{depth}
                            {parentName ? ` · ${parentName}` : ''}
                          </span>
                        )}
                        {sanctions?.hasPotentialMatch && (
                          <span
                            data-testid="directory-sanctions-badge"
                            title={`Potential match: ${sanctions.authorities.join(', ')}`}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
                              sanctions.status === 'high-confidence-match'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            <ShieldAlert
                              className="w-3 h-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Sanctions Review</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 truncate max-w-[300px]">
                        {entity.roleOrSector}
                      </div>
                    </td>
                    <td
                      className={`py-2.5 px-3 text-xs font-semibold whitespace-nowrap ${visual.accentTextClass}`}
                    >
                      {visual.shortLabel}
                    </td>
                    <td
                      data-testid={`directory-esg-cell-${entity.id}`}
                      className="py-2.5 px-3 whitespace-nowrap"
                    >
                      {esgRating ? (
                        <div
                          data-testid={`directory-esg-badge-${entity.id}`}
                          title={`ESG ${esgRating.grade} (${esgRating.score}/100 · ${esgRating.tier}) - E:${esgRating.eScore} S:${esgRating.sScore} G:${esgRating.gScore} · ${esgRating.primaryDriver}`}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold tabular-nums ${esgRating.surfaceClass} ${esgRating.textClass}`}
                          >
                            <span>{esgRating.grade}</span>
                            <span className="opacity-50" aria-hidden="true">
                              ·
                            </span>
                            <span>{esgRating.score}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {esgRating.tier}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td
                      data-testid={`directory-compliance-cell-${entity.id}`}
                      className="py-2.5 px-4 text-xs"
                    >
                      {tagRecord && tagRecord.frameworkIds.length > 0 && riskMeta ? (
                        <div className="space-y-0.5">
                          <div className={`font-semibold ${riskMeta.textClass}`}>
                            {riskMeta.label}
                          </div>
                          <div className="text-slate-700 leading-snug">
                            {tagRecord.frameworkIds
                              .map(
                                (fwId) =>
                                  COMPLIANCE_FRAMEWORK_BY_ID[fwId]?.shortLabel ??
                                  fwId
                              )
                              .join(' · ')}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">Untagged</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-xs">
                      {entity.jurisdiction}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {entity.ownershipPct !== undefined
                        ? `${entity.ownershipPct}%`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {entity.sinceYear ?? '-'}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectOnMap(entity.id);
                        }}
                        aria-label={`Locate ${entity.name} on structure map`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <span>View</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
