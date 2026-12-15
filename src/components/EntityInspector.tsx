import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  FolderTree,
  GitBranch,
  History,
  ImagePlus,
  Landmark,
  Layers,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Route,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CORPORATION_PRODUCTS } from '../data/products';
import { resolveSocialHandlesForEntity } from '../data/socialHandles';
import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  RelationshipKind,
} from '../types/corporate';
import {
  buildEntityLogoPrompt,
  extractEntityMonogram,
  getSessionEntityLogo,
  setSessionEntityLogo,
  shouldGeneratePlaceholderLogo,
} from '../utils/entityLogoGenerator';
import { ENTITY_VISUALS } from '../utils/entityStyles';
import { analyzeOwnershipPath } from '../utils/graphQueries';
import {
  buildNestedHierarchyIndex,
  type NestedHierarchyIndex,
} from '../utils/nestedStructure';
import { buildPoliticalViewsProfile } from '../utils/politicalViewsMapping';
import { buildEntityOfferingsTree } from '../utils/productPortfolioMetrics';
import type { RelationshipUpdateInput } from '../utils/riskNotifications';
import { screenEntityAgainstSanctions } from '../utils/sanctionsScreening';
import { suggestQuickComparePeers } from '../utils/entityQuickCompare';
import {
  validateEntityEquityContext,
  type DraftEquityEdgeChange,
} from '../utils/equityValidation';
import {
  ENCRYPTED_VAULT_STORAGE_KEY,
  parseEncryptedVaultEnvelopeJson,
  type SecureAnnotationMemo,
} from '../utils/encryptedMemoVault';
import { matchInstitutionalFundEntity } from '../utils/institutionalOwnership';
import {
  appendComplianceAuditEntry,
  buildEntityComplianceAuditChain,
  COMPLIANCE_AUDIT_LOG_STORAGE_KEY,
  parseComplianceAuditLogStore,
  type AuditActionType,
  type AuditFramework,
  type ComplianceAuditLogStore,
} from '../utils/complianceAuditLog';
import { ComplianceAuditDrawer } from './ComplianceAuditDrawer';
import { EntityComplianceTab } from './EntityComplianceTab';
import { EntityEncryptedMemoTab } from './EntityEncryptedMemoTab';
import { EntityEquityValidator } from './EntityEquityValidator';
import { EntityHistoryTab } from './EntityHistoryTab';
import { EntityInstitutionalOwnership } from './EntityInstitutionalOwnership';
import { EntityOfferingsTree } from './EntityOfferingsTree';
import { EntityQuickCompare } from './EntityQuickCompare';
import { EntityStakeholderMatrix } from './EntityStakeholderMatrix';
import { EntityStakeholderSankey } from './EntityStakeholderSankey';
import { EquityDilutionCalculator } from './EquityDilutionCalculator';
import { SocialHandlesBar } from './SocialHandlesBar';
import { StakeholderInfluenceHeatmap } from './StakeholderInfluenceHeatmap';
import { Tooltip } from './Tooltip';

export type InspectorTabId =
  | 'overview'
  | 'ownership'
  | 'compliance'
  | 'history'
  | 'governance'
  | 'vault';

const INSPECTOR_TABS: Array<{ id: InspectorTabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'ownership', label: 'Ownership' },
  { id: 'compliance', label: 'Compliance' },
  { id: 'history', label: 'History' },
  { id: 'governance', label: 'Governance' },
  { id: 'vault', label: 'Vault' },
];

interface EntityInspectorProps {
  corporation: Corporation;
  allCorporations?: Corporation[];
  selectedEntity: CorporateEntity;
  rootPathIds: string[];
  traceTargetId: string;
  tracePathIds: string[];
  hierarchyIndex?: NestedHierarchyIndex;
  expandedNodeIds?: ReadonlySet<string>;
  onToggleExpandNode?: (entityId: string) => void;
  onSelectEntity: (entityId: string) => void;
  onJumpToEntity?: (corpId: string, entityId: string) => void;
  onOpenFullTimeline?: (mode: 'company' | 'people' | 'rebrands', targetId?: string) => void;
  onTraceTargetChange: (targetId: string) => void;
  onUpdateRelationship: (update: RelationshipUpdateInput) => void;
  onAddRelationship?: (input: {
    source: string;
    target: string;
    kind: RelationshipKind;
    ownershipPct?: number;
    label: string;
  }) => void;
  onDeleteRelationship?: (edgeId: string) => void;
  onDeleteCustomEntity: (entityId: string) => void;
  onOpenReport: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  institutionalHighlightEnabled?: boolean;
  onToggleInstitutionalHighlight?: () => void;
  requestedTab?: { tab: InspectorTabId; nonce: number } | null;
  onOpenConflictWatch?: () => void;
  desktopWidth?: number;
}

export function EntityInspector({
  corporation,
  allCorporations,
  selectedEntity,
  rootPathIds,
  traceTargetId,
  tracePathIds,
  hierarchyIndex: externalHierarchyIndex,
  expandedNodeIds,
  onToggleExpandNode,
  onSelectEntity,
  onJumpToEntity,
  onOpenFullTimeline,
  onTraceTargetChange,
  onUpdateRelationship,
  onAddRelationship,
  onDeleteRelationship,
  onDeleteCustomEntity,
  onOpenReport,
  isOpenMobile,
  onCloseMobile,
  institutionalHighlightEnabled = false,
  onToggleInstitutionalHighlight,
  requestedTab = null,
  onOpenConflictWatch,
  desktopWidth = 348,
}: EntityInspectorProps) {
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const visual = ENTITY_VISUALS[selectedEntity.type];

  const connections: Array<{
    edge: CorporateEdge;
    peer: CorporateEntity;
    direction: 'outgoing' | 'incoming';
  }> = [];

  for (const edge of corporation.edges) {
    if (edge.source === selectedEntity.id) {
      const peer = entityMap.get(edge.target);
      if (peer) connections.push({ edge, peer, direction: 'outgoing' });
    } else if (edge.target === selectedEntity.id) {
      const peer = entityMap.get(edge.source);
      if (peer) connections.push({ edge, peer, direction: 'incoming' });
    }
  }

  const activeChainIds = traceTargetId ? tracePathIds : rootPathIds;
  const otherEntities = corporation.entities.filter((e) => e.id !== selectedEntity.id);

  const entityOfferingsTree = useMemo(
    () =>
      buildEntityOfferingsTree(
        corporation,
        selectedEntity,
        CORPORATION_PRODUCTS[corporation.id]
      ),
    [corporation, selectedEntity]
  );

  const [activeTab, setActiveTab] = useState<InspectorTabId>('overview');
  const [tabSlideDirection, setTabSlideDirection] = useState<'forward' | 'backward'>('forward');
  const [vaultSessionPassphrase, setVaultSessionPassphrase] = useState<string | null>(null);
  const [vaultSessionMemos, setVaultSessionMemos] = useState<SecureAnnotationMemo[]>([]);
  const [vaultMemoBadgeCount, setVaultMemoBadgeCount] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const env = parseEncryptedVaultEnvelopeJson(
        window.localStorage.getItem(ENCRYPTED_VAULT_STORAGE_KEY)
      );
      return env?.memoCount ?? 0;
    } catch {
      return 0;
    }
  });
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const activeTabIndex = Math.max(
    0,
    INSPECTOR_TABS.findIndex((t) => t.id === activeTab)
  );
  const activeTabCol = activeTabIndex % 3;
  const activeTabRow = Math.floor(activeTabIndex / 3);

  const handleSelectInspectorTab = useCallback(
    (nextTab: InspectorTabId) => {
      if (nextTab === activeTab) return;
      const prevIdx = INSPECTOR_TABS.findIndex((t) => t.id === activeTab);
      const nextIdx = INSPECTOR_TABS.findIndex((t) => t.id === nextTab);
      setTabSlideDirection(nextIdx >= prevIdx ? 'forward' : 'backward');
      setActiveTab(nextTab);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    },
    [activeTab]
  );

  useEffect(() => {
    if (!requestedTab) return;
    handleSelectInspectorTab(requestedTab.tab);
  }, [requestedTab, handleSelectInspectorTab]);

  const selectedEntityInstMatch = useMemo(
    () => matchInstitutionalFundEntity(selectedEntity, corporation.edges),
    [corporation.edges, selectedEntity]
  );

  const entitySocialHandles = useMemo(
    () =>
      resolveSocialHandlesForEntity(
        selectedEntity.name,
        corporation.id,
        selectedEntity.id === corporation.rootEntityId
      ),
    [corporation.id, corporation.rootEntityId, selectedEntity.id, selectedEntity.name]
  );

  const [auditStore, setAuditStore] = useState<ComplianceAuditLogStore>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return parseComplianceAuditLogStore(
        window.localStorage.getItem(COMPLIANCE_AUDIT_LOG_STORAGE_KEY)
      );
    } catch {
      return {};
    }
  });
  const [isAuditDrawerOpen, setIsAuditDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        COMPLIANCE_AUDIT_LOG_STORAGE_KEY,
        JSON.stringify(auditStore)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [auditStore]);

  const entityAuditEntries = useMemo(
    () => buildEntityComplianceAuditChain(selectedEntity, corporation, auditStore),
    [auditStore, corporation, selectedEntity]
  );

  const handleAppendAuditEvent = useCallback(
    (input: {
      framework: AuditFramework;
      actionType: AuditActionType;
      actor: string;
      summary: string;
      previousValue?: string;
      newValue: string;
    }) => {
      const entityKey = `${corporation.id}::${selectedEntity.id}`;
      setAuditStore((prev) => {
        const currentChain = buildEntityComplianceAuditChain(
          selectedEntity,
          corporation,
          prev
        );
        const nextChain = appendComplianceAuditEntry(currentChain, {
          corporationId: corporation.id,
          entityId: selectedEntity.id,
          entityName: selectedEntity.name,
          framework: input.framework,
          actionType: input.actionType,
          actor: input.actor,
          summary: input.summary,
          previousValue: input.previousValue,
          newValue: input.newValue,
        });
        return {
          ...prev,
          [entityKey]: nextChain,
        };
      });
    },
    [corporation, selectedEntity]
  );

  const [showPathAnalysis, setShowPathAnalysis] = useState(false);
  const [compareEntityId, setCompareEntityId] = useState<string>('');
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const [editKind, setEditKind] = useState<RelationshipKind>('owns');
  const [editOwnershipPct, setEditOwnershipPct] = useState<string>('');
  const [editLabel, setEditLabel] = useState<string>('');
  const [isAddingEquityLink, setIsAddingEquityLink] = useState<boolean>(false);
  const [newLinkDirection, setNewLinkDirection] = useState<'outgoing' | 'incoming'>('outgoing');
  const [newLinkPeerId, setNewLinkPeerId] = useState<string>('');
  const [newLinkKind, setNewLinkKind] = useState<RelationshipKind>('owns');
  const [newLinkStakePct, setNewLinkStakePct] = useState<string>('25');
  const [newLinkLabel, setNewLinkLabel] = useState<string>('');
  const [generatedLogosByEntity, setGeneratedLogosByEntity] = useState<
    Record<string, { imageUrl: string; promptUsed: string }>
  >({});
  const [logoGeneratingEntityId, setLogoGeneratingEntityId] = useState<string | null>(null);
  const [logoErrorByEntity, setLogoErrorByEntity] = useState<Record<string, string>>({});

  const activeGeneratedLogo = generatedLogosByEntity[selectedEntity.id];
  const cachedSessionLogoUrl = getSessionEntityLogo(selectedEntity.id);
  const activeBrandImageUrl =
    selectedEntity.brandImageUrl || activeGeneratedLogo?.imageUrl || cachedSessionLogoUrl;
  const lacksBrandImage = shouldGeneratePlaceholderLogo(
    selectedEntity,
    activeGeneratedLogo?.imageUrl || cachedSessionLogoUrl
  );
  const entityMonogram = useMemo(
    () => extractEntityMonogram(selectedEntity.name),
    [selectedEntity.name]
  );
  const entityLogoPromptPreview = useMemo(
    () =>
      buildEntityLogoPrompt({
        entityName: selectedEntity.name,
        roleOrSector: selectedEntity.roleOrSector,
        corporationSector: corporation.sector,
        entityType: selectedEntity.type,
      }),
    [corporation.sector, selectedEntity.name, selectedEntity.roleOrSector, selectedEntity.type]
  );
  const isGeneratingLogo = logoGeneratingEntityId === selectedEntity.id;
  const activeLogoError = logoErrorByEntity[selectedEntity.id] ?? null;

  const handleGeneratePlaceholderLogo = useCallback(
    async (refresh = false) => {
      const targetId = selectedEntity.id;
      setLogoGeneratingEntityId(targetId);
      setLogoErrorByEntity((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });

      try {
        const response = await fetch('/api/entity-logo-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            entityId: selectedEntity.id,
            entityName: selectedEntity.name,
            roleOrSector: selectedEntity.roleOrSector,
            corporationSector: corporation.sector,
            entityType: selectedEntity.type,
            refresh,
          }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          imageUrl?: string;
          promptUsed?: string;
          error?: string;
        };

        if (!response.ok || !payload.imageUrl) {
          throw new Error(
            payload.error ||
              `Unable to generate placeholder logo (${response.status}).`
          );
        }

        setSessionEntityLogo(targetId, payload.imageUrl!);
        setGeneratedLogosByEntity((prev) => ({
          ...prev,
          [targetId]: {
            imageUrl: payload.imageUrl!,
            promptUsed: payload.promptUsed || entityLogoPromptPreview,
          },
        }));
      } catch (err) {
        setLogoErrorByEntity((prev) => ({
          ...prev,
          [targetId]:
            err instanceof Error
              ? err.message
              : 'Placeholder logo generation failed.',
        }));
      } finally {
        setLogoGeneratingEntityId((curr) => (curr === targetId ? null : curr));
      }
    },
    [
      corporation.sector,
      entityLogoPromptPreview,
      selectedEntity.id,
      selectedEntity.name,
      selectedEntity.roleOrSector,
      selectedEntity.type,
    ]
  );

  const pathAnalysis = useMemo(
    () => analyzeOwnershipPath(corporation, selectedEntity.id),
    [corporation, selectedEntity.id]
  );

  const sanctionsResult = useMemo(
    () => screenEntityAgainstSanctions(selectedEntity),
    [selectedEntity]
  );

  const politicalProfile = useMemo(
    () => buildPoliticalViewsProfile(corporation),
    [corporation]
  );
  const entityPoliticalRow = useMemo(
    () =>
      politicalProfile.entityRows.find((r) => r.entityId === selectedEntity.id),
    [politicalProfile.entityRows, selectedEntity.id]
  );

  const hierarchyIndex = useMemo(
    () =>
      externalHierarchyIndex ??
      buildNestedHierarchyIndex(
        corporation.entities,
        corporation.edges,
        corporation.rootEntityId
      ),
    [corporation.edges, corporation.entities, corporation.rootEntityId, externalHierarchyIndex]
  );

  const selectedLineage = useMemo(
    () => hierarchyIndex.lineageByEntityId.get(selectedEntity.id) ?? [selectedEntity],
    [hierarchyIndex, selectedEntity]
  );

  const selectedDirectChildren = useMemo(
    () => hierarchyIndex.childrenByEntityId.get(selectedEntity.id) ?? [],
    [hierarchyIndex, selectedEntity.id]
  );

  // If the selected entity is a leaf with a non-root parent division, also show its parent division's nested tree context
  const treeAnchorEntity = useMemo(() => {
    if (selectedDirectChildren.length > 0) return selectedEntity;
    const parentId = hierarchyIndex.parentByEntityId.get(selectedEntity.id);
    if (parentId && parentId !== corporation.rootEntityId) {
      return entityMap.get(parentId) ?? selectedEntity;
    }
    return selectedEntity;
  }, [
    corporation.rootEntityId,
    entityMap,
    hierarchyIndex.parentByEntityId,
    selectedDirectChildren.length,
    selectedEntity,
  ]);

  const treeAnchorChildren = useMemo(
    () => hierarchyIndex.childrenByEntityId.get(treeAnchorEntity.id) ?? [],
    [hierarchyIndex.childrenByEntityId, treeAnchorEntity.id]
  );

  const renderNestedSubTree = (parentId: string, level: number): React.ReactNode => {
    const children = hierarchyIndex.childrenByEntityId.get(parentId) ?? [];
    if (children.length === 0 || level > 5) return null;

    return (
      <ul
        className={`space-y-1.5 ${
          level > 0 ? 'mt-1.5 pl-3.5 border-l-2 border-indigo-200/80' : ''
        }`}
      >
        {children.map((child) => {
          const grandChildren = hierarchyIndex.childrenByEntityId.get(child.id) ?? [];
          const hasGrandChildren = grandChildren.length > 0;
          const isChildExpanded = Boolean(expandedNodeIds?.has(child.id));
          const isCurrentSelected = child.id === selectedEntity.id;
          const childDepth = hierarchyIndex.depthByEntityId.get(child.id) ?? level + 1;

          return (
            <li key={child.id} className="space-y-1">
              <div
                className={`flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 border transition-all ${
                  isCurrentSelected
                    ? 'bg-indigo-100/85 border-indigo-400 text-indigo-950 shadow-2xs'
                    : 'bg-white/75 border-white/85 hover:bg-white text-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {hasGrandChildren ? (
                    <button
                      type="button"
                      data-testid={`inspector-tree-toggle-${child.id}`}
                      onClick={() => onToggleExpandNode?.(child.id)}
                      aria-expanded={isChildExpanded}
                      aria-label={
                        isChildExpanded
                          ? `Collapse ${grandChildren.length} nested sub-entities under ${child.name}`
                          : `Expand ${grandChildren.length} nested sub-entities under ${child.name}`
                      }
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100/80 text-indigo-800 hover:bg-indigo-200 shrink-0 transition-transform"
                    >
                      {isChildExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <span
                      className="w-5 h-5 inline-flex items-center justify-center font-mono text-[10px] text-slate-400 shrink-0"
                      aria-hidden="true"
                    >
                      •
                    </span>
                  )}

                  <button
                    type="button"
                    data-testid={`inspector-tree-select-${child.id}`}
                    onClick={() => onSelectEntity(child.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-indigo-700 tabular-nums shrink-0">
                        T{childDepth}
                      </span>
                      <span className="text-xs font-semibold text-slate-950 truncate">
                        {child.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {child.roleOrSector}
                      {child.ownershipPct !== undefined ? ` · ${child.ownershipPct}%` : ''}
                    </div>
                  </button>
                </div>

                {hasGrandChildren && (
                  <button
                    type="button"
                    data-testid={`inspector-tree-badge-${child.id}`}
                    onClick={() => onToggleExpandNode?.(child.id)}
                    className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                      isChildExpanded
                        ? 'bg-indigo-700 text-white'
                        : 'bg-indigo-100/90 text-indigo-900 hover:bg-indigo-200'
                    }`}
                  >
                    {isChildExpanded
                      ? `−${grandChildren.length}`
                      : `+${grandChildren.length} sub`}
                  </button>
                )}
              </div>

              {hasGrandChildren && isChildExpanded && renderNestedSubTree(child.id, level + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  useEffect(() => {
    setShowPathAnalysis(false);
    setEditingEdgeId(null);
    setIsAddingEquityLink(false);
    setNewLinkPeerId('');
    setNewLinkStakePct('25');
    setNewLinkLabel('');
  }, [corporation.id, selectedEntity.id]);

  // Clear comparison target when switching corporations or if it collides with newly selected entity
  useEffect(() => {
    setCompareEntityId('');
  }, [corporation.id]);

  useEffect(() => {
    if (compareEntityId && compareEntityId === selectedEntity.id) {
      setCompareEntityId('');
    }
  }, [compareEntityId, selectedEntity.id]);

  const liveDraftEquityChange: DraftEquityEdgeChange | undefined = useMemo(() => {
    if (editingEdgeId) {
      const existingEdge = corporation.edges.find((e) => e.id === editingEdgeId);
      if (!existingEdge) return undefined;
      const parsedPct =
        editOwnershipPct.trim() !== '' ? Number(editOwnershipPct) : undefined;
      return {
        mode: 'update',
        edgeId: editingEdgeId,
        source: existingEdge.source,
        target: existingEdge.target,
        kind: editKind,
        ownershipPct:
          parsedPct !== undefined && Number.isFinite(parsedPct) ? parsedPct : undefined,
        label: editLabel.trim() || undefined,
      };
    }
    if (isAddingEquityLink && newLinkPeerId) {
      const parsedPct =
        newLinkStakePct.trim() !== '' ? Number(newLinkStakePct) : undefined;
      const source =
        newLinkDirection === 'outgoing' ? selectedEntity.id : newLinkPeerId;
      const target =
        newLinkDirection === 'outgoing' ? newLinkPeerId : selectedEntity.id;
      return {
        mode: 'add',
        source,
        target,
        kind: newLinkKind,
        ownershipPct:
          parsedPct !== undefined && Number.isFinite(parsedPct) ? parsedPct : undefined,
        label:
          newLinkLabel.trim() ||
          (parsedPct !== undefined && Number.isFinite(parsedPct)
            ? `${parsedPct}% Stake`
            : 'Equity Link'),
      };
    }
    return undefined;
  }, [
    corporation.edges,
    editKind,
    editLabel,
    editOwnershipPct,
    editingEdgeId,
    isAddingEquityLink,
    newLinkDirection,
    newLinkKind,
    newLinkLabel,
    newLinkPeerId,
    newLinkStakePct,
    selectedEntity.id,
  ]);

  const equityValidation = useMemo(
    () =>
      validateEntityEquityContext(
        corporation,
        selectedEntity.id,
        liveDraftEquityChange
      ),
    [corporation, liveDraftEquityChange, selectedEntity.id]
  );

  const handleOpenQuickCompare = () => {
    handleSelectInspectorTab('overview');
    if (!compareEntityId) {
      const topPeer = suggestQuickComparePeers(corporation, selectedEntity, 1)[0];
      if (topPeer) {
        setCompareEntityId(topPeer.id);
      }
    }
    window.setTimeout(() => {
      document
        .getElementById('entity-quick-compare-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleSwapQuickCompare = (nextPrimaryId: string, nextCompareId: string) => {
    onSelectEntity(nextPrimaryId);
    setCompareEntityId(nextCompareId);
  };

  const startEditingEdge = (edge: CorporateEdge) => {
    setIsAddingEquityLink(false);
    setEditingEdgeId(edge.id);
    setEditKind(edge.kind);
    setEditOwnershipPct(edge.ownershipPct !== undefined ? String(edge.ownershipPct) : '');
    setEditLabel(edge.label);
  };

  const handleSaveEdgeEdit = (edgeId: string) => {
    const parsedPct =
      editOwnershipPct.trim() !== '' ? Number(editOwnershipPct) : undefined;
    if (
      parsedPct !== undefined &&
      (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100)
    ) {
      return;
    }
    onUpdateRelationship({
      edgeId,
      kind: editKind,
      ownershipPct: parsedPct,
      label: editLabel.trim() || undefined,
    });
    setEditingEdgeId(null);
  };

  const handleSaveNewEquityLink = () => {
    if (!onAddRelationship || !newLinkPeerId) return;
    const parsedPct =
      newLinkStakePct.trim() !== '' ? Number(newLinkStakePct) : undefined;
    if (
      parsedPct !== undefined &&
      (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100)
    ) {
      return;
    }
    const source =
      newLinkDirection === 'outgoing' ? selectedEntity.id : newLinkPeerId;
    const target =
      newLinkDirection === 'outgoing' ? newLinkPeerId : selectedEntity.id;

    onAddRelationship({
      source,
      target,
      kind: newLinkKind,
      ownershipPct: parsedPct,
      label:
        newLinkLabel.trim() ||
        (parsedPct !== undefined ? `${parsedPct}% Stake` : 'Equity Link'),
    });
    setIsAddingEquityLink(false);
    setNewLinkPeerId('');
    setNewLinkStakePct('25');
    setNewLinkLabel('');
  };

  const panelBody = (
    <div className="relative flex flex-col h-full bg-transparent">
      {/* Header with Brand Logo / AI Placeholder Emblem Generator */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-white/70 space-y-3 shrink-0">
        <div className="flex items-start justify-between gap-3">
          {/* Brand Logo or Styled Monogram Fallback Slot */}
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              data-testid="entity-brand-logo-slot"
              className="w-12 h-12 rounded-2xl bg-white/85 border border-slate-200/90 shadow-xs flex items-center justify-center overflow-hidden shrink-0"
            >
              {activeBrandImageUrl ? (
                <img
                  src={activeBrandImageUrl}
                  alt={`${selectedEntity.name} placeholder brand logo`}
                  referrerPolicy="no-referrer"
                  data-testid="entity-generated-logo-img"
                  className="w-full h-full object-cover"
                  onError={() => {
                    setGeneratedLogosByEntity((prev) => {
                      const next = { ...prev };
                      delete next[selectedEntity.id];
                      return next;
                    });
                  }}
                />
              ) : (
                <span
                  data-testid="entity-monogram-fallback"
                  className={`font-display text-sm font-extrabold tracking-tight ${visual.accentTextClass}`}
                >
                  {entityMonogram}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                <span
                  className={`font-semibold whitespace-nowrap ${
                    selectedEntityInstMatch?.isFlagshipFund
                      ? 'text-emerald-700'
                      : visual.accentTextClass
                  }`}
                >
                  {selectedEntityInstMatch?.isFlagshipFund
                    ? 'Institutional Fund'
                    : visual.label}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{selectedEntity.jurisdiction}</span>
              </div>
              <div className="flex items-start justify-between gap-2 mt-0.5">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-950 leading-snug">
                  {selectedEntity.name}
                </h2>
                {sanctionsResult.hasPotentialMatch && (
                  <button
                    type="button"
                    data-testid="sanctions-check-badge"
                    onClick={() => {
                      handleSelectInspectorTab('overview');
                      window.setTimeout(() => {
                        document
                          .getElementById('sanctions-screening-panel')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }, 60);
                    }}
                    title={`${sanctionsResult.matches.length} potential sanctions match(es) detected (${sanctionsResult.authorities.join(', ')})`}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      sanctionsResult.status === 'high-confidence-match'
                        ? 'bg-red-50/90 text-red-800 border-red-300/80 hover:bg-red-100/90'
                        : 'bg-amber-50/90 text-amber-800 border-amber-300/80 hover:bg-amber-100/90'
                    }`}
                  >
                    <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Sanctions Check</span>
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600">{selectedEntity.roleOrSector}</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-mobile-inspector-btn"
            onClick={onCloseMobile}
            aria-label="Close entity dossier"
            className="lg:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-full text-slate-600 hover:text-slate-950 hover:bg-white/70 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Image Generation Tool Bar for Entities Lacking a Brand Image */}
        <div
          data-testid="entity-logo-generator-bar"
          className="rounded-xl bg-white/60 border border-white/85 px-3 py-2 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-800 truncate">
                {lacksBrandImage
                  ? 'No Brand Logo Recorded'
                  : 'AI Placeholder Logo Active'}
              </div>
              <div
                data-testid="entity-logo-prompt-summary"
                className="text-[10px] text-slate-500 truncate"
                title={entityLogoPromptPreview}
              >
                Prompt: &ldquo;{selectedEntity.name} · {selectedEntity.roleOrSector}&rdquo;
              </div>
            </div>

            <button
              type="button"
              data-testid="generate-entity-logo-btn"
              disabled={isGeneratingLogo}
              onClick={() => void handleGeneratePlaceholderLogo(!lacksBrandImage)}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isGeneratingLogo ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Generating…</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lacksBrandImage ? 'Generate Logo' : 'Regenerate Logo'}</span>
                </>
              )}
            </button>
          </div>

          {activeLogoError && (
            <div
              data-testid="entity-logo-error"
              role="alert"
              className="pt-1.5 border-t border-amber-200/80 flex items-start gap-1.5 text-[11px] text-amber-900"
            >
              <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">{activeLogoError}</span>
            </div>
          )}
        </div>
      </div>

      {/* Inspector Action Strip: Path Analysis + Quick-Compare + Audit Log + Report */}
      <div className="px-3.5 py-2 border-b border-white/70 bg-white/35 flex items-center justify-between gap-1 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-0 shrink-0">
          <Tooltip content="Ownership path trace" detail="Trace shortest ownership chain between entities" placement="bottom">
            <button
              type="button"
              data-testid="path-analysis-btn"
              aria-expanded={showPathAnalysis}
              onClick={() => {
                if (!showPathAnalysis) {
                  handleSelectInspectorTab('overview');
                }
                setShowPathAnalysis((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                showPathAnalysis
                  ? 'm3-expressive-btn-primary'
                  : 'm3-expressive-btn-tonal'
              }`}
            >
              <Route className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Path</span>
            </button>
          </Tooltip>

          <Tooltip content="Quick compare" detail="Side-by-side comparison with a peer entity" placement="bottom">
            <button
              type="button"
              data-testid="quick-compare-action-btn"
              onClick={handleOpenQuickCompare}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                compareEntityId
                  ? 'm3-expressive-btn-primary'
                  : 'bg-white/75 text-slate-800 border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_-3px_rgba(30,58,138,0.12)] hover:bg-white hover:text-indigo-950'
              }`}
            >
              <Scale className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Compare</span>
            </button>
          </Tooltip>

          <Tooltip content="Compliance Audit Log" detail="SHA-256 verifiable regulatory change ledger" placement="bottom">
            <button
              type="button"
              data-testid="open-audit-drawer-btn"
              aria-expanded={isAuditDrawerOpen}
              onClick={() => setIsAuditDrawerOpen(true)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                isAuditDrawerOpen
                  ? 'm3-expressive-btn-primary'
                  : 'bg-white/75 text-slate-800 border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_-3px_rgba(30,58,138,0.12)] hover:bg-white hover:text-indigo-950'
              }`}
            >
              <History className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Audit</span>
              <span className="font-mono text-[10px] text-indigo-700 tabular-nums">
                {entityAuditEntries.length}
              </span>
            </button>
          </Tooltip>

          <Tooltip content="Export dossier report" detail="Open printable executive report for this entity" placement="bottom">
            <button
              type="button"
              data-testid="export-report-btn"
              onClick={onOpenReport}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-full whitespace-nowrap shrink-0 bg-white/75 text-slate-800 border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_-3px_rgba(30,58,138,0.12)] hover:bg-white hover:text-indigo-950 transition-all duration-150 active:scale-[0.97] cursor-pointer"
            >
              <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Report</span>
            </button>
          </Tooltip>
        </div>
      </div>

      {/* Smooth Segmented Dossier Tab Navigation with 2x3 Spring Sliding Pill */}
      <div className="px-3.5 py-2 border-b border-white/75 bg-white/45 shrink-0">
        <div
          role="tablist"
          aria-label="Entity dossier sections"
          data-testid="inspector-tablist"
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              const next = INSPECTOR_TABS[(activeTabIndex + 1) % INSPECTOR_TABS.length];
              handleSelectInspectorTab(next.id);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              const prev =
                INSPECTOR_TABS[
                  (activeTabIndex - 1 + INSPECTOR_TABS.length) % INSPECTOR_TABS.length
                ];
              handleSelectInspectorTab(prev.id);
            }
          }}
          className="relative m3-glass-pill-group rounded-2xl! grid grid-cols-3 grid-rows-2 p-1"
        >
          {/* Compositor-accelerated 2D sliding active pill */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 left-1 w-[calc(33.333%-2.67px)] h-[calc(50%-4px)] rounded-xl m3-glass-pill-active transition-transform duration-260"
            style={{
              transform: `translate3d(${activeTabCol * 100}%, ${activeTabRow * 100}%, 0)`,
              transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />

          {INSPECTOR_TABS.map((tab) => {
            const isSelectedTab = activeTab === tab.id;
            const isVaultTab = tab.id === 'vault';
            const isComplianceTab = tab.id === 'compliance';
            return (
              <button
                key={tab.id}
                id={`inspector-tab-${tab.id}`}
                type="button"
                role="tab"
                data-testid={`inspector-tab-${tab.id}`}
                aria-selected={isSelectedTab}
                aria-controls={`inspector-tabpanel-${tab.id}`}
                tabIndex={isSelectedTab ? 0 : -1}
                onClick={() => handleSelectInspectorTab(tab.id)}
                className={`relative z-10 py-1.5 px-1 text-[11px] tracking-tight font-semibold rounded-xl transition-colors duration-150 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                  isSelectedTab
                    ? 'text-indigo-950'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {isComplianceTab && (
                  <ShieldCheck
                    className={`w-3 h-3 shrink-0 ${
                      isSelectedTab ? 'text-indigo-700' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                )}
                {isVaultTab && (
                  <Lock
                    className={`w-3 h-3 shrink-0 ${
                      vaultSessionPassphrase
                        ? 'text-emerald-700'
                        : isSelectedTab
                          ? 'text-indigo-700'
                          : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{tab.label}</span>
                {isVaultTab && vaultMemoBadgeCount > 0 && (
                  <span className="font-mono text-[9.5px] font-bold text-indigo-700 tabular-nums">
                    {vaultMemoBadgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Dossier Content with Directional Slide & Fade Tabpanel */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden px-5 py-4"
      >
        <div
          key={activeTab}
          id={`inspector-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`inspector-tab-${activeTab}`}
          data-testid={`inspector-tabpanel-${activeTab}`}
          data-slide-direction={tabSlideDirection}
          className={`space-y-6 ${
            tabSlideDirection === 'forward'
              ? 'inspector-tab-panel-forward'
              : 'inspector-tab-panel-backward'
          }`}
        >
        {activeTab === 'overview' && (
        <>
        {/* Multi-Tier Nested Structure & Sub-Entities Recursive Explorer */}
        {(selectedLineage.length > 1 || treeAnchorChildren.length > 0) && (
          <section
            data-testid="inspector-nested-structure-card"
            aria-label="Nested corporate hierarchy and sub-entities"
            className="m3-glass-card p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
                  <FolderTree className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>Nested Structure &amp; Sub-Entities</span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                  Multi-tier ownership breakdown for {treeAnchorEntity.name}
                </p>
              </div>

              {treeAnchorEntity.id !== corporation.rootEntityId &&
                treeAnchorChildren.length > 0 &&
                onToggleExpandNode && (
                  <button
                    type="button"
                    data-testid="inspector-toggle-map-expand-btn"
                    onClick={() => onToggleExpandNode(treeAnchorEntity.id)}
                    aria-pressed={Boolean(expandedNodeIds?.has(treeAnchorEntity.id))}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                      expandedNodeIds?.has(treeAnchorEntity.id)
                        ? 'm3-expressive-btn-primary'
                        : 'm3-expressive-btn-tonal'
                    }`}
                  >
                    {expandedNodeIds?.has(treeAnchorEntity.id)
                      ? `Collapse on Map (−${treeAnchorChildren.length})`
                      : `Expand on Map (+${treeAnchorChildren.length})`}
                  </button>
                )}
            </div>

            {/* Hierarchy Lineage Breadcrumb Trail */}
            {selectedLineage.length > 1 && (
              <nav
                data-testid="inspector-hierarchy-breadcrumbs"
                aria-label="Entity hierarchy lineage"
                className="flex flex-wrap items-center gap-1 text-[11px] bg-white/60 border border-white/80 rounded-xl px-2.5 py-1.5"
              >
                {selectedLineage.map((ancestor, idx) => {
                  const isCurrent = ancestor.id === selectedEntity.id;
                  return (
                    <span key={ancestor.id} className="inline-flex items-center gap-1 min-w-0">
                      {idx > 0 && (
                        <ChevronRight
                          className="w-3 h-3 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectEntity(ancestor.id)}
                        className={`truncate max-w-[145px] transition-colors ${
                          isCurrent
                            ? 'font-bold text-indigo-900'
                            : 'text-slate-600 hover:text-indigo-800 hover:underline'
                        }`}
                      >
                        {ancestor.name}
                      </button>
                    </span>
                  );
                })}
              </nav>
            )}

            {/* Recursive Multi-Tier Sub-Entities Tree */}
            {treeAnchorChildren.length > 0 && (
              <div data-testid="inspector-nested-tree" className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                  <span>
                    Sub-entities under <strong className="text-slate-800">{treeAnchorEntity.name}</strong>
                  </span>
                  <span className="font-mono tabular-nums">
                    {treeAnchorChildren.length} direct ·{' '}
                    {hierarchyIndex.descendantIdsByEntityId.get(treeAnchorEntity.id)?.length ??
                      treeAnchorChildren.length}{' '}
                    total
                  </span>
                </div>
                {renderNestedSubTree(treeAnchorEntity.id, 0)}
              </div>
            )}
          </section>
        )}

        {/* Dedicated Ownership Path Analysis Callout */}
        {showPathAnalysis && (
          <section
            data-testid="path-analysis-callout"
            aria-label="Ownership path analysis"
            className="bg-white/65 backdrop-blur-md border border-white/85 rounded-2xl p-3.5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-10px_rgba(30,58,138,0.14)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-950">
                  <Route className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>
                    {pathAnalysis.isDirectOwnershipChain
                      ? 'Ownership Path Analysis'
                      : 'Parent Relationship Path'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                  {pathAnalysis.isRoot
                    ? 'Global parent holding anchor for this corporate structure.'
                    : pathAnalysis.isDirectOwnershipChain
                      ? `Calculated equity chain from ${corporation.shortName} global parent.`
                      : `Shortest governance & affiliation path to ${corporation.shortName} parent.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPathAnalysis(false)}
                aria-label="Close path analysis"
                className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-slate-400 hover:text-slate-800 hover:bg-slate-200/70 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {!pathAnalysis.hasPath ? (
              <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                No mapped ownership or governance chain connects this entity to the global parent.
              </p>
            ) : pathAnalysis.isRoot ? (
              <div className="pt-2.5 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
                <div className="font-mono text-[11px] font-medium text-blue-700 tabular-nums mb-1">
                  0 hops · 100% Parent Anchor
                </div>
                Select any subsidiary or joint venture on the Structure Map to calculate multi-tier ownership steps and effective stake dilution.
              </div>
            ) : (
              <>
                {/* Compact Metrics Strip */}
                <dl className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-200 text-xs">
                  <div className="bg-white border border-slate-200/80 rounded-md px-2 py-1.5">
                    <dt className="text-[10px] text-slate-500">Chain Depth</dt>
                    <dd
                      data-testid="path-analysis-hops"
                      className="mt-0.5 font-mono text-xs font-semibold text-slate-950 tabular-nums whitespace-nowrap"
                    >
                      {pathAnalysis.hops} {pathAnalysis.hops === 1 ? 'hop' : 'hops'}
                    </dd>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-md px-2 py-1.5">
                    <dt className="text-[10px] text-slate-500">Eff. Stake</dt>
                    <dd
                      data-testid="path-analysis-effective-stake"
                      className="mt-0.5 font-mono text-xs font-semibold text-blue-700 tabular-nums whitespace-nowrap"
                    >
                      {pathAnalysis.effectiveOwnershipPct !== null
                        ? `${pathAnalysis.effectiveOwnershipPct}%`
                        : 'Gov. Link'}
                    </dd>
                  </div>
                  <div className="bg-white border border-slate-200/80 rounded-md px-2 py-1.5">
                    <dt className="text-[10px] text-slate-500">Regimes</dt>
                    <dd className="mt-0.5 font-mono text-xs font-semibold text-slate-950 tabular-nums whitespace-nowrap">
                      {pathAnalysis.distinctJurisdictions.length}
                    </dd>
                  </div>
                </dl>

                {/* Step-by-Step Ownership Chain Visualization */}
                <ol
                  data-testid="path-analysis-steps"
                  className="pt-1 space-y-0"
                >
                  {pathAnalysis.steps.map((step, index) => {
                    const isRootStep = index === 0;
                    const isTargetStep = index === pathAnalysis.steps.length - 1;
                    const stepVisual = ENTITY_VISUALS[step.entity.type];

                    return (
                      <li key={step.entity.id}>
                        {step.incomingEdge && (
                          <div className="flex items-center gap-2 pl-3 py-1.5">
                            <div className="flex flex-col items-center text-slate-400">
                              <ArrowDown className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                            </div>
                            <span className="font-mono text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-sm px-1.5 py-0.5 tabular-nums">
                              {step.incomingEdge.label}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onSelectEntity(step.entity.id)}
                          className={`w-full text-left rounded-md px-2.5 py-2 border transition-colors ${
                            isTargetStep
                              ? 'bg-blue-50/60 border-blue-600'
                              : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/80'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[10px] font-semibold text-slate-400 tabular-nums">
                                  {String(index + 1).padStart(2, '0')}
                                </span>
                                <span
                                  className={`text-xs font-semibold truncate ${
                                    isTargetStep ? 'text-blue-900' : 'text-slate-900'
                                  }`}
                                >
                                  {step.entity.name}
                                </span>
                              </div>
                              <div className="mt-0.5 pl-5 text-[11px] text-slate-500 truncate">
                                <span className={stepVisual.accentTextClass}>
                                  {isRootStep ? 'Global Parent' : stepVisual.shortLabel}
                                </span>
                                <span className="mx-1 text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                                <span>{step.entity.jurisdiction}</span>
                              </div>
                            </div>

                            {step.cumulativeOwnershipPct !== undefined && (
                              <span
                                className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                                  isTargetStep ? 'text-blue-700' : 'text-slate-600'
                                }`}
                              >
                                {step.cumulativeOwnershipPct}%
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </section>
        )}

        {/* Executive / Corporate Summary */}
        <div className="space-y-3">
          <p className="text-sm text-slate-700 leading-relaxed">{selectedEntity.summary}</p>
          {entitySocialHandles.length > 0 && (
            <SocialHandlesBar
              handles={entitySocialHandles}
              label="Official Social Channels"
              compact
              testId="inspector-overview-social-handles"
            />
          )}
        </div>

        {/* Key Structured Metrics */}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-4 border-t border-slate-200 text-xs">
          {selectedEntity.ownershipPct !== undefined && (
            <div>
              <dt className="text-slate-500">Equity / Voting Stake</dt>
              <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                {selectedEntity.ownershipPct}%
              </dd>
            </div>
          )}
          {selectedEntity.revenue && (
            <div>
              <dt className="text-slate-500">Annual Revenue</dt>
              <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                {selectedEntity.revenue}
              </dd>
            </div>
          )}
          {selectedEntity.metricLabel && selectedEntity.metricValue && (
            <div>
              <dt className="text-slate-500">{selectedEntity.metricLabel}</dt>
              <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                {selectedEntity.metricValue}
              </dd>
            </div>
          )}
          {selectedEntity.sinceYear && (
            <div>
              <dt className="text-slate-500">Since</dt>
              <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                {selectedEntity.sinceYear}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-slate-500">Connections</dt>
            <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
              {connections.length} links
            </dd>
          </div>
          {selectedEntity.interlockOrg && (
            <div className="col-span-2">
              <dt className="text-slate-500">Cross-Corporation Network</dt>
              <dd className="mt-0.5 text-sm font-medium text-blue-700">
                {selectedEntity.interlockOrg}
              </dd>
            </div>
          )}
        </dl>

        {/* Entity Quick-Compare Side-by-Side Table */}
        <EntityQuickCompare
          corporation={corporation}
          selectedEntity={selectedEntity}
          compareEntityId={compareEntityId}
          onCompareEntityChange={setCompareEntityId}
          onSelectEntity={onSelectEntity}
          onSwapEntities={handleSwapQuickCompare}
        />

        {/* Global Sanctions Screening Status */}
        <section
          id="sanctions-screening-panel"
          data-testid="sanctions-screening-panel"
          aria-label="Global sanctions screening"
          className={
            sanctionsResult.hasPotentialMatch
              ? `rounded-2xl p-3.5 border space-y-2.5 ${
                  sanctionsResult.status === 'high-confidence-match'
                    ? 'bg-red-50/75 border-red-200/80'
                    : 'bg-amber-50/75 border-amber-200/80'
                }`
              : 'pt-3.5 border-t border-slate-200'
          }
        >
          {sanctionsResult.hasPotentialMatch ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <ShieldAlert
                    className={`w-4 h-4 shrink-0 ${
                      sanctionsResult.status === 'high-confidence-match'
                        ? 'text-red-700'
                        : 'text-amber-700'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold text-slate-950">
                    Sanctions Screening Alert
                  </h3>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                    sanctionsResult.status === 'high-confidence-match'
                      ? 'text-red-800'
                      : 'text-amber-800'
                  }`}
                >
                  {sanctionsResult.highestConfidence}% conf.
                </span>
              </div>

              <div className="text-[11px] text-slate-700">
                Matched lists:{' '}
                <span className="font-mono font-semibold text-slate-950">
                  {sanctionsResult.authorities.join(' · ')}
                </span>
              </div>

              <ul className="space-y-2">
                {sanctionsResult.matches.map((match) => (
                  <li
                    key={match.entryId}
                    className="bg-white/80 border border-white rounded-xl p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {match.listAuthority} · {match.listProgram}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                        {match.confidenceScore}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Trigger:{' '}
                      <span className="font-mono font-medium text-slate-900">
                        {match.matchedTerm}
                      </span>{' '}
                      <span className="text-slate-400">({match.matchedField})</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {match.rationale}
                    </p>
                    <p className="text-[11px] font-medium text-slate-800 leading-snug">
                      Action: {match.recommendedAction}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Sanctions Screening: Clear</span>
              </span>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                {sanctionsResult.screenedLists.join(' / ')}
              </span>
            </div>
          )}
        </section>

        {/* Committees / Operating Divisions (Unboxed inline list) */}
        {selectedEntity.affiliations && selectedEntity.affiliations.length > 0 && (
          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-500">
              Affiliations &amp; Mandates
            </h3>
            <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
              {selectedEntity.affiliations.join(' · ')}
            </p>
          </div>
        )}

        {/* Overview continues with Political Alignment & Products */}

        {/* Political Views & Public Policy Alignment (Shown Only Where Verified Public Data Exists) */}
        {entityPoliticalRow?.hasAvailableData && (
          <section
            data-testid="inspector-political-mapping"
            aria-label="Political and public policy alignment"
            className="pt-4 border-t border-slate-200 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                <span>Political &amp; Policy Alignment</span>
              </h3>
              <span className="text-[10px] font-medium text-emerald-800">
                Verified Filing
              </span>
            </div>

            <div className="text-xs font-semibold text-slate-900">
              {entityPoliticalRow.orientationSummary}
            </div>

            {selectedEntity.type === 'parent' &&
              politicalProfile.record.hasPartisanSplitData && (
                <div className="text-[11px] font-mono text-slate-600 tabular-nums">
                  PAC / Civic Split:{' '}
                  <span className="text-blue-700 font-semibold">
                    {politicalProfile.record.democraticOrProgressivePct}% Dem
                  </span>{' '}
                  ·{' '}
                  <span className="text-red-700 font-semibold">
                    {politicalProfile.record.republicanOrConservativePct}% Rep
                  </span>
                </div>
              )}

            <div className="text-[11px] text-slate-600 leading-snug">
              Focus: {entityPoliticalRow.policyFocus}
            </div>
            <div className="text-[10px] text-slate-400">
              Source: {entityPoliticalRow.sourceBadge}
            </div>
          </section>
        )}

        {/* Multi-Level Products & Services Drill-Down (Category -> Division -> Offerings) */}
        {entityOfferingsTree.totalOfferings > 0 && (
          <div
            data-testid="inspector-products-drilldown"
            className="pt-4 border-t border-slate-200 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>Product &amp; Service Offerings</span>
              </h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {entityOfferingsTree.totalOfferings}
              </span>
            </div>

            <EntityOfferingsTree
              tree={entityOfferingsTree}
              compact
              onInspectEntityOnMap={onSelectEntity}
              testIdPrefix="inspector-offerings-tree"
            />
          </div>
        )}

        {/* Custom Entity Deletion */}
        {selectedEntity.isCustom && (
          <div className="pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => onDeleteCustomEntity(selectedEntity.id)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove Custom Entity</span>
            </button>
          </div>
        )}
        </>
        )}

        {activeTab === 'ownership' && (
        <>
        {/* Highlighted Institutional Fund Stakes (BlackRock, Vanguard, Berkshire Hathaway) & Top ETF Constituents */}
        <EntityInstitutionalOwnership
          corporation={corporation}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
          highlightFundsOnMap={institutionalHighlightEnabled}
          onToggleHighlightFundsOnMap={onToggleInstitutionalHighlight}
        />

        {/* Real-Time Equity Ownership Validation (Circular Loops & >100% Stake Overflow) */}
        <EntityEquityValidator
          validation={equityValidation}
          isDraftPreview={Boolean(liveDraftEquityChange)}
          onSelectEntity={onSelectEntity}
        />

        {/* Interactive Equity Stake Dilution & Multi-Tier Ownership Calculator */}
        <EquityDilutionCalculator
          corporation={corporation}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
        />

        {/* Capital & Ownership Stakeholder Sankey Visualizer */}
        <EntityStakeholderSankey
          corporation={corporation}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
        />

        {/* Control Path & Shortest Relationship Tracer */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>{traceTargetId ? 'Traced Relationship Path' : 'Path to Parent Holding'}</span>
            </h3>
            {traceTargetId && (
              <button
                type="button"
                onClick={() => onTraceTargetChange('')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Clear trace
              </button>
            )}
          </div>

          {activeChainIds.length > 1 ? (
            <ol className="flex flex-wrap items-center gap-y-1.5 text-xs">
              {activeChainIds.map((id, idx) => {
                const step = entityMap.get(id);
                if (!step) return null;
                const isCurrent = id === selectedEntity.id;
                return (
                  <li key={id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectEntity(id)}
                      className={`text-left hover:underline ${
                        isCurrent ? 'font-semibold text-blue-700' : 'text-slate-700'
                      }`}
                    >
                      {step.name}
                    </button>
                    {idx < activeChainIds.length - 1 && (
                      <ArrowRight
                        className="w-3 h-3 mx-1.5 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-xs text-slate-500">
              {selectedEntity.id === corporation.rootEntityId && !traceTargetId
                ? 'Top-level holding node for this corporate structure.'
                : 'No direct path connects these two nodes.'}
            </p>
          )}

          <div>
            <label
              htmlFor="trace-target-select"
              className="block text-xs text-slate-500 mb-1"
            >
              Trace shortest path to another entity
            </label>
            <select
              id="trace-target-select"
              value={traceTargetId}
              onChange={(e) => onTraceTargetChange(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:bg-white focus:border-blue-700 focus:outline-none"
            >
              <option value="">Default (Parent holding chain)</option>
              {otherEntities.map((entity) => (
                <option key={entity.id} value={entity.id}>
                  {entity.name} ({ENTITY_VISUALS[entity.type].shortLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Direct Connections */}
        <div className="pt-4 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold text-slate-500">Direct Connections</h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {connections.length}
              </span>
            </div>

            {onAddRelationship && (
              <button
                type="button"
                data-testid="toggle-add-equity-link-btn"
                aria-expanded={isAddingEquityLink}
                onClick={() => {
                  setEditingEdgeId(null);
                  setIsAddingEquityLink((prev) => !prev);
                  if (!newLinkPeerId && otherEntities.length > 0) {
                    setNewLinkPeerId(otherEntities[0].id);
                  }
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                  isAddingEquityLink
                    ? 'bg-indigo-700 text-white'
                    : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                }`}
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Link Equity</span>
              </button>
            )}
          </div>

          {/* Inline Add Equity Relationship Form (Validates Cycles & >100% Overflows Live) */}
          {isAddingEquityLink && onAddRelationship && (
            <div
              data-testid="add-equity-link-form"
              className="p-2.5 bg-indigo-50/55 border border-indigo-200/80 rounded-xl space-y-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="new-link-direction"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Direction
                  </label>
                  <select
                    id="new-link-direction"
                    data-testid="new-link-direction-select"
                    value={newLinkDirection}
                    onChange={(e) =>
                      setNewLinkDirection(e.target.value as 'outgoing' | 'incoming')
                    }
                    className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:border-indigo-700 focus:outline-none"
                  >
                    <option value="outgoing">This entity owns →</option>
                    <option value="incoming">Owned by ←</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-link-kind"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Link Type
                  </label>
                  <select
                    id="new-link-kind"
                    data-testid="new-link-kind-select"
                    value={newLinkKind}
                    onChange={(e) => setNewLinkKind(e.target.value as RelationshipKind)}
                    className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:border-indigo-700 focus:outline-none"
                  >
                    <option value="owns">Owns (Subsidiary)</option>
                    <option value="joint-venture">Joint Venture</option>
                    <option value="stakeholder">Stakeholder</option>
                    <option value="governs">Governs (Board)</option>
                    <option value="leads">Leads (Executive)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label
                    htmlFor="new-link-peer"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Counterparty Entity
                  </label>
                  <select
                    id="new-link-peer"
                    data-testid="new-link-peer-select"
                    value={newLinkPeerId}
                    onChange={(e) => setNewLinkPeerId(e.target.value)}
                    className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:border-indigo-700 focus:outline-none"
                  >
                    <option value="">Select entity…</option>
                    {otherEntities.map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="new-link-stake"
                    className="block text-[11px] font-medium text-slate-600 mb-1"
                  >
                    Stake (%)
                  </label>
                  <input
                    id="new-link-stake"
                    data-testid="new-link-stake-input"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={newLinkStakePct}
                    onChange={(e) => setNewLinkStakePct(e.target.value)}
                    className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md text-slate-900 tabular-nums focus:border-indigo-700 focus:outline-none"
                  />
                </div>
              </div>

              {!equityValidation.report.isValid && (
                <div
                  data-testid="draft-link-validation-warning"
                  role="alert"
                  className="rounded-lg bg-red-50 border border-red-200 px-2.5 py-1.5 text-[11px] text-red-900 leading-snug"
                >
                  <strong>Validation Warning:</strong>{' '}
                  {equityValidation.report.circularLoops.length > 0
                    ? `Creates circular loop (${equityValidation.report.circularLoops[0].formattedPath}). `
                    : ''}
                  {equityValidation.report.stakeOverflows.length > 0
                    ? `${equityValidation.report.stakeOverflows[0].entityName} total stake reaches ${equityValidation.report.stakeOverflows[0].totalStakePct}% (>100%).`
                    : ''}
                </div>
              )}

              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setIsAddingEquityLink(false)}
                  className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="save-new-equity-link-btn"
                  disabled={!newLinkPeerId}
                  onClick={handleSaveNewEquityLink}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md transition-colors disabled:opacity-45 cursor-pointer"
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>Add Link</span>
                </button>
              </div>
            </div>
          )}

          {connections.length === 0 ? (
            <p className="text-xs text-slate-500">No direct connections recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100 -mx-2">
              {connections.map(({ edge, peer }) => {
                const isEditing = editingEdgeId === edge.id;
                return (
                  <li key={edge.id} className="px-2 py-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectEntity(peer.id)}
                        className="flex-1 min-w-0 text-left py-1 hover:bg-slate-50 rounded-md transition-colors flex items-center justify-between gap-2 focus-visible:outline-2 focus-visible:outline-blue-700"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {peer.name}
                          </div>
                          <div className="text-xs text-slate-500 truncate">
                            <span>{ENTITY_VISUALS[peer.type].shortLabel}</span>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span>{edge.label}</span>
                          </div>
                        </div>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        data-testid={`edit-edge-${edge.id}`}
                        aria-label={`Edit relationship with ${peer.name}`}
                        aria-expanded={isEditing}
                        onClick={() =>
                          isEditing ? setEditingEdgeId(null) : startEditingEdge(edge)
                        }
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-md border transition-colors shrink-0 ${
                          isEditing
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white text-slate-500 border-slate-200 hover:border-blue-600 hover:text-blue-700'
                        }`}
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                      </button>

                      {onDeleteRelationship && edge.id.startsWith('edge-link-') && (
                        <button
                          type="button"
                          data-testid={`delete-edge-${edge.id}`}
                          aria-label={`Remove link with ${peer.name}`}
                          onClick={() => onDeleteRelationship(edge.id)}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-md border bg-white text-red-600 border-slate-200 hover:border-red-400 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {isEditing && (
                      <div
                        data-testid={`edit-edge-form-${edge.id}`}
                        className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-md space-y-2.5"
                      >
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label
                              htmlFor={`edge-kind-${edge.id}`}
                              className="block text-[11px] font-medium text-slate-600 mb-1"
                            >
                              Relationship Type
                            </label>
                            <select
                              id={`edge-kind-${edge.id}`}
                              value={editKind}
                              onChange={(e) => setEditKind(e.target.value as RelationshipKind)}
                              className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                            >
                              <option value="owns">Owns (Subsidiary)</option>
                              <option value="joint-venture">Joint Venture</option>
                              <option value="stakeholder">Stakeholder</option>
                              <option value="leads">Leads (Executive)</option>
                              <option value="governs">Governs (Board)</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`edge-stake-${edge.id}`}
                              className="block text-[11px] font-medium text-slate-600 mb-1"
                            >
                              Ownership Stake (%)
                            </label>
                            <input
                              id={`edge-stake-${edge.id}`}
                              type="number"
                              min={0}
                              max={100}
                              step="0.1"
                              value={editOwnershipPct}
                              onChange={(e) => setEditOwnershipPct(e.target.value)}
                              placeholder="e.g. 75"
                              className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-sm text-slate-900 focus:border-blue-700 focus:outline-none tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`edge-label-${edge.id}`}
                            className="block text-[11px] font-medium text-slate-600 mb-1"
                          >
                            Relationship Label
                          </label>
                          <input
                            id={`edge-label-${edge.id}`}
                            type="text"
                            value={editLabel}
                            onChange={(e) => setEditLabel(e.target.value)}
                            placeholder="e.g. 100% Wholly Owned"
                            className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingEdgeId(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-sm"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            data-testid={`save-edge-${edge.id}`}
                            onClick={() => handleSaveEdgeEdit(edge.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-sm transition-colors"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Save Link</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        </>
        )}

        {activeTab === 'compliance' && (
        <EntityComplianceTab
          corporation={corporation}
          selectedEntity={selectedEntity}
          auditEntryCount={entityAuditEntries.length}
          onOpenAuditDrawer={() => setIsAuditDrawerOpen(true)}
          onAuditEvent={handleAppendAuditEvent}
          onOpenConflictWatch={onOpenConflictWatch}
        />
        )}

        {activeTab === 'history' && (
        <EntityHistoryTab
          corporation={corporation}
          allCorporations={allCorporations ?? [corporation]}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
          onJumpToEntity={onJumpToEntity}
          onOpenFullTimeline={onOpenFullTimeline}
        />
        )}

        {activeTab === 'governance' && (
        <>
        {/* Interactive 2x2 Stakeholder Matrix (Influence vs. Voting Power) */}
        <EntityStakeholderMatrix
          corporation={corporation}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
        />

        {/* Executive × Government Stakeholder Influence Heatmap Fragment */}
        <StakeholderInfluenceHeatmap
          corporation={corporation}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
        />
        </>
        )}

        {activeTab === 'vault' && (
        <EntityEncryptedMemoTab
          corporation={corporation}
          selectedEntity={selectedEntity}
          onSelectEntity={onSelectEntity}
          onMemoCountChange={setVaultMemoBadgeCount}
          sessionPassphrase={vaultSessionPassphrase}
          onSessionPassphraseChange={setVaultSessionPassphrase}
          sessionMemos={vaultSessionMemos}
          onSessionMemosChange={setVaultSessionMemos}
        />
        )}
        </div>
      </div>

      {/* Verifiable SHA-256 Compliance Audit Log Slide-Over Drawer */}
      <ComplianceAuditDrawer
        isOpen={isAuditDrawerOpen}
        onClose={() => setIsAuditDrawerOpen(false)}
        corporation={corporation}
        selectedEntity={selectedEntity}
        entries={entityAuditEntries}
        onRecordAttestation={(input) =>
          handleAppendAuditEvent({
            framework: input.framework,
            actionType: 'REGULATORY_ATTESTATION',
            actor: input.actor,
            summary: input.summary,
            newValue: input.newValue,
          })
        }
      />
    </div>
  );

  return (
    <>
      {/* Desktop Floating Liquid Glass Right Inspector */}
      <aside
        data-testid="right-inspector-panel"
        aria-label="Entity dossier inspector"
        style={{ width: `${desktopWidth}px` }}
        className="hidden lg:flex lg:flex-col shrink-0 m3-glass-sheet rounded-[24px] overflow-hidden"
      >
        {panelBody}
      </aside>

      {/* Mobile Slide-Over Frosted Glass Dossier Sheet (Portrait Bottom/Side & Landscape Adaptive) */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex justify-end items-end sm:items-stretch">
          <div
            className="fixed inset-0 bg-slate-950/35 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Entity dossier drawer"
            className="relative w-full sm:w-[360px] sm:max-w-[85vw] h-[86dvh] sm:h-full max-h-dvh m3-glass-modal rounded-b-none sm:rounded-r-none rounded-t-[26px] sm:rounded-l-[28px] z-10 overflow-hidden"
          >
            {panelBody}
          </aside>
        </div>
      )}
    </>
  );
}
