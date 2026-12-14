import type {
  CorporateEdge,
  CorporateEntity,
  PositionedNode,
} from '../types/corporate.ts';
import { getNodeDimensions } from './graphLayout.ts';

export interface SectorClusterPalette {
  key: string;
  label: string;
  accentHex: string;
  fillHex: string;
  strokeHex: string;
  badgeBgHex: string;
}

export interface SectorClusterGroup {
  id: string;
  key: string;
  label: string;
  accentHex: string;
  fillHex: string;
  strokeHex: string;
  badgeBgHex: string;
  x: number;
  y: number;
  width: number;
  height: number;
  entityIds: string[];
  roles: string[];
  internalEdgeCount: number;
  crossSiloEdgeCount: number;
}

export interface SectorClusterLayoutResult {
  nodes: PositionedNode[];
  clusters: SectorClusterGroup[];
  totalCrossSiloEdges: number;
  totalInternalEdges: number;
}

interface SectorTaxonomyRule {
  key: string;
  label: string;
  keywords: string[];
  accentHex: string;
  fillHex: string;
  strokeHex: string;
  badgeBgHex: string;
}

const SECTOR_TAXONOMY_RULES: SectorTaxonomyRule[] = [
  {
    key: 'holding-group',
    label: 'Corporate Holding',
    keywords: ['parent holding', 'holding company', 'group holding', 'financial holding', 'retail holding', 'telecom & digital platform holding', 'mining & critical minerals holding', 'energy & chemicals holding', 'shared-value financial holding', 'industrial holding', 'conglomerate'],
    accentHex: '#1E3A8A',
    fillHex: 'rgba(239, 246, 255, 0.72)',
    strokeHex: 'rgba(30, 58, 138, 0.28)',
    badgeBgHex: '#DBEAFE',
  },
  {
    key: 'board-governance',
    label: 'Board & Governance',
    keywords: ['chair of the board', 'board chair', 'non-executive chair', 'independent chair', 'independent group chair', 'controlling director', 'lead audit', 'audit committee', 'lead independent', 'director', 'supervisory board', 'board of directors', 'chairman', 'chairwoman'],
    accentHex: '#B45309',
    fillHex: 'rgba(255, 251, 235, 0.76)',
    strokeHex: 'rgba(217, 119, 6, 0.30)',
    badgeBgHex: '#FEF3C7',
  },
  {
    key: 'executive-leadership',
    label: 'Executive Leadership',
    keywords: ['chief executive', 'chief financial', 'chief operating', 'chief technology', 'chief strategy', 'chief commercial', 'chief information', 'chief legal', 'group president', 'president &', 'managing director', 'ceo', 'cfo', 'coo', 'cto', 'executive officer', 'south africa ceo', 'group chief'],
    accentHex: '#4338CA',
    fillHex: 'rgba(238, 242, 255, 0.76)',
    strokeHex: 'rgba(79, 70, 229, 0.28)',
    badgeBgHex: '#E0E7FF',
  },
  {
    key: 'institutional-capital',
    label: 'Institutional & Capital',
    keywords: ['asset manager', 'shareholder', 'sovereign', 'investment holding', 'development finance', 'pension', 'fund', 'private equity', 'venture capital', 'anchor banking partner', 'institutional investor', 'foundation', 'trust'],
    accentHex: '#0F766E',
    fillHex: 'rgba(240, 253, 250, 0.76)',
    strokeHex: 'rgba(13, 148, 136, 0.30)',
    badgeBgHex: '#CCFBF1',
  },
  {
    key: 'healthcare-biotech',
    label: 'Healthcare & Biotech',
    keywords: ['health', 'biotech', 'life sciences', 'pharma', 'clinical', 'medical', 'diagnostics', 'hospital', 'therapeutics', 'medtech', 'genomics'],
    accentHex: '#BE123C',
    fillHex: 'rgba(255, 241, 242, 0.76)',
    strokeHex: 'rgba(225, 29, 72, 0.28)',
    badgeBgHex: '#FFE4E6',
  },
  {
    key: 'ai-cloud-digital',
    label: 'AI, Cloud & Digital',
    keywords: ['ai', 'artificial intelligence', 'deepmind', 'cloud', 'search', 'software', 'platform', 'video', 'media', 'publishing', 'social', 'gaming', 'adtech', 'data science', 'internet', 'cyber', 'semiconductor', 'chip', 'foundry', 'electronics', 'compute', 'saas', 'digital'],
    accentHex: '#0369A1',
    fillHex: 'rgba(240, 249, 255, 0.78)',
    strokeHex: 'rgba(2, 132, 199, 0.30)',
    badgeBgHex: '#E0F2FE',
  },
  {
    key: 'banking-fintech',
    label: 'Banking & FinTech',
    keywords: ['bank', 'fintech', 'insurance', 'wealth', 'lending', 'payments', 'mobile money', 'credit', 'asset finance', 'micro-lending', 'capital markets', 'brokerage', 'treasury', 'financial services', 'vodapay', 'cash'],
    accentHex: '#1D4ED8',
    fillHex: 'rgba(239, 246, 255, 0.78)',
    strokeHex: 'rgba(37, 99, 235, 0.30)',
    badgeBgHex: '#DBEAFE',
  },
  {
    key: 'telecom-connectivity',
    label: 'Telecom & Connectivity',
    keywords: ['5g', 'telecom', 'fibre', 'fiber', 'mobile', 'connectivity', 'opco', 'network', 'iot', 'wireless', 'broadband', 'spectrum', 'satellite'],
    accentHex: '#6D28D9',
    fillHex: 'rgba(245, 243, 255, 0.76)',
    strokeHex: 'rgba(124, 58, 237, 0.28)',
    badgeBgHex: '#EDE9FE',
  },
  {
    key: 'mobility-aerospace',
    label: 'Mobility & Aerospace',
    keywords: ['autonomous', 'mobility', 'automotive', 'vehicle', 'ev', 'battery', 'aviation', 'aerospace', 'aircraft', 'helicopter', 'defence', 'defense', 'space', 'launch', 'rail', 'logistics', 'shipping', 'freight'],
    accentHex: '#0E7490',
    fillHex: 'rgba(236, 254, 255, 0.78)',
    strokeHex: 'rgba(8, 145, 178, 0.30)',
    badgeBgHex: '#CFFAFE',
  },
  {
    key: 'energy-chemicals',
    label: 'Energy & Chemicals',
    keywords: ['energy', 'fuel', 'chemical', 'gas', 'oil', 'refinery', 'coal', 'renewable', 'solar', 'wind', 'power', 'utility', 'petrochemical', 'hydrogen', 'pipeline'],
    accentHex: '#C2410C',
    fillHex: 'rgba(255, 247, 237, 0.78)',
    strokeHex: 'rgba(234, 88, 12, 0.30)',
    badgeBgHex: '#FFEDD5',
  },
  {
    key: 'mining-materials',
    label: 'Mining & Materials',
    keywords: ['mining', 'mineral', 'iron ore', 'platinum', 'pgm', 'diamond', 'gold', 'copper', 'steel', 'aluminum', 'lithium', 'commodity', 'smelting'],
    accentHex: '#7C2D12',
    fillHex: 'rgba(254, 243, 199, 0.56)',
    strokeHex: 'rgba(180, 83, 9, 0.30)',
    badgeBgHex: '#FEF3C7',
  },
  {
    key: 'retail-consumer',
    label: 'Retail & Consumer',
    keywords: ['retail', 'grocery', 'supermarket', 'e-commerce', 'commerce', 'delivery', 'food', 'beverage', 'luxury', 'fashion', 'apparel', 'consumer', 'hospitality', 'store', 'brand'],
    accentHex: '#15803D',
    fillHex: 'rgba(240, 253, 244, 0.78)',
    strokeHex: 'rgba(22, 163, 74, 0.28)',
    badgeBgHex: '#DCFCE7',
  },
  {
    key: 'industrial-manufacturing',
    label: 'Industrial & Infrastructure',
    keywords: ['industrial', 'manufacturing', 'automation', 'engineering', 'robotics', 'infrastructure', 'construction', 'equipment', 'machinery', 'grid', 'smart'],
    accentHex: '#334155',
    fillHex: 'rgba(248, 250, 252, 0.82)',
    strokeHex: 'rgba(71, 85, 105, 0.30)',
    badgeBgHex: '#E2E8F0',
  },
];

const FALLBACK_PALETTES: Array<Omit<SectorClusterPalette, 'key' | 'label'>> = [
  {
    accentHex: '#334155',
    fillHex: 'rgba(248, 250, 252, 0.82)',
    strokeHex: 'rgba(100, 116, 139, 0.32)',
    badgeBgHex: '#E2E8F0',
  },
  {
    accentHex: '#0F766E',
    fillHex: 'rgba(240, 253, 250, 0.78)',
    strokeHex: 'rgba(13, 148, 136, 0.30)',
    badgeBgHex: '#CCFBF1',
  },
  {
    accentHex: '#6D28D9',
    fillHex: 'rgba(245, 243, 255, 0.78)',
    strokeHex: 'rgba(124, 58, 237, 0.28)',
    badgeBgHex: '#EDE9FE',
  },
  {
    accentHex: '#0369A1',
    fillHex: 'rgba(240, 249, 255, 0.78)',
    strokeHex: 'rgba(2, 132, 199, 0.30)',
    badgeBgHex: '#E0F2FE',
  },
];

function slugifySector(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'general-sector'
  );
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function matchesKeyword(normalizedText: string, keyword: string): boolean {
  // Enforce word-boundary checks for short tokens so e.g. 'iot' never matches 'biotech' and 'ev' never matches 'revenue'
  if (keyword.length <= 4 && !keyword.includes(' ')) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(normalizedText);
  }
  return normalizedText.includes(keyword);
}

/**
 * Classifies an entity into a normalized organizational silo derived from its `roleOrSector` attribute.
 * Recognizes domain sectors, leadership & governance roles, institutional capital roles, and preserves
 * novel custom `roleOrSector` labels cleanly so custom entities cluster accurately by their own sector.
 */
export function classifyRoleOrSector(entity: CorporateEntity): SectorClusterPalette {
  const raw = (entity.roleOrSector || '').trim();
  const normalized = raw.toLowerCase();

  // Check explicit taxonomy rules against roleOrSector
  for (const rule of SECTOR_TAXONOMY_RULES) {
    if (rule.keywords.some((kw) => matchesKeyword(normalized, kw))) {
      return {
        key: rule.key,
        label: rule.label,
        accentHex: rule.accentHex,
        fillHex: rule.fillHex,
        strokeHex: rule.strokeHex,
        badgeBgHex: rule.badgeBgHex,
      };
    }
  }

  // Also check short exact Executive / Board abbreviations in roleOrSector
  if (/\bceo\b|\bcfo\b|\bcoo\b|\bcto\b|\bcio\b|\bpresident\b/.test(normalized)) {
    const execRule = SECTOR_TAXONOMY_RULES.find((r) => r.key === 'executive-leadership')!;
    return {
      key: execRule.key,
      label: execRule.label,
      accentHex: execRule.accentHex,
      fillHex: execRule.fillHex,
      strokeHex: execRule.strokeHex,
      badgeBgHex: execRule.badgeBgHex,
    };
  }
  if (/\bchair\b|\bboard\b|\bdirector\b/.test(normalized)) {
    const boardRule = SECTOR_TAXONOMY_RULES.find((r) => r.key === 'board-governance')!;
    return {
      key: boardRule.key,
      label: boardRule.label,
      accentHex: boardRule.accentHex,
      fillHex: boardRule.fillHex,
      strokeHex: boardRule.strokeHex,
      badgeBgHex: boardRule.badgeBgHex,
    };
  }

  // Novel or custom roleOrSector: preserve clean normalized silo label
  const cleanLabel = raw.length > 0 ? raw : 'General Operations';
  const key = `custom-${slugifySector(cleanLabel)}`;
  const palette = FALLBACK_PALETTES[hashString(key) % FALLBACK_PALETTES.length];
  return {
    key,
    label: cleanLabel,
    ...palette,
  };
}

/**
 * Dynamically clusters entities by their `roleOrSector` attribute into collision-free
 * spatial sector containers (organizational silos), keeping the parent holding silo prominent
 * and organizing operating sectors and governance silos into balanced visual columns/rows.
 */
export function computeSectorClusterLayout(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootEntityId: string
): SectorClusterLayoutResult {
  if (entities.length === 0) {
    return {
      nodes: [],
      clusters: [],
      totalCrossSiloEdges: 0,
      totalInternalEdges: 0,
    };
  }

  // 1. Group entities by their classified roleOrSector silo
  const groupMap = new Map<
    string,
    {
      palette: SectorClusterPalette;
      items: CorporateEntity[];
      containsRoot: boolean;
    }
  >();

  for (const entity of entities) {
    const palette = classifyRoleOrSector(entity);
    const existing = groupMap.get(palette.key);
    if (existing) {
      existing.items.push(entity);
      if (entity.id === rootEntityId) existing.containsRoot = true;
    } else {
      groupMap.set(palette.key, {
        palette,
        items: [entity],
        containsRoot: entity.id === rootEntityId,
      });
    }
  }

  // 2. Sort groups deterministically:
  //    Root/Holding first -> Operating sectors (largest first) -> Executive -> Board -> Institutional
  const priorityOrder = (key: string, containsRoot: boolean): number => {
    if (containsRoot || key === 'holding-group') return 0;
    if (key === 'executive-leadership') return 2;
    if (key === 'board-governance') return 3;
    if (key === 'institutional-capital') return 4;
    return 1; // Operating business sectors
  };

  const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
    const pa = priorityOrder(a.palette.key, a.containsRoot);
    const pb = priorityOrder(b.palette.key, b.containsRoot);
    if (pa !== pb) return pa - pb;
    if (b.items.length !== a.items.length) return b.items.length - a.items.length;
    return a.palette.label.localeCompare(b.palette.label);
  });

  // Sort items within each group (parent first, then higher ownership, then name)
  for (const grp of sortedGroups) {
    grp.items.sort((a, b) => {
      if (a.id === rootEntityId) return -1;
      if (b.id === rootEntityId) return 1;
      const ownA = a.ownershipPct ?? -1;
      const ownB = b.ownershipPct ?? -1;
      if (ownB !== ownA) return ownB - ownA;
      return a.name.localeCompare(b.name);
    });
  }

  // Map entity -> cluster key for edge classification
  const clusterKeyByEntityId = new Map<string, string>();
  for (const grp of sortedGroups) {
    for (const item of grp.items) {
      clusterKeyByEntityId.set(item.id, grp.palette.key);
    }
  }

  // Count internal vs cross-silo edges per cluster
  const internalCountByKey = new Map<string, number>();
  const crossCountByKey = new Map<string, number>();
  let totalInternalEdges = 0;
  let totalCrossSiloEdges = 0;

  for (const edge of edges) {
    const srcKey = clusterKeyByEntityId.get(edge.source);
    const tgtKey = clusterKeyByEntityId.get(edge.target);
    if (!srcKey || !tgtKey) continue;
    if (srcKey === tgtKey) {
      totalInternalEdges += 1;
      internalCountByKey.set(srcKey, (internalCountByKey.get(srcKey) ?? 0) + 1);
    } else {
      totalCrossSiloEdges += 1;
      crossCountByKey.set(srcKey, (crossCountByKey.get(srcKey) ?? 0) + 1);
      crossCountByKey.set(tgtKey, (crossCountByKey.get(tgtKey) ?? 0) + 1);
    }
  }

  // 3. Measure each cluster container box cleanly (multi-column interior if > 4 nodes)
  const PAD_X = 24;
  const HEADER_H = 48;
  const PAD_BOTTOM = 22;
  const NODE_GAP_X = 24;
  const NODE_GAP_Y = 22;
  const CLUSTER_GAP_X = 44;
  const CLUSTER_GAP_Y = 56;

  interface MeasuredCluster {
    group: (typeof sortedGroups)[number];
    innerCols: number;
    colWidth: number;
    rowHeight: number;
    width: number;
    height: number;
  }

  const measured: MeasuredCluster[] = sortedGroups.map((group) => {
    const maxNodeW = Math.max(...group.items.map((e) => getNodeDimensions(e.type).width));
    const maxNodeH = Math.max(...group.items.map((e) => getNodeDimensions(e.type).height));
    const innerCols = group.items.length >= 5 ? 2 : 1;
    const innerRows = Math.ceil(group.items.length / innerCols);

    const contentW = innerCols * maxNodeW + (innerCols - 1) * NODE_GAP_X;
    const contentH = innerRows * maxNodeH + (innerRows - 1) * NODE_GAP_Y;
    const width = Math.max(252, contentW + PAD_X * 2);
    const height = HEADER_H + contentH + PAD_BOTTOM;

    return {
      group,
      innerCols,
      colWidth: maxNodeW,
      rowHeight: maxNodeH,
      width,
      height,
    };
  });

  // 4. Arrange clusters in clean horizontal rows (max 3-4 clusters per row for balanced aspect ratio)
  const maxColsPerRow =
    measured.length <= 3 ? measured.length : measured.length === 4 ? 2 : measured.length <= 6 ? 3 : 4;

  const rows: MeasuredCluster[][] = [];
  for (let i = 0; i < measured.length; i += maxColsPerRow) {
    rows.push(measured.slice(i, i + maxColsPerRow));
  }

  const centerX = 640;
  let cursorY = 80;
  const clusters: SectorClusterGroup[] = [];
  const nodes: PositionedNode[] = [];

  for (const row of rows) {
    const totalRowW =
      row.reduce((sum, m) => sum + m.width, 0) + Math.max(0, row.length - 1) * CLUSTER_GAP_X;
    const rowMaxH = Math.max(...row.map((m) => m.height));
    let cursorX = centerX - totalRowW / 2;

    for (const m of row) {
      const boxX = Math.round(cursorX);
      const boxY = Math.round(cursorY);

      // Position nodes inside this cluster container
      const innerContentW =
        m.innerCols * m.colWidth + (m.innerCols - 1) * NODE_GAP_X;
      const innerStartX = boxX + (m.width - innerContentW) / 2;
      const innerStartY = boxY + HEADER_H;

      m.group.items.forEach((entity, idx) => {
        const col = idx % m.innerCols;
        const r = Math.floor(idx / m.innerCols);
        const dim = getNodeDimensions(entity.type);
        const nodeCenterX = innerStartX + col * (m.colWidth + NODE_GAP_X) + m.colWidth / 2;
        const nodeCenterY = innerStartY + r * (m.rowHeight + NODE_GAP_Y) + m.rowHeight / 2;

        nodes.push({
          entity,
          x: Math.round(nodeCenterX),
          y: Math.round(nodeCenterY),
          ...dim,
        });
      });

      const uniqueRoles = Array.from(
        new Set(m.group.items.map((e) => e.roleOrSector.trim()).filter(Boolean))
      );

      clusters.push({
        id: `silo-${m.group.palette.key}`,
        key: m.group.palette.key,
        label: m.group.palette.label,
        accentHex: m.group.palette.accentHex,
        fillHex: m.group.palette.fillHex,
        strokeHex: m.group.palette.strokeHex,
        badgeBgHex: m.group.palette.badgeBgHex,
        x: boxX,
        y: boxY,
        width: Math.round(m.width),
        height: Math.round(m.height),
        entityIds: m.group.items.map((e) => e.id),
        roles: uniqueRoles,
        internalEdgeCount: internalCountByKey.get(m.group.palette.key) ?? 0,
        crossSiloEdgeCount: crossCountByKey.get(m.group.palette.key) ?? 0,
      });

      cursorX += m.width + CLUSTER_GAP_X;
    }

    cursorY += rowMaxH + CLUSTER_GAP_Y;
  }

  return {
    nodes,
    clusters,
    totalCrossSiloEdges,
    totalInternalEdges,
  };
}
