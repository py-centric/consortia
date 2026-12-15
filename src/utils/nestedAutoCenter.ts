import type { PositionedNode } from '../types/corporate';
import type { NestedHierarchyIndex } from './nestedStructure';

export interface CameraViewportSize {
  width: number;
  height: number;
}

export interface CameraTransform {
  x: number;
  y: number;
  scale: number;
}

export interface SubtreeFocusResult {
  transform: CameraTransform;
  focusedNodeIds: string[];
  subtreeCenter: { x: number; y: number };
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  };
}

export interface SubtreeFocusOptions {
  paddingX?: number;
  paddingY?: number;
  bottomChromeAllowance?: number;
  minScale?: number;
  maxScale?: number;
}

/**
 * Determines whether a change in expanded nested parent IDs represents
 * expanding a single card (or a single direct ancestor-to-child chain),
 * as opposed to collapsing nodes or expanding multiple sibling branches at once.
 */
export function detectNewlyExpandedParentId(
  prevExpandedIds: ReadonlySet<string>,
  nextExpandedIds: ReadonlySet<string>,
  hierarchyIndex?: NestedHierarchyIndex
): string | null {
  const added: string[] = [];
  for (const id of nextExpandedIds) {
    if (!prevExpandedIds.has(id)) {
      added.push(id);
    }
  }

  if (added.length === 0) return null;
  if (added.length === 1) return added[0];

  if (!hierarchyIndex) return null;

  // If multiple IDs were added because an ancestor chain was auto-opened along with a deeper card,
  // check whether there is a single deepest node whose lineage contains all other added IDs.
  let deepestId = added[0];
  let deepestDepth = hierarchyIndex.depthByEntityId.get(deepestId) ?? 0;

  for (let i = 1; i < added.length; i++) {
    const candidateId = added[i];
    const candidateDepth = hierarchyIndex.depthByEntityId.get(candidateId) ?? 0;
    if (candidateDepth > deepestDepth) {
      deepestDepth = candidateDepth;
      deepestId = candidateId;
    }
  }

  const lineageIds = new Set(
    (hierarchyIndex.lineageByEntityId.get(deepestId) ?? []).map((e) => e.id)
  );
  lineageIds.add(deepestId);

  const allOnSingleLineage = added.every((id) => lineageIds.has(id));
  return allOnSingleLineage ? deepestId : null;
}

/**
 * Computes a smooth camera transform that auto-centers and comfortably frames
 * an expanded nested parent card together with its newly revealed visible descendants.
 */
export function computeExpandedSubtreeFocusTransform(
  expandedParentId: string,
  positionedNodes: PositionedNode[],
  hierarchyIndex: NestedHierarchyIndex | undefined,
  viewportSize: CameraViewportSize,
  options: SubtreeFocusOptions = {}
): SubtreeFocusResult | null {
  if (viewportSize.width <= 0 || viewportSize.height <= 0) {
    return null;
  }

  const nodeById = new Map<string, PositionedNode>(
    positionedNodes.map((node) => [node.entity.id, node])
  );
  const parentNode = nodeById.get(expandedParentId);
  if (!parentNode) {
    return null;
  }

  const focusedNodes: PositionedNode[] = [parentNode];
  const seenIds = new Set<string>([parentNode.entity.id]);

  if (hierarchyIndex) {
    const descendantIds =
      hierarchyIndex.descendantIdsByEntityId.get(expandedParentId) ?? [];

    for (const descId of descendantIds) {
      if (seenIds.has(descId)) continue;
      const descNode = nodeById.get(descId);
      if (descNode) {
        focusedNodes.push(descNode);
        seenIds.add(descId);
      }
    }
  }

  const paddingX = options.paddingX ?? 92;
  const paddingY = options.paddingY ?? 88;
  const bottomChromeAllowance = options.bottomChromeAllowance ?? 36;
  const minScale = options.minScale ?? 0.45;
  const maxScale = options.maxScale ?? 1.04;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const node of focusedNodes) {
    const halfW = node.width / 2;
    const halfH = node.height / 2;
    minX = Math.min(minX, node.x - halfW);
    maxX = Math.max(maxX, node.x + halfW);
    minY = Math.min(minY, node.y - halfH);
    maxY = Math.max(maxY, node.y + halfH);
  }

  const paddedMinX = minX - paddingX;
  const paddedMaxX = maxX + paddingX;
  const paddedMinY = minY - paddingY;
  const paddedMaxY = maxY + paddingY;

  const boundsWidth = Math.max(240, paddedMaxX - paddedMinX);
  const boundsHeight = Math.max(180, paddedMaxY - paddedMinY);

  const usableHeight = Math.max(180, viewportSize.height - bottomChromeAllowance);
  const scaleX = viewportSize.width / boundsWidth;
  const scaleY = usableHeight / boundsHeight;
  const scale = Math.max(minScale, Math.min(maxScale, Math.min(scaleX, scaleY)));

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const viewportCenterX = viewportSize.width / 2;
  const viewportCenterY = usableHeight / 2;

  return {
    transform: {
      scale,
      x: viewportCenterX - centerX * scale,
      y: viewportCenterY - centerY * scale,
    },
    focusedNodeIds: focusedNodes.map((n) => n.entity.id),
    subtreeCenter: { x: centerX, y: centerY },
    bounds: {
      minX: paddedMinX,
      maxX: paddedMaxX,
      minY: paddedMinY,
      maxY: paddedMaxY,
      width: boundsWidth,
      height: boundsHeight,
    },
  };
}
