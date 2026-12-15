import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  EntityType,
  RelationshipKind,
} from '../types/corporate';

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
  totalCapitalUsdB: number;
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
  capitalUsdB: number;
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
  capitalBaseUsdB: number;
  capitalBaseLabel: string;
  totalIncomingPct: number;
  totalOutgoingPct: number;
  totalIncomingCapitalUsdB: number;
  totalOutgoingCapitalUsdB: number;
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
  capitalUsdB: number;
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

const FX_TO_USD: Record<string, number> = {
  $: 1,
  US$: 1,
  '€': 1.08,
  '£': 1.27,
  R: 0.055,
  ZAR: 0.055,
  '¥': 0.0067,
  '₩': 0.00074,
  C$: 0.73,
};

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

function roundTwo(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Parses currency strings like "$2.14T", "$350.0B", "€86.2B", "R202B", "$850M" into USD billions.
 */
export function parseFinancialToUsdB(raw?: string): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/,/g, '').trim();
  const match = cleaned.match(
    /(US\$|C\$|ZAR|[€£¥₩$R])?\s*([0-9]+(?:\.[0-9]+)?)\s*([TBMK])?\b/i
  );
  if (!match) return null;

  const symbol = (match[1] ?? '$').toUpperCase();
  const numeric = Number(match[2]);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;

  const suffix = (match[3] ?? 'B').toUpperCase();
  let inBillions = numeric;
  if (suffix === 'T') inBillions = numeric * 1000;
  else if (suffix === 'M') inBillions = numeric / 1000;
  else if (suffix === 'K') inBillions = numeric / 1_000_000;

  const fx = FX_TO_USD[symbol] ?? FX_TO_USD[match[1] ?? '$'] ?? 1;
  return roundTwo(inBillions * fx);
}

export function formatCapitalUsdB(usdB: number): string {
  if (!Number.isFinite(usdB) || usdB <= 0) return '$0M';
  if (usdB >= 1000) return `$${(usdB / 1000).toFixed(2)}T`;
  if (usdB >= 100) return `$${usdB.toFixed(0)}B`;
  if (usdB >= 1) return `$${usdB.toFixed(1)}B`;
  const millions = Math.round(usdB * 1000);
  return `$${Math.max(1, millions)}M`;
}

export function shortenSankeyLabel(name: string, maxChars = 15): string {
  const cleaned = name
    .replace(/,?\s*\b(Inc\.?|Corp\.?|Corporation|LLC|Ltd\.?|Limited|Group|Holdings?|Company|Co\.)\b/gi, '')
    .replace(/\s*&\s*Other$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const candidate = cleaned.length >= 3 ? cleaned : name.trim();
  if (candidate.length <= maxChars) return candidate;
  return `${candidate.slice(0, maxChars - 1).trimEnd()}…`;
}

function resolveCorporationCapitalBaseUsdB(corporation: Corporation): {
  usdB: number;
  label: string;
} {
  const mcap = corporation.isPublic
    ? parseFinancialToUsdB(corporation.publicMarketData?.marketCap)
    : null;
  if (mcap && mcap > 0) {
    return { usdB: mcap, label: `${corporation.publicMarketData?.marketCap} mkt cap` };
  }
  const rootRevenue = corporation.entities.find((e) => e.id === corporation.rootEntityId)?.revenue;
  const rev = parseFinancialToUsdB(rootRevenue);
  if (rev && rev > 0 && rootRevenue) {
    return { usdB: roundTwo(rev * 2.4), label: `${rootRevenue} rev base` };
  }
  return { usdB: 45, label: 'Est. $45.0B base' };
}

function resolveEntityCapitalAnchorUsdB(
  corporation: Corporation,
  selectedEntity: CorporateEntity
): { usdB: number; label: string } {
  const corpBase = resolveCorporationCapitalBaseUsdB(corporation);

  if (selectedEntity.type === 'parent') {
    return corpBase;
  }

  const entityRev = parseFinancialToUsdB(selectedEntity.revenue);
  if (entityRev && entityRev > 0) {
    return { usdB: entityRev, label: `${selectedEntity.revenue} unit rev` };
  }

  if (selectedEntity.type === 'subsidiary') {
    const stakeRatio = Math.max(0.12, Math.min(1, (selectedEntity.ownershipPct ?? 75) / 100));
    const subCount = Math.max(
      1,
      corporation.entities.filter((e) => e.type === 'subsidiary').length
    );
    const est = roundTwo(Math.max(1.2, (corpBase.usdB * 0.65 * stakeRatio) / subCount));
    return { usdB: est, label: `Est. ${formatCapitalUsdB(est)} alloc.` };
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
  const restCapital = roundTwo(rest.reduce((sum, item) => sum + item.capitalUsdB, 0));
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
    capitalUsdB: restCapital,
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

/**
 * Computes a deterministic 2- or 3-column Sankey layout illustrating ownership percentages
 * or implied capital flows between the selected entity and its direct stakeholders.
 */
export function buildEntityStakeholderSankey(
  corporation: Corporation,
  selectedEntity: CorporateEntity,
  metricMode: SankeyMetricMode = 'ownership'
): EntityStakeholderSankeyModel {
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const capitalAnchor = resolveEntityCapitalAnchorUsdB(corporation, selectedEntity);

  const rawIncoming: RawFlowItem[] = [];
  const rawOutgoing: RawFlowItem[] = [];

  for (const edge of corporation.edges) {
    if (edge.target === selectedEntity.id) {
      const peer = entityMap.get(edge.source);
      if (!peer) continue;
      const pct = extractEffectiveStakePct(edge, peer, selectedEntity, 'incoming');
      const flowCategory = classifyEdgeFlowCategory(edge, peer);
      const effectiveCapital =
        pct !== null
          ? roundTwo((capitalAnchor.usdB * pct) / 100)
          : roundTwo(capitalAnchor.usdB * 0.035);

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
        capitalUsdB: Math.max(0.05, effectiveCapital),
        visualWeight:
          metricMode === 'capital'
            ? Math.max(0.5, effectiveCapital)
            : pct !== null
              ? Math.max(3, pct)
              : 4.5,
      });
    } else if (edge.source === selectedEntity.id) {
      const peer = entityMap.get(edge.target);
      if (!peer) continue;
      const pct = extractEffectiveStakePct(edge, peer, selectedEntity, 'outgoing');
      const flowCategory = classifyEdgeFlowCategory(edge, peer);
      const peerRev = parseFinancialToUsdB(peer.revenue);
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
        // Placeholder; normalized cleanly below against parent capitalAnchor & peer revenues
        capitalUsdB:
          peerRev && peerRev > 0
            ? roundTwo(peerRev * ((pct ?? 100) / 100))
            : -1,
        visualWeight: pct !== null ? Math.max(4, pct) : 6,
      });
    }
  }

  // Normalize outgoing capital allocations cleanly so subsidiaries with explicit revenue
  // scale accurately to the parent's capital base and non-revenue units receive modest residual share
  if (rawOutgoing.length > 0) {
    const knownRevItems = rawOutgoing.filter((item) => item.capitalUsdB > 0);
    const unknownRevItems = rawOutgoing.filter((item) => item.capitalUsdB <= 0);
    const knownRevSum = knownRevItems.reduce((sum, item) => sum + item.capitalUsdB, 0);

    if (knownRevItems.length > 0 && selectedEntity.type === 'parent') {
      // Reserve 4% per non-revenue subsidiary/bet (capped at 18% total) and allocate remainder by revenue share
      const residualReserveShare = Math.min(0.18, unknownRevItems.length * 0.045);
      const knownPoolUsdB = capitalAnchor.usdB * (1 - residualReserveShare);
      const unknownPoolUsdB = capitalAnchor.usdB * residualReserveShare;
      const unknownPctSum = unknownRevItems.reduce(
        (sum, item) => sum + Math.max(10, item.ownershipPct ?? 50),
        0
      );

      for (const item of knownRevItems) {
        item.capitalUsdB = Math.max(
          0.1,
          roundTwo((item.capitalUsdB / knownRevSum) * knownPoolUsdB)
        );
      }
      for (const item of unknownRevItems) {
        const weight = Math.max(10, item.ownershipPct ?? 50);
        item.capitalUsdB = Math.max(
          0.1,
          roundTwo((weight / Math.max(1, unknownPctSum)) * unknownPoolUsdB)
        );
      }
    } else {
      const unknownPctSum = unknownRevItems.reduce(
        (sum, item) => sum + Math.max(10, item.ownershipPct ?? 50),
        0
      );
      const fallbackPool =
        knownRevItems.length > 0
          ? Math.max(1, capitalAnchor.usdB - knownRevSum)
          : capitalAnchor.usdB;
      for (const item of unknownRevItems) {
        const weight = Math.max(10, item.ownershipPct ?? 50);
        item.capitalUsdB = Math.max(
          0.1,
          roundTwo((weight / Math.max(1, unknownPctSum)) * fallbackPool)
        );
      }
    }

    if (metricMode === 'capital') {
      for (const item of rawOutgoing) {
        item.visualWeight = Math.max(0.5, item.capitalUsdB);
      }
    }
  }

  // Add Public Float / Minority Residual inflow when explicit equity/voting inflows are < 99% on a corporate entity
  const explicitIncomingEquityPct = rawIncoming
    .filter((i) => i.ownershipPct !== null)
    .reduce((sum, i) => sum + (i.ownershipPct ?? 0), 0);

  if (
    (selectedEntity.type === 'parent' || selectedEntity.type === 'subsidiary') &&
    explicitIncomingEquityPct > 0 &&
    explicitIncomingEquityPct < 99
  ) {
    const residualPct = roundOne(Math.max(1, 100 - explicitIncomingEquityPct));
    const residualCapital = roundTwo((capitalAnchor.usdB * residualPct) / 100);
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
      capitalUsdB: Math.max(0.1, residualCapital),
      visualWeight:
        metricMode === 'capital' ? Math.max(0.5, residualCapital) : Math.max(4, residualPct),
    });
  }

  // Sort flows so equity/ownership flows lead, followed by governance/executive oversight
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
  const totalIncomingCapitalUsdB = roundTwo(
    incomingItems.reduce((sum, i) => sum + i.capitalUsdB, 0)
  );
  const totalOutgoingCapitalUsdB = roundTwo(
    outgoingItems.reduce((sum, i) => sum + i.capitalUsdB, 0)
  );

  // Center node bar spans the middle 84% of innerHeight for graceful curved fans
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
    totalCapitalUsdB: capitalAnchor.usdB,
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

    // First compute proportional heights while guaranteeing >= minNodeH for legibility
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
        totalCapitalUsdB: item.capitalUsdB,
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
          capitalUsdB: item.capitalUsdB,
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
          capitalUsdB: item.capitalUsdB,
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
    capitalBaseUsdB: capitalAnchor.usdB,
    capitalBaseLabel: capitalAnchor.label,
    totalIncomingPct,
    totalOutgoingPct,
    totalIncomingCapitalUsdB,
    totalOutgoingCapitalUsdB,
    hasExplicitEquityFlows,
    nodes,
    links,
  };
}
