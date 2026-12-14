import type {
  CorporateEdge,
  CorporateEntity,
  EntityType,
  LayoutMode,
  PositionedNode,
} from '../types/corporate.ts';
import {
  computeSectorClusterLayout,
  type SectorClusterGroup,
} from './sectorClustering.ts';

export interface GraphBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export function getNodeDimensions(type: EntityType): { width: number; height: number } {
  switch (type) {
    case 'parent':
      return { width: 224, height: 84 };
    case 'subsidiary':
      return { width: 196, height: 68 };
    case 'partner':
      return { width: 196, height: 68 };
    case 'executive':
      return { width: 192, height: 64 };
    case 'board':
      return { width: 192, height: 64 };
  }
}

/**
 * Deterministic, collision-free node layout engine supporting three analytical layouts:
 * - constellation: Parent anchored at center; stakeholders/board upper arc, executives left/right flanks, subsidiaries lower arc with 2nd-tier children fanned outward.
 * - hierarchy: Clean top-down corporate ownership & governance chart.
 * - clusters: Four structured quadrants/columns grouped by entity category.
 */
export function computeGraphLayout(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootEntityId: string,
  mode: LayoutMode
): PositionedNode[] {
  if (entities.length === 0) return [];

  if (mode === 'hierarchy') {
    return computeHierarchyLayout(entities, edges, rootEntityId);
  }
  if (mode === 'clusters') {
    return computeClusterLayout(entities, rootEntityId);
  }
  if (mode === 'sector-clusters') {
    return computeSectorClusterLayout(entities, edges, rootEntityId).nodes;
  }
  return computeConstellationLayout(entities, edges, rootEntityId);
}

function computeConstellationLayout(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootEntityId: string
): PositionedNode[] {
  const result: PositionedNode[] = [];
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const root = entityMap.get(rootEntityId) ?? entities[0];
  const centerX = 640;
  const centerY = 390;

  const rootDim = getNodeDimensions(root.type);
  result.push({ entity: root, x: centerX, y: centerY, ...rootDim });

  const others = entities.filter((e) => e.id !== root.id);

  // Separate multi-tier nested subsidiaries/partners (Depth 1, Depth 2, Depth 3, Depth 4+)
  const directParentByTarget = new Map<string, string>();
  for (const edge of edges) {
    if (edge.kind === 'owns' || edge.kind === 'joint-venture') {
      const current = directParentByTarget.get(edge.target);
      if (!current || (current === root.id && edge.source !== root.id)) {
        directParentByTarget.set(edge.target, edge.source);
      }
    }
  }

  const computeEntityDepth = (entityId: string): number => {
    let depth = 1;
    const seen = new Set<string>([entityId]);
    let parentId = directParentByTarget.get(entityId);
    while (parentId && parentId !== root.id && entityMap.has(parentId) && !seen.has(parentId)) {
      seen.add(parentId);
      depth += 1;
      parentId = directParentByTarget.get(parentId);
    }
    return depth;
  };

  const tier1Subsidiaries: CorporateEntity[] = [];
  const deeperByDepth = new Map<number, Map<string, CorporateEntity[]>>();
  let maxDepth = 1;
  const executives: CorporateEntity[] = [];
  const boardMembers: CorporateEntity[] = [];
  const partnersUpstream: CorporateEntity[] = [];
  const partnersDownstream: CorporateEntity[] = [];

  for (const entity of others) {
    if (entity.type === 'board') {
      boardMembers.push(entity);
    } else if (entity.type === 'executive') {
      executives.push(entity);
    } else if (entity.type === 'partner') {
      const ownsRoot = edges.some(
        (e) => e.source === entity.id && e.target === root.id && e.kind === 'stakeholder'
      );
      const parentId = directParentByTarget.get(entity.id);
      if (ownsRoot) {
        partnersUpstream.push(entity);
      } else if (parentId && parentId !== root.id && entityMap.has(parentId)) {
        const depth = computeEntityDepth(entity.id);
        maxDepth = Math.max(maxDepth, depth);
        if (!deeperByDepth.has(depth)) deeperByDepth.set(depth, new Map());
        const byParent = deeperByDepth.get(depth)!;
        const list = byParent.get(parentId) ?? [];
        list.push(entity);
        byParent.set(parentId, list);
      } else {
        partnersDownstream.push(entity);
      }
    } else {
      const parentId = directParentByTarget.get(entity.id);
      if (parentId && parentId !== root.id && entityMap.has(parentId)) {
        const depth = computeEntityDepth(entity.id);
        maxDepth = Math.max(maxDepth, depth);
        if (!deeperByDepth.has(depth)) deeperByDepth.set(depth, new Map());
        const byParent = deeperByDepth.get(depth)!;
        const list = byParent.get(parentId) ?? [];
        list.push(entity);
        byParent.set(parentId, list);
      } else {
        tier1Subsidiaries.push(entity);
      }
    }
  }

  // 1. Top row arc: Board members (left-top) & Upstream Stakeholders (right-top)
  const topNodes = [...boardMembers, ...partnersUpstream];
  if (topNodes.length > 0) {
    const spacingX = 216;
    const totalW = (topNodes.length - 1) * spacingX;
    const startX = centerX - totalW / 2;
    topNodes.forEach((entity, idx) => {
      const dim = getNodeDimensions(entity.type);
      const norm = topNodes.length > 1 ? idx / (topNodes.length - 1) - 0.5 : 0;
      const archOffset = Math.abs(norm) * 42;
      result.push({
        entity,
        x: startX + idx * spacingX,
        y: centerY - 230 + archOffset,
        ...dim,
      });
    });
  }

  // 2. Left & Right flanks: Executives (distributed cleanly along left & right sides)
  const leftExecs: CorporateEntity[] = [];
  const rightExecs: CorporateEntity[] = [];
  executives.forEach((exec, idx) => {
    if (idx % 2 === 0) leftExecs.push(exec);
    else rightExecs.push(exec);
  });

  const placeColumn = (list: CorporateEntity[], xPos: number) => {
    const spacingY = 92;
    const totalH = (list.length - 1) * spacingY;
    const startY = centerY - totalH / 2;
    list.forEach((entity, idx) => {
      const dim = getNodeDimensions(entity.type);
      result.push({
        entity,
        x: xPos,
        y: startY + idx * spacingY,
        ...dim,
      });
    });
  };

  if (leftExecs.length > 0) placeColumn(leftExecs, centerX - 332);
  if (rightExecs.length > 0) placeColumn(rightExecs, centerX + 332);

  // 3. Bottom arc: Direct Tier-1 Subsidiaries & Downstream JVs/Partners
  const bottomNodes = [...tier1Subsidiaries, ...partnersDownstream];
  const nodePositions = new Map<string, { x: number; y: number }>();

  if (bottomNodes.length > 0) {
    const spacingX = 216;
    const totalW = (bottomNodes.length - 1) * spacingX;
    const startX = centerX - totalW / 2;
    bottomNodes.forEach((entity, idx) => {
      const dim = getNodeDimensions(entity.type);
      const norm = bottomNodes.length > 1 ? idx / (bottomNodes.length - 1) - 0.5 : 0;
      const archOffset = Math.abs(norm) * 36;
      const posX = startX + idx * spacingX;
      const posY = centerY + 215 - archOffset;
      nodePositions.set(entity.id, { x: posX, y: posY });
      result.push({
        entity,
        x: posX,
        y: posY,
        ...dim,
      });
    });
  }

  // 4. Multi-Tier Nested Children (Depth 2, 3, 4+) fanned below their parent without horizontal collisions
  const baseTier1Y = centerY + 215;
  for (let depth = 2; depth <= maxDepth; depth += 1) {
    const byParent = deeperByDepth.get(depth);
    if (!byParent || byParent.size === 0) continue;

    const spacingX = 216;
    const sortedGroups = Array.from(byParent.entries()).sort((a, b) => {
      const ax = nodePositions.get(a[0])?.x ?? centerX;
      const bx = nodePositions.get(b[0])?.x ?? centerX;
      return ax - bx;
    });

    if (sortedGroups.length === 1) {
      const [parentId, children] = sortedGroups[0];
      const parentPos = nodePositions.get(parentId) ?? {
        x: centerX,
        y: baseTier1Y + (depth - 2) * 136,
      };
      const totalW = (children.length - 1) * spacingX;
      const startX = parentPos.x - totalW / 2;
      const rowY =
        depth === 2 ? parentPos.y + 132 : baseTier1Y + (depth - 1) * 136;
      children.forEach((entity, idx) => {
        const dim = getNodeDimensions(entity.type);
        const posX = startX + idx * spacingX;
        nodePositions.set(entity.id, { x: posX, y: rowY });
        result.push({
          entity,
          x: posX,
          y: rowY,
          ...dim,
        });
      });
    } else {
      const rowY = baseTier1Y + (depth - 1) * 142;
      let cursorRightX = -Infinity;
      const groupGap = 36;

      for (const [parentId, children] of sortedGroups) {
        const parentPos = nodePositions.get(parentId) ?? { x: centerX, y: rowY - 142 };
        const totalW = (children.length - 1) * spacingX;
        const desiredStartX = parentPos.x - totalW / 2;
        const minAllowedStartX =
          cursorRightX === -Infinity ? desiredStartX : cursorRightX + spacingX + groupGap;
        const startX = Math.max(desiredStartX, minAllowedStartX);

        children.forEach((entity, idx) => {
          const dim = getNodeDimensions(entity.type);
          const posX = startX + idx * spacingX;
          cursorRightX = posX;
          nodePositions.set(entity.id, { x: posX, y: rowY });
          result.push({
            entity,
            x: posX,
            y: rowY,
            ...dim,
          });
        });
      }
    }
  }

  return result;
}

function computeHierarchyLayout(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootEntityId: string
): PositionedNode[] {
  const result: PositionedNode[] = [];
  const entityMap = new Map(entities.map((e) => [e.id, e]));
  const root = entityMap.get(rootEntityId) ?? entities[0];
  const centerX = 640;

  const directParentByTarget = new Map<string, string>();
  for (const edge of edges) {
    if (edge.kind === 'owns' || edge.kind === 'joint-venture') {
      const current = directParentByTarget.get(edge.target);
      if (!current || (current === root.id && edge.source !== root.id)) {
        directParentByTarget.set(edge.target, edge.source);
      }
    }
  }

  const computeEntityDepth = (entityId: string): number => {
    let depth = 1;
    const seen = new Set<string>([entityId]);
    let parentId = directParentByTarget.get(entityId);
    while (parentId && parentId !== root.id && entityMap.has(parentId) && !seen.has(parentId)) {
      seen.add(parentId);
      depth += 1;
      parentId = directParentByTarget.get(parentId);
    }
    return depth;
  };

  // Row 0: Upstream Shareholders & Board of Directors
  const row0 = entities.filter((e) => {
    if (e.id === root.id) return false;
    if (e.type === 'board') return true;
    if (e.type === 'partner') {
      return edges.some((ed) => ed.source === e.id && ed.target === root.id && ed.kind === 'stakeholder');
    }
    return false;
  });

  // Row 1: Root Holding + Executive Leadership vertically stacked on left/right flanks
  const executives = entities.filter((e) => e.type === 'executive');

  // Group downstream subsidiaries & partners by recursive depth (Depth 1, Depth 2, Depth 3, Depth 4+)
  const rowsByDepth = new Map<number, CorporateEntity[]>();
  let maxDepth = 1;
  for (const entity of entities) {
    if (entity.id === root.id || entity.type === 'board' || entity.type === 'executive') continue;
    if (row0.some((r) => r.id === entity.id)) continue;
    const depth = computeEntityDepth(entity.id);
    maxDepth = Math.max(maxDepth, depth);
    const list = rowsByDepth.get(depth) ?? [];
    list.push(entity);
    rowsByDepth.set(depth, list);
  }

  const placeRow = (items: CorporateEntity[], y: number, gap = 216) => {
    if (items.length === 0) return;
    const totalW = (items.length - 1) * gap;
    const startX = centerX - totalW / 2;
    items.forEach((entity, idx) => {
      const dim = getNodeDimensions(entity.type);
      result.push({
        entity,
        x: startX + idx * gap,
        y,
        ...dim,
      });
    });
  };

  placeRow(row0, 108, 214);

  const maxExecPerSide = Math.ceil(executives.length / 2);
  const execBandHalfH = Math.max(0, ((maxExecPerSide - 1) * 86) / 2);
  const rootY = row0.length > 0 ? Math.max(296, 195 + execBandHalfH) : 160;
  const rootDim = getNodeDimensions(root.type);
  result.push({ entity: root, x: centerX, y: rootY, ...rootDim });

  // Stack executives vertically on left & right flanks so no edge crosses through a sibling card
  if (executives.length > 0) {
    const leftExecs: CorporateEntity[] = [];
    const rightExecs: CorporateEntity[] = [];
    executives.forEach((exec, idx) => {
      if (idx % 2 === 0) leftExecs.push(exec);
      else rightExecs.push(exec);
    });

    const placeFlank = (list: CorporateEntity[], xPos: number) => {
      const spacingY = 86;
      const totalH = (list.length - 1) * spacingY;
      const startY = rootY - totalH / 2;
      list.forEach((entity, idx) => {
        const dim = getNodeDimensions(entity.type);
        result.push({
          entity,
          x: xPos,
          y: startY + idx * spacingY,
          ...dim,
        });
      });
    };

    if (leftExecs.length > 0) placeFlank(leftExecs, centerX - 318);
    if (rightExecs.length > 0) placeFlank(rightExecs, centerX + 318);
  }

  const row2Y = rootY + Math.max(185, execBandHalfH + 135);
  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const items = rowsByDepth.get(depth) ?? [];
    placeRow(items, row2Y + (depth - 1) * 148, 214);
  }

  return result;
}

function computeClusterLayout(
  entities: CorporateEntity[],
  rootEntityId: string
): PositionedNode[] {
  const result: PositionedNode[] = [];
  const root = entities.find((e) => e.id === rootEntityId) ?? entities[0];

  const rawGroups: Array<{ key: EntityType; items: CorporateEntity[] }> = [
    { key: 'board', items: entities.filter((e) => e.type === 'board') },
    { key: 'executive', items: entities.filter((e) => e.type === 'executive') },
    { key: 'subsidiary', items: entities.filter((e) => e.type === 'subsidiary') },
    { key: 'partner', items: entities.filter((e) => e.type === 'partner') },
  ];
  const groups = rawGroups.filter((g) => g.items.length > 0);

  const colSpacing = 264;
  const totalColsW = Math.max(0, (groups.length - 1) * colSpacing);
  const centerX = 640;

  const rootDim = getNodeDimensions(root.type);
  result.push({ entity: root, x: centerX, y: 120, ...rootDim });

  const startX = centerX - totalColsW / 2;
  groups.forEach((group, colIdx) => {
    const x = startX + colIdx * colSpacing;
    group.items.forEach((entity, rowIdx) => {
      const dim = getNodeDimensions(entity.type);
      result.push({
        entity,
        x,
        y: 280 + rowIdx * 102,
        ...dim,
      });
    });
  });

  return result;
}

export function computeGraphBounds(
  nodes: PositionedNode[],
  padding = 80,
  clusters?: SectorClusterGroup[]
): GraphBounds {
  if (nodes.length === 0 && (!clusters || clusters.length === 0)) {
    return { minX: 0, minY: 0, maxX: 1280, maxY: 780, width: 1280, height: 780 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    minX = Math.min(minX, node.x - node.width / 2);
    maxX = Math.max(maxX, node.x + node.width / 2);
    minY = Math.min(minY, node.y - node.height / 2);
    maxY = Math.max(maxY, node.y + node.height / 2);
  }

  if (clusters) {
    for (const cluster of clusters) {
      minX = Math.min(minX, cluster.x);
      maxX = Math.max(maxX, cluster.x + cluster.width);
      minY = Math.min(minY, cluster.y);
      maxY = Math.max(maxY, cluster.y + cluster.height);
    }
  }

  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}
