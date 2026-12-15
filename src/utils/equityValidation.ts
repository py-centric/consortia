import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  RelationshipKind,
} from '../types/corporate';

export interface CircularOwnershipLoop {
  id: string;
  nodeIds: string[];
  nodeNames: string[];
  edgeIds: string[];
  edgeStakes: Array<number | undefined>;
  formattedPath: string;
  isSelfLoop: boolean;
}

export interface StakeHolderBreakdown {
  edgeId: string;
  holderId: string;
  holderName: string;
  kind: RelationshipKind;
  ownershipPct: number;
  label: string;
}

export interface StakeOverflowViolation {
  entityId: string;
  entityName: string;
  totalStakePct: number;
  overflowPct: number;
  holders: StakeHolderBreakdown[];
}

export interface EquityValidationReport {
  corporationId: string;
  isValid: boolean;
  circularLoops: CircularOwnershipLoop[];
  stakeOverflows: StakeOverflowViolation[];
  totalIssues: number;
  affectedEntityIds: string[];
  checkedEquityEdgeCount: number;
}

export interface EntityEquityValidationContext {
  report: EquityValidationReport;
  entityId: string;
  entityCircularLoops: CircularOwnershipLoop[];
  entityStakeOverflow: StakeOverflowViolation | null;
  incomingEquityTotalPct: number;
  incomingHolders: StakeHolderBreakdown[];
  isEntityAffected: boolean;
}

export interface DraftEquityEdgeChange {
  mode: 'update' | 'add';
  edgeId?: string;
  source: string;
  target: string;
  kind: RelationshipKind;
  ownershipPct?: number;
  label?: string;
}

const EQUITY_EDGE_KINDS = new Set<RelationshipKind>([
  'owns',
  'joint-venture',
  'stakeholder',
]);

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export function isEquityRelationshipKind(kind: RelationshipKind): boolean {
  return EQUITY_EDGE_KINDS.has(kind);
}

/**
 * Detects all distinct simple circular ownership loops (A -> B -> ... -> A)
 * across directed equity edges ('owns', 'joint-venture', 'stakeholder').
 */
export function detectCircularOwnershipLoops(
  entities: CorporateEntity[],
  edges: CorporateEdge[]
): CircularOwnershipLoop[] {
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const equityEdges = edges.filter(
    (e) =>
      isEquityRelationshipKind(e.kind) &&
      entityMap.has(e.source) &&
      entityMap.has(e.target)
  );

  const adjacency = new Map<string, CorporateEdge[]>();
  for (const edge of equityEdges) {
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge);
    adjacency.set(edge.source, list);
  }

  const seenCanonicalKeys = new Set<string>();
  const loops: CircularOwnershipLoop[] = [];

  const recordCycle = (cycleNodeIds: string[], cycleEdges: CorporateEdge[]) => {
    if (cycleNodeIds.length === 0) return;

    // Canonicalize by rotating so the lexicographically smallest node ID is first
    let minIdx = 0;
    for (let i = 1; i < cycleNodeIds.length; i += 1) {
      if (cycleNodeIds[i] < cycleNodeIds[minIdx]) {
        minIdx = i;
      }
    }

    const rotatedNodes = [
      ...cycleNodeIds.slice(minIdx),
      ...cycleNodeIds.slice(0, minIdx),
    ];
    const rotatedEdges = [
      ...cycleEdges.slice(minIdx),
      ...cycleEdges.slice(0, minIdx),
    ];
    const canonicalKey = rotatedNodes.join('->');
    if (seenCanonicalKeys.has(canonicalKey)) return;
    seenCanonicalKeys.add(canonicalKey);

    const nodeNames = rotatedNodes.map((id) => entityMap.get(id)?.name ?? id);
    const closedNames = [...nodeNames, nodeNames[0]];
    const formattedSegments = rotatedNodes.map((_, idx) => {
      const stake = rotatedEdges[idx]?.ownershipPct;
      const stakePart = stake !== undefined ? ` (${stake}%)` : '';
      return `${closedNames[idx]}${stakePart}`;
    });
    formattedSegments.push(closedNames[closedNames.length - 1]);

    loops.push({
      id: `cycle-${canonicalKey}`,
      nodeIds: rotatedNodes,
      nodeNames,
      edgeIds: rotatedEdges.map((e) => e.id),
      edgeStakes: rotatedEdges.map((e) => e.ownershipPct),
      formattedPath: formattedSegments.join(' → '),
      isSelfLoop: rotatedNodes.length === 1,
    });
  };

  // Bounded DFS from each node in deterministic order to enumerate simple cycles
  const sortedNodeIds = Array.from(adjacency.keys()).sort();
  const MAX_CYCLE_DEPTH = 10;

  for (const startId of sortedNodeIds) {
    const stackNodes: string[] = [startId];
    const stackEdges: CorporateEdge[] = [];
    const inStack = new Set<string>([startId]);

    const dfs = (currentId: string) => {
      if (stackNodes.length > MAX_CYCLE_DEPTH) return;
      const outgoing = adjacency.get(currentId) ?? [];

      for (const edge of outgoing) {
        const nextId = edge.target;
        if (nextId === startId) {
          recordCycle([...stackNodes], [...stackEdges, edge]);
          continue;
        }
        // Only traverse nodes >= startId to avoid redundant permutations
        if (nextId < startId || inStack.has(nextId)) {
          continue;
        }
        inStack.add(nextId);
        stackNodes.push(nextId);
        stackEdges.push(edge);
        dfs(nextId);
        stackEdges.pop();
        stackNodes.pop();
        inStack.delete(nextId);
      }
    };

    dfs(startId);
  }

  return loops;
}

/**
 * Detects any entity whose total incoming equity stakes across 'owns',
 * 'joint-venture', and 'stakeholder' relationships exceed 100%.
 */
export function detectStakeOverflows(
  entities: CorporateEntity[],
  edges: CorporateEdge[]
): {
  overflows: StakeOverflowViolation[];
  holdersByTargetId: Map<string, StakeHolderBreakdown[]>;
  totalStakeByTargetId: Map<string, number>;
} {
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const holdersByTargetId = new Map<string, StakeHolderBreakdown[]>();
  const totalStakeByTargetId = new Map<string, number>();

  for (const edge of edges) {
    if (!isEquityRelationshipKind(edge.kind)) continue;
    if (typeof edge.ownershipPct !== 'number' || !Number.isFinite(edge.ownershipPct)) {
      continue;
    }
    if (edge.ownershipPct <= 0) continue;
    if (!entityMap.has(edge.source) || !entityMap.has(edge.target)) continue;

    const holder = entityMap.get(edge.source)!;
    const list = holdersByTargetId.get(edge.target) ?? [];
    list.push({
      edgeId: edge.id,
      holderId: holder.id,
      holderName: holder.name,
      kind: edge.kind,
      ownershipPct: roundOne(edge.ownershipPct),
      label: edge.label,
    });
    holdersByTargetId.set(edge.target, list);
  }

  const overflows: StakeOverflowViolation[] = [];

  for (const [targetId, holders] of holdersByTargetId.entries()) {
    const rawTotal = holders.reduce((sum, h) => sum + h.ownershipPct, 0);
    const totalStakePct = roundOne(rawTotal);
    totalStakeByTargetId.set(targetId, totalStakePct);

    if (totalStakePct > 100.01) {
      const targetEntity = entityMap.get(targetId);
      overflows.push({
        entityId: targetId,
        entityName: targetEntity?.name ?? targetId,
        totalStakePct,
        overflowPct: roundOne(totalStakePct - 100),
        holders: [...holders].sort((a, b) => b.ownershipPct - a.ownershipPct),
      });
    }
  }

  overflows.sort((a, b) => b.overflowPct - a.overflowPct);

  return { overflows, holdersByTargetId, totalStakeByTargetId };
}

/**
 * Runs complete real-time equity ownership validation across a corporation,
 * checking both circular ownership loops and total incoming stake overflows (>100%).
 */
export function validateCorporationEquityOwnership(
  corporation: Corporation
): EquityValidationReport {
  const circularLoops = detectCircularOwnershipLoops(
    corporation.entities,
    corporation.edges
  );
  const { overflows } = detectStakeOverflows(
    corporation.entities,
    corporation.edges
  );

  const affectedSet = new Set<string>();
  for (const loop of circularLoops) {
    for (const id of loop.nodeIds) affectedSet.add(id);
  }
  for (const ov of overflows) {
    affectedSet.add(ov.entityId);
    for (const h of ov.holders) affectedSet.add(h.holderId);
  }

  const checkedEquityEdgeCount = corporation.edges.filter((e) =>
    isEquityRelationshipKind(e.kind)
  ).length;

  return {
    corporationId: corporation.id,
    isValid: circularLoops.length === 0 && overflows.length === 0,
    circularLoops,
    stakeOverflows: overflows,
    totalIssues: circularLoops.length + overflows.length,
    affectedEntityIds: Array.from(affectedSet),
    checkedEquityEdgeCount,
  };
}

/**
 * Returns validation findings scoped to a specific inspected entity alongside
 * the full corporation report, optionally evaluating a live unsaved draft edge edit/addition.
 */
export function validateEntityEquityContext(
  corporation: Corporation,
  entityId: string,
  draftChange?: DraftEquityEdgeChange | null
): EntityEquityValidationContext {
  let effectiveEdges = corporation.edges;

  if (draftChange) {
    if (draftChange.mode === 'update' && draftChange.edgeId) {
      effectiveEdges = corporation.edges.map((edge) =>
        edge.id === draftChange.edgeId
          ? {
              ...edge,
              source: draftChange.source,
              target: draftChange.target,
              kind: draftChange.kind,
              ownershipPct: draftChange.ownershipPct,
              label: draftChange.label ?? edge.label,
            }
          : edge
      );
    } else if (draftChange.mode === 'add') {
      effectiveEdges = [
        ...corporation.edges,
        {
          id: draftChange.edgeId ?? 'draft-equity-edge',
          source: draftChange.source,
          target: draftChange.target,
          kind: draftChange.kind,
          ownershipPct: draftChange.ownershipPct,
          label:
            draftChange.label ??
            (draftChange.ownershipPct !== undefined
              ? `${draftChange.ownershipPct}% Equity`
              : 'Draft Link'),
        },
      ];
    }
  }

  const effectiveCorp: Corporation = {
    ...corporation,
    edges: effectiveEdges,
  };

  const report = validateCorporationEquityOwnership(effectiveCorp);
  const { holdersByTargetId, totalStakeByTargetId } = detectStakeOverflows(
    effectiveCorp.entities,
    effectiveCorp.edges
  );

  const entityCircularLoops = report.circularLoops.filter((loop) =>
    loop.nodeIds.includes(entityId)
  );
  const entityStakeOverflow =
    report.stakeOverflows.find((ov) => ov.entityId === entityId) ?? null;
  const incomingHolders = holdersByTargetId.get(entityId) ?? [];
  const incomingEquityTotalPct = totalStakeByTargetId.get(entityId) ?? 0;

  return {
    report,
    entityId,
    entityCircularLoops,
    entityStakeOverflow,
    incomingEquityTotalPct,
    incomingHolders,
    isEntityAffected:
      entityCircularLoops.length > 0 || entityStakeOverflow !== null,
  };
}
