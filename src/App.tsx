import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddEntityModal } from './components/AddEntityModal';
import { ConflictWatchView } from './components/ConflictWatchView';
import { CorporateOfficesView } from './components/CorporateOfficesView';
import { CorporationSidebar } from './components/CorporationSidebar';
import { DirectoryTable } from './components/DirectoryTable';
import {
  EntityInspector,
  type InspectorTabId,
} from './components/EntityInspector';
import { EntityReportModal } from './components/EntityReportModal';
import { InterlocksView } from './components/InterlocksView';
import { InvestmentFirmsView } from './components/InvestmentFirmsView';
import { IpoCalendarView } from './components/IpoCalendarView';
import { MapToolbar, type FilterPreset } from './components/MapToolbar';
import {
  NetworkGraph,
  type GraphDiagramExportHandler,
} from './components/NetworkGraph';
import { PanelResizeHandle } from './components/PanelResizeHandle';
import { RiskAlertToaster } from './components/RiskAlertToaster';
import { StrategicMaSimulatorModal } from './components/StrategicMaSimulatorModal';
import { SummaryDashboard } from './components/SummaryDashboard';
import {
  TimelineView,
  type TimelineLaunchRequest,
} from './components/TimelineView';
import { TopBar } from './components/TopBar';
import { INITIAL_CORPORATIONS } from './data/corporations';
import { useBackgroundRiskScoring } from './hooks/useBackgroundRiskScoring';
import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  EntityType,
  LayoutMode,
  NewEntityInput,
  RelationshipKind,
  WorkspaceView,
} from './types/corporate';
import type { AggregatedCorporationRisk } from './utils/aggregatedRisk';
import {
  ALL_ENTITY_TYPES,
  countEntitiesByType,
  filterCorporationGraph,
  findMatchingEntityIds,
  findShortestPath,
} from './utils/graphQueries';
import {
  parsePinnedWatchlistJson,
  PINNED_WATCHLIST_STORAGE_KEY,
  togglePinnedCorporation,
  togglePinnedSector,
  type CanonicalSectorKey,
  type PinnedWatchlistState,
} from './utils/pinnedWatchlist';
import {
  applyRelationshipModification,
  evaluateRiskThresholdAlert,
  type RelationshipUpdateInput,
  type RiskAlertNotification,
} from './utils/riskNotifications';
import {
  applyBatchComplianceTags,
  BATCH_COMPLIANCE_STORAGE_KEY,
  clearBatchComplianceTags,
  parseBatchComplianceTagStoreJson,
  removeBatchComplianceFrameworks,
  type BatchComplianceTagStore,
  type BatchRiskCategory,
  type ComplianceFrameworkId,
} from './utils/batchComplianceTagging';
import type { PolicyToggleKey } from './utils/impactSimulation';
import { downloadFullNestedHierarchyReportPdf } from './utils/nestedHierarchyReportPdf';
import { computeGraphRiskHeatmap } from './utils/riskHeatmap';
import {
  computeRiskHistogramBuckets,
  DEFAULT_RISK_SCORE_RANGE,
  filterGraphByRiskScoreRange,
  findRiskMatchingEntityIds,
  isRiskRangeActive,
  summarizeRiskRangeStats,
  type RiskScoreRange,
} from './utils/riskRangeFilter';
import {
  clampPanelWidths,
  DEFAULT_LEFT_PANEL_WIDTH,
  DEFAULT_RIGHT_PANEL_WIDTH,
  MAX_LEFT_PANEL_WIDTH,
  MAX_RIGHT_PANEL_WIDTH,
  MIN_LEFT_PANEL_WIDTH,
  MIN_RIGHT_PANEL_WIDTH,
  PANEL_WIDTHS_STORAGE_KEY,
  parseStoredPanelWidths,
  type WorkspacePanelWidths,
} from './utils/panelLayout';
import {
  buildNestedHierarchyIndex,
  filterGraphByNestedExpansion,
  getEnrichedCorporationWithNestedStructure,
} from './utils/nestedStructure';
import {
  applyVoiceImpactCommand,
  IMPACT_POLICY_VOICE_RULES,
  type VoiceImpactSimulationAction,
} from './utils/voiceCommandMatcher';

export default function App() {
  const [corporations, setCorporations] = useState<Corporation[]>(() =>
    INITIAL_CORPORATIONS.map((corp) => getEnrichedCorporationWithNestedStructure(corp))
  );
  const [activeCorporationId, setActiveCorporationId] = useState<string>(
    INITIAL_CORPORATIONS[0].id
  );
  const [selectedEntityId, setSelectedEntityId] = useState<string>(
    INITIAL_CORPORATIONS[0].rootEntityId
  );
  const [expandedNestedByCorp, setExpandedNestedByCorp] = useState<Record<string, string[]>>({});
  const [activeView, setActiveView] = useState<WorkspaceView>('map');
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('constellation');
  const [filterPreset, setFilterPreset] = useState<FilterPreset>('all');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [traceTargetId, setTraceTargetId] = useState<string>('');
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isStrategicMaModalOpen, setIsStrategicMaModalOpen] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isMobileInspectorOpen, setIsMobileInspectorOpen] = useState<boolean>(false);
  const [calmMode, setCalmMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pycentric_calm_mode') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.calm = calmMode ? 'true' : 'false';
    }
    try {
      localStorage.setItem('pycentric_calm_mode', String(calmMode));
    } catch {
      // ignore storage errors
    }
  }, [calmMode]);
  const [riskAlerts, setRiskAlerts] = useState<RiskAlertNotification[]>([]);
  const [riskAlertHistory, setRiskAlertHistory] = useState<RiskAlertNotification[]>([]);
  const [simulatedCorpRisk, setSimulatedCorpRisk] = useState<AggregatedCorporationRisk | null>(
    null
  );
  const [impactPolicies, setImpactPolicies] = useState<PolicyToggleKey[]>([]);
  const [voiceImpactFeedback, setVoiceImpactFeedback] = useState<string | null>(null);
  const [pinnedWatchlist, setPinnedWatchlist] = useState<PinnedWatchlistState>(() => {
    const validIds = new Set(INITIAL_CORPORATIONS.map((c) => c.id));
    if (typeof window === 'undefined') {
      return { pinnedCorporationIds: [], pinnedSectorKeys: [] };
    }
    try {
      return parsePinnedWatchlistJson(
        window.localStorage.getItem(PINNED_WATCHLIST_STORAGE_KEY),
        validIds
      );
    } catch {
      return { pinnedCorporationIds: [], pinnedSectorKeys: [] };
    }
  });

  const [complianceTagStore, setComplianceTagStore] =
    useState<BatchComplianceTagStore>(() => {
      if (typeof window === 'undefined') return {};
      try {
        return parseBatchComplianceTagStoreJson(
          window.localStorage.getItem(BATCH_COMPLIANCE_STORAGE_KEY)
        );
      } catch {
        return {};
      }
    });
  const [hierarchyPdfExported, setHierarchyPdfExported] =
    useState<boolean>(false);
  const [riskHeatmapEnabled, setRiskHeatmapEnabled] = useState<boolean>(false);
  const [riskScoreRange, setRiskScoreRange] = useState<RiskScoreRange>(
    DEFAULT_RISK_SCORE_RANGE
  );
  const [institutionalHighlightEnabled, setInstitutionalHighlightEnabled] =
    useState<boolean>(false);
  const [requestedInspectorTab, setRequestedInspectorTab] = useState<{
    tab: InspectorTabId;
    nonce: number;
  } | null>(null);
  const [timelineLaunchRequest, setTimelineLaunchRequest] =
    useState<TimelineLaunchRequest | null>(null);
  const [exportedDiagramFormat, setExportedDiagramFormat] = useState<
    'svg' | 'png' | null
  >(null);
  const [exportingDiagramFormat, setExportingDiagramFormat] = useState<
    'svg' | 'png' | null
  >(null);
  const graphExportHandleRef = useRef<GraphDiagramExportHandler | null>(null);

  const [panelWidths, setPanelWidths] = useState<WorkspacePanelWidths>(() => {
    if (typeof window === 'undefined') {
      return {
        leftWidth: DEFAULT_LEFT_PANEL_WIDTH,
        rightWidth: DEFAULT_RIGHT_PANEL_WIDTH,
      };
    }
    try {
      return parseStoredPanelWidths(window.localStorage.getItem(PANEL_WIDTHS_STORAGE_KEY));
    } catch {
      return {
        leftWidth: DEFAULT_LEFT_PANEL_WIDTH,
        rightWidth: DEFAULT_RIGHT_PANEL_WIDTH,
      };
    }
  });
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(PANEL_WIDTHS_STORAGE_KEY, JSON.stringify(panelWidths));
    } catch {
      // Ignore storage quota errors
    }
  }, [panelWidths]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        PINNED_WATCHLIST_STORAGE_KEY,
        JSON.stringify(pinnedWatchlist)
      );
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [pinnedWatchlist]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        BATCH_COMPLIANCE_STORAGE_KEY,
        JSON.stringify(complianceTagStore)
      );
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }, [complianceTagStore]);

  const handleTogglePinCorporation = useCallback((corpId: string) => {
    setPinnedWatchlist((prev) => togglePinnedCorporation(prev, corpId));
  }, []);

  const handleTogglePinSector = useCallback((sectorKey: CanonicalSectorKey) => {
    setPinnedWatchlist((prev) => togglePinnedSector(prev, sectorKey));
  }, []);

  const handleOpenFullTimeline = useCallback(
    (mode: 'company' | 'people' | 'rebrands', targetId?: string) => {
      setTimelineLaunchRequest({
        mode,
        personId: mode === 'people' ? targetId : undefined,
        brandId: mode === 'rebrands' ? targetId : undefined,
        nonce: Date.now(),
      });
      setActiveView('timeline');
      setIsMobileInspectorOpen(false);
    },
    []
  );

  const aggregatedRiskByCorp = useBackgroundRiskScoring(corporations);

  const activeCorporation = useMemo(
    () => corporations.find((c) => c.id === activeCorporationId) ?? corporations[0],
    [corporations, activeCorporationId]
  );

  const effectiveRiskByCorp = useMemo(() => {
    if (simulatedCorpRisk && simulatedCorpRisk.corporationId === activeCorporation.id) {
      return {
        ...aggregatedRiskByCorp,
        [activeCorporation.id]: simulatedCorpRisk,
      };
    }
    return aggregatedRiskByCorp;
  }, [aggregatedRiskByCorp, simulatedCorpRisk, activeCorporation.id]);

  const selectedEntity = useMemo(
    () =>
      activeCorporation.entities.find((e) => e.id === selectedEntityId) ??
      activeCorporation.entities.find((e) => e.id === activeCorporation.rootEntityId) ??
      activeCorporation.entities[0],
    [activeCorporation, selectedEntityId]
  );

  const entityCounts = useMemo(
    () => countEntitiesByType(activeCorporation.entities),
    [activeCorporation.entities]
  );

  const activeEntityTypes: EntityType[] = useMemo(() => {
    if (filterPreset === 'all') return ALL_ENTITY_TYPES;
    return ['parent', filterPreset];
  }, [filterPreset]);

  const categoryFilteredGraph = useMemo(
    () =>
      filterCorporationGraph(activeCorporation, {
        entityTypes: activeEntityTypes,
        minOwnershipPct: 0,
        searchQuery: '',
      }),
    [activeCorporation, activeEntityTypes]
  );

  const allCategorySearchMatchIds = useMemo(
    () =>
      findMatchingEntityIds(
        categoryFilteredGraph.entities,
        globalSearch,
        activeCorporation.id
      ),
    [categoryFilteredGraph.entities, globalSearch, activeCorporation.id]
  );

  const activeExpandedSet = useMemo(
    () => new Set(expandedNestedByCorp[activeCorporation.id] ?? []),
    [expandedNestedByCorp, activeCorporation.id]
  );

  const riskHeatmapSummary = useMemo(
    () => computeGraphRiskHeatmap(activeCorporation, complianceTagStore),
    [activeCorporation, complianceTagStore]
  );

  const riskRangeStats = useMemo(
    () => summarizeRiskRangeStats(activeCorporation, riskHeatmapSummary),
    [activeCorporation, riskHeatmapSummary]
  );

  const riskHistogramBuckets = useMemo(
    () => computeRiskHistogramBuckets(activeCorporation, riskHeatmapSummary, 10),
    [activeCorporation, riskHeatmapSummary]
  );

  const riskMatchedEntityIds = useMemo(
    () =>
      findRiskMatchingEntityIds(
        activeCorporation,
        riskHeatmapSummary,
        riskScoreRange
      ),
    [activeCorporation, riskHeatmapSummary, riskScoreRange]
  );

  const forceRevealIds = useMemo(() => {
    const set = new Set<string>([selectedEntity.id]);
    if (traceTargetId) set.add(traceTargetId);
    for (const matchId of allCategorySearchMatchIds) {
      set.add(matchId);
    }
    for (const riskId of riskMatchedEntityIds) {
      set.add(riskId);
    }
    return set;
  }, [allCategorySearchMatchIds, riskMatchedEntityIds, selectedEntity.id, traceTargetId]);

  const nestedFilteredState = useMemo(
    () =>
      filterGraphByNestedExpansion(
        categoryFilteredGraph.entities,
        categoryFilteredGraph.edges,
        activeCorporation.rootEntityId,
        activeExpandedSet,
        forceRevealIds
      ),
    [
      activeCorporation.rootEntityId,
      activeExpandedSet,
      categoryFilteredGraph.edges,
      categoryFilteredGraph.entities,
      forceRevealIds,
    ]
  );

  const fullHierarchyIndex = useMemo(
    () =>
      buildNestedHierarchyIndex(
        activeCorporation.entities,
        activeCorporation.edges,
        activeCorporation.rootEntityId
      ),
    [activeCorporation.edges, activeCorporation.entities, activeCorporation.rootEntityId]
  );

  const riskFilteredResult = useMemo(
    () =>
      filterGraphByRiskScoreRange(
        nestedFilteredState.visibleEntities,
        nestedFilteredState.visibleEdges,
        riskHeatmapSummary,
        riskScoreRange
      ),
    [
      nestedFilteredState.visibleEdges,
      nestedFilteredState.visibleEntities,
      riskHeatmapSummary,
      riskScoreRange,
    ]
  );

  const filteredGraph = useMemo(
    () => ({
      entities: riskFilteredResult.entities,
      edges: riskFilteredResult.edges,
    }),
    [riskFilteredResult.edges, riskFilteredResult.entities]
  );

  const activeFilterLabel = useMemo(() => {
    const base =
      filterPreset === 'subsidiary'
        ? 'Subsidiaries'
        : filterPreset === 'executive'
          ? 'Executives'
          : filterPreset === 'board'
            ? 'Board'
            : filterPreset === 'partner'
              ? 'Partners / JVs'
              : 'All Entities';
    return isRiskRangeActive(riskScoreRange)
      ? `${base} · Risk ${riskScoreRange.min}-${riskScoreRange.max}`
      : base;
  }, [filterPreset, riskScoreRange]);

  const graphSearchMatchIds = useMemo(
    () => findMatchingEntityIds(filteredGraph.entities, globalSearch, activeCorporation.id),
    [filteredGraph.entities, globalSearch, activeCorporation.id]
  );

  const handleToggleNestedNode = useCallback(
    (entityId: string) => {
      setExpandedNestedByCorp((prev) => {
        const current = new Set(prev[activeCorporation.id] ?? []);
        const isCurrentlyExpanded =
          current.has(entityId) || nestedFilteredState.effectiveExpandedIds.has(entityId);

        if (isCurrentlyExpanded) {
          current.delete(entityId);
          // Also collapse any deeper descendants of entityId
          const descIds = fullHierarchyIndex.descendantIdsByEntityId.get(entityId) ?? [];
          for (const dId of descIds) {
            current.delete(dId);
          }
          // If the currently selected entity was inside the collapsed subtree, move selection to entityId
          if (descIds.includes(selectedEntity.id)) {
            setSelectedEntityId(entityId);
          }
        } else {
          // Ensure entityId and any ancestor above it are expanded
          const lineage = fullHierarchyIndex.lineageByEntityId.get(entityId) ?? [];
          for (const anc of lineage) {
            if (anc.id !== activeCorporation.rootEntityId) {
              current.add(anc.id);
            }
          }
          current.add(entityId);
        }

        return {
          ...prev,
          [activeCorporation.id]: Array.from(current),
        };
      });
    },
    [
      activeCorporation.id,
      activeCorporation.rootEntityId,
      fullHierarchyIndex.descendantIdsByEntityId,
      fullHierarchyIndex.lineageByEntityId,
      nestedFilteredState.effectiveExpandedIds,
      selectedEntity.id,
    ]
  );

  const handleExpandAllNested = useCallback(() => {
    setExpandedNestedByCorp((prev) => ({
      ...prev,
      [activeCorporation.id]: fullHierarchyIndex.expandableParentIds,
    }));
  }, [activeCorporation.id, fullHierarchyIndex.expandableParentIds]);

  const handleCollapseAllNested = useCallback(() => {
    setExpandedNestedByCorp((prev) => ({
      ...prev,
      [activeCorporation.id]: [],
    }));
    const selectedDepth = fullHierarchyIndex.depthByEntityId.get(selectedEntity.id) ?? 1;
    if (selectedDepth >= 2) {
      const lineage = fullHierarchyIndex.lineageByEntityId.get(selectedEntity.id) ?? [];
      const tier1Ancestor = lineage[1];
      setSelectedEntityId(tier1Ancestor?.id ?? activeCorporation.rootEntityId);
    }
  }, [
    activeCorporation.id,
    activeCorporation.rootEntityId,
    fullHierarchyIndex.depthByEntityId,
    fullHierarchyIndex.lineageByEntityId,
    selectedEntity.id,
  ]);

  const rootPathIds = useMemo(
    () =>
      findShortestPath(
        activeCorporation.entities,
        activeCorporation.edges,
        activeCorporation.rootEntityId,
        selectedEntity.id
      ),
    [activeCorporation, selectedEntity.id]
  );

  const tracePathIds = useMemo(() => {
    if (!traceTargetId) return [];
    return findShortestPath(
      activeCorporation.entities,
      activeCorporation.edges,
      selectedEntity.id,
      traceTargetId
    );
  }, [activeCorporation, selectedEntity.id, traceTargetId]);

  const highlightedPathIds = traceTargetId ? tracePathIds : rootPathIds;

  const handleSelectCorporation = (corpId: string) => {
    const target = corporations.find((c) => c.id === corpId);
    if (!target) return;
    setActiveCorporationId(target.id);
    setSelectedEntityId(target.rootEntityId);
    setTraceTargetId('');
    setFilterPreset('all');
    setRiskScoreRange(DEFAULT_RISK_SCORE_RANGE);
    setImpactPolicies([]);
    setVoiceImpactFeedback(null);
    setHierarchyPdfExported(false);
  };

  const handleApplyBatchTags = useCallback(
    (input: {
      entityIds: string[];
      frameworkIds: ComplianceFrameworkId[];
      riskCategory: BatchRiskCategory;
      mode: 'merge' | 'replace';
    }) => {
      setComplianceTagStore((prev) =>
        applyBatchComplianceTags(prev, {
          corporationId: activeCorporation.id,
          entityIds: input.entityIds,
          frameworkIds: input.frameworkIds,
          riskCategory: input.riskCategory,
          mode: input.mode,
        })
      );
    },
    [activeCorporation.id]
  );

  const handleRemoveBatchFrameworks = useCallback(
    (input: { entityIds: string[]; frameworkIds: ComplianceFrameworkId[] }) => {
      setComplianceTagStore((prev) =>
        removeBatchComplianceFrameworks(prev, {
          corporationId: activeCorporation.id,
          entityIds: input.entityIds,
          frameworkIds: input.frameworkIds,
        })
      );
    },
    [activeCorporation.id]
  );

  const handleClearBatchTags = useCallback(
    (entityIds: string[]) => {
      setComplianceTagStore((prev) =>
        clearBatchComplianceTags(prev, activeCorporation.id, entityIds)
      );
    },
    [activeCorporation.id]
  );

  const handleExportNestedHierarchyPdf = useCallback(() => {
    const result = downloadFullNestedHierarchyReportPdf(
      activeCorporation,
      complianceTagStore,
      effectiveRiskByCorp[activeCorporation.id]
    );
    setHierarchyPdfExported(true);
    window.setTimeout(() => {
      setHierarchyPdfExported(false);
    }, 3400);
    return {
      filename: result.filename,
      pageCount: result.pageCount,
      entityCount: result.report.totalEntitiesCount,
      maxDepth: result.report.maxHierarchyDepth,
    };
  }, [activeCorporation, complianceTagStore, effectiveRiskByCorp]);

  const handleExportGraphDiagram = useCallback(
    async (format: 'svg' | 'png') => {
      if (!graphExportHandleRef.current) return;
      setExportingDiagramFormat(format);
      try {
        await graphExportHandleRef.current(format);
        setExportedDiagramFormat(format);
        window.setTimeout(() => {
          setExportedDiagramFormat((curr) => (curr === format ? null : curr));
        }, 3200);
      } finally {
        setExportingDiagramFormat(null);
      }
    },
    []
  );

  const handleToggleImpactPolicy = useCallback((key: PolicyToggleKey) => {
    setImpactPolicies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }, []);

  const handleApplyAllImpactPolicies = useCallback(() => {
    setImpactPolicies(IMPACT_POLICY_VOICE_RULES.map((rule) => rule.key));
  }, []);

  const handleResetImpactPolicies = useCallback(() => {
    setImpactPolicies([]);
  }, []);

  const handleTriggerVoiceImpactCommand = useCallback(
    (action: VoiceImpactSimulationAction) => {
      setImpactPolicies((prev) => applyVoiceImpactCommand(prev, action));
      setVoiceImpactFeedback(
        `Voice command "${action.matchedPhrase}" - ${action.summaryLabel}`
      );
      setActiveView('summary');
      window.setTimeout(() => {
        document
          .getElementById('impact-simulation-section')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 110);
    },
    []
  );

  const handleSelectEntity = (entityId: string) => {
    setSelectedEntityId(entityId);
    if (traceTargetId === entityId) {
      setTraceTargetId('');
    }
  };

  const handleJumpToEntity = (corpId: string, entityId: string) => {
    const targetCorp = corporations.find((c) => c.id === corpId);
    setActiveCorporationId(corpId);
    setSelectedEntityId(entityId || targetCorp?.rootEntityId || selectedEntityId);
    setFilterPreset('all');
    setRiskScoreRange(DEFAULT_RISK_SCORE_RANGE);
    setTraceTargetId('');
    setGlobalSearch('');
    setActiveView('map');
  };

  const handleAddEntity = (input: NewEntityInput) => {
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const stakeNum =
      input.ownershipPct && input.ownershipPct.trim() !== ''
        ? Number(input.ownershipPct)
        : undefined;
    const sinceYearNum =
      input.sinceYear && input.sinceYear.trim() !== '' ? Number(input.sinceYear) : undefined;

    const newEntity: CorporateEntity = {
      id,
      name: input.name.trim(),
      type: input.type,
      roleOrSector: input.roleOrSector.trim(),
      jurisdiction: input.jurisdiction.trim(),
      summary:
        input.summary.trim() ||
        `${input.name.trim()} (${input.roleOrSector.trim()}) linked within ${activeCorporation.name}.`,
      ownershipPct: stakeNum,
      sinceYear: sinceYearNum,
      isCustom: true,
    };

    const edgeKind: RelationshipKind =
      input.type === 'subsidiary'
        ? 'owns'
        : input.type === 'executive'
          ? 'leads'
          : input.type === 'board'
            ? 'governs'
            : 'joint-venture';

    const sourceId =
      input.type === 'executive' || input.type === 'board' ? id : input.parentNodeId;
    const targetId =
      input.type === 'executive' || input.type === 'board' ? input.parentNodeId : id;

    const newEdge: CorporateEdge = {
      id: `edge-${id}`,
      source: sourceId,
      target: targetId,
      kind: edgeKind,
      label:
        input.relationshipLabel.trim() ||
        (stakeNum !== undefined ? `${stakeNum}% Stake` : 'Connected'),
      ownershipPct: stakeNum,
    };

    const updatedCorp: Corporation = {
      ...activeCorporation,
      entities: [...activeCorporation.entities, newEntity],
      edges: [...activeCorporation.edges, newEdge],
    };

    const alert = evaluateRiskThresholdAlert(
      activeCorporation,
      updatedCorp,
      'entity-added',
      `${newEntity.name} (${newEntity.jurisdiction})`
    );
    if (alert) {
      setRiskAlerts((prev) => [alert, ...prev].slice(0, 4));
      setRiskAlertHistory((prev) => [alert, ...prev].slice(0, 12));
    }

    setCorporations((prev) =>
      prev.map((corp) => (corp.id === activeCorporation.id ? updatedCorp : corp))
    );

    setFilterPreset('all');
    setSelectedEntityId(id);
    setTraceTargetId('');
  };

  const handleUpdateRelationship = (update: RelationshipUpdateInput) => {
    const modResult = applyRelationshipModification(activeCorporation, update);
    if (!modResult) return;

    const alert = evaluateRiskThresholdAlert(
      activeCorporation,
      modResult.updatedCorporation,
      'relationship-modified',
      modResult.summaryLabel
    );
    if (alert) {
      setRiskAlerts((prev) => [alert, ...prev].slice(0, 4));
      setRiskAlertHistory((prev) => [alert, ...prev].slice(0, 12));
    }

    setCorporations((prev) =>
      prev.map((corp) =>
        corp.id === activeCorporation.id ? modResult.updatedCorporation : corp
      )
    );
  };

  const handleAddRelationship = (input: {
    source: string;
    target: string;
    kind: RelationshipKind;
    ownershipPct?: number;
    label: string;
  }) => {
    const newEdge: CorporateEdge = {
      id: `edge-link-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source: input.source,
      target: input.target,
      kind: input.kind,
      ownershipPct: input.ownershipPct,
      label: input.label,
    };
    const updatedCorp: Corporation = {
      ...activeCorporation,
      edges: [...activeCorporation.edges, newEdge],
    };
    setCorporations((prev) =>
      prev.map((corp) => (corp.id === activeCorporation.id ? updatedCorp : corp))
    );
  };

  const handleDeleteRelationship = (edgeId: string) => {
    setCorporations((prev) =>
      prev.map((corp) =>
        corp.id === activeCorporation.id
          ? {
              ...corp,
              edges: corp.edges.filter((e) => e.id !== edgeId),
            }
          : corp
      )
    );
  };

  const handleDeleteCustomEntity = (entityId: string) => {
    setCorporations((prev) =>
      prev.map((corp) =>
        corp.id === activeCorporation.id
          ? {
              ...corp,
              entities: corp.entities.filter((e) => e.id !== entityId),
              edges: corp.edges.filter((e) => e.source !== entityId && e.target !== entityId),
            }
          : corp
      )
    );
    setSelectedEntityId(activeCorporation.rootEntityId);
    setTraceTargetId('');
  };

  const showLeftPanel =
    activeView !== 'investors' &&
    activeView !== 'ipo-calendar' &&
    activeView !== 'offices' &&
    activeView !== 'conflict-watch';

  const showRightPanel =
    activeView !== 'interlocks' &&
    activeView !== 'summary' &&
    activeView !== 'timeline' &&
    activeView !== 'investors' &&
    activeView !== 'ipo-calendar' &&
    activeView !== 'offices' &&
    activeView !== 'conflict-watch';

  const effectivePanelWidths = useMemo(
    () =>
      clampPanelWidths(panelWidths, Math.max(960, viewportWidth - 20), {
        hasLeftPanel: showLeftPanel,
        hasRightPanel: showRightPanel,
      }),
    [panelWidths, showLeftPanel, showRightPanel, viewportWidth]
  );

  const handleResizeLeftPanel = useCallback(
    (deltaPx: number) => {
      setPanelWidths((prev) =>
        clampPanelWidths(
          { leftWidth: prev.leftWidth + deltaPx, rightWidth: prev.rightWidth },
          Math.max(960, viewportWidth - 20),
          { hasLeftPanel: showLeftPanel, hasRightPanel: showRightPanel, priority: 'left' }
        )
      );
    },
    [showLeftPanel, showRightPanel, viewportWidth]
  );

  const handleResizeRightPanel = useCallback(
    (deltaPx: number) => {
      setPanelWidths((prev) =>
        clampPanelWidths(
          { leftWidth: prev.leftWidth, rightWidth: prev.rightWidth + deltaPx },
          Math.max(960, viewportWidth - 20),
          { hasLeftPanel: showLeftPanel, hasRightPanel: showRightPanel, priority: 'right' }
        )
      );
    },
    [showLeftPanel, showRightPanel, viewportWidth]
  );

  return (
    <div
      data-theme="m3-liquid"
      className="h-dvh flex flex-col m3-liquid-canvas text-slate-900 overflow-hidden lg:p-2.5 lg:gap-2.5"
    >
      <TopBar
        corporations={corporations}
        activeCorporation={activeCorporation}
        activeView={activeView}
        onSelectView={setActiveView}
        onSelectCorporation={handleSelectCorporation}
        onJumpToEntity={handleJumpToEntity}
        onTriggerImpactSimulation={handleTriggerVoiceImpactCommand}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        calmMode={calmMode}
        onToggleCalmMode={() => setCalmMode((prev) => !prev)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden lg:gap-0">
        {showLeftPanel && (
          <>
            <CorporationSidebar
              corporations={corporations}
              activeCorporationId={activeCorporation.id}
              aggregatedRiskByCorp={effectiveRiskByCorp}
              pinnedWatchlist={pinnedWatchlist}
              onTogglePinCorporation={handleTogglePinCorporation}
              onTogglePinSector={handleTogglePinSector}
              globalSearch={globalSearch}
              onGlobalSearchChange={setGlobalSearch}
              onSelectCorporation={handleSelectCorporation}
              onJumpToEntity={handleJumpToEntity}
              isOpenMobile={isMobileSidebarOpen}
              onCloseMobile={() => setIsMobileSidebarOpen(false)}
              desktopWidth={effectivePanelWidths.leftWidth}
            />
            <PanelResizeHandle
              side="left"
              currentWidth={effectivePanelWidths.leftWidth}
              minWidth={MIN_LEFT_PANEL_WIDTH}
              maxWidth={MAX_LEFT_PANEL_WIDTH}
              onResizeDelta={handleResizeLeftPanel}
              onResetWidth={() =>
                setPanelWidths((prev) => ({
                  ...prev,
                  leftWidth: DEFAULT_LEFT_PANEL_WIDTH,
                }))
              }
            />
          </>
        )}

        <main
          className={`flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden relative ${
            activeView === 'map' || activeView === 'directory'
              ? 'lg:rounded-[24px] m3-glass-sheet'
              : ''
          }`}
        >
          {activeView === 'map' && (
            <>
              <MapToolbar
                activeFilter={filterPreset}
                onSelectFilter={setFilterPreset}
                layoutMode={layoutMode}
                onSelectLayout={setLayoutMode}
                counts={entityCounts}
                visibleCount={filteredGraph.entities.length}
                totalCount={activeCorporation.entities.length}
                selectedEntityName={selectedEntity.name}
                onOpenMobileInspector={() => setIsMobileInspectorOpen(true)}
                expandableParentCount={fullHierarchyIndex.expandableParentIds.length}
                expandedParentCount={nestedFilteredState.effectiveExpandedIds.size}
                onExpandAllNested={handleExpandAllNested}
                onCollapseAllNested={handleCollapseAllNested}
                riskHeatmapEnabled={riskHeatmapEnabled}
                onToggleRiskHeatmap={() => setRiskHeatmapEnabled((prev) => !prev)}
                institutionalHighlightEnabled={institutionalHighlightEnabled}
                onToggleInstitutionalHighlight={() =>
                  setInstitutionalHighlightEnabled((prev) => !prev)
                }
                riskScoreRange={riskScoreRange}
                onRiskScoreRangeChange={setRiskScoreRange}
                highRiskThreshold={riskRangeStats.recommendedHighRiskThreshold}
                highRiskEntityCount={riskRangeStats.recommendedHighRiskCount}
                criticalRiskEntityCount={riskRangeStats.criticalCount}
                riskCountsBySeverity={riskRangeStats.countsBySeverity}
                riskHistogramBuckets={riskHistogramBuckets}
                onExportGraphDiagram={(fmt) => void handleExportGraphDiagram(fmt)}
                exportedDiagramFormat={exportedDiagramFormat}
                exportingDiagramFormat={exportingDiagramFormat}
                onExportHierarchyPdf={handleExportNestedHierarchyPdf}
                hierarchyPdfExported={hierarchyPdfExported}
              />
              <NetworkGraph
                corporation={activeCorporation}
                corporationId={activeCorporation.id}
                entities={filteredGraph.entities}
                edges={filteredGraph.edges}
                rootEntityId={activeCorporation.rootEntityId}
                layoutMode={layoutMode}
                filterLabel={activeFilterLabel}
                selectedEntityId={selectedEntity.id}
                highlightedPathIds={highlightedPathIds}
                hasCustomTrace={Boolean(traceTargetId)}
                searchQuery={globalSearch}
                searchMatchIds={graphSearchMatchIds}
                hierarchyIndex={fullHierarchyIndex}
                expandedNodeIds={nestedFilteredState.effectiveExpandedIds}
                riskHeatmapEnabled={riskHeatmapEnabled}
                riskHeatmap={riskHeatmapSummary}
                riskScoreRange={riskScoreRange}
                onResetRiskScoreRange={() =>
                  setRiskScoreRange(DEFAULT_RISK_SCORE_RANGE)
                }
                institutionalHighlightEnabled={institutionalHighlightEnabled}
                onOpenInstitutionalDetails={() => {
                  setRequestedInspectorTab((prev) => ({
                    tab: 'ownership',
                    nonce: (prev?.nonce ?? 0) + 1,
                  }));
                  setIsMobileInspectorOpen(true);
                }}
                exportHandleRef={graphExportHandleRef}
                onToggleExpandNode={handleToggleNestedNode}
                onSelectEntity={(id) => {
                  handleSelectEntity(id);
                }}
                onResetFilters={() => {
                  setFilterPreset('all');
                  setRiskScoreRange(DEFAULT_RISK_SCORE_RANGE);
                }}
                onClearSearch={() => setGlobalSearch('')}
              />

              {/* Mobile Portrait & Landscape Bottom Quick-Inspect Bar */}
              <div
                data-testid="mobile-entity-quickbar"
                className="lg:hidden px-3 py-2 bg-white/85 backdrop-blur-xl border-t border-white/85 flex items-center justify-between gap-2 shrink-0 z-10"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-slate-500 truncate">
                    {activeCorporation.shortName} · {selectedEntity.jurisdiction}
                  </div>
                  <div className="font-display text-xs sm:text-sm font-bold text-slate-950 truncate">
                    {selectedEntity.name}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="mobile-quickbar-companies-btn"
                    onClick={() => setIsMobileSidebarOpen(true)}
                    className="px-2.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Companies
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-quickbar-inspect-btn"
                    onClick={() => setIsMobileInspectorOpen(true)}
                    className="m3-expressive-btn-primary px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                  >
                    Inspect Dossier
                  </button>
                </div>
              </div>
            </>
          )}

          {activeView === 'summary' && (
            <SummaryDashboard
              corporation={activeCorporation}
              allCorporations={corporations}
              aggregatedRisk={aggregatedRiskByCorp[activeCorporation.id]}
              riskAlerts={riskAlertHistory}
              pinnedWatchlist={pinnedWatchlist}
              onTogglePinCorporation={handleTogglePinCorporation}
              onTogglePinSector={handleTogglePinSector}
              onSimulatedRiskChange={setSimulatedCorpRisk}
              onInspectEntityOnMap={(entityId) => {
                handleSelectEntity(entityId);
                setActiveView('map');
              }}
              onJumpToEntity={handleJumpToEntity}
              onSelectCorporation={handleSelectCorporation}
              onOpenStructureMap={() => setActiveView('map')}
              onOpenEntityReport={(corpId, entityId) => {
                if (corpId !== activeCorporation.id) {
                  handleSelectCorporation(corpId);
                }
                if (entityId) {
                  setSelectedEntityId(entityId);
                }
                setIsReportModalOpen(true);
              }}
              onExportHierarchyPdf={handleExportNestedHierarchyPdf}
              hierarchyPdfExported={hierarchyPdfExported}
              onOpenStrategicMaModal={() => setIsStrategicMaModalOpen(true)}
              activePolicies={impactPolicies}
              onTogglePolicy={handleToggleImpactPolicy}
              onApplyAllPolicies={handleApplyAllImpactPolicies}
              onResetPolicies={handleResetImpactPolicies}
              onTriggerVoiceImpactCommand={handleTriggerVoiceImpactCommand}
              voiceImpactFeedback={voiceImpactFeedback}
              onDismissVoiceImpactFeedback={() => setVoiceImpactFeedback(null)}
            />
          )}

          {activeView === 'timeline' && (
            <TimelineView
              corporation={activeCorporation}
              allCorporations={corporations}
              launchRequest={timelineLaunchRequest}
              onInspectEntityOnMap={(entityId) => {
                handleSelectEntity(entityId);
                setActiveView('map');
              }}
              onJumpToEntity={handleJumpToEntity}
              onOpenStructureMap={() => setActiveView('map')}
            />
          )}

          {activeView === 'investors' && (
            <InvestmentFirmsView onJumpToEntity={handleJumpToEntity} />
          )}

          {activeView === 'ipo-calendar' && (
            <IpoCalendarView
              corporations={corporations}
              onJumpToEntity={handleJumpToEntity}
            />
          )}

          {activeView === 'offices' && (
            <CorporateOfficesView
              corporations={corporations}
              onJumpToEntity={handleJumpToEntity}
            />
          )}

          {activeView === 'directory' && (
            <DirectoryTable
              corporation={activeCorporation}
              selectedEntityId={selectedEntity.id}
              complianceTagStore={complianceTagStore}
              onApplyBatchTags={handleApplyBatchTags}
              onRemoveBatchFrameworks={handleRemoveBatchFrameworks}
              onClearBatchTags={handleClearBatchTags}
              onExportNestedHierarchyPdf={handleExportNestedHierarchyPdf}
              onSelectEntity={(id) => {
                handleSelectEntity(id);
                setIsMobileInspectorOpen(true);
              }}
              onInspectOnMap={(id) => {
                handleSelectEntity(id);
                setActiveView('map');
              }}
            />
          )}

          {activeView === 'interlocks' && (
            <InterlocksView
              corporations={corporations}
              onJumpToEntity={handleJumpToEntity}
            />
          )}

          {activeView === 'conflict-watch' && (
            <ConflictWatchView
              corporations={corporations}
              onJumpToEntity={handleJumpToEntity}
            />
          )}
        </main>

        {showRightPanel && (
          <>
            <PanelResizeHandle
              side="right"
              currentWidth={effectivePanelWidths.rightWidth}
              minWidth={MIN_RIGHT_PANEL_WIDTH}
              maxWidth={MAX_RIGHT_PANEL_WIDTH}
              onResizeDelta={handleResizeRightPanel}
              onResetWidth={() =>
                setPanelWidths((prev) => ({
                  ...prev,
                  rightWidth: DEFAULT_RIGHT_PANEL_WIDTH,
                }))
              }
            />
            <EntityInspector
              corporation={activeCorporation}
              allCorporations={corporations}
              selectedEntity={selectedEntity}
              rootPathIds={rootPathIds}
              traceTargetId={traceTargetId}
              tracePathIds={tracePathIds}
              hierarchyIndex={fullHierarchyIndex}
              expandedNodeIds={nestedFilteredState.effectiveExpandedIds}
              onToggleExpandNode={handleToggleNestedNode}
              onSelectEntity={handleSelectEntity}
              onJumpToEntity={handleJumpToEntity}
              onOpenFullTimeline={handleOpenFullTimeline}
              onTraceTargetChange={setTraceTargetId}
              onUpdateRelationship={handleUpdateRelationship}
              onAddRelationship={handleAddRelationship}
              onDeleteRelationship={handleDeleteRelationship}
              onDeleteCustomEntity={handleDeleteCustomEntity}
              onOpenReport={() => setIsReportModalOpen(true)}
              isOpenMobile={isMobileInspectorOpen}
              onCloseMobile={() => setIsMobileInspectorOpen(false)}
              institutionalHighlightEnabled={institutionalHighlightEnabled}
              onToggleInstitutionalHighlight={() =>
                setInstitutionalHighlightEnabled((prev) => !prev)
              }
              requestedTab={requestedInspectorTab}
              onOpenConflictWatch={() => {
                setActiveView('conflict-watch');
                setIsMobileInspectorOpen(false);
              }}
              desktopWidth={effectivePanelWidths.rightWidth}
            />
          </>
        )}
      </div>

      <RiskAlertToaster
        alerts={riskAlerts}
        onDismiss={(alertId) =>
          setRiskAlerts((prev) => prev.filter((a) => a.id !== alertId))
        }
        onDismissAll={() => setRiskAlerts([])}
        onViewRiskSummary={(corpId) => {
          handleSelectCorporation(corpId);
          setActiveView('summary');
          setRiskAlerts((prev) => prev.filter((a) => a.corporationId !== corpId));
          window.setTimeout(() => {
            document
              .getElementById('regulatory-compliance-module')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 90);
        }}
      />

      <AddEntityModal
        isOpen={isAddModalOpen}
        corporation={activeCorporation}
        onClose={() => setIsAddModalOpen(false)}
        onAddEntity={handleAddEntity}
      />

      <EntityReportModal
        isOpen={isReportModalOpen}
        corporation={activeCorporation}
        entity={selectedEntity}
        aggregatedRisk={effectiveRiskByCorp[activeCorporation.id]}
        onClose={() => setIsReportModalOpen(false)}
      />

      <StrategicMaSimulatorModal
        isOpen={isStrategicMaModalOpen}
        initialAcquirerId={activeCorporation.id}
        corporations={corporations}
        onClose={() => setIsStrategicMaModalOpen(false)}
        onJumpToEntity={handleJumpToEntity}
      />
    </div>
  );
}
