import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  EntityType,
  RelationshipKind,
} from '../types/corporate.ts';
import {
  CENTS_PER_BILLION,
  CENTS_PER_MILLION,
  CENTS_PER_TRILLION,
  applyPctToCents,
  centsRatio,
  divRoundHalfUp,
  parseMoneyStringToUsdCents,
  scaleCentsByRatio,
} from './moneyMinorUnits.ts';

export type SankeyMetricMode = 'ownership' | 'capital';

export type SankeyFlowCategory =
  | 'ownership'
  | 'voting'
  | 'joint-venture'
  | 'governance'
  | 'residual';

export interface EntitySankeyNode {
  id: string;
  entityId: string | null;
  name: string;
  shortName: string;
  column: 'incoming' | 'center' | 'outgoing';
  entityType: EntityType | 'residual';
  isSynthetic: boolean;
  totalOwnershipPct: number;
  totalCapitalCents: bigint;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
  colorHex: string;
}

export interface EntitySankeyLink {
  id: string;
  sourceId: string;
  targetId: string;
  peerEntityId: string | null;
  peerName: string;
  direction: 'incoming' | 'outgoing';
  relationshipKind: RelationshipKind | 'residual';
  flowCategory: SankeyFlowCategory;
  label: string;
  ownershipPct: number | null;
  capitalCents: bigint;
  value: number;
  pathD: string;
  colorHex: string;
  sourceY0: number;
  sourceY1: number;
  targetY0: number;
  targetY1: number;
}

export interface EntityStakeholderSankeyModel {
  entityId: string;
  entityName: string;
  metricMode: SankeyMetricMode;
  layoutColumns: 2 | 3;
  viewBoxWidth: number;
  viewBoxHeight: number;
  capitalBaseCents: bigint;
  capitalBaseLabel: string;
  totalIncomingPct: number;
  totalOutgoingPct: number;
  totalIncomingCapitalCents: bigint;
  totalOutgoingCapitalCents: bigint;
  hasExplicitEquityFlows: boolean;
  nodes: EntitySankeyNode[];
  links: EntitySankeyLink[];
}

interface RawFlowItem {
  id: string;
  peerEntityId: string | null;
  peerName: string;
  peerType: EntityType | 'residual';
  isSynthetic: boolean;
  direction: 'incoming' | 'outgoing';
  relationshipKind: RelationshipKind | 'residual';
  flowCategory: SankeyFlowCategory;
  label: string;
  ownershipPct: number | null;
  capitalCents: bigint;
  visualWeight: number;
}

const ENTITY_COLOR_HEX: Record<EntityType | 'residual', string> = {
  parent: '#304FD6',
  subsidiary: '#0F766E',
  partner: '#0284C7',
  board: '#7C3AED',
  executive: '#475569',
  residual: '#94A3B8',
};

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Parses currency strings like "$2.14T", "$350.0B", "€86.2B", "R202B", "$850M"
 * into normalized USD minor-unit cents (`bigint`) per [INV-ZAR-CENTS].
 */
export function parseFinancialToUsdCents(raw?: string): bigint | null {
  const cents = parseMoneyStringToUsdCents(raw);
  return cents > 0n ? cents : null;
}

export function formatCapitalUsdCents(cents: bigint): string {
  if (cents <= 0n) return '$0M';
  if (cents >= CENTS_PER_TRILLION) {
    const hundredths = divRoundHalfUp(cents * 100n, CENTS_PER_TRILLION);
    const whole = hundredths / 100n;
    const rem = hundredths % 100n;
    return `$${whole.toString()}.${rem.toString().padStart(2, '0')}T`;
  }
  if (cents >= 100n * CENTS_PER_BILLION) {
    const whole = divRoundHalfUp(cents, CENTS_PER_BILLION);
    return `$${whole.toString()}B`;
  }
  if (cents >= CENTS_PER_BILLION) {
    const tenths = divRoundHalfUp(cents * 10n, CENTS_PER_BILLION);
    const whole = tenths / 10n;
    const rem = tenths % 10n;
    return `$${whole.toString()}.${rem.toString()}B`;
  }
  const millions = divRoundHalfUp(cents, CENTS_PER_MILLION);
  return `$${(millions > 1n ? millions : 1n).toString()}M`;
}

export function shortenSankeyLabel(name: string, maxChars = 15): string {
  const cleaned = name
    .replace(
      /,?\s*\b(Inc\.?|Corp\.?|Corporation|LLC|Ltd\.?|Limited|Group|Holdings?|Company|Co\.)\b/gi,
      ''
    )
    .replace(/\s*&\s*Other$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const candidate = cleaned.length >= 3 ? cleaned : name.trim();
  if (candidate.length <= maxChars) return candidate;
  return `${candidate.slice(0, maxChars - 1).trimEnd()}...`;
}

function resolveCorporationCapitalBaseCents(corporation: Corporation): {
  cents: bigint;
  label: string;
} {
  const mcap = corporation.isPublic
    ? parseFinancialToUsdCents(corporation.publicMarketData?.marketCap)
    : null;
  if (mcap && mcap > 0n) {
    return { cents: mcap, label: `${corporation.publicMarketData?.marketCap} mkt cap` };
  }
  const rootRevenue = corporation.entities.find((e) => e.id === corporation.rootEntityId)?.revenue;
  const rev = parseFinancialToUsdCents(rootRevenue);
  if (rev && rev > 0n && rootRevenue) {
    return { cents: scaleCentsByRatio(rev, 2.4), label: `${rootRevenue} rev base` };
  }
  return { cents: 45n * CENTS_PER_BILLION, label: 'Est. $45.0B base' };
}

function resolveEntityCapitalAnchorCents(
  corporation: Corporation,
  selectedEntity: CorporateEntity
): { cents: bigint; label: string } {
  const corpBase = resolveCorporationCapitalBaseCents(corporation);

  if (selectedEntity.type === 'parent') {
    return corpBase;
  }

  const entityRev = parseFinancialToUsdCents(selectedEntity.revenue);
  if (entityRev && entityRev > 0n) {
    return { cents: entityRev, label: `${selectedEntity.revenue} unit rev` };
  }

  if (selectedEntity.type === 'subsidiary') {
    const stakeRatio = Math.max(0.12, Math.min(1, (selectedEntity.ownershipPct ?? 75) / 100));
    const subCount = Math.max(
      1,
      corporation.entities.filter((e) => e.type === 'subsidiary').length
    );
    const scaled = divRoundHalfUp(
      scaleCentsByRatio(corpBase.cents, 0.65 * stakeRatio),
      BigInt(subCount)
    );
    const minEstCents = 1_200n * CENTS_PER_MILLION; // $1.2B
    const est = scaled > minEstCents ? scaled : minEstCents;
    return { cents: est, label: `Est. ${formatCapitalUsdCents(est)} alloc.` };
  }

  return corpBase;
}

function classifyEdgeFlowCategory(
  edge: CorporateEdge,
  peer: CorporateEntity
): SankeyFlowCategory {
  if (edge.kind === 'joint-venture') return 'joint-venture';
  if (edge.kind === 'owns') return 'ownership';
  if (edge.kind === 'stakeholder') return 'ownership';
  if (edge.kind === 'governs' && (edge.ownershipPct ?? peer.ownershipPct ?? 0) > 0) {
    return 'voting';
  }
  return 'governance';
}

function extractEffectiveStakePct(
  edge: CorporateEdge,
  peer: CorporateEntity,
  selectedEntity: CorporateEntity,
  direction: 'incoming' | 'outgoing'
): number | null {
  if (typeof edge.ownershipPct === 'number' && Number.isFinite(edge.ownershipPct)) {
    return Math.max(0, Math.min(100, roundOne(edge.ownershipPct)));
  }
  const labelPctMatch = edge.label.match(/([0-9]+(?:\.[0-9]+)?)\s*%/);
  if (labelPctMatch) {
    const parsed = Number(labelPctMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 100) {
      return roundOne(parsed);
    }
  }
  if (
    direction === 'outgoing' &&
    (edge.kind === 'owns' || edge.kind === 'joint-venture') &&
    typeof peer.ownershipPct === 'number'
  ) {
    return Math.max(0, Math.min(100, roundOne(peer.ownershipPct)));
  }
  if (
    direction === 'incoming' &&
    (edge.kind === 'stakeholder' || edge.kind === 'owns' || edge.kind === 'joint-venture') &&
    typeof peer.ownershipPct === 'number'
  ) {
    return Math.max(0, Math.min(100, roundOne(peer.ownershipPct)));
  }
  if (
    direction === 'incoming' &&
    edge.kind === 'owns' &&
    typeof selectedEntity.ownershipPct === 'number'
  ) {
    return Math.max(0, Math.min(100, roundOne(selectedEntity.ownershipPct)));
  }
  return null;
}

function capFlowsWithRollup(
  items: RawFlowItem[],
  direction: 'incoming' | 'outgoing',
  maxNodes = 6
): RawFlowItem[] {
  if (items.length <= maxNodes) return items;
  const sorted = [...items].sort((a, b) => b.visualWeight - a.visualWeight);
  const kept = sorted.slice(0, maxNodes - 1);
  const rest = sorted.slice(maxNodes - 1);

  const restPct = roundOne(
    rest.reduce((sum, item) => sum + (item.ownershipPct ?? 0), 0)
  );
  const restCapitalCents = rest.reduce((sum, item) => sum + item.capitalCents, 0n);
  const restWeight = rest.reduce((sum, item) => sum + item.visualWeight, 0);

  kept.push({
    id: `${direction}-other-rollup`,
    peerEntityId: null,
    peerName: `Other (${rest.length} ${rest.length === 1 ? 'link' : 'links'})`,
    peerType: 'residual',
    isSynthetic: true,
    direction,
    relationshipKind: 'residual',
    flowCategory: 'residual',
    label: `${rest.length} additional direct stakeholders`,
    ownershipPct: restPct > 0 ? Math.min(100, restPct) : null,
    capitalCents: restCapitalCents,
    visualWeight: Math.max(2, restWeight),
  });

  return kept;
}

function buildCubicSankeyRibbon(
  x0: number,
  y0Top: number,
  y0Bot: number,
  x1: number,
  y1Top: number,
  y1Bot: number
): string {
  const mx = roundOne((x0 + x1) / 2);
  return [
    `M ${roundOne(x0)} ${roundOne(y0Top)}`,
    `C ${mx} ${roundOne(y0Top)}, ${mx} ${roundOne(y1Top)}, ${roundOne(x1)} ${roundOne(y1Top)}`,
    `L ${roundOne(x1)} ${roundOne(y1Bot)}`,
    `C ${mx} ${roundOne(y1Bot)}, ${mx} ${roundOne(y0Bot)}, ${roundOne(x0)} ${roundOne(y0Bot)}`,
    'Z',
  ].join(' ');
}

export function buildEntityStakeholderSankey(
  corporation: Corporation,
  selectedEntity: CorporateEntity,
  metricMode: SankeyMetricMode = 'ownership'
): EntityStakeholderSankeyModel {
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const capitalAnchor = resolveEntityCapitalAnchorCents(corporation, selectedEntity);

  const rawIncoming: RawFlowItem[] = [];
  const rawOutgoing: RawFlowItem[] = [];

  const minFlowCents = 50n * CENTS_PER_MILLION; // $0.05B
  const minAllocatedCents = 100n * CENTS_PER_MILLION; // $0.10B

  for (const edge of corporation.edges) {
    if (edge.target === selectedEntity.id) {
      const peer = entityMap.get(edge.source);
      if (!peer) continue;
      const pct = extractEffectiveStakePct(edge, peer, selectedEntity, 'incoming');
      const flowCategory = classifyEdgeFlowCategory(edge, peer);
      const effectiveCapitalCents =
        pct !== null
          ? applyPctToCents(capitalAnchor.cents, pct)
          : scaleCentsByRatio(capitalAnchor.cents, 0.035);
      const boundedCents =
        effectiveCapitalCents > minFlowCents ? effectiveCapitalCents : minFlowCents;

      rawIncoming.push({
        id: `in-${edge.id}`,
        peerEntityId: peer.id,
        peerName: peer.name,
        peerType: peer.type,
        isSynthetic: false,
        direction: 'incoming',
        relationshipKind: edge.kind,
        flowCategory,
        label: edge.label,
        ownershipPct: pct,
        capitalCents: boundedCents,
        visualWeight:
          metricMode === 'capital'
            ? Math.max(0.5, centsRatio(boundedCents, CENTS_PER_BILLION, 2))
            : pct !== null
              ? Math.max(3, pct)
              : 4.5,
      });
    } else if (edge.source === selectedEntity.id) {
      const peer = entityMap.get(edge.target);
      if (!peer) continue;
      const pct = extractEffectiveStakePct(edge, peer, selectedEntity, 'outgoing');
      const flowCategory = classifyEdgeFlowCategory(edge, peer);
      const peerRevCents = parseFinancialToUsdCents(peer.revenue);
      rawOutgoing.push({
        id: `out-${edge.id}`,
        peerEntityId: peer.id,
        peerName: peer.name,
        peerType: peer.type,
        isSynthetic: false,
        direction: 'outgoing',
        relationshipKind: edge.kind,
        flowCategory,
        label: edge.label,
        ownershipPct: pct,
        capitalCents:
          peerRevCents && peerRevCents > 0n
            ? applyPctToCents(peerRevCents, pct ?? 100)
            : -1n,
        visualWeight: pct !== null ? Math.max(4, pct) : 6,
      });
    }
  }

  if (rawOutgoing.length > 0) {
    const knownRevItems = rawOutgoing.filter((item) => item.capitalCents > 0n);
    const unknownRevItems = rawOutgoing.filter((item) => item.capitalCents <= 0n);
    const knownRevSumCents = knownRevItems.reduce(
      (sum, item) => sum + item.capitalCents,
      0n
    );

    if (knownRevItems.length > 0 && selectedEntity.type === 'parent') {
      const residualReserveShare = Math.min(0.18, unknownRevItems.length * 0.045);
      const knownPoolCents = scaleCentsByRatio(
        capitalAnchor.cents,
        1 - residualReserveShare
      );
      const unknownPoolCents = scaleCentsByRatio(
        capitalAnchor.cents,
        residualReserveShare
      );
      const unknownPctSum = unknownRevItems.reduce(
        (sum, item) => sum + Math.max(10, item.ownershipPct ?? 50),
        0
      );

      for (const item of knownRevItems) {
        const allocated = divRoundHalfUp(
          item.capitalCents * knownPoolCents,
          knownRevSumCents
        );
        item.capitalCents =
          allocated > minAllocatedCents ? allocated : minAllocatedCents;
      }
      for (const item of unknownRevItems) {
        const weight = Math.max(10, item.ownershipPct ?? 50);
        const allocated = divRoundHalfUp(
          unknownPoolCents * BigInt(Math.round(weight * 10)),
          BigInt(Math.max(1, Math.round(unknownPctSum * 10)))
        );
        item.capitalCents =
          allocated > minAllocatedCents ? allocated : minAllocatedCents;
      }
    } else {
      const unknownPctSum = unknownRevItems.reduce(
        (sum, item) => sum + Math.max(10, item.ownershipPct ?? 50),
        0
      );
      const diffCents = capitalAnchor.cents - knownRevSumCents;
      const fallbackPoolCents =
        knownRevItems.length > 0
          ? diffCents > CENTS_PER_BILLION
            ? diffCents
            : CENTS_PER_BILLION
          : capitalAnchor.cents;
      for (const item of unknownRevItems) {
        const weight = Math.max(10, item.ownershipPct ?? 50);
        const allocated = divRoundHalfUp(
          fallbackPoolCents * BigInt(Math.round(weight * 10)),
          BigInt(Math.max(1, Math.round(unknownPctSum * 10)))
        );
        item.capitalCents =
          allocated > minAllocatedCents ? allocated : minAllocatedCents;
      }
    }

    if (metricMode === 'capital') {
      for (const item of rawOutgoing) {
        item.visualWeight = Math.max(
          0.5,
          centsRatio(item.capitalCents, CENTS_PER_BILLION, 2)
        );
      }
    }
  }

  const explicitIncomingEquityPct = rawIncoming
    .filter((i) => i.ownershipPct !== null)
    .reduce((sum, i) => sum + (i.ownershipPct ?? 0), 0);

  if (
    (selectedEntity.type === 'parent' || selectedEntity.type === 'subsidiary') &&
    explicitIncomingEquityPct > 0 &&
    explicitIncomingEquityPct < 99
  ) {
    const residualPct = roundOne(Math.max(1, 100 - explicitIncomingEquityPct));
    const residualCapitalCents = applyPctToCents(capitalAnchor.cents, residualPct);
    const boundedResidualCents =
      residualCapitalCents > minAllocatedCents ? residualCapitalCents : minAllocatedCents;
    const residualLabel =
      selectedEntity.type === 'parent'
        ? corporation.isPublic
          ? 'Public Float & Other'
          : 'Other Cap-Table Holders'
        : 'Minority / External Co-Owners';

    rawIncoming.push({
      id: `in-residual-${selectedEntity.id}`,
      peerEntityId: null,
      peerName: residualLabel,
      peerType: 'residual',
      isSynthetic: true,
      direction: 'incoming',
      relationshipKind: 'residual',
      flowCategory: 'residual',
      label: `${residualPct}% Unmapped / Free Float`,
      ownershipPct: residualPct,
      capitalCents: boundedResidualCents,
      visualWeight:
        metricMode === 'capital'
          ? Math.max(0.5, centsRatio(boundedResidualCents, CENTS_PER_BILLION, 2))
          : Math.max(4, residualPct),
    });
  }

  const sortFlows = (arr: RawFlowItem[]) =>
    arr.sort((a, b) => {
      if (a.isSynthetic !== b.isSynthetic) return a.isSynthetic ? 1 : -1;
      return b.visualWeight - a.visualWeight;
    });

  const incomingItems = capFlowsWithRollup(sortFlows(rawIncoming), 'incoming', 6);
  const outgoingItems = capFlowsWithRollup(sortFlows(rawOutgoing), 'outgoing', 6);

  const hasIncoming = incomingItems.length > 0;
  const hasOutgoing = outgoingItems.length > 0;
  const layoutColumns: 2 | 3 = hasIncoming && hasOutgoing ? 3 : 2;

  const viewBoxWidth = 308;
  const topPad = 24;
  const bottomPad = 14;
  const barWidth = 10;
  const nodeGap = 8;

  const maxSideCount = Math.max(1, incomingItems.length, outgoingItems.length);
  const innerHeight = Math.max(146, Math.min(242, maxSideCount * 36));
  const viewBoxHeight = topPad + innerHeight + bottomPad;

  const centerX =
    layoutColumns === 3
      ? Math.round((viewBoxWidth - barWidth) / 2)
      : hasIncoming
        ? viewBoxWidth - barWidth - 2
        : 2;

  const leftX = 2;
  const rightX = viewBoxWidth - barWidth - 2;

  const totalIncomingWeight = incomingItems.reduce((sum, i) => sum + i.visualWeight, 0);
  const totalOutgoingWeight = outgoingItems.reduce((sum, i) => sum + i.visualWeight, 0);

  const totalIncomingPct = roundOne(
    incomingItems.reduce((sum, i) => sum + (i.ownershipPct ?? 0), 0)
  );
  const totalOutgoingPct = roundOne(
    outgoingItems.reduce((sum, i) => sum + (i.ownershipPct ?? 0), 0)
  );
  const totalIncomingCapitalCents = incomingItems.reduce(
    (sum, i) => sum + i.capitalCents,
    0n
  );
  const totalOutgoingCapitalCents = outgoingItems.reduce(
    (sum, i) => sum + i.capitalCents,
    0n
  );

  const centerHeight = Math.max(52, roundOne(innerHeight * 0.84));
  const centerY = roundOne(topPad + (innerHeight - centerHeight) / 2);

  const centerNode: EntitySankeyNode = {
    id: `center-${selectedEntity.id}`,
    entityId: selectedEntity.id,
    name: selectedEntity.name,
    shortName: shortenSankeyLabel(selectedEntity.name, layoutColumns === 3 ? 16 : 20),
    column: 'center',
    entityType: selectedEntity.type,
    isSynthetic: false,
    totalOwnershipPct: Math.max(totalIncomingPct, totalOutgoingPct),
    totalCapitalCents: capitalAnchor.cents,
    value: Math.max(totalIncomingWeight, totalOutgoingWeight, 1),
    x: centerX,
    y: centerY,
    width: barWidth,
    height: centerHeight,
    colorHex: ENTITY_COLOR_HEX[selectedEntity.type],
  };

  const nodes: EntitySankeyNode[] = [centerNode];
  const links: EntitySankeyLink[] = [];

  const placeColumn = (
    items: RawFlowItem[],
    column: 'incoming' | 'outgoing',
    colX: number,
    totalWeight: number
  ) => {
    if (items.length === 0 || totalWeight <= 0) return;

    const totalGaps = Math.max(0, items.length - 1) * nodeGap;
    const minNodeH = 14;
    const usableHeight = Math.max(items.length * minNodeH, innerHeight - totalGaps);

    const rawHeights = items.map((item) =>
      Math.max(minNodeH, (item.visualWeight / totalWeight) * usableHeight)
    );
    const rawSum = rawHeights.reduce((a, b) => a + b, 0);
    const scaleFactor = rawSum > usableHeight ? usableHeight / rawSum : 1;
    const finalHeights = rawHeights.map((h) => Math.max(10, roundOne(h * scaleFactor)));
    const stackTotalH =
      finalHeights.reduce((a, b) => a + b, 0) + Math.max(0, items.length - 1) * nodeGap;

    let cursorY = roundOne(topPad + Math.max(0, (innerHeight - stackTotalH) / 2));
    let centerCursorY = centerY;

    items.forEach((item, idx) => {
      const nodeH = finalHeights[idx];
      const nodeY = cursorY;
      cursorY = roundOne(cursorY + nodeH + nodeGap);

      const centerBandH = Math.max(
        3,
        roundOne((item.visualWeight / totalWeight) * centerHeight)
      );
      const cY0 = centerCursorY;
      const cY1 = Math.min(centerY + centerHeight, roundOne(centerCursorY + centerBandH));
      centerCursorY = cY1;

      const colorHex = ENTITY_COLOR_HEX[item.peerType];
      const nodeId = `${column}-${item.id}`;

      nodes.push({
        id: nodeId,
        entityId: item.peerEntityId,
        name: item.peerName,
        shortName: shortenSankeyLabel(item.peerName, layoutColumns === 3 ? 13 : 19),
        column,
        entityType: item.peerType,
        isSynthetic: item.isSynthetic,
        totalOwnershipPct: item.ownershipPct ?? 0,
        totalCapitalCents: item.capitalCents,
        value: item.visualWeight,
        x: colX,
        y: nodeY,
        width: barWidth,
        height: nodeH,
        colorHex,
      });

      if (column === 'incoming') {
        const pathD = buildCubicSankeyRibbon(
          colX + barWidth,
          nodeY,
          nodeY + nodeH,
          centerX,
          cY0,
          cY1
        );
        links.push({
          id: item.id,
          sourceId: nodeId,
          targetId: centerNode.id,
          peerEntityId: item.peerEntityId,
          peerName: item.peerName,
          direction: 'incoming',
          relationshipKind: item.relationshipKind,
          flowCategory: item.flowCategory,
          label: item.label,
          ownershipPct: item.ownershipPct,
          capitalCents: item.capitalCents,
          value: item.visualWeight,
          pathD,
          colorHex,
          sourceY0: nodeY,
          sourceY1: nodeY + nodeH,
          targetY0: cY0,
          targetY1: cY1,
        });
      } else {
        const pathD = buildCubicSankeyRibbon(
          centerX + barWidth,
          cY0,
          cY1,
          colX,
          nodeY,
          nodeY + nodeH
        );
        links.push({
          id: item.id,
          sourceId: centerNode.id,
          targetId: nodeId,
          peerEntityId: item.peerEntityId,
          peerName: item.peerName,
          direction: 'outgoing',
          relationshipKind: item.relationshipKind,
          flowCategory: item.flowCategory,
          label: item.label,
          ownershipPct: item.ownershipPct,
          capitalCents: item.capitalCents,
          value: item.visualWeight,
          pathD,
          colorHex,
          sourceY0: cY0,
          sourceY1: cY1,
          targetY0: nodeY,
          targetY1: nodeY + nodeH,
        });
      }
    });
  };

  if (hasIncoming) {
    placeColumn(incomingItems, 'incoming', leftX, totalIncomingWeight);
  }
  if (hasOutgoing) {
    placeColumn(outgoingItems, 'outgoing', rightX, totalOutgoingWeight);
  }

  const hasExplicitEquityFlows = links.some((l) => l.ownershipPct !== null && l.ownershipPct > 0);

  return {
    entityId: selectedEntity.id,
    entityName: selectedEntity.name,
    metricMode,
    layoutColumns,
    viewBoxWidth,
    viewBoxHeight,
    capitalBaseCents: capitalAnchor.cents,
    capitalBaseLabel: capitalAnchor.label,
    totalIncomingPct,
    totalOutgoingPct,
    totalIncomingCapitalCents,
    totalOutgoingCapitalCents,
    hasExplicitEquityFlows,
    nodes,
    links,
  };
}
