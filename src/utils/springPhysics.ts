import type { CorporateEntity, PositionedNode } from '../types/corporate';
import type { NestedHierarchyIndex } from './nestedStructure';

export interface SpringConfig {
  /** Spring stiffness constant k (higher = snappier) */
  stiffness: number;
  /** Damping coefficient c (controls overshoot & settling smoothness) */
  damping: number;
  /** Mass m */
  mass: number;
  /** Position settle threshold */
  positionEpsilon: number;
  /** Velocity settle threshold */
  velocityEpsilon: number;
}

export const HIERARCHY_SPRING_CONFIG: SpringConfig = {
  stiffness: 230,
  damping: 23,
  mass: 1,
  positionEpsilon: 0.2,
  velocityEpsilon: 0.15,
};

export const SCALE_OPACITY_SPRING_CONFIG: SpringConfig = {
  stiffness: 260,
  damping: 26,
  mass: 1,
  positionEpsilon: 0.004,
  velocityEpsilon: 0.004,
};

/** Snappy underdamped spring for tactile node selection & highlight pop */
export const SELECTION_SPRING_CONFIG: SpringConfig = {
  stiffness: 340,
  damping: 19,
  mass: 1,
  positionEpsilon: 0.002,
  velocityEpsilon: 0.004,
};

export interface SpringState1D {
  value: number;
  velocity: number;
  target: number;
}

export interface AnimatedNodeSpring {
  entityId: string;
  entity: CorporateEntity;
  width: number;
  height: number;
  status: 'active' | 'exiting';
  anchorParentId?: string;
  x: SpringState1D;
  y: SpringState1D;
  scale: SpringState1D;
  opacity: SpringState1D;
}

export function createSettledSpring(value: number): SpringState1D {
  return { value, velocity: 0, target: value };
}

export function isSpringSettled(
  state: SpringState1D,
  posEps: number,
  velEps: number
): boolean {
  return (
    Math.abs(state.target - state.value) <= posEps &&
    Math.abs(state.velocity) <= velEps
  );
}

/**
 * Advances a 1D damped harmonic oscillator using semi-implicit Euler integration
 * with clamped time-step sub-stepping for unconditional stability.
 */
export function stepSpring1D(
  state: SpringState1D,
  dtSeconds: number,
  config: SpringConfig = HIERARCHY_SPRING_CONFIG
): { next: SpringState1D; settled: boolean } {
  const clampedDt = Math.max(0.001, Math.min(dtSeconds, 0.033));
  // 2 sub-steps keep high-stiffness springs silky and stable even at 30fps
  const subDt = clampedDt / 2;
  let value = state.value;
  let velocity = state.velocity;

  for (let i = 0; i < 2; i += 1) {
    const displacement = value - state.target;
    const springForce = -config.stiffness * displacement;
    const dampingForce = -config.damping * velocity;
    const acceleration = (springForce + dampingForce) / Math.max(0.1, config.mass);
    velocity += acceleration * subDt;
    value += velocity * subDt;
  }

  const candidate: SpringState1D = {
    value,
    velocity,
    target: state.target,
  };

  if (isSpringSettled(candidate, config.positionEpsilon, config.velocityEpsilon)) {
    return {
      next: { value: state.target, velocity: 0, target: state.target },
      settled: true,
    };
  }

  return { next: candidate, settled: false };
}

function resolveAnchorCoordinates(
  entityId: string,
  hierarchyIndex: NestedHierarchyIndex | undefined,
  currentNodeMap: Map<string, { x: number; y: number }>,
  prevSprings: Map<string, AnimatedNodeSpring>,
  fallback: { x: number; y: number }
): { x: number; y: number; parentId?: string } {
  if (!hierarchyIndex) return fallback;

  // Walk up lineage to find the nearest visible ancestor anchor
  let cursor = hierarchyIndex.parentByEntityId.get(entityId);
  let guard = 0;
  while (cursor && guard < 10) {
    const prevSpring = prevSprings.get(cursor);
    if (prevSpring && prevSpring.status === 'active') {
      return { x: prevSpring.x.value, y: prevSpring.y.value, parentId: cursor };
    }
    const curr = currentNodeMap.get(cursor);
    if (curr) {
      return { x: curr.x, y: curr.y, parentId: cursor };
    }
    cursor = hierarchyIndex.parentByEntityId.get(cursor);
    guard += 1;
  }

  return fallback;
}

/**
 * Reconciles previous animated node springs against a newly computed layout:
 * - Newly revealed nested child nodes spawn at their parent's position (scale 0.56, opacity 0)
 *   and spring smoothly to their target layout coordinates.
 * - Existing nodes keep momentum and spring smoothly to their updated coordinates.
 * - Collapsed child nodes transition to 'exiting' and spring smoothly back into their parent
 *   anchor before unmounting once settled.
 */
export function reconcileNodeSprings(
  prevSprings: Map<string, AnimatedNodeSpring>,
  nextNodes: PositionedNode[],
  hierarchyIndex: NestedHierarchyIndex | undefined,
  options: {
    immediate?: boolean;
    allowExitTransitions?: boolean;
  } = {}
): Map<string, AnimatedNodeSpring> {
  const { immediate = false, allowExitTransitions = true } = options;
  const nextMap = new Map<string, AnimatedNodeSpring>();
  const nextNodeCoords = new Map(
    nextNodes.map((n) => [n.entity.id, { x: n.x, y: n.y }])
  );
  const hasPrevious = prevSprings.size > 0;

  for (const node of nextNodes) {
    const existing = prevSprings.get(node.entity.id);

    if (immediate || !hasPrevious) {
      nextMap.set(node.entity.id, {
        entityId: node.entity.id,
        entity: node.entity,
        width: node.width,
        height: node.height,
        status: 'active',
        x: createSettledSpring(node.x),
        y: createSettledSpring(node.y),
        scale: createSettledSpring(1),
        opacity: createSettledSpring(1),
      });
      continue;
    }

    if (existing) {
      nextMap.set(node.entity.id, {
        ...existing,
        entity: node.entity,
        width: node.width,
        height: node.height,
        status: 'active',
        anchorParentId: undefined,
        x: { ...existing.x, target: node.x },
        y: { ...existing.y, target: node.y },
        scale: { ...existing.scale, target: 1 },
        opacity: { ...existing.opacity, target: 1 },
      });
      continue;
    }

    // Newly entering node: spawn from its nearest visible parent ancestor
    const anchor = resolveAnchorCoordinates(
      node.entity.id,
      hierarchyIndex,
      nextNodeCoords,
      prevSprings,
      { x: node.x, y: node.y - 24 }
    );

    nextMap.set(node.entity.id, {
      entityId: node.entity.id,
      entity: node.entity,
      width: node.width,
      height: node.height,
      status: 'active',
      anchorParentId: anchor.parentId,
      x: { value: anchor.x, velocity: 0, target: node.x },
      y: { value: anchor.y, velocity: 0, target: node.y },
      scale: { value: 0.56, velocity: 0.9, target: 1 },
      opacity: { value: 0, velocity: 0, target: 1 },
    });
  }

  // Handle collapsing / exiting nodes by springing them smoothly back to their parent anchor
  if (!immediate && allowExitTransitions && hasPrevious) {
    for (const [id, prev] of prevSprings.entries()) {
      if (nextMap.has(id)) continue;
      const anchor = resolveAnchorCoordinates(
        id,
        hierarchyIndex,
        nextNodeCoords,
        nextMap,
        { x: prev.x.value, y: prev.y.value }
      );
      nextMap.set(id, {
        ...prev,
        status: 'exiting',
        anchorParentId: anchor.parentId,
        x: { ...prev.x, target: anchor.x },
        y: { ...prev.y, target: anchor.y },
        scale: { ...prev.scale, target: 0.52 },
        opacity: { ...prev.opacity, target: 0 },
      });
    }
  }

  return nextMap;
}

/** Graceful underdamped spring tuned for layout mode switches (Constellation ↔ Hierarchy ↔ Clusters ↔ Sector Silos) */
export const LAYOUT_SWITCH_SPRING_CONFIG: SpringConfig = {
  stiffness: 185,
  damping: 18.5,
  mass: 1,
  positionEpsilon: 0.25,
  velocityEpsilon: 0.18,
};

export interface SpringEdgeLink {
  source: string;
  target: string;
}

/**
 * Assigns physically intuitive mass per node archetype so parent holdings glide steadily
 * while executives and board directors orbit smoothly around them during layout switches.
 */
export function computeNodeSpringMass(
  entity: Pick<CorporateEntity, 'type' | 'ownershipPct'>
): number {
  switch (entity.type) {
    case 'parent':
      return 1.42;
    case 'subsidiary':
      return (entity.ownershipPct ?? 50) >= 80 ? 1.15 : 1.02;
    case 'partner':
      return 1.04;
    case 'board':
      return 0.84;
    case 'executive':
      return 0.78;
    default:
      return 1.0;
  }
}

/**
 * Advances all node springs by dtSeconds, pruning fully faded exiting nodes.
 * When `springMassCoupling` is enabled (during layout reorganization), applies gentle
 * mass-weighted Hooke edge coupling and short-range pairwise node repulsion that decays
 * smoothly to zero as nodes approach their exact target layout coordinates.
 */
export function stepNodeSpringSystem(
  springs: Map<string, AnimatedNodeSpring>,
  dtSeconds: number,
  posConfig: SpringConfig = HIERARCHY_SPRING_CONFIG,
  visualConfig: SpringConfig = SCALE_OPACITY_SPRING_CONFIG,
  coupling?: {
    enabled: boolean;
    edges?: SpringEdgeLink[];
  }
): {
  nextSprings: Map<string, AnimatedNodeSpring>;
  allSettled: boolean;
} {
  const clampedDt = Math.max(0.001, Math.min(dtSeconds, 0.033));
  const activeEntries = coupling?.enabled
    ? Array.from(springs.values()).filter((item) => item.status === 'active')
    : [];

  // Precompute gentle coupled forces (pairwise short-range repulsion + soft edge cohesion)
  const extraForceX = new Map<string, number>();
  const extraForceY = new Map<string, number>();

  if (coupling?.enabled && activeEntries.length > 1) {
    // Decay coupling smoothly to zero as the layout nears rest so targets remain exact
    let maxDisplacement = 0;
    for (const item of activeEntries) {
      const dist = Math.hypot(
        item.x.target - item.x.value,
        item.y.target - item.y.value
      );
      if (dist > maxDisplacement) maxDisplacement = dist;
    }

    const couplingWeight = Math.min(1, Math.max(0, (maxDisplacement - 6) / 65));

    if (couplingWeight > 0.01) {
      // 1. Short-range pairwise soft repulsion keeps migrating nodes from stacking on top of each other
      const minComfortDist = 115;
      for (let i = 0; i < activeEntries.length; i += 1) {
        const a = activeEntries[i];
        for (let j = i + 1; j < activeEntries.length; j += 1) {
          const b = activeEntries[j];
          const dx = b.x.value - a.x.value;
          const dy = b.y.value - a.y.value;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < minComfortDist) {
            const overlap = (minComfortDist - dist) / minComfortDist;
            const repulse = overlap * 320 * couplingWeight;
            const nx = dx / dist;
            const ny = dy / dist;
            extraForceX.set(a.entityId, (extraForceX.get(a.entityId) ?? 0) - nx * repulse);
            extraForceY.set(a.entityId, (extraForceY.get(a.entityId) ?? 0) - ny * repulse);
            extraForceX.set(b.entityId, (extraForceX.get(b.entityId) ?? 0) + nx * repulse);
            extraForceY.set(b.entityId, (extraForceY.get(b.entityId) ?? 0) + ny * repulse);
          }
        }
      }

      // 2. Soft spring-mass edge coupling pulls linked nodes cohesively during reorganization
      if (coupling.edges && coupling.edges.length > 0) {
        for (const edge of coupling.edges) {
          const s = springs.get(edge.source);
          const t = springs.get(edge.target);
          if (!s || !t || s.status !== 'active' || t.status !== 'active') continue;
          const curDx = t.x.value - s.x.value;
          const curDy = t.y.value - s.y.value;
          const restDx = t.x.target - s.x.target;
          const restDy = t.y.target - s.y.target;
          const stretchX = curDx - restDx;
          const stretchY = curDy - restDy;
          const kEdge = 16 * couplingWeight;
          const fx = Math.max(-240, Math.min(240, stretchX * kEdge));
          const fy = Math.max(-240, Math.min(240, stretchY * kEdge));
          extraForceX.set(s.entityId, (extraForceX.get(s.entityId) ?? 0) + fx);
          extraForceY.set(s.entityId, (extraForceY.get(s.entityId) ?? 0) + fy);
          extraForceX.set(t.entityId, (extraForceX.get(t.entityId) ?? 0) - fx);
          extraForceY.set(t.entityId, (extraForceY.get(t.entityId) ?? 0) - fy);
        }
      }
    }
  }

  const nextSprings = new Map<string, AnimatedNodeSpring>();
  let allSettled = true;

  for (const [id, item] of springs.entries()) {
    const nodeMass = coupling?.enabled
      ? computeNodeSpringMass(item.entity) * posConfig.mass
      : posConfig.mass;

    const fx = extraForceX.get(id) ?? 0;
    const fy = extraForceY.get(id) ?? 0;

    const xInput: SpringState1D =
      fx !== 0
        ? { ...item.x, velocity: item.x.velocity + (fx / nodeMass) * clampedDt }
        : item.x;
    const yInput: SpringState1D =
      fy !== 0
        ? { ...item.y, velocity: item.y.velocity + (fy / nodeMass) * clampedDt }
        : item.y;

    const itemPosConfig: SpringConfig =
      nodeMass !== posConfig.mass ? { ...posConfig, mass: nodeMass } : posConfig;

    const sx = stepSpring1D(xInput, dtSeconds, itemPosConfig);
    const sy = stepSpring1D(yInput, dtSeconds, itemPosConfig);
    const sScale = stepSpring1D(item.scale, dtSeconds, visualConfig);
    const sOpacity = stepSpring1D(item.opacity, dtSeconds, visualConfig);

    const itemSettled =
      sx.settled && sy.settled && sScale.settled && sOpacity.settled;

    // Remove exiting nodes once they have faded out cleanly
    if (item.status === 'exiting' && (itemSettled || sOpacity.next.value <= 0.03)) {
      continue;
    }

    if (!itemSettled) {
      allSettled = false;
    }

    nextSprings.set(id, {
      ...item,
      x: sx.next,
      y: sy.next,
      scale: {
        ...sScale.next,
        value: Math.max(0.35, Math.min(1.18, sScale.next.value)),
      },
      opacity: {
        ...sOpacity.next,
        value: Math.max(0, Math.min(1, sOpacity.next.value)),
      },
    });
  }

  return { nextSprings, allSettled };
}

/**
 * Imparts an expressive spring-mass reorganization impulse when switching layout modes
 * (e.g. Constellation -> Hierarchy -> Clusters -> Sector Silos):
 * - Computes a gentle tangential orbital arc so migrating nodes glide around the parent anchor
 * - Adds a subtle breathing scale dip & bounce (`0.94 -> 1.0`) weighted by node mass
 */
export function applyLayoutSwitchSpringMassImpulse(
  springs: Map<string, AnimatedNodeSpring>,
  rootEntityId: string
): Map<string, AnimatedNodeSpring> {
  const nextMap = new Map<string, AnimatedNodeSpring>();
  const root = springs.get(rootEntityId);
  const cx = root ? root.x.target : 0;
  const cy = root ? root.y.target : 0;

  let idx = 0;
  for (const [id, item] of springs.entries()) {
    if (item.status === 'exiting') {
      nextMap.set(id, item);
      continue;
    }

    const dx = item.x.target - item.x.value;
    const dy = item.y.target - item.y.value;
    const travel = Math.hypot(dx, dy);
    const mass = computeNodeSpringMass(item.entity);

    // Subtle curved arc perpendicular to travel so crossing paths separate organically
    let arcVx = 0;
    let arcVy = 0;
    if (travel > 24 && id !== rootEntityId) {
      const sign = (item.x.target - cx) + (item.y.target - cy) >= 0 ? 1 : -1;
      const arcStrength = Math.min(165, travel * 0.34) / mass;
      arcVx = (-dy / travel) * arcStrength * sign;
      arcVy = (dx / travel) * arcStrength * sign;
    }

    const scalePulse = travel > 20 ? Math.min(0.45, 0.22 / mass) : 0;

    nextMap.set(id, {
      ...item,
      x: {
        ...item.x,
        velocity: item.x.velocity * 0.35 + arcVx,
      },
      y: {
        ...item.y,
        velocity: item.y.velocity * 0.35 + arcVy,
      },
      scale: {
        value: item.scale.value,
        velocity: item.scale.velocity - scalePulse * (idx % 2 === 0 ? 1 : 0.75),
        target: item.scale.target,
      },
    });
    idx += 1;
  }

  return nextMap;
}

/**
 * Imparts a tactile underdamped spring-physics impulse when selecting or highlighting
 * nodes on the Network Graph:
 * - Selected node pops upward with velocity impulse and settles at elevated scale (1.055)
 * - Highlighted connected/search nodes elevate gently (1.022) with subtle spring momentum
 * - Non-highlighted active nodes smoothly spring back to resting scale (1.0)
 */
export function applySelectionHighlightImpulse(
  springs: Map<string, AnimatedNodeSpring>,
  selectedEntityId: string,
  highlightedEntityIds: ReadonlySet<string>,
  prevSelectedEntityId?: string | null
): Map<string, AnimatedNodeSpring> {
  const nextMap = new Map<string, AnimatedNodeSpring>();
  const selectionChanged = prevSelectedEntityId !== selectedEntityId;

  for (const [id, item] of springs.entries()) {
    if (item.status === 'exiting') {
      nextMap.set(id, item);
      continue;
    }

    const isSelected = id === selectedEntityId;
    const isHighlighted = !isSelected && highlightedEntityIds.has(id);

    const targetScale = isSelected ? 1.055 : isHighlighted ? 1.022 : 1.0;
    const velocityKick =
      isSelected && selectionChanged
        ? 0.92
        : isHighlighted && selectionChanged
          ? 0.34
          : 0;

    nextMap.set(id, {
      ...item,
      scale: {
        value: item.scale.value,
        velocity: item.scale.velocity + velocityKick,
        target: targetScale,
      },
    });
  }

  return nextMap;
}

