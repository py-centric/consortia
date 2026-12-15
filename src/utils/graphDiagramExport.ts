import type {
  CorporateEdge,
  Corporation,
  LayoutMode,
  PositionedNode,
} from '../types/corporate';
import { EDGE_VISUALS, ENTITY_VISUALS, getInitials } from './entityStyles';
import { computeGraphBounds } from './graphLayout';
import type { NestedHierarchyIndex } from './nestedStructure';
import {
  RISK_HEATMAP_LEGEND_TIERS,
  type GraphRiskHeatmapSummary,
} from './riskHeatmap';
import type { EntityEsgRating } from './entityEsgRating';
import type { SectorClusterGroup } from './sectorClustering';

export interface GraphDiagramExportInput {
  corporation: Corporation;
  nodes: PositionedNode[];
  edges: CorporateEdge[];
  layoutMode: LayoutMode;
  filterLabel: string;
  selectedEntityId?: string;
  sectorClusters?: SectorClusterGroup[];
  hierarchyIndex?: NestedHierarchyIndex;
  expandedNodeIds?: ReadonlySet<string>;
  riskHeatmapEnabled?: boolean;
  riskHeatmap?: GraphRiskHeatmapSummary | null;
  entityEsgMap?: Map<string, EntityEsgRating>;
}

export interface StandaloneGraphSvgResult {
  svgMarkup: string;
  width: number;
  height: number;
  nodeCount: number;
  edgeCount: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'corporation'
  );
}

export function buildGraphExportFilename(
  corporation: Pick<Corporation, 'shortName' | 'name'>,
  filterLabel: string,
  format: 'svg' | 'png'
): string {
  const corpSlug = slugify(corporation.shortName || corporation.name);
  const filterSlug = slugify(filterLabel || 'all');
  return `${corpSlug}-${filterSlug}-network-graph.${format}`;
}

function computeBezierPath(
  source: PositionedNode,
  target: PositionedNode
): { d: string; midX: number; midY: number } {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const midX = (source.x + target.x) / 2;
  const midY = (source.y + target.y) / 2;

  if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
    const c1x = source.x;
    const c1y = source.y + dy * 0.48;
    const c2x = target.x;
    const c2y = target.y - dy * 0.48;
    return {
      d: `M ${source.x.toFixed(1)} ${source.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
      midX,
      midY,
    };
  }

  const c1x = source.x + dx * 0.48;
  const c1y = source.y;
  const c2x = target.x - dx * 0.48;
  const c2y = target.y;
  return {
    d: `M ${source.x.toFixed(1)} ${source.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
    midX,
    midY,
  };
}

const LAYOUT_DISPLAY_LABELS: Record<LayoutMode, string> = {
  constellation: 'Constellation',
  hierarchy: 'Hierarchy',
  clusters: 'Clusters',
  'sector-clusters': 'Sector Silos',
};

/**
 * Generates a clean, self-contained, high-resolution vector SVG diagram of the
 * currently filtered network graph view (including active layout, nested expansions,
 * sector silos, and Risk Heatmap color coding).
 */
export function buildStandaloneGraphSvg(
  input: GraphDiagramExportInput
): StandaloneGraphSvgResult {
  const {
    corporation,
    nodes,
    edges,
    layoutMode,
    filterLabel,
    selectedEntityId,
    sectorClusters,
    hierarchyIndex,
    expandedNodeIds,
    riskHeatmapEnabled = false,
    riskHeatmap = null,
  } = input;

  const bounds = computeGraphBounds(nodes, 64, sectorClusters);
  const headerHeight = 68;
  const footerHeight = 46;
  const contentWidth = Math.max(960, Math.ceil(bounds.width));
  const contentHeight = Math.max(520, Math.ceil(bounds.height));
  const width = contentWidth;
  const height = contentHeight + headerHeight + footerHeight;

  // Center graph bounds horizontally/vertically inside the content region
  const offsetX = (contentWidth - bounds.width) / 2 - bounds.minX;
  const offsetY = headerHeight + (contentHeight - bounds.height) / 2 - bounds.minY;

  const nodeById = new Map(nodes.map((n) => [n.entity.id, n]));
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(corporation.name)} filtered corporate network diagram">`
  );

  // Defs: subtle canvas gradient, dot pattern, and card shadow
  parts.push(`<defs>`);
  parts.push(
    `<linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F8F7FF"/><stop offset="55%" stop-color="#F5F8FF"/><stop offset="100%" stop-color="#F1F5F9"/></linearGradient>`
  );
  parts.push(
    `<pattern id="dotGrid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#CBD5E1" opacity="0.55"/></pattern>`
  );
  parts.push(`</defs>`);

  // Background
  parts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="url(#bgGrad)"/>`);
  parts.push(
    `<rect x="0" y="${headerHeight}" width="${width}" height="${contentHeight}" fill="url(#dotGrid)"/>`
  );

  // Header Band
  parts.push(
    `<rect x="0" y="0" width="${width}" height="${headerHeight}" fill="#FFFFFF" opacity="0.94"/>`
  );
  parts.push(
    `<line x1="0" y1="${headerHeight}" x2="${width}" y2="${headerHeight}" stroke="#E2E8F0" stroke-width="1"/>`
  );
  parts.push(
    `<text x="28" y="30" font-family="Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="18" font-weight="700" fill="#0F172A">${escapeXml(corporation.name)}</text>`
  );
  const subtitleBits = [
    `${corporation.ticker} · ${corporation.sector}`,
    `Filter: ${filterLabel}`,
    `Layout: ${LAYOUT_DISPLAY_LABELS[layoutMode]}`,
    `${nodes.length} entities · ${edges.length} links`,
  ];
  if (riskHeatmapEnabled) {
    subtitleBits.push('Risk Heatmap Active');
  }
  parts.push(
    `<text x="28" y="51" font-family="IBM Plex Mono, ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="500" fill="#475569">${escapeXml(subtitleBits.join('  ·  '))}</text>`
  );
  parts.push(
    `<text x="${width - 28}" y="38" text-anchor="end" font-family="IBM Plex Mono, ui-monospace, SFMono-Regular, monospace" font-size="10.5" font-weight="600" fill="#64748B">CONSORTIA STRUCTURE DIAGRAM</text>`
  );

  // Graph Viewport Group
  parts.push(`<g transform="translate(${offsetX.toFixed(1)}, ${offsetY.toFixed(1)})">`);

  // Sector Silo Frames (when in sector-clusters mode)
  if (sectorClusters && sectorClusters.length > 0) {
    for (const cluster of sectorClusters) {
      const maxTitleChars = Math.max(18, Math.floor((cluster.width - 76) / 6.6));
      parts.push(`<g transform="translate(${cluster.x.toFixed(1)}, ${cluster.y.toFixed(1)})">`);
      parts.push(
        `<rect x="0" y="0" width="${cluster.width.toFixed(1)}" height="${cluster.height.toFixed(1)}" rx="18" fill="${cluster.fillHex}" stroke="${cluster.strokeHex}" stroke-width="1.2" stroke-dasharray="5 3"/>`
      );
      parts.push(
        `<line x1="14" y1="36" x2="${(cluster.width - 14).toFixed(1)}" y2="36" stroke="${cluster.strokeHex}" stroke-width="1"/>`
      );
      parts.push(
        `<rect x="14" y="14" width="9" height="9" rx="2.5" fill="${cluster.accentHex}"/>`
      );
      parts.push(
        `<text x="29" y="22" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700" fill="#0F172A">${escapeXml(truncateText(cluster.label, maxTitleChars))}</text>`
      );
      parts.push(
        `<text x="${(cluster.width - 14).toFixed(1)}" y="22" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="${cluster.accentHex}">${cluster.entityIds.length}</text>`
      );
      parts.push(`</g>`);
    }
  }

  // Edges Layer
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) continue;
    const { d, midX, midY } = computeBezierPath(source, target);
    const edgeVisual = EDGE_VISUALS[edge.kind];
    const dashAttr = edgeVisual.dashed ? ' stroke-dasharray="5 4"' : '';

    parts.push(
      `<path d="${d}" fill="none" stroke="${edgeVisual.stroke}" stroke-width="1.4"${dashAttr}/>`
    );

    if (edge.ownershipPct !== undefined) {
      parts.push(`<g transform="translate(${midX.toFixed(1)}, ${midY.toFixed(1)})">`);
      parts.push(
        `<rect x="-23" y="-9.5" width="46" height="19" rx="9.5" fill="#FFFFFF" fill-opacity="0.92" stroke="#CBD5E1" stroke-width="1"/>`
      );
      parts.push(
        `<text text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#334155">${escapeXml(`${edge.ownershipPct}%`)}</text>`
      );
      parts.push(`</g>`);
    }
  }

  // Nodes Layer
  for (const node of nodes) {
    const { entity, x, y, width: w, height: h } = node;
    const visual = ENTITY_VISUALS[entity.type];
    const left = x - w / 2;
    const top = y - h / 2;
    const isParent = entity.type === 'parent';
    const isPerson = entity.type === 'executive' || entity.type === 'board';
    const isPartner = entity.type === 'partner';
    const isSelected = entity.id === selectedEntityId;
    const heatNode =
      riskHeatmapEnabled && riskHeatmap
        ? riskHeatmap.byEntityId.get(entity.id)
        : undefined;
    const useHeatmapStyle = Boolean(
      heatNode && (entity.type === 'subsidiary' || entity.type === 'partner')
    );

    const nestedChildren =
      !isParent && hierarchyIndex
        ? (hierarchyIndex.childrenByEntityId.get(entity.id) ?? [])
        : [];
    const nestedChildCount = nestedChildren.length;
    const isNestedExpanded = Boolean(expandedNodeIds?.has(entity.id));
    const nodeDepth = hierarchyIndex?.depthByEntityId.get(entity.id) ?? 1;

    const cardFill = isParent
      ? '#15224A'
      : useHeatmapStyle && heatNode
        ? heatNode.cardFillHex
        : '#FFFFFF';
    const cardStroke = useHeatmapStyle && heatNode
      ? heatNode.cardStrokeHex
      : isSelected
        ? '#6D28D9'
        : isParent
          ? '#93C5FD'
          : '#94A3B8';
    const strokeWidth = isSelected ? 2.4 : useHeatmapStyle ? 1.85 : 1.15;
    const strokeDash = isPartner && !isSelected && !useHeatmapStyle ? ' stroke-dasharray="5 3"' : '';

    parts.push(`<g transform="translate(${left.toFixed(1)}, ${top.toFixed(1)})">`);

    // Thermal Halo under Heatmap Nodes
    if (useHeatmapStyle && heatNode) {
      parts.push(
        `<rect x="-6" y="-6" width="${(w + 12).toFixed(1)}" height="${(h + 12).toFixed(1)}" rx="21" fill="${heatNode.haloHex}" fill-opacity="${heatNode.haloOpacity}"/>`
      );
    }

    // Soft Shadow
    parts.push(
      `<rect x="0" y="4" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="16" fill="${isParent ? '#15224A' : '#4C1D95'}" fill-opacity="0.10"/>`
    );

    // Card Frame
    parts.push(
      `<rect x="0" y="0" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="16" fill="${cardFill}" stroke="${cardStroke}" stroke-width="${strokeWidth}"${strokeDash}/>`
    );

    if (isParent) {
      parts.push(
        `<text x="16" y="26" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="500" fill="#94A3B8" letter-spacing="0.06em">PARENT HOLDING</text>`
      );
      parts.push(
        `<text x="16" y="49" font-family="Plus Jakarta Sans, sans-serif" font-size="14.5" font-weight="700" fill="#FFFFFF">${escapeXml(truncateText(entity.name, 22))}</text>`
      );
      const subLine = entity.revenue
        ? `${entity.revenue} · ${entity.jurisdiction}`
        : entity.roleOrSector;
      parts.push(
        `<text x="16" y="68" font-family="DM Sans, sans-serif" font-size="11" fill="#CBD5E1">${escapeXml(truncateText(subLine, 28))}</text>`
      );
    } else if (isPerson) {
      if (entity.type === 'executive') {
        parts.push(
          `<circle cx="24" cy="${(h / 2).toFixed(1)}" r="14" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="1"/>`
        );
      } else {
        parts.push(
          `<polygon points="24,18 38,32 24,46 10,32" fill="#FEF3C7" stroke="#FDE68A" stroke-width="1"/>`
        );
      }
      parts.push(
        `<text x="24" y="${(h / 2).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="${visual.accentHex}">${escapeXml(getInitials(entity.name))}</text>`
      );
      parts.push(
        `<text x="46" y="24" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="600" fill="#0F172A">${escapeXml(truncateText(entity.name, 19))}</text>`
      );
      parts.push(
        `<text x="46" y="42" font-family="DM Sans, sans-serif" font-size="10.5" fill="#475569">${escapeXml(truncateText(entity.roleOrSector, 23))}</text>`
      );
    } else {
      const iconFill = useHeatmapStyle && heatNode ? heatNode.accentHex : visual.accentHex;
      if (entity.type === 'subsidiary') {
        parts.push(`<rect x="14" y="16" width="9" height="9" rx="2" fill="${iconFill}"/>`);
      } else {
        parts.push(`<polygon points="18.5,14.5 24,20 18.5,25.5 13,20" fill="${iconFill}"/>`);
      }
      const typeLabel = `${entity.type === 'subsidiary' ? 'SUBSIDIARY' : 'PARTNER'}${nodeDepth >= 2 ? ` · T${nodeDepth}` : ''}`;
      parts.push(
        `<text x="30" y="23.5" font-family="IBM Plex Mono, monospace" font-size="9.5" font-weight="500" fill="${useHeatmapStyle && heatNode ? heatNode.textHex : '#64748B'}">${escapeXml(typeLabel)}</text>`
      );
      if (entity.ownershipPct !== undefined) {
        parts.push(
          `<text x="${(w - 12).toFixed(1)}" y="23.5" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="${iconFill}">${entity.ownershipPct}%</text>`
        );
      }
      parts.push(
        `<text x="14" y="41" font-family="Plus Jakarta Sans, sans-serif" font-size="12.5" font-weight="600" fill="#0F172A">${escapeXml(truncateText(entity.name, 23))}</text>`
      );
      parts.push(
        `<text x="14" y="56" font-family="DM Sans, sans-serif" font-size="10.5" fill="#475569">${escapeXml(truncateText(entity.roleOrSector, 27))}</text>`
      );

      // ESG Sustainability Rating Badge on Subsidiaries & Joint Ventures/Partners
      const esgRating = input.entityEsgMap?.get(entity.id);
      if (esgRating) {
        parts.push(`<g transform="translate(8, -10)">`);
        parts.push(
          `<rect x="0" y="0" width="60" height="17" rx="8.5" fill="${esgRating.badgeBgHex}" stroke="#FFFFFF" stroke-width="1.2"/>`
        );
        parts.push(
          `<text x="30" y="8.5" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="700" fill="${esgRating.badgeTextHex}">${escapeXml(`ESG ${esgRating.grade}`)}</text>`
        );
        parts.push(`</g>`);
      }

      // Risk Heatmap Compliance Score Corner Tag
      if (useHeatmapStyle && heatNode) {
        const badgeLabel = `C:${heatNode.complianceScore} · ${heatNode.shortTag}`;
        parts.push(`<g transform="translate(${(w - 82).toFixed(1)}, -10)">`);
        parts.push(
          `<rect x="0" y="0" width="76" height="17" rx="8.5" fill="${heatNode.badgeBgHex}" stroke="#FFFFFF" stroke-width="1.2"/>`
        );
        parts.push(
          `<text x="38" y="8.5" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="8.5" font-weight="700" fill="${heatNode.badgeTextHex}">${escapeXml(badgeLabel)}</text>`
        );
        parts.push(`</g>`);
      }
    }

    // Nested Child Badge Indicator
    if (nestedChildCount > 0) {
      parts.push(`<g transform="translate(${(w / 2).toFixed(1)}, ${(h + 2).toFixed(1)})">`);
      parts.push(
        `<rect x="-44" y="-9" width="88" height="18" rx="9" fill="${isNestedExpanded ? '#6D28D9' : '#F3E8FF'}" stroke="${isNestedExpanded ? '#FFFFFF' : '#8B5CF6'}" stroke-width="1.1"/>`
      );
      parts.push(
        `<text x="0" y="0.5" text-anchor="middle" dominant-baseline="central" font-family="IBM Plex Mono, monospace" font-size="9" font-weight="700" fill="${isNestedExpanded ? '#FFFFFF' : '#4C1D95'}">${escapeXml(isNestedExpanded ? `−${nestedChildCount} Nested` : `+${nestedChildCount} Nested`)}</text>`
      );
      parts.push(`</g>`);
    }

    parts.push(`</g>`);
  }

  parts.push(`</g>`);

  // Footer Legend Band
  const footerY = height - footerHeight;
  parts.push(
    `<rect x="0" y="${footerY}" width="${width}" height="${footerHeight}" fill="#FFFFFF" opacity="0.94"/>`
  );
  parts.push(
    `<line x1="0" y1="${footerY}" x2="${width}" y2="${footerY}" stroke="#E2E8F0" stroke-width="1"/>`
  );

  if (riskHeatmapEnabled) {
    let lx = 28;
    parts.push(
      `<text x="${lx}" y="${footerY + 27}" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="700" fill="#334155">COMPLIANCE HEATMAP:</text>`
    );
    lx += 155;
    for (const tier of RISK_HEATMAP_LEGEND_TIERS) {
      parts.push(
        `<rect x="${lx}" y="${footerY + 18}" width="11" height="11" rx="3" fill="${tier.fillHex}" stroke="${tier.strokeHex}" stroke-width="1.5"/>`
      );
      parts.push(
        `<text x="${lx + 16}" y="${footerY + 27}" font-family="DM Sans, sans-serif" font-size="11" font-weight="600" fill="#334155">${escapeXml(`${tier.label} (${tier.scoreRange})`)}</text>`
      );
      lx += 158;
    }
  } else {
    const items = [
      { label: 'Parent Holding', color: '#15224A', shape: 'square' },
      { label: 'Subsidiary', color: '#0369A1', shape: 'square' },
      { label: 'Executive', color: '#4F46E5', shape: 'circle' },
      { label: 'Board Director', color: '#D97706', shape: 'diamond' },
      { label: 'Partner / JV', color: '#0F766E', shape: 'diamond' },
    ];
    let lx = 28;
    for (const item of items) {
      if (item.shape === 'circle') {
        parts.push(`<circle cx="${lx + 5}" cy="${footerY + 23}" r="5" fill="${item.color}"/>`);
      } else if (item.shape === 'diamond') {
        parts.push(
          `<polygon points="${lx + 5},${footerY + 17} ${lx + 11},${footerY + 23} ${lx + 5},${footerY + 29} ${lx - 1},${footerY + 23}" fill="${item.color}"/>`
        );
      } else {
        parts.push(
          `<rect x="${lx}" y="${footerY + 18}" width="10" height="10" rx="2" fill="${item.color}"/>`
        );
      }
      parts.push(
        `<text x="${lx + 16}" y="${footerY + 27}" font-family="DM Sans, sans-serif" font-size="11" font-weight="600" fill="#334155">${escapeXml(item.label)}</text>`
      );
      lx += 132;
    }
  }

  parts.push(`</svg>`);

  return {
    svgMarkup: parts.join(''),
    width,
    height,
    nodeCount: nodes.length,
    edgeCount: edges.length,
  };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Exports the currently filtered network graph view as a standalone SVG file.
 */
export function downloadGraphAsSvg(input: GraphDiagramExportInput): {
  filename: string;
  width: number;
  height: number;
  nodeCount: number;
} {
  const rendered = buildStandaloneGraphSvg(input);
  const filename = buildGraphExportFilename(input.corporation, input.filterLabel, 'svg');
  const blob = new Blob([rendered.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return {
    filename,
    width: rendered.width,
    height: rendered.height,
    nodeCount: rendered.nodeCount,
  };
}

/**
 * Renders the currently filtered network graph SVG onto an off-screen high-resolution
 * HTMLCanvasElement (default 2x pixel density, capped safely for browser memory limits)
 * and downloads it as a crisp PNG image.
 */
export async function downloadGraphAsPng(
  input: GraphDiagramExportInput,
  pixelRatio = 2
): Promise<{
  filename: string;
  pixelWidth: number;
  pixelHeight: number;
  nodeCount: number;
}> {
  const rendered = buildStandaloneGraphSvg(input);
  const filename = buildGraphExportFilename(input.corporation, input.filterLabel, 'png');

  // Cap canvas dimensions safely while preserving high resolution (up to 4096px wide)
  const maxDim = 4096;
  const effectiveScale = Math.min(
    pixelRatio,
    maxDim / Math.max(1, rendered.width),
    maxDim / Math.max(1, rendered.height)
  );
  const pixelWidth = Math.max(1, Math.round(rendered.width * effectiveScale));
  const pixelHeight = Math.max(1, Math.round(rendered.height * effectiveScale));

  const svgBlob = new Blob([rendered.svgMarkup], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to rasterize SVG diagram to PNG.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas rendering context unavailable.');
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, pixelWidth, pixelHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, pixelWidth, pixelHeight);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('PNG image encoding failed.'));
        },
        'image/png',
        1.0
      );
    });

    triggerBlobDownload(pngBlob, filename);

    return {
      filename,
      pixelWidth,
      pixelHeight,
      nodeCount: rendered.nodeCount,
    };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
