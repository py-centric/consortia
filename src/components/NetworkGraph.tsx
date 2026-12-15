import {
  Crosshair,
  Flame,
  Landmark,
  Layers,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  LayoutMode,
  PositionedNode,
} from '../types/corporate';
import { EDGE_VISUALS, ENTITY_VISUALS, getInitials } from '../utils/entityStyles';
import {
  downloadGraphAsPng,
  downloadGraphAsSvg,
} from '../utils/graphDiagramExport';
import { computeGraphBounds, computeGraphLayout } from '../utils/graphLayout';
import {
  computeExpandedSubtreeFocusTransform,
  detectNewlyExpandedParentId,
} from '../utils/nestedAutoCenter';
import type { NestedHierarchyIndex } from '../utils/nestedStructure';
import {
  RISK_HEATMAP_LEGEND_TIERS,
  type GraphRiskHeatmapSummary,
} from '../utils/riskHeatmap';
import {
  computeSectorClusterLayout,
  type SectorClusterGroup,
} from '../utils/sectorClustering';
import {
  computeCorporationEntityEsgMap,
} from '../utils/entityEsgRating';
import {
  buildGraphInstitutionalFundMap,
  getInstitutionalOwnershipProfile,
} from '../utils/institutionalOwnership';
import {
  DEFAULT_RISK_SCORE_RANGE,
  isRiskRangeActive,
  type RiskScoreRange,
} from '../utils/riskRangeFilter';
import {
  applyLayoutSwitchSpringMassImpulse,
  applySelectionHighlightImpulse,
  LAYOUT_SWITCH_SPRING_CONFIG,
  reconcileNodeSprings,
  SELECTION_SPRING_CONFIG,
  stepNodeSpringSystem,
  stepSpring1D,
  type AnimatedNodeSpring,
  type SpringConfig,
  type SpringEdgeLink,
} from '../utils/springPhysics';
import { Tooltip } from './Tooltip';

const CAMERA_SPRING_CONFIG: SpringConfig = {
  stiffness: 170,
  damping: 24,
  mass: 1,
  positionEpsilon: 0.35,
  velocityEpsilon: 0.35,
};

const CAMERA_SCALE_SPRING_CONFIG: SpringConfig = {
  stiffness: 170,
  damping: 24,
  mass: 1,
  positionEpsilon: 0.002,
  velocityEpsilon: 0.002,
};

export type GraphDiagramExportHandler = (
  format: 'svg' | 'png'
) => Promise<{ filename: string; nodeCount: number }>;

interface NetworkGraphProps {
  corporation: Corporation;
  corporationId: string;
  entities: CorporateEntity[];
  edges: CorporateEdge[];
  rootEntityId: string;
  layoutMode: LayoutMode;
  filterLabel?: string;
  selectedEntityId: string;
  highlightedPathIds: string[];
  hasCustomTrace: boolean;
  searchQuery?: string;
  searchMatchIds?: string[];
  hierarchyIndex?: NestedHierarchyIndex;
  expandedNodeIds?: ReadonlySet<string>;
  riskHeatmapEnabled?: boolean;
  riskHeatmap?: GraphRiskHeatmapSummary | null;
  riskScoreRange?: RiskScoreRange;
  onResetRiskScoreRange?: () => void;
  institutionalHighlightEnabled?: boolean;
  onOpenInstitutionalDetails?: () => void;
  exportHandleRef?: React.MutableRefObject<GraphDiagramExportHandler | null>;
  onToggleExpandNode?: (entityId: string) => void;
  onSelectEntity: (entityId: string) => void;
  onResetFilters: () => void;
  onClearSearch?: () => void;
}

interface ViewportTransform {
  x: number;
  y: number;
  scale: number;
}

const EMPTY_EXPANDED_SET: ReadonlySet<string> = new Set();
const AUTO_CENTER_STORAGE_KEY = 'consortia:auto-center-nested-cards';

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

function computeEdgePath(
  source: { x: number; y: number },
  target: { x: number; y: number }
): { d: string; midX: number; midY: number } {
  const dx = target.x - source.x;
  const dy = target.y - source.y;

  // Smooth architectural S-curve biased along dominant axis
  if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
    const c1x = source.x;
    const c1y = source.y + dy * 0.48;
    const c2x = target.x;
    const c2y = target.y - dy * 0.48;
    const midX = (source.x + target.x) / 2;
    const midY = (source.y + target.y) / 2;
    return {
      d: `M ${source.x} ${source.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${target.x} ${target.y}`,
      midX,
      midY,
    };
  }

  const c1x = source.x + dx * 0.48;
  const c1y = source.y;
  const c2x = target.x - dx * 0.48;
  const c2y = target.y;
  return {
    d: `M ${source.x} ${source.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${target.x} ${target.y}`,
    midX: (source.x + target.x) / 2,
    midY: (source.y + target.y) / 2,
  };
}

export function NetworkGraph({
  corporation,
  corporationId,
  entities,
  edges,
  rootEntityId,
  layoutMode,
  filterLabel = 'All Entities',
  selectedEntityId,
  highlightedPathIds,
  hasCustomTrace,
  searchQuery = '',
  searchMatchIds = [],
  hierarchyIndex,
  expandedNodeIds,
  riskHeatmapEnabled = false,
  riskHeatmap = null,
  riskScoreRange = DEFAULT_RISK_SCORE_RANGE,
  onResetRiskScoreRange,
  institutionalHighlightEnabled = false,
  onOpenInstitutionalDetails,
  exportHandleRef,
  onToggleExpandNode,
  onSelectEntity,
  onResetFilters,
  onClearSearch,
}: NetworkGraphProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 920, height: 680 });
  const [transform, setTransform] = useState<ViewportTransform>({ x: 0, y: 0, scale: 0.9 });
  const [hoveredEntityId, setHoveredEntityId] = useState<string | null>(null);
  const [activeSiloKey, setActiveSiloKey] = useState<string | null>(null);
  const [manualOffsets, setManualOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [autoCenterOnExpand, setAutoCenterOnExpand] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(AUTO_CENTER_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [lastAutoCenteredEntityId, setLastAutoCenteredEntityId] = useState<string | null>(null);
  const autoCenterOnExpandRef = useRef<boolean>(autoCenterOnExpand);
  autoCenterOnExpandRef.current = autoCenterOnExpand;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(AUTO_CENTER_STORAGE_KEY, String(autoCenterOnExpand));
    } catch {
      // Ignore storage quota errors
    }
  }, [autoCenterOnExpand]);

  // Drag state stored in refs for zero-lag pointer handling
  const panStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const nodeDragRef = useRef<{
    entityId: string;
    startClientX: number;
    startClientY: number;
    startNodeX: number;
    startNodeY: number;
    moved: boolean;
  } | null>(null);

  // Measure container dynamically
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reset manual node offsets & silo focus when switching corporation or layout mode
  useEffect(() => {
    setManualOffsets({});
    setActiveSiloKey(null);
  }, [corporationId, layoutMode]);

  const sectorClusterLayout = useMemo(
    () =>
      layoutMode === 'sector-clusters'
        ? computeSectorClusterLayout(entities, edges, rootEntityId)
        : null,
    [layoutMode, entities, edges, rootEntityId]
  );

  const baseNodes = useMemo(
    () =>
      sectorClusterLayout
        ? sectorClusterLayout.nodes
        : computeGraphLayout(entities, edges, rootEntityId, layoutMode),
    [sectorClusterLayout, entities, edges, rootEntityId, layoutMode]
  );

  const positionedNodes = useMemo(() => {
    return baseNodes.map((node) => {
      const override = manualOffsets[node.entity.id];
      return override ? { ...node, x: override.x, y: override.y } : node;
    });
  }, [baseNodes, manualOffsets]);

  const nodeById = useMemo(
    () => new Map(positionedNodes.map((n) => [n.entity.id, n])),
    [positionedNodes]
  );

  const institutionalFundMap = useMemo(
    () => buildGraphInstitutionalFundMap(corporation),
    [corporation]
  );

  const institutionalProfile = useMemo(
    () => getInstitutionalOwnershipProfile(corporation),
    [corporation]
  );

  const entityEsgMap = useMemo(
    () => computeCorporationEntityEsgMap(corporation),
    [corporation]
  );

  const riskRangeActive = isRiskRangeActive(riskScoreRange);

  // Physics spring state for smooth expand/collapse hierarchy animations
  const [animatedNodes, setAnimatedNodes] = useState<AnimatedNodeSpring[]>(() =>
    Array.from(
      reconcileNodeSprings(new Map(), positionedNodes, hierarchyIndex, {
        immediate: true,
        allowExitTransitions: false,
      }).values()
    )
  );
  const [isSpringAnimating, setIsSpringAnimating] = useState(false);
  const [isLayoutTransitioning, setIsLayoutTransitioning] = useState(false);

  const springsRef = useRef<Map<string, AnimatedNodeSpring>>(
    reconcileNodeSprings(new Map(), positionedNodes, hierarchyIndex, {
      immediate: true,
      allowExitTransitions: false,
    })
  );
  const rafIdRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const lastCorpIdRef = useRef<string>(corporationId);
  const lastLayoutModeRef = useRef<LayoutMode>(layoutMode);
  const layoutTransitionActiveRef = useRef<boolean>(false);
  const springEdgesRef = useRef<SpringEdgeLink[]>(
    edges.map((e) => ({ source: e.source, target: e.target }))
  );
  springEdgesRef.current = edges.map((e) => ({ source: e.source, target: e.target }));

  // Camera spring refs for silky auto-fit glides when hierarchy expands/collapses or layout switches
  const transformRef = useRef<ViewportTransform>(transform);
  transformRef.current = transform;
  const cameraSpringRef = useRef<{
    active: boolean;
    x: { value: number; velocity: number; target: number };
    y: { value: number; velocity: number; target: number };
    scale: { value: number; velocity: number; target: number };
  } | null>(null);

  const stopCameraSpring = useCallback(() => {
    cameraSpringRef.current = null;
  }, []);

  const prefersReducedMotion = useCallback(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const ensureAnimationLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;
    lastFrameTsRef.current = performance.now();
    setIsSpringAnimating(true);

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.008, (now - lastFrameTsRef.current) / 1000));
      lastFrameTsRef.current = now;

      const isLayoutSpring = layoutTransitionActiveRef.current;
      const { nextSprings, allSettled } = stepNodeSpringSystem(
        springsRef.current,
        dt,
        isLayoutSpring ? LAYOUT_SWITCH_SPRING_CONFIG : undefined,
        SELECTION_SPRING_CONFIG,
        isLayoutSpring
          ? { enabled: true, edges: springEdgesRef.current }
          : undefined
      );
      springsRef.current = nextSprings;
      setAnimatedNodes(Array.from(nextSprings.values()));

      if (allSettled && layoutTransitionActiveRef.current) {
        layoutTransitionActiveRef.current = false;
        setIsLayoutTransitioning(false);
      }

      let cameraSettled = true;
      const cam = cameraSpringRef.current;
      if (cam && cam.active) {
        const sx = stepSpring1D(cam.x, dt, CAMERA_SPRING_CONFIG);
        const sy = stepSpring1D(cam.y, dt, CAMERA_SPRING_CONFIG);
        const ss = stepSpring1D(cam.scale, dt, CAMERA_SCALE_SPRING_CONFIG);
        cam.x = sx.next;
        cam.y = sy.next;
        cam.scale = ss.next;
        setTransform({
          x: sx.next.value,
          y: sy.next.value,
          scale: ss.next.value,
        });
        cameraSettled = sx.settled && sy.settled && ss.settled;
        if (cameraSettled) {
          cameraSpringRef.current = null;
        }
      }

      if (allSettled && cameraSettled) {
        rafIdRef.current = null;
        setIsSpringAnimating(false);
        return;
      }

      rafIdRef.current = window.requestAnimationFrame(tick);
    };

    rafIdRef.current = window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  // Reconcile physics springs whenever positionedNodes change (expand/collapse/layout/drag)
  useEffect(() => {
    const corpChanged = lastCorpIdRef.current !== corporationId;
    const layoutChanged = !corpChanged && lastLayoutModeRef.current !== layoutMode;
    lastCorpIdRef.current = corporationId;
    lastLayoutModeRef.current = layoutMode;

    const reducedMotion = prefersReducedMotion();
    const isActivelyDragging = Boolean(nodeDragRef.current?.moved);

    if (corpChanged || reducedMotion) {
      layoutTransitionActiveRef.current = false;
      setIsLayoutTransitioning(false);
      const snapped = reconcileNodeSprings(new Map(), positionedNodes, hierarchyIndex, {
        immediate: true,
        allowExitTransitions: false,
      });
      springsRef.current = snapped;
      setAnimatedNodes(Array.from(snapped.values()));
      if (rafIdRef.current !== null && !cameraSpringRef.current?.active) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
        setIsSpringAnimating(false);
      }
      return;
    }

    if (isActivelyDragging && nodeDragRef.current) {
      const draggedId = nodeDragRef.current.entityId;
      const draggedTarget = positionedNodes.find((n) => n.entity.id === draggedId);
      if (draggedTarget) {
        const nextMap = new Map(springsRef.current);
        const existing = nextMap.get(draggedId);
        if (existing) {
          nextMap.set(draggedId, {
            ...existing,
            x: { value: draggedTarget.x, velocity: 0, target: draggedTarget.x },
            y: { value: draggedTarget.y, velocity: 0, target: draggedTarget.y },
          });
          springsRef.current = nextMap;
          setAnimatedNodes(Array.from(nextMap.values()));
        }
        return;
      }
    }

    let reconciled = reconcileNodeSprings(
      springsRef.current,
      positionedNodes,
      hierarchyIndex,
      {
        immediate: false,
        allowExitTransitions: true,
      }
    );

    if (layoutChanged) {
      reconciled = applyLayoutSwitchSpringMassImpulse(reconciled, rootEntityId);
      layoutTransitionActiveRef.current = true;
      setIsLayoutTransitioning(true);
    }

    springsRef.current = reconciled;
    setAnimatedNodes(Array.from(reconciled.values()));
    ensureAnimationLoop();
  }, [
    corporationId,
    ensureAnimationLoop,
    hierarchyIndex,
    layoutMode,
    positionedNodes,
    prefersReducedMotion,
    rootEntityId,
  ]);

  const animatedNodeById = useMemo(
    () => new Map(animatedNodes.map((n) => [n.entityId, n])),
    [animatedNodes]
  );

  // Include retreating parent-child edges for currently exiting nodes so collapsing branches retract smoothly
  const renderEdges = useMemo(() => {
    const hasExiting = animatedNodes.some((n) => n.status === 'exiting');
    if (!hasExiting) return edges;

    const visibleIds = new Set(edges.map((e) => e.id));
    const combined = [...edges];
    for (const edge of corporation.edges) {
      if (visibleIds.has(edge.id)) continue;
      const s = animatedNodeById.get(edge.source);
      const t = animatedNodeById.get(edge.target);
      if (s && t && (s.status === 'exiting' || t.status === 'exiting')) {
        combined.push(edge);
      }
    }
    return combined;
  }, [animatedNodeById, animatedNodes, corporation.edges, edges]);

  // Spring-physics selection & highlight impulse whenever the selected node or highlighted path/search changes
  const prevSelectedForSpringRef = useRef<string | null>(selectedEntityId);
  useEffect(() => {
    const highlightedSet = new Set<string>([
      ...(hasCustomTrace || selectedEntityId !== rootEntityId ? highlightedPathIds : []),
      ...searchMatchIds,
    ]);

    if (prefersReducedMotion()) {
      prevSelectedForSpringRef.current = selectedEntityId;
      return;
    }

    const pulsed = applySelectionHighlightImpulse(
      springsRef.current,
      selectedEntityId,
      highlightedSet,
      prevSelectedForSpringRef.current
    );
    prevSelectedForSpringRef.current = selectedEntityId;
    springsRef.current = pulsed;
    setAnimatedNodes(Array.from(pulsed.values()));
    ensureAnimationLoop();
  }, [
    ensureAnimationLoop,
    hasCustomTrace,
    highlightedPathIds,
    prefersReducedMotion,
    rootEntityId,
    searchMatchIds,
    selectedEntityId,
  ]);

  // Sort exiting nodes behind active nodes and selected node on top so glow & spring pop stay unobstructed
  const sortedAnimatedNodes = useMemo(() => {
    return [...animatedNodes].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'exiting' ? -1 : 1;
      }
      if (a.entityId === selectedEntityId) return 1;
      if (b.entityId === selectedEntityId) return -1;
      return 0;
    });
  }, [animatedNodes, selectedEntityId]);

  // Register live diagram export handler using the exact currently filtered & positioned graph
  useEffect(() => {
    if (!exportHandleRef) return;
    exportHandleRef.current = async (format: 'svg' | 'png') => {
      const exportInput = {
        corporation,
        nodes: positionedNodes,
        edges,
        layoutMode,
        filterLabel,
        selectedEntityId,
        sectorClusters: sectorClusterLayout?.clusters,
        hierarchyIndex,
        expandedNodeIds,
        riskHeatmapEnabled,
        riskHeatmap,
        entityEsgMap,
      };
      if (format === 'svg') {
        const res = downloadGraphAsSvg(exportInput);
        return { filename: res.filename, nodeCount: res.nodeCount };
      }
      const res = await downloadGraphAsPng(exportInput, 2);
      return { filename: res.filename, nodeCount: res.nodeCount };
    };
    return () => {
      exportHandleRef.current = null;
    };
  }, [
    corporation,
    edges,
    entityEsgMap,
    expandedNodeIds,
    exportHandleRef,
    filterLabel,
    hierarchyIndex,
    layoutMode,
    positionedNodes,
    riskHeatmap,
    riskHeatmapEnabled,
    sectorClusterLayout?.clusters,
    selectedEntityId,
  ]);

  const computeFitTransform = useCallback(
    (
      nodesToFit: PositionedNode[],
      size: { width: number; height: number },
      clustersToFit?: SectorClusterGroup[]
    ): ViewportTransform => {
      const bounds = computeGraphBounds(nodesToFit, 72, clustersToFit);
      const scaleX = size.width / bounds.width;
      const scaleY = size.height / bounds.height;
      const scale = Math.max(0.38, Math.min(1.08, Math.min(scaleX, scaleY)));
      const centerX = (bounds.minX + bounds.maxX) / 2;
      const centerY = (bounds.minY + bounds.maxY) / 2;

      return {
        scale,
        x: size.width / 2 - centerX * scale,
        y: size.height / 2 - centerY * scale,
      };
    },
    []
  );

  const animateCameraToTransform = useCallback(
    (target: ViewportTransform, animate = false) => {
      if (!animate || prefersReducedMotion()) {
        stopCameraSpring();
        setTransform(target);
        return;
      }
      const current = transformRef.current;
      cameraSpringRef.current = {
        active: true,
        x: { value: current.x, velocity: 0, target: target.x },
        y: { value: current.y, velocity: 0, target: target.y },
        scale: { value: current.scale, velocity: 0, target: target.scale },
      };
      ensureAnimationLoop();
    },
    [ensureAnimationLoop, prefersReducedMotion, stopCameraSpring]
  );

  const fitToView = useCallback(
    (
      nodesToFit: PositionedNode[],
      size: { width: number; height: number },
      clustersToFit?: SectorClusterGroup[],
      animate = false
    ) => {
      const target = computeFitTransform(nodesToFit, size, clustersToFit);
      animateCameraToTransform(target, animate);
    },
    [animateCameraToTransform, computeFitTransform]
  );

  const prevFitCorpRef = useRef<string | null>(null);
  const prevFitSizeRef = useRef<{ width: number; height: number } | null>(null);
  const prevExpandedIdsRef = useRef<Set<string>>(
    new Set(expandedNodeIds ?? EMPTY_EXPANDED_SET)
  );

  // Auto-center smoothly onto newly expanded nested cards (parent + revealed children),
  // or auto-fit the full graph when corporation, layout mode, collapsed tiers, or viewport changes.
  useEffect(() => {
    const isInitialOrCorpSwitch = prevFitCorpRef.current !== corporationId;
    const isResize =
      prevFitSizeRef.current !== null &&
      (prevFitSizeRef.current.width !== containerSize.width ||
        prevFitSizeRef.current.height !== containerSize.height);

    const currentExpanded = expandedNodeIds ?? EMPTY_EXPANDED_SET;
    const newlyExpandedId = isInitialOrCorpSwitch
      ? null
      : detectNewlyExpandedParentId(
          prevExpandedIdsRef.current,
          currentExpanded,
          hierarchyIndex
        );

    prevFitCorpRef.current = corporationId;
    prevFitSizeRef.current = containerSize;
    prevExpandedIdsRef.current = new Set(currentExpanded);

    if (
      autoCenterOnExpandRef.current &&
      newlyExpandedId &&
      !isInitialOrCorpSwitch &&
      !isResize
    ) {
      const subtreeFocus = computeExpandedSubtreeFocusTransform(
        newlyExpandedId,
        baseNodes,
        hierarchyIndex,
        containerSize
      );
      if (subtreeFocus) {
        setLastAutoCenteredEntityId(newlyExpandedId);
        animateCameraToTransform(subtreeFocus.transform, true);
        return;
      }
    }

    if (isInitialOrCorpSwitch) {
      setLastAutoCenteredEntityId(null);
    }

    // Smoothly spring-glide camera when collapsing nested nodes or switching layout within the same corp
    fitToView(
      baseNodes,
      containerSize,
      sectorClusterLayout?.clusters,
      !isInitialOrCorpSwitch && !isResize
    );
  }, [
    animateCameraToTransform,
    baseNodes,
    containerSize,
    corporationId,
    expandedNodeIds,
    fitToView,
    hierarchyIndex,
    layoutMode,
    sectorClusterLayout,
  ]);

  // Compute search highlight & focus / dimming state
  const trimmedSearch = searchQuery.trim();
  const isSearchActive = trimmedSearch.length > 0;
  const searchMatchSet = useMemo(() => new Set(searchMatchIds), [searchMatchIds]);
  const hasVisibleSearchMatches = isSearchActive && searchMatchIds.length > 0;

  const focusId = (isSpringAnimating ? null : hoveredEntityId) ?? selectedEntityId;
  const isDefaultRootView =
    !isSearchActive &&
    !(isSpringAnimating ? null : hoveredEntityId) &&
    !hasCustomTrace &&
    selectedEntityId === rootEntityId;

  const pathEdgeSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < highlightedPathIds.length - 1; i++) {
      const a = highlightedPathIds[i];
      const b = highlightedPathIds[i + 1];
      set.add(`${a}::${b}`);
      set.add(`${b}::${a}`);
    }
    return set;
  }, [highlightedPathIds]);

  const pathNodeSet = useMemo(() => new Set(highlightedPathIds), [highlightedPathIds]);

  const directNeighborIds = useMemo(() => {
    const set = new Set<string>([focusId]);
    for (const edge of edges) {
      if (edge.source === focusId) set.add(edge.target);
      if (edge.target === focusId) set.add(edge.source);
    }
    return set;
  }, [edges, focusId]);

  const activeSiloCluster = useMemo(
    () =>
      sectorClusterLayout?.clusters.find((c) => c.key === activeSiloKey) ?? null,
    [sectorClusterLayout, activeSiloKey]
  );

  const activeSiloEntitySet = useMemo(
    () => new Set(activeSiloCluster?.entityIds ?? []),
    [activeSiloCluster]
  );

  const activeSiloLinkedIds = useMemo(() => {
    if (!activeSiloCluster) return new Set<string>();
    const set = new Set<string>(activeSiloCluster.entityIds);
    for (const edge of edges) {
      if (activeSiloEntitySet.has(edge.source)) set.add(edge.target);
      if (activeSiloEntitySet.has(edge.target)) set.add(edge.source);
    }
    return set;
  }, [activeSiloCluster, activeSiloEntitySet, edges]);

  const focusSearchMatches = useCallback(() => {
    const matchedNodes = positionedNodes.filter((n) => searchMatchSet.has(n.entity.id));
    if (matchedNodes.length === 0) return;
    if (matchedNodes.length === 1) {
      const target = matchedNodes[0];
      const targetScale = Math.max(transform.scale, 1.0);
      setTransform({
        scale: targetScale,
        x: containerSize.width / 2 - target.x * targetScale,
        y: containerSize.height / 2 - target.y * targetScale,
      });
      onSelectEntity(target.entity.id);
      return;
    }
    fitToView(matchedNodes, containerSize);
  }, [positionedNodes, searchMatchSet, transform.scale, containerSize, onSelectEntity, fitToView]);

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    stopCameraSpring();
    const rect = e.currentTarget.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setTransform((prev) => {
      const nextScale = Math.max(0.35, Math.min(2.1, prev.scale * factor));
      const worldX = (pointerX - prev.x) / prev.scale;
      const worldY = (pointerY - prev.y) / prev.scale;
      return {
        scale: nextScale,
        x: pointerX - worldX * nextScale,
        y: pointerY - worldY * nextScale,
      };
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    if (
      (e.target as HTMLElement).closest(
        '[data-graph-node="true"], [data-sector-cluster-header="true"]'
      )
    ) {
      return;
    }
    stopCameraSpring();
    e.currentTarget.setPointerCapture(e.pointerId);
    panStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: transform.x,
      originY: transform.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (nodeDragRef.current) {
      const drag = nodeDragRef.current;
      const dx = (e.clientX - drag.startClientX) / transform.scale;
      const dy = (e.clientY - drag.startClientY) / transform.scale;
      if (Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY) > 4) {
        drag.moved = true;
      }
      if (drag.moved) {
        setManualOffsets((prev) => ({
          ...prev,
          [drag.entityId]: {
            x: drag.startNodeX + dx,
            y: drag.startNodeY + dy,
          },
        }));
      }
      return;
    }

    if (panStateRef.current?.active) {
      const pan = panStateRef.current;
      setTransform((prev) => ({
        ...prev,
        x: pan.originX + (e.clientX - pan.startX),
        y: pan.originY + (e.clientY - pan.startY),
      }));
    }
  };

  const handlePointerUp = () => {
    if (nodeDragRef.current) {
      const drag = nodeDragRef.current;
      nodeDragRef.current = null;
      if (!drag.moved) {
        onSelectEntity(drag.entityId);
      }
    }
    panStateRef.current = null;
  };

  const zoomBy = (factor: number) => {
    setTransform((prev) => {
      const nextScale = Math.max(0.35, Math.min(2.1, prev.scale * factor));
      const cx = containerSize.width / 2;
      const cy = containerSize.height / 2;
      const worldX = (cx - prev.x) / prev.scale;
      const worldY = (cy - prev.y) / prev.scale;
      return {
        scale: nextScale,
        x: cx - worldX * nextScale,
        y: cy - worldY * nextScale,
      };
    });
  };

  const focusOnNode = (node: PositionedNode) => {
    const targetScale = Math.max(transform.scale, 1.0);
    setTransform({
      scale: targetScale,
      x: containerSize.width / 2 - node.x * targetScale,
      y: containerSize.height / 2 - node.y * targetScale,
    });
    onSelectEntity(node.entity.id);
  };

  const hasManualOffsets = Object.keys(manualOffsets).length > 0;

  if (entities.length === 0) {
    return (
      <div
        data-testid="network-graph-empty-state"
        className="flex-1 flex flex-col items-center justify-center canvas-dot-grid p-8 text-center"
      >
        <p className="text-sm font-semibold text-slate-800">
          {riskRangeActive
            ? `No entities match Risk Score ${riskScoreRange.min}-${riskScoreRange.max}.`
            : 'No entities match the current filter criteria.'}
        </p>
        <p className="mt-1 text-xs text-slate-500 max-w-sm">
          {riskRangeActive
            ? 'Widen the Risk Score range slider in the toolbar or reset filters to restore the full corporate structure.'
            : 'Adjust the entity category filters or reset to view the complete corporate graph.'}
        </p>
        <button
          type="button"
          data-testid="graph-empty-reset-filters-btn"
          onClick={() => {
            onResetFilters();
            onResetRiskScoreRange?.();
          }}
          className="mt-4 m3-expressive-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          Reset Filters
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="network-graph-container"
      data-layout-mode={layoutMode}
      data-layout-transitioning={isLayoutTransitioning ? 'true' : 'false'}
      data-spring-animating={isSpringAnimating ? 'true' : 'false'}
      data-autocenter-enabled={autoCenterOnExpand ? 'true' : 'false'}
      data-autocentered-entity={lastAutoCenteredEntityId ?? ''}
      className="relative flex-1 overflow-hidden canvas-dot-grid select-none"
    >
      <svg
        role="img"
        data-layout-mode={layoutMode}
        data-layout-transitioning={isLayoutTransitioning ? 'true' : 'false'}
        aria-label="Interactive corporate structure node visualization map"
        className="w-full h-full cursor-grab active:cursor-grabbing block"
        onWheel={handleWheel}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <defs>
          <filter
            id="consortia-selected-glow"
            x="-35%"
            y="-35%"
            width="170%"
            height="170%"
          >
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter
            id="consortia-highlight-glow"
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
          >
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter
            id="consortia-search-glow"
            x="-30%"
            y="-30%"
            width="160%"
            height="160%"
          >
            <feGaussianBlur stdDeviation="5.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          {/* Dynamic Sector Silo Containers (Rendered in 'Cluster by Sector' viewing mode) */}
          {sectorClusterLayout && sectorClusterLayout.clusters.length > 0 && (
            <g data-testid="sector-clusters-layer">
              {sectorClusterLayout.clusters.map((cluster) => {
                const isFocusedSilo = activeSiloKey === cluster.key;
                const isDimmedSilo = Boolean(activeSiloKey) && !isFocusedSilo;
                const maxTitleChars = Math.max(18, Math.floor((cluster.width - 76) / 6.6));

                return (
                  <g
                    key={cluster.id}
                    data-testid={`sector-cluster-zone-${cluster.key}`}
                    transform={`translate(${cluster.x}, ${cluster.y})`}
                    style={{
                      opacity: isDimmedSilo ? 0.34 : 1,
                      transition: 'opacity 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  >
                    {/* Translucent Organizational Silo Frame */}
                    <rect
                      x={0}
                      y={0}
                      width={cluster.width}
                      height={cluster.height}
                      rx={18}
                      fill={cluster.fillHex}
                      stroke={isFocusedSilo ? cluster.accentHex : cluster.strokeHex}
                      strokeWidth={isFocusedSilo ? 2 : 1.2}
                      strokeDasharray={isFocusedSilo ? undefined : '5 3'}
                    />

                    {/* Subtle Header Divider */}
                    <line
                      x1={14}
                      y1={36}
                      x2={cluster.width - 14}
                      y2={36}
                      stroke={cluster.strokeHex}
                      strokeWidth={1}
                    />

                    {/* Interactive Cluster Header (Click to isolate organizational silo) */}
                    <g
                      data-sector-cluster-header="true"
                      data-testid={`sector-cluster-header-${cluster.key}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isFocusedSilo}
                      aria-label={`Cluster ${cluster.label}: ${cluster.entityIds.length} ${
                        cluster.entityIds.length === 1 ? 'entity' : 'entities'
                      }. Click to focus silo.`}
                      className="outline-none cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveSiloKey((prev) => (prev === cluster.key ? null : cluster.key));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveSiloKey((prev) =>
                            prev === cluster.key ? null : cluster.key
                          );
                        }
                      }}
                    >
                      <rect
                        x={4}
                        y={4}
                        width={cluster.width - 8}
                        height={30}
                        rx={12}
                        fill={isFocusedSilo ? 'rgba(255, 255, 255, 0.72)' : 'transparent'}
                      />
                      <rect
                        x={14}
                        y={14}
                        width={9}
                        height={9}
                        rx={2.5}
                        fill={cluster.accentHex}
                      />
                      <text
                        x={29}
                        y={22}
                        fontSize="11.5"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight="700"
                        fill="#0F172A"
                      >
                        {truncateText(cluster.label, maxTitleChars)}
                      </text>
                      <text
                        x={cluster.width - 14}
                        y={22}
                        textAnchor="end"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill={cluster.accentHex}
                      >
                        {cluster.entityIds.length}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* Edges Layer (Lines + Default Background Labels) */}
          <g aria-hidden="true">
            {renderEdges.map((edge) => {
              const sourceAnim = animatedNodeById.get(edge.source);
              const targetAnim = animatedNodeById.get(edge.target);
              if (!sourceAnim || !targetAnim) return null;

              const sourcePt = { x: sourceAnim.x.value, y: sourceAnim.y.value };
              const targetPt = { x: targetAnim.x.value, y: targetAnim.y.value };
              const edgeSpringOpacity = Math.min(
                sourceAnim.opacity.value,
                targetAnim.opacity.value
              );
              const isExitingEdge =
                sourceAnim.status === 'exiting' || targetAnim.status === 'exiting';

              const { d, midX, midY } = computeEdgePath(sourcePt, targetPt);
              const edgeVisual = EDGE_VISUALS[edge.kind];
              const isSearchIncident =
                hasVisibleSearchMatches &&
                (searchMatchSet.has(edge.source) || searchMatchSet.has(edge.target));
              const isSiloIncident =
                Boolean(activeSiloCluster) &&
                (activeSiloEntitySet.has(edge.source) || activeSiloEntitySet.has(edge.target));
              const isOnPath =
                (hasCustomTrace || selectedEntityId !== rootEntityId) &&
                pathEdgeSet.has(`${edge.source}::${edge.target}`);
              const isIncident = edge.source === focusId || edge.target === focusId;

              const isEmphasized = isSearchActive
                ? isSearchIncident || isOnPath
                : activeSiloCluster
                  ? isSiloIncident
                  : isOnPath || isIncident;
              const dimmed = isSearchActive
                ? !isSearchIncident
                : activeSiloCluster
                  ? !isSiloIncident
                  : !isDefaultRootView && !isEmphasized;

              const isInstFundEdge =
                institutionalHighlightEnabled &&
                (institutionalFundMap.has(edge.source) ||
                  institutionalFundMap.has(edge.target));

              const strokeColor = isSearchIncident
                ? '#D97706'
                : isInstFundEdge
                  ? '#059669'
                  : activeSiloCluster && isSiloIncident
                    ? activeSiloCluster.accentHex
                    : isOnPath
                      ? '#1D4ED8'
                      : isIncident
                        ? edgeVisual.activeStroke
                        : edgeVisual.stroke;

              const strokeWidth = isSearchIncident
                ? 2.1
                : isInstFundEdge
                  ? 2.35
                  : activeSiloCluster && isSiloIncident
                    ? 2.0
                    : isOnPath
                      ? 2.4
                      : isIncident
                        ? 1.85
                        : 1.25;
              const showDefaultPctLabel =
                !isExitingEdge &&
                !isEmphasized &&
                isDefaultRootView &&
                edge.ownershipPct !== undefined;

              return (
                <g
                  key={edge.id}
                  style={{
                    opacity: (dimmed ? 0.22 : 1) * edgeSpringOpacity,
                  }}
                >
                  <path
                    d={d}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={edgeVisual.dashed ? '5 4' : undefined}
                  />
                  {!isExitingEdge && (isOnPath || isSearchIncident || (isIncident && !isDefaultRootView)) && (
                    <path
                      d={d}
                      fill="none"
                      stroke={isSearchIncident ? '#F59E0B' : '#8B5CF6'}
                      strokeOpacity={0.55}
                      strokeWidth={strokeWidth + 1.2}
                      strokeDasharray="6 12"
                      strokeLinecap="round"
                      className="graph-edge-signal-flow"
                    />
                  )}
                  {showDefaultPctLabel && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-23}
                        y={-9.5}
                        width={46}
                        height={19}
                        rx={9.5}
                        fill="rgba(255, 255, 255, 0.88)"
                        stroke="rgba(148, 163, 184, 0.35)"
                        strokeWidth={1}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight={600}
                        fill="#334155"
                      >
                        {`${edge.ownershipPct}%`}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Nodes Layer (Damped Harmonic Physics Springs) */}
          <g>
            {sortedAnimatedNodes.map((animNode) => {
              const { entity, width, height, status } = animNode;
              const x = animNode.x.value;
              const y = animNode.y.value;
              const springScale = animNode.scale.value;
              const springOpacity = animNode.opacity.value;
              const isExiting = status === 'exiting';
              const targetNode = nodeById.get(entity.id) ?? {
                entity,
                x,
                y,
                width,
                height,
                tier: 0,
              };
              const visual = ENTITY_VISUALS[entity.type];
              const isSelected = !isExiting && entity.id === selectedEntityId;
              const isHovered = !isExiting && entity.id === hoveredEntityId;
              const isSearchMatch = !isExiting && isSearchActive && searchMatchSet.has(entity.id);
              const isOnPath =
                !isExiting &&
                (hasCustomTrace || selectedEntityId !== rootEntityId) &&
                pathNodeSet.has(entity.id);
              const isConnected = directNeighborIds.has(entity.id) || isOnPath;
              const isInFocusedSiloOrLinked =
                !activeSiloCluster || activeSiloLinkedIds.has(entity.id);
              const dimmed =
                !isExiting &&
                (isSearchActive
                  ? !isSearchMatch && !isHovered
                  : activeSiloCluster
                    ? !isInFocusedSiloOrLinked && !isHovered
                    : !isDefaultRootView && !isConnected);

              const isParent = entity.type === 'parent';
              const isPerson = entity.type === 'executive' || entity.type === 'board';
              const isPartner = entity.type === 'partner';

              const nestedDirectChildren =
                !isParent && hierarchyIndex
                  ? (hierarchyIndex.childrenByEntityId.get(entity.id) ?? [])
                  : [];
              const nestedChildCount = nestedDirectChildren.length;
              const isNestedExpanded = Boolean(expandedNodeIds?.has(entity.id));
              const nodeDepth = hierarchyIndex?.depthByEntityId.get(entity.id) ?? 1;

              const heatNode =
                riskHeatmapEnabled && riskHeatmap
                  ? riskHeatmap.byEntityId.get(entity.id)
                  : undefined;
              const useHeatmapStyle = Boolean(
                heatNode && (entity.type === 'subsidiary' || entity.type === 'partner')
              );
              const instFundMatch = institutionalFundMap.get(entity.id);
              const useInstFundHighlight = Boolean(
                institutionalHighlightEnabled && instFundMatch && !isParent
              );
              const esgRating =
                entity.type === 'subsidiary' || entity.type === 'partner'
                  ? entityEsgMap.get(entity.id)
                  : undefined;
              const nodeRiskData = riskHeatmap?.byEntityId.get(entity.id);

              const cardFill = isParent
                ? '#15224A'
                : isSearchMatch
                  ? 'rgba(255, 251, 235, 0.94)'
                  : useInstFundHighlight && instFundMatch
                    ? instFundMatch.surfaceHex
                    : useHeatmapStyle && heatNode
                      ? heatNode.cardFillHex
                      : 'rgba(255, 255, 255, 0.90)';
              const cardStroke = isSearchMatch
                ? '#D97706'
                : isSelected
                  ? '#6D28D9'
                  : useInstFundHighlight && instFundMatch
                    ? instFundMatch.borderHex
                    : useHeatmapStyle && heatNode
                      ? heatNode.cardStrokeHex
                      : isOnPath
                        ? '#4F46E5'
                        : isHovered
                          ? '#475569'
                          : isParent
                            ? 'rgba(165, 194, 255, 0.42)'
                            : nestedChildCount > 0
                              ? 'rgba(124, 58, 237, 0.48)'
                              : instFundMatch?.isFlagshipFund
                                ? 'rgba(16, 185, 129, 0.55)'
                                : 'rgba(148, 163, 184, 0.42)';
              const cardStrokeWidth =
                isSearchMatch || isSelected
                  ? 2.4
                  : useInstFundHighlight
                    ? 2.2
                    : useHeatmapStyle
                      ? 1.9
                      : isOnPath
                        ? 1.85
                        : instFundMatch?.isFlagshipFund
                          ? 1.5
                          : 1.15;

              return (
                <g
                  key={entity.id}
                  data-graph-node={isExiting ? 'exiting' : 'true'}
                  data-entity-id={entity.id}
                  data-selection-pulse={isSelected ? 'true' : 'false'}
                  data-highlight-pulse={!isSelected && (isOnPath || isSearchMatch) ? 'true' : 'false'}
                  data-search-match={isSearchMatch ? 'true' : 'false'}
                  data-heatmap-severity={useHeatmapStyle && heatNode ? heatNode.severity : 'off'}
                  data-institutional-fund={instFundMatch ? instFundMatch.fundKey : 'none'}
                  data-esg-grade={esgRating ? esgRating.grade : 'none'}
                  data-exposure-score={nodeRiskData ? String(nodeRiskData.exposureScore) : ''}
                  role={isExiting ? undefined : 'button'}
                  tabIndex={isExiting ? -1 : 0}
                  aria-hidden={isExiting ? 'true' : undefined}
                  aria-label={
                    isExiting
                      ? undefined
                      : `${entity.name} (${visual.label})${
                          esgRating ? ` - ESG ${esgRating.grade} (${esgRating.score}/100)` : ''
                        }${
                          useHeatmapStyle && heatNode
                            ? ` - Compliance ${heatNode.complianceScore}/100 (${heatNode.severityLabel})`
                            : ''
                        }${isSearchMatch ? ' - Search match' : ''}`
                  }
                  aria-pressed={isExiting ? undefined : isSelected}
                  className="outline-none"
                  transform={`translate(${x}, ${y}) scale(${springScale}) translate(${-width / 2}, ${-height / 2})`}
                  style={{
                    opacity: (dimmed ? 0.36 : 1) * springOpacity,
                    cursor: isExiting ? 'default' : 'pointer',
                    pointerEvents: isExiting ? 'none' : 'auto',
                  }}
                  onPointerDown={(e) => {
                    if (isExiting || e.button !== 0) return;
                    e.stopPropagation();
                    stopCameraSpring();
                    nodeDragRef.current = {
                      entityId: entity.id,
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      startNodeX: targetNode.x,
                      startNodeY: targetNode.y,
                      moved: false,
                    };
                  }}
                  onClick={(e) => {
                    if (isExiting) return;
                    e.stopPropagation();
                    onSelectEntity(entity.id);
                  }}
                  onDoubleClick={(e) => {
                    if (isExiting) return;
                    e.stopPropagation();
                    if (nestedChildCount > 0 && onToggleExpandNode) {
                      onToggleExpandNode(entity.id);
                    }
                    focusOnNode(targetNode);
                  }}
                  onKeyDown={(e) => {
                    if (isExiting) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectEntity(entity.id);
                    }
                  }}
                  onMouseEnter={() => {
                    if (!isExiting) setHoveredEntityId(entity.id);
                  }}
                  onMouseLeave={() => {
                    if (!isExiting) setHoveredEntityId(null);
                  }}
                >
                  {/* Institutional Investment Fund Highlight Halo */}
                  {useInstFundHighlight && instFundMatch && (
                    <rect
                      x={-7}
                      y={-7}
                      width={width + 14}
                      height={height + 14}
                      rx={22}
                      fill={instFundMatch.borderHex}
                      fillOpacity={0.22}
                      stroke={instFundMatch.borderHex}
                      strokeWidth={1.5}
                      strokeOpacity={0.65}
                    />
                  )}

                  {/* Risk Heatmap Exposure Thermal Halo */}
                  {useHeatmapStyle && heatNode && !useInstFundHighlight && (
                    <rect
                      x={-7}
                      y={-7}
                      width={width + 14}
                      height={height + 14}
                      rx={22}
                      fill={heatNode.haloHex}
                      fillOpacity={heatNode.haloOpacity}
                    />
                  )}

                  {/* Luminous Glowing Pulse Aura on Selected Node */}
                  {isSelected && (
                    <g aria-hidden="true">
                      <rect
                        data-testid="selected-node-pulse-ring"
                        x={-8}
                        y={-8}
                        width={width + 16}
                        height={height + 16}
                        rx={22}
                        fill="none"
                        stroke="#7C3AED"
                        strokeWidth={2.4}
                        className="graph-selected-pulse-ring"
                      />
                      <rect
                        data-testid="selected-node-glow-halo"
                        x={-5}
                        y={-5}
                        width={width + 10}
                        height={height + 10}
                        rx={20}
                        fill="rgba(124, 58, 237, 0.16)"
                        stroke="rgba(139, 92, 246, 0.72)"
                        strokeWidth={1.6}
                        filter="url(#consortia-selected-glow)"
                        className="graph-selected-halo-breathe"
                      />
                    </g>
                  )}

                  {/* Synchronized Breathing Highlight Pulse on Connected Path Nodes */}
                  {!isSelected && isOnPath && !isSearchMatch && (
                    <rect
                      aria-hidden="true"
                      data-testid="highlighted-node-pulse-ring"
                      x={-5}
                      y={-5}
                      width={width + 10}
                      height={height + 10}
                      rx={20}
                      fill="rgba(79, 70, 229, 0.12)"
                      stroke="rgba(99, 102, 241, 0.65)"
                      strokeWidth={1.6}
                      filter="url(#consortia-highlight-glow)"
                      className="graph-highlight-breathe"
                    />
                  )}

                  {/* Global Search Match Highlight Halo with Warm Amber Pulse */}
                  {isSearchMatch && (
                    <rect
                      aria-hidden="true"
                      data-testid="search-node-pulse-ring"
                      x={-6}
                      y={-6}
                      width={width + 12}
                      height={height + 12}
                      rx={20}
                      fill="rgba(245, 158, 11, 0.18)"
                      stroke="#D97706"
                      strokeWidth={2}
                      strokeDasharray="6 3"
                      filter="url(#consortia-search-glow)"
                      className="graph-highlight-breathe"
                    />
                  )}

                  {/* 3D Liquid Glass Stacked Deck Indicator for Collapsed Nodes with Nested Sub-Entities */}
                  {nestedChildCount > 0 && !isNestedExpanded && (
                    <g aria-hidden="true">
                      <rect
                        x={10}
                        y={10}
                        width={width - 20}
                        height={height}
                        rx={16}
                        fill="rgba(237, 226, 255, 0.72)"
                        stroke="rgba(124, 58, 237, 0.32)"
                        strokeWidth={1}
                      />
                      <rect
                        x={5}
                        y={5}
                        width={width - 10}
                        height={height}
                        rx={16}
                        fill="rgba(245, 240, 255, 0.86)"
                        stroke="rgba(124, 58, 237, 0.42)"
                        strokeWidth={1}
                      />
                    </g>
                  )}

                  {/* Soft Liquid Glass Elevation Shadow */}
                  <rect
                    x={0}
                    y={4}
                    width={width}
                    height={height}
                    rx={16}
                    fill={
                      isSearchMatch
                        ? 'rgba(217, 119, 6, 0.20)'
                        : isSelected
                          ? 'rgba(109, 40, 217, 0.22)'
                          : isParent
                            ? 'rgba(21, 34, 74, 0.22)'
                            : 'rgba(76, 29, 149, 0.09)'
                    }
                  />

                  {/* Main Expressive Glass Card Frame */}
                  <rect
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                    rx={16}
                    fill={cardFill}
                    stroke={cardStroke}
                    strokeWidth={cardStrokeWidth}
                    strokeDasharray={isPartner && !isSelected && !isSearchMatch ? '5 3' : undefined}
                  />

                  {/* Specular Top-Rim Catchlight */}
                  <rect
                    x={1.5}
                    y={1.5}
                    width={width - 3}
                    height={height - 3}
                    rx={14.5}
                    fill="none"
                    stroke={isParent ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.82)'}
                    strokeWidth={1}
                  />

                  {/* Distinct Geometric Entity Motif (Zero hue-only signaling) */}
                  {isParent ? (
                    <g transform="translate(16, 18)">
                      <text
                        x={0}
                        y={8}
                        fontSize="9.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="500"
                        fill="#94A3B8"
                        letterSpacing="0.06em"
                      >
                        PARENT HOLDING
                      </text>
                      <text
                        x={0}
                        y={31}
                        fontSize="14.5"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight="700"
                        fill="#FFFFFF"
                      >
                        {truncateText(entity.name, 22)}
                      </text>
                      <text
                        x={0}
                        y={50}
                        fontSize="11"
                        fontFamily="DM Sans, sans-serif"
                        fill="#CBD5E1"
                      >
                        {truncateText(
                          entity.revenue
                            ? `${entity.revenue} · ${entity.jurisdiction}`
                            : entity.roleOrSector,
                          28
                        )}
                      </text>
                    </g>
                  ) : isPerson ? (
                    <g>
                      {/* Monogram shape: Circle for Executive, Rotated Square/Diamond for Board */}
                      {entity.type === 'executive' ? (
                        <circle
                          cx={24}
                          cy={height / 2}
                          r={14}
                          fill="#EFF6FF"
                          stroke="#BFDBFE"
                          strokeWidth={1}
                        />
                      ) : (
                        <polygon
                          points="24,18 38,32 24,46 10,32"
                          fill="#FEF3C7"
                          stroke="#FDE68A"
                          strokeWidth={1}
                        />
                      )}
                      <text
                        x={24}
                        y={height / 2}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="600"
                        fill={visual.accentHex}
                      >
                        {getInitials(entity.name)}
                      </text>

                      <text
                        x={46}
                        y={24}
                        fontSize="12.5"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight="600"
                        fill="#0F172A"
                      >
                        {truncateText(entity.name, 19)}
                      </text>
                      <text
                        x={46}
                        y={42}
                        fontSize="10.5"
                        fontFamily="DM Sans, sans-serif"
                        fill="#475569"
                      >
                        {truncateText(entity.roleOrSector, 23)}
                      </text>
                    </g>
                  ) : (
                    <g>
                      {/* Square icon for Subsidiary, Diamond icon for Partner/JV */}
                      {entity.type === 'subsidiary' ? (
                        <rect
                          x={14}
                          y={16}
                          width={9}
                          height={9}
                          rx={2}
                          fill={useHeatmapStyle && heatNode ? heatNode.accentHex : visual.accentHex}
                        />
                      ) : (
                        <polygon
                          points="18.5,14.5 24,20 18.5,25.5 13,20"
                          fill={useHeatmapStyle && heatNode ? heatNode.accentHex : visual.accentHex}
                        />
                      )}

                      <text
                        x={30}
                        y={23.5}
                        fontSize="9.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight={instFundMatch ? '600' : '500'}
                        fill={
                          instFundMatch
                            ? instFundMatch.accentHex
                            : useHeatmapStyle && heatNode
                              ? heatNode.textHex
                              : '#64748B'
                        }
                      >
                        {instFundMatch
                          ? instFundMatch.isFlagshipFund
                            ? 'INST. FUND'
                            : 'INVESTOR'
                          : entity.type === 'subsidiary'
                            ? 'SUBSIDIARY'
                            : 'PARTNER'}
                        {nodeDepth >= 2 ? ` · T${nodeDepth}` : ''}
                      </text>

                      {entity.ownershipPct !== undefined && (
                        <text
                          x={width - 12}
                          y={23.5}
                          textAnchor="end"
                          fontSize="10"
                          fontFamily="IBM Plex Mono, monospace"
                          fontWeight="600"
                          fill={useHeatmapStyle && heatNode ? heatNode.accentHex : visual.accentHex}
                        >
                          {entity.ownershipPct}%
                        </text>
                      )}

                      <text
                        x={14}
                        y={41}
                        fontSize="12.5"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight="600"
                        fill="#0F172A"
                      >
                        {truncateText(entity.name, 23)}
                      </text>
                      <text
                        x={14}
                        y={56}
                        fontSize="10.5"
                        fontFamily="DM Sans, sans-serif"
                        fill="#475569"
                      >
                        {truncateText(entity.roleOrSector, 27)}
                      </text>
                    </g>
                  )}

                  {/* ESG Sustainability Rating Corner Badge (All Subsidiaries & Joint Ventures/Partners) */}
                  {esgRating && (
                    <g
                      data-testid={`esg-node-badge-${entity.id}`}
                      transform="translate(8, -10)"
                    >
                      <title>{`ESG ${esgRating.grade} (${esgRating.score}/100 · ${esgRating.tier}) - E:${esgRating.eScore} S:${esgRating.sScore} G:${esgRating.gScore} · ${esgRating.primaryDriver}`}</title>
                      <rect
                        x={0}
                        y={0}
                        width={60}
                        height={17}
                        rx={8.5}
                        fill={esgRating.badgeBgHex}
                        stroke="#FFFFFF"
                        strokeWidth={1.2}
                      />
                      <text
                        x={30}
                        y={8.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="700"
                        fill={esgRating.badgeTextHex}
                      >
                        {`ESG ${esgRating.grade}`}
                      </text>
                    </g>
                  )}

                  {/* Active Risk Filter Exposure Badge (when risk range filter is isolating entities and no other right-corner badge is shown) */}
                  {riskRangeActive &&
                    nodeRiskData &&
                    !isSearchMatch &&
                    !useInstFundHighlight &&
                    !useHeatmapStyle && (
                      <g
                        data-testid={`risk-filter-node-badge-${entity.id}`}
                        transform={`translate(${width - 66}, -10)`}
                      >
                        <rect
                          x={0}
                          y={0}
                          width={60}
                          height={17}
                          rx={8.5}
                          fill={nodeRiskData.badgeBgHex}
                          stroke="#FFFFFF"
                          strokeWidth={1.2}
                        />
                        <text
                          x={30}
                          y={8.5}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="8.5"
                          fontFamily="IBM Plex Mono, monospace"
                          fontWeight="700"
                          fill="#FFFFFF"
                        >
                          {`RISK ${nodeRiskData.exposureScore}`}
                        </text>
                      </g>
                    )}

                  {/* Institutional Fund Highlight Corner Tag */}
                  {useInstFundHighlight && instFundMatch && !isSearchMatch && (
                    <g
                      data-testid={`institutional-node-badge-${entity.id}`}
                      transform={`translate(${width - 86}, -10)`}
                    >
                      <rect
                        x={0}
                        y={0}
                        width={80}
                        height={17}
                        rx={8.5}
                        fill={instFundMatch.badgeBgHex}
                        stroke="#FFFFFF"
                        strokeWidth={1.2}
                      />
                      <text
                        x={40}
                        y={8.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="700"
                        fill={instFundMatch.badgeTextHex}
                      >
                        {instFundMatch.ownershipPct !== undefined
                          ? `FUND · ${instFundMatch.ownershipPct}%`
                          : 'INST. FUND'}
                      </text>
                    </g>
                  )}

                  {/* Risk Heatmap Compliance & Exposure Corner Tag */}
                  {useHeatmapStyle && heatNode && !isSearchMatch && !useInstFundHighlight && (
                    <g
                      data-testid={`heatmap-node-badge-${entity.id}`}
                      transform={`translate(${width - 82}, -10)`}
                    >
                      <rect
                        x={0}
                        y={0}
                        width={76}
                        height={17}
                        rx={8.5}
                        fill={heatNode.badgeBgHex}
                        stroke="#FFFFFF"
                        strokeWidth={1.2}
                      />
                      <text
                        x={38}
                        y={8.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="700"
                        fill={heatNode.badgeTextHex}
                      >
                        {`C:${heatNode.complianceScore} · ${heatNode.shortTag}`}
                      </text>
                    </g>
                  )}

                  {/* Interactive Material 3 Expressive × Liquid Glass Nested Expand/Collapse Pill */}
                  {nestedChildCount > 0 && onToggleExpandNode && (
                    <g
                      role="button"
                      tabIndex={0}
                      data-testid={`toggle-nested-node-${entity.id}`}
                      aria-label={
                        isNestedExpanded
                          ? `Collapse ${nestedChildCount} nested sub-entities under ${entity.name}`
                          : `Expand ${nestedChildCount} nested sub-entities under ${entity.name}`
                      }
                      aria-expanded={isNestedExpanded}
                      transform={`translate(${width / 2}, ${height + 2})`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpandNode(entity.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          onToggleExpandNode(entity.id);
                        }
                      }}
                    >
                      <rect
                        x={-48}
                        y={-10}
                        width={96}
                        height={20}
                        rx={10}
                        fill={isNestedExpanded ? '#6D28D9' : '#F3E8FF'}
                        stroke={isNestedExpanded ? '#FFFFFF' : '#8B5CF6'}
                        strokeWidth={1.3}
                      />
                      <text
                        x={0}
                        y={0.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="9.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="700"
                        fill={isNestedExpanded ? '#FFFFFF' : '#4C1D95'}
                      >
                        {isNestedExpanded
                          ? `−${nestedChildCount} Nested ▴`
                          : `+${nestedChildCount} Nested ▾`}
                      </text>
                    </g>
                  )}

                  {/* Explicit MATCH Corner Tag on Global Search Matches */}
                  {isSearchMatch && (
                    <g transform={`translate(${width - 48}, -10)`}>
                      <rect
                        x={0}
                        y={0}
                        width={44}
                        height={16}
                        rx={3}
                        fill="#B45309"
                        stroke="#FFFFFF"
                        strokeWidth={1.2}
                      />
                      <text
                        x={22}
                        y={8.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="700"
                        fill="#FFFFFF"
                        letterSpacing="0.05em"
                      >
                        MATCH
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Foreground Emphasized Edge Labels (Never occluded by intermediate nodes) */}
          <g aria-hidden="true" style={{ pointerEvents: 'none' }}>
            {edges.map((edge) => {
              const sourceAnim = animatedNodeById.get(edge.source);
              const targetAnim = animatedNodeById.get(edge.target);
              if (!sourceAnim || !targetAnim) return null;

              const isSearchIncident =
                hasVisibleSearchMatches &&
                (searchMatchSet.has(edge.source) || searchMatchSet.has(edge.target));
              const isOnPath =
                (hasCustomTrace || selectedEntityId !== rootEntityId) &&
                pathEdgeSet.has(`${edge.source}::${edge.target}`);
              const isIncident = edge.source === focusId || edge.target === focusId;

              if (isSearchActive) {
                if (!isSearchIncident) return null;
              } else if (!isOnPath && !(isIncident && !isDefaultRootView)) {
                return null;
              }
              if (!edge.label) return null;

              const { midX, midY } = computeEdgePath(
                { x: sourceAnim.x.value, y: sourceAnim.y.value },
                { x: targetAnim.x.value, y: targetAnim.y.value }
              );
              const labelText = edge.label;
              const boxW = labelText.length * 6.4 + 14;
              const fgOpacity = Math.min(
                sourceAnim.opacity.value,
                targetAnim.opacity.value
              );

              return (
                <g
                  key={`fg-lbl-${edge.id}`}
                  transform={`translate(${midX}, ${midY})`}
                  style={{ opacity: fgOpacity }}
                >
                  <rect
                    x={-boxW / 2}
                    y={-9.5}
                    width={boxW}
                    height={19}
                    rx={4}
                    fill={isSearchIncident ? '#FFFBEB' : '#FFFFFF'}
                    stroke={isSearchIncident ? '#F59E0B' : isOnPath ? '#93C5FD' : '#CBD5E1'}
                    strokeWidth={1}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={isSearchIncident || isOnPath ? 600 : 500}
                    fill={isSearchIncident ? '#B45309' : isOnPath ? '#1D4ED8' : '#334155'}
                  >
                    {labelText}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Top-Left Global Search Match Highlight Bar */}
      {isSearchActive && (
        <div
          data-testid="graph-search-banner"
          className="m3-glass-chrome absolute top-3.5 left-4 z-10 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full text-xs text-amber-950 ring-1 ring-amber-400/40"
        >
          <Search className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
          <span className="font-medium">
            {hasVisibleSearchMatches ? (
              <>
                <span className="font-mono font-semibold tabular-nums">
                  {searchMatchIds.length}
                </span>{' '}
                {searchMatchIds.length === 1 ? 'match' : 'matches'} highlighted for &ldquo;{trimmedSearch}&rdquo;
              </>
            ) : (
              <>No matches for &ldquo;{trimmedSearch}&rdquo; in this map</>
            )}
          </span>
          {hasVisibleSearchMatches && (
            <button
              type="button"
              data-testid="focus-search-matches-btn"
              onClick={focusSearchMatches}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 bg-white/90 border border-amber-300 hover:bg-amber-100 rounded-full transition-colors"
            >
              <Crosshair className="w-3 h-3" aria-hidden="true" />
              <span>Focus</span>
            </button>
          )}
          {onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Clear search highlight"
              className="inline-flex items-center justify-center w-5 h-5 rounded-full text-amber-800 hover:bg-amber-200/70 transition-colors"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Top-Left Sector Silo Summary Strip (Active in 'Cluster by Sector' viewing mode) */}
      {sectorClusterLayout && sectorClusterLayout.clusters.length > 0 && (
        <div
          data-testid="sector-cluster-summary-bar"
          className={`m3-glass-chrome absolute left-4 z-10 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full text-xs text-slate-800 ${
            isSearchActive ? 'top-14' : 'top-3.5'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
          <span className="font-medium whitespace-nowrap">
            <span className="font-mono font-semibold tabular-nums text-indigo-900">
              {sectorClusterLayout.clusters.length}
            </span>{' '}
            sector silos
            <span className="mx-1.5 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-700">
              {sectorClusterLayout.totalCrossSiloEdges}
            </span>{' '}
            cross-silo links
          </span>
          {activeSiloCluster && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-indigo-900 truncate max-w-[180px]">
                {activeSiloCluster.label}
              </span>
              <button
                type="button"
                data-testid="clear-silo-focus-btn"
                onClick={() => setActiveSiloKey(null)}
                aria-label="Clear focused sector silo"
                className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-semibold text-indigo-800 bg-white/85 border border-indigo-200 hover:bg-indigo-50 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>All silos</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}

      {/* Top-Left Risk Heatmap Summary Strip (Active when Risk Heatmap toggle is ON) */}
      {riskHeatmapEnabled && riskHeatmap && (
        <div
          data-testid="risk-heatmap-summary-bar"
          className={`m3-glass-chrome absolute left-4 z-10 flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full text-xs text-slate-800 ring-1 ring-amber-400/35 ${
            isSearchActive && sectorClusterLayout
              ? 'top-24'
              : isSearchActive || sectorClusterLayout
                ? 'top-14'
                : 'top-3.5'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-slate-900 whitespace-nowrap">
            Compliance Avg{' '}
            <span className="font-mono tabular-nums text-indigo-900">
              {riskHeatmap.averageSubsidiaryCompliance}/100
            </span>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] tabular-nums text-red-700 font-semibold whitespace-nowrap">
            {riskHeatmap.countsBySeverity.critical} Crit
          </span>
          <span className="font-mono text-[11px] tabular-nums text-orange-700 font-semibold whitespace-nowrap">
            {riskHeatmap.countsBySeverity.elevated} Elev
          </span>
          <span className="font-mono text-[11px] tabular-nums text-amber-700 font-semibold whitespace-nowrap">
            {riskHeatmap.countsBySeverity.moderate} Mod
          </span>
          <span className="font-mono text-[11px] tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
            {riskHeatmap.countsBySeverity.low} Low
          </span>
          {riskHeatmap.highestExposureSubsidiary && (
            <>
              <span className="hidden md:inline text-slate-300" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                data-testid="focus-peak-exposure-btn"
                onClick={() => {
                  const targetNode = nodeById.get(
                    riskHeatmap.highestExposureSubsidiary!.entityId
                  );
                  if (targetNode) {
                    focusOnNode(targetNode);
                  } else {
                    onSelectEntity(riskHeatmap.highestExposureSubsidiary!.entityId);
                  }
                }}
                className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-rose-800 hover:underline whitespace-nowrap cursor-pointer"
              >
                <span>
                  Peak: {truncateText(riskHeatmap.highestExposureSubsidiary.entityName, 20)}
                </span>
                <span className="font-mono tabular-nums">
                  (C:{riskHeatmap.highestExposureSubsidiary.complianceScore})
                </span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Top-Left Institutional Funds & Top ETFs Summary Strip */}
      {institutionalHighlightEnabled && (
        <div
          data-testid="graph-institutional-banner"
          className={`m3-glass-chrome absolute left-4 z-10 flex flex-wrap items-center gap-2 px-3.5 py-1.5 rounded-full text-xs text-slate-800 ring-1 ring-emerald-500/35 max-w-[calc(100%-32px)] ${
            (isSearchActive ? 1 : 0) +
              (sectorClusterLayout ? 1 : 0) +
              (riskHeatmapEnabled && riskHeatmap ? 1 : 0) >=
            2
              ? 'top-24'
              : isSearchActive || sectorClusterLayout || (riskHeatmapEnabled && riskHeatmap)
                ? 'top-14'
                : 'top-3.5'
          }`}
        >
          <Landmark className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-emerald-950 whitespace-nowrap">
            Inst.{' '}
            <span className="font-mono tabular-nums">
              {institutionalProfile.totalInstitutionalOwnershipPct.toFixed(1)}%
            </span>
          </span>
          {institutionalProfile.fundStakes.slice(0, 2).map((stake) => (
            <span
              key={stake.id}
              className="inline-flex items-center gap-1 text-[11px] whitespace-nowrap"
            >
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-slate-800">{stake.shortName}</span>
              <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                {stake.ownershipPct.toFixed(1)}%
              </span>
            </span>
          ))}
          {institutionalProfile.etfConstituents.length > 0 && (
            <span className="hidden md:inline-flex items-center gap-1 text-[11px] whitespace-nowrap">
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500">ETFs:</span>
              <span className="font-mono font-semibold text-indigo-800 tabular-nums">
                {institutionalProfile.etfConstituents
                  .slice(0, 3)
                  .map((e) => `${e.ticker} ${e.weightPct.toFixed(1)}%`)
                  .join(' / ')}
              </span>
            </span>
          )}
          {onOpenInstitutionalDetails && (
            <button
              type="button"
              data-testid="graph-open-institutional-details-btn"
              onClick={onOpenInstitutionalDetails}
              className="ml-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Details
            </button>
          )}
        </div>
      )}

      {/* Top-Left Active Risk Score Range Filter Isolation Banner */}
      {riskRangeActive && (
        <div
          data-testid="graph-risk-filter-banner"
          className={`m3-glass-chrome absolute left-4 z-10 flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs text-rose-950 ring-1 ring-rose-500/40 max-w-[calc(100%-32px)] ${
            (isSearchActive ? 1 : 0) +
              (sectorClusterLayout ? 1 : 0) +
              (riskHeatmapEnabled && riskHeatmap ? 1 : 0) +
              (institutionalHighlightEnabled ? 1 : 0) >=
            2
              ? 'top-24'
              : isSearchActive ||
                  sectorClusterLayout ||
                  (riskHeatmapEnabled && riskHeatmap) ||
                  institutionalHighlightEnabled
                ? 'top-14'
                : 'top-3.5'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
          <span className="font-semibold whitespace-nowrap">
            Risk Filter{' '}
            <span className="font-mono tabular-nums text-rose-800">
              {riskScoreRange.min}-{riskScoreRange.max}
            </span>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums whitespace-nowrap">
            {entities.length} isolated
          </span>
          {onResetRiskScoreRange && (
            <button
              type="button"
              data-testid="graph-risk-filter-reset-btn"
              onClick={onResetRiskScoreRange}
              className="ml-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-700 text-white hover:bg-rose-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Bottom-Left Compact Floating Liquid Glass Legend */}
      <div
        data-testid="map-legend"
        aria-label={riskHeatmapEnabled ? 'Risk heatmap exposure legend' : 'Map legend'}
        className="m3-glass-chrome mobile-landscape-compact-hide hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-full absolute bottom-4 left-4 max-w-[calc(100%-264px)] overflow-x-auto text-[11px] font-medium text-slate-700"
      >
        {riskHeatmapEnabled ? (
          <>
            <span className="font-mono text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
              Score
            </span>
            {RISK_HEATMAP_LEGEND_TIERS.map((tier) => (
              <span
                key={tier.severity}
                className="inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span
                  className="w-2.5 h-2.5 rounded-xs inline-block border shrink-0"
                  style={{
                    backgroundColor: tier.fillHex,
                    borderColor: tier.strokeHex,
                  }}
                  aria-hidden="true"
                />
                <span>{tier.severity === 'low' ? 'Low' : tier.severity === 'moderate' ? 'Mod' : tier.severity === 'elevated' ? 'Elev' : 'Crit'}</span>
                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {tier.scoreRange}
                </span>
              </span>
            ))}
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#15224A] inline-block" aria-hidden="true" />
              Holding
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-700 inline-block" aria-hidden="true" />
              Subsidiary
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" aria-hidden="true" />
              Executive
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rotate-45 bg-amber-600 inline-block"
                aria-hidden="true"
              />
              Board
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rotate-45 border border-teal-700 bg-teal-700/20 inline-block"
                aria-hidden="true"
              />
              Partner / JV
            </span>
          </>
        )}
      </div>

      {/* Bottom-Right Floating Liquid Glass Zoom & Fit Dock */}
      <div className="m3-glass-chrome flex items-center gap-1 p-1.5 rounded-full absolute bottom-4 right-4">
        <Tooltip content="Zoom in" detail="Magnify corporate structure canvas" placement="top">
          <button
            type="button"
            onClick={() => zoomBy(1.18)}
            aria-label="Zoom in"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-700 hover:text-indigo-950 hover:bg-white/75 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </Tooltip>
        <span className="px-1.5 font-mono text-xs font-medium text-slate-700 tabular-nums min-w-[44px] text-center">
          {Math.round(transform.scale * 100)}%
        </span>
        <Tooltip content="Zoom out" detail="Step back to view wider holdings" placement="top">
          <button
            type="button"
            onClick={() => zoomBy(0.84)}
            aria-label="Zoom out"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-700 hover:text-indigo-950 hover:bg-white/75 transition-all active:scale-95 cursor-pointer"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
        </Tooltip>
        <div className="w-px h-5 bg-slate-300/60 mx-0.5" aria-hidden="true" />
        <Tooltip
          content={autoCenterOnExpand ? 'Auto-center expanded cards: On' : 'Auto-center expanded cards: Off'}
          detail="Smoothly glides camera onto newly expanded nested sub-entities"
          placement="top"
        >
          <button
            type="button"
            data-testid="graph-autocenter-toggle-btn"
            aria-pressed={autoCenterOnExpand}
            onClick={() => setAutoCenterOnExpand((prev) => !prev)}
            aria-label={
              autoCenterOnExpand
                ? 'Auto-center on expanded nested cards: On'
                : 'Auto-center on expanded nested cards: Off'
            }
            className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-all active:scale-95 cursor-pointer ${
              autoCenterOnExpand
                ? 'bg-indigo-600/14 text-indigo-800 ring-1 ring-indigo-500/30 hover:bg-indigo-600/20'
                : 'text-slate-500 hover:text-indigo-950 hover:bg-white/75'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
        <Tooltip content="Fit graph to view" detail="Recenter and frame all visible nodes" placement="top">
          <button
            type="button"
            data-testid="graph-fit-view-btn"
            onClick={() =>
              fitToView(positionedNodes, containerSize, sectorClusterLayout?.clusters, true)
            }
            aria-label="Fit map to view"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-700 hover:text-indigo-950 hover:bg-white/75 transition-all active:scale-95 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </Tooltip>
        {hasManualOffsets && (
          <Tooltip content="Reset node positions" detail="Snap manually dragged cards back to layout" placement="top">
            <button
              type="button"
              onClick={() => setManualOffsets({})}
              aria-label="Reset node positions"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-indigo-700 hover:bg-indigo-100/70 transition-all active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
