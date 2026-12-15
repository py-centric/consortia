import { ArrowUpRight, GitFork, Workflow } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactElement, type SVGProps } from 'react';
import { ResponsiveContainer, Sankey, Tooltip } from 'recharts';
import type { LinkProps, NodeProps } from 'recharts/types/chart/Sankey';
import type { Corporation } from '../types/corporate';
import {
  buildSupplyChainFlow,
  filterSupplyChainByMedium,
  formatSupplyChainFlowValue,
  type SupplyChainFlowModel,
  type SupplyChainLens,
  type SupplyChainMediumFilter,
  type SupplyChainNodeData,
  type SupplyChainStage,
} from '../utils/supplyChainFlow';

interface SupplyChainSankeyProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

type SupplyChainDiagramMode = 'sankey' | 'directed';

const STAGE_COLORS: Record<SupplyChainStage, string> = {
  0: '#0284C7',
  1: '#304FD6',
  2: '#0F766E',
  3: '#475569',
};

const STAGE_SWATCH_CLASSES: Record<SupplyChainStage, string> = {
  0: 'bg-sky-600',
  1: 'bg-[#304FD6]',
  2: 'bg-teal-700',
  3: 'bg-slate-600',
};

const STAGE_META: Array<{ stage: SupplyChainStage; indexLabel: string; label: string }> = [
  { stage: 0, indexLabel: '01', label: 'Upstream Trade Partners' },
  { stage: 1, indexLabel: '02', label: 'Core Subsidiaries' },
  { stage: 2, indexLabel: '03', label: 'Downstream Units' },
  { stage: 3, indexLabel: '04', label: 'Regional Trade Markets' },
];

interface SankeyTooltipPayloadItem {
  payload?: {
    payload?: {
      source?: { index?: number };
      target?: { index?: number };
      value?: number;
      name?: string;
      stageLabel?: string;
      jurisdiction?: string;
      flowType?: string;
      flowCategory?: string;
      description?: string;
    };
    source?: { index?: number };
    target?: { index?: number };
    value?: number;
    name?: string;
  };
}

function SupplyChainTooltip({
  active,
  payload,
  model,
}: {
  active?: boolean;
  payload?: SankeyTooltipPayloadItem[];
  model: SupplyChainFlowModel;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const raw = payload[0]?.payload;
  const inner = raw?.payload ?? raw;
  if (!inner) {
    return null;
  }

  if (
    inner.source &&
    inner.target &&
    typeof inner.source.index === 'number' &&
    typeof inner.target.index === 'number'
  ) {
    const sourceNode = model.nodes[inner.source.index];
    const targetNode = model.nodes[inner.target.index];
    const matchedLink = model.links.find(
      (l) => l.source === inner.source?.index && l.target === inner.target?.index
    );
    const val = matchedLink?.value ?? inner.value ?? 0;

    return (
      <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs max-w-[260px]">
        <div className="font-mono text-[10px] text-slate-500">
          {matchedLink?.flowCategory ?? 'Supply Corridor'} ·{' '}
          {matchedLink?.flowMedium === 'goods' ? 'Goods & Hardware' : 'Services & IP'}
        </div>
        <div className="mt-0.5 font-display font-semibold text-slate-950">
          {sourceNode?.shortName} → {targetNode?.shortName}
        </div>
        <div className="mt-1 font-mono text-sm font-semibold text-indigo-700 tabular-nums">
          {formatSupplyChainFlowValue(val, model.lens)}
        </div>
        {matchedLink?.description && (
          <p className="mt-1.5 pt-1.5 border-t border-slate-100 text-[11px] text-slate-600 leading-snug">
            {matchedLink.description}
          </p>
        )}
      </div>
    );
  }

  const nodeMatch = model.nodes.find((n) => n.name === inner.name);
  const val = typeof inner.value === 'number' ? inner.value : 0;

  return (
    <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-lg px-3.5 py-2.5 text-xs max-w-[250px]">
      <div className="font-mono text-[10px] text-slate-500">
        {nodeMatch?.stageLabel ?? 'Supply Node'} · {nodeMatch?.jurisdiction ?? ''}
      </div>
      <div className="mt-0.5 font-display font-semibold text-slate-950">
        {nodeMatch?.name ?? inner.name}
      </div>
      <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
        {formatSupplyChainFlowValue(val, model.lens)}
      </div>
      {nodeMatch?.flowType && (
        <div className="mt-1 text-[11px] text-slate-600">{nodeMatch.flowType}</div>
      )}
    </div>
  );
}

function truncateSvgLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

export function SupplyChainSankey({
  corporation,
  onInspectEntityOnMap,
}: SupplyChainSankeyProps) {
  const [diagramMode, setDiagramMode] = useState<SupplyChainDiagramMode>('sankey');
  const [lens, setLens] = useState<SupplyChainLens>('value');
  const [mediumFilter, setMediumFilter] = useState<SupplyChainMediumFilter>('all');
  const [activeNodeIndex, setActiveNodeIndex] = useState<number | null>(null);
  const [activeLinkIndex, setActiveLinkIndex] = useState<number | null>(null);

  useEffect(() => {
    setActiveNodeIndex(null);
    setActiveLinkIndex(null);
    setMediumFilter('all');
  }, [corporation.id]);

  useEffect(() => {
    setActiveNodeIndex(null);
    setActiveLinkIndex(null);
  }, [mediumFilter]);

  const baseModel = useMemo(
    () => buildSupplyChainFlow(corporation, lens),
    [corporation, lens]
  );

  const model = useMemo(
    () => filterSupplyChainByMedium(baseModel, mediumFilter),
    [baseModel, mediumFilter]
  );

  const selectedNode =
    activeNodeIndex !== null ? model.nodes[activeNodeIndex] ?? null : null;
  const selectedLink =
    activeLinkIndex !== null ? model.links[activeLinkIndex] ?? null : null;

  const focusedNodeCorridors = useMemo(() => {
    if (activeNodeIndex === null) return [];
    return model.links
      .filter((l) => l.source === activeNodeIndex || l.target === activeNodeIndex)
      .map((l) => ({
        sourceName: model.nodes[l.source]?.shortName ?? '',
        targetName: model.nodes[l.target]?.shortName ?? '',
        flowCategory: l.flowCategory,
        flowMedium: l.flowMedium,
        formattedValue: formatSupplyChainFlowValue(l.value, model.lens),
        description: l.description,
      }));
  }, [activeNodeIndex, model]);

  // Deterministic 4-column directed graph layout for SVG rendering
  const directedGraphLayout = useMemo(() => {
    const columnX: Record<SupplyChainStage, number> = {
      0: 14,
      1: 250,
      2: 486,
      3: 722,
    };
    const nodeWidth = 182;
    const canvasTop = 44;
    const canvasHeight = 296;

    const byStage: Record<SupplyChainStage, number[]> = { 0: [], 1: [], 2: [], 3: [] };
    model.nodes.forEach((node, idx) => {
      byStage[node.stage].push(idx);
    });

    const nodeBoxes = new Map<
      number,
      {
        x: number;
        y: number;
        width: number;
        height: number;
        cx: number;
        cy: number;
        totalVolume: number;
      }
    >();

    const stages: SupplyChainStage[] = [0, 1, 2, 3];
    stages.forEach((stage) => {
      const indices = byStage[stage];
      if (indices.length === 0) return;
      const nodeHeight = indices.length >= 4 ? 54 : indices.length === 3 ? 66 : 74;
      const gap = indices.length > 1 ? Math.min(24, Math.floor((canvasHeight - indices.length * nodeHeight) / (indices.length - 1))) : 0;
      const stackHeight = indices.length * nodeHeight + Math.max(0, indices.length - 1) * gap;
      const startY = canvasTop + Math.max(0, Math.round((canvasHeight - stackHeight) / 2));

      indices.forEach((nodeIdx, pos) => {
        const y = startY + pos * (nodeHeight + gap);
        const x = columnX[stage];
        const inbound = model.links
          .filter((l) => l.target === nodeIdx)
          .reduce((sum, l) => sum + l.value, 0);
        const outbound = model.links
          .filter((l) => l.source === nodeIdx)
          .reduce((sum, l) => sum + l.value, 0);
        const totalVolume = Math.max(inbound, outbound);

        nodeBoxes.set(nodeIdx, {
          x,
          y,
          width: nodeWidth,
          height: nodeHeight,
          cx: x + nodeWidth / 2,
          cy: y + nodeHeight / 2,
          totalVolume,
        });
      });
    });

    const maxLinkValue = Math.max(1, ...model.links.map((l) => l.value));

    return {
      columnX,
      nodeWidth,
      nodeBoxes,
      maxLinkValue,
    };
  }, [model]);

  const renderCustomNode = (nodeProps: NodeProps) => {
    const { x, y, width, height, index, payload } = nodeProps;
    const nodeData =
      model.nodes[index] ?? (payload as unknown as SupplyChainNodeData | undefined);
    const stage: SupplyChainStage = nodeData?.stage ?? 1;
    const fill = STAGE_COLORS[stage];
    const isSelected = activeNodeIndex === index;
    const isDimmed =
      activeNodeIndex !== null &&
      !isSelected &&
      !model.links.some(
        (l) =>
          (l.source === activeNodeIndex && l.target === index) ||
          (l.target === activeNodeIndex && l.source === index)
      );

    const anchorLeft = stage >= 2;
    const labelX = anchorLeft ? x - 8 : x + width + 8;
    const labelY = y + Math.max(height / 2, 10);
    const textAnchor = anchorLeft ? 'end' : 'start';
    const nodeValue = typeof payload?.value === 'number' ? payload.value : 0;

    return (
      <g
        key={`sankey-node-${index}`}
        data-testid={`sankey-node-${index}`}
        data-node-name={nodeData?.shortName ?? String(payload?.name ?? '')}
        className="cursor-pointer"
        onClick={() => {
          setActiveLinkIndex(null);
          setActiveNodeIndex((prev) => (prev === index ? null : index));
        }}
      >
        <rect
          x={x}
          y={y}
          width={width}
          height={Math.max(height, 6)}
          rx={4}
          fill={fill}
          fillOpacity={isDimmed ? 0.35 : 0.94}
          stroke={isSelected ? '#0F172A' : '#FFFFFF'}
          strokeWidth={isSelected ? 2 : 1.2}
        />
        <text
          x={labelX}
          y={labelY - 2}
          textAnchor={textAnchor}
          dominantBaseline="central"
          fill={isDimmed ? '#94A3B8' : '#0F172A'}
          stroke="#FFFFFF"
          strokeWidth={3.5}
          paintOrder="stroke"
          fontSize={11}
          fontWeight={600}
          fontFamily="Plus Jakarta Sans, DM Sans, sans-serif"
        >
          {nodeData?.shortName ?? payload?.name}
        </text>
        {height >= 24 && (
          <text
            x={labelX}
            y={labelY + 11}
            textAnchor={textAnchor}
            dominantBaseline="central"
            fill={isDimmed ? '#CBD5E1' : '#64748B'}
            stroke="#FFFFFF"
            strokeWidth={3}
            paintOrder="stroke"
            fontSize={10}
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatSupplyChainFlowValue(nodeValue, model.lens)}
          </text>
        )}
      </g>
    );
  };

  const renderCustomLink = (
    linkProps: LinkProps
  ): ReactElement<SVGProps<SVGPathElement>> => {
    const {
      sourceX,
      targetX,
      sourceY,
      targetY,
      sourceControlX,
      targetControlX,
      linkWidth,
      index,
    } = linkProps;

    const linkItem = model.links[index];
    const sourceStage: SupplyChainStage =
      linkItem !== undefined ? model.nodes[linkItem.source]?.stage ?? 0 : 0;
    const strokeColor = STAGE_COLORS[sourceStage];

    const isConnectedToSelectedNode =
      activeNodeIndex !== null &&
      linkItem !== undefined &&
      (linkItem.source === activeNodeIndex || linkItem.target === activeNodeIndex);
    const isSelectedLink = activeLinkIndex === index;

    let strokeOpacity = 0.32;
    if (activeNodeIndex !== null) {
      strokeOpacity = isConnectedToSelectedNode ? 0.72 : 0.08;
    } else if (activeLinkIndex !== null) {
      strokeOpacity = isSelectedLink ? 0.76 : 0.1;
    }

    const d = `M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`;

    return (
      <path
        key={`sankey-link-${index}`}
        data-testid={`sankey-link-${index}`}
        d={d}
        fill="none"
        stroke={strokeColor}
        strokeWidth={Math.max(linkWidth, 2)}
        strokeOpacity={strokeOpacity}
        className="cursor-pointer transition-opacity duration-150"
        onClick={() => {
          setActiveNodeIndex(null);
          setActiveLinkIndex((prev) => (prev === index ? null : index));
        }}
      />
    );
  };

  return (
    <section
      data-testid="supply-chain-sankey"
      aria-labelledby="supply-chain-sankey-heading"
      className="m3-glass-card p-6 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div>
          <h2
            id="supply-chain-sankey-heading"
            className="font-display text-base font-semibold text-slate-950"
          >
            Global Supply Chain Flow
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Movement of goods and services across {baseModel.subsidiaryNodeCount} subsidiaries and{' '}
            {baseModel.regionalTradePartners.length} regional trade partners ·{' '}
            <span className="font-mono tabular-nums">{model.unitLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Diagram Mode Switcher: Sankey vs Directed Graph */}
          <div
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
            role="group"
            aria-label="Supply chain visualization mode"
          >
            <button
              type="button"
              data-testid="supply-chain-view-sankey"
              aria-pressed={diagramMode === 'sankey'}
              onClick={() => setDiagramMode('sankey')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                diagramMode === 'sankey'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Workflow className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sankey Diagram</span>
            </button>
            <button
              type="button"
              data-testid="supply-chain-view-directed"
              aria-pressed={diagramMode === 'directed'}
              onClick={() => setDiagramMode('directed')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                diagramMode === 'directed'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Directed Graph</span>
            </button>
          </div>

          {/* Value vs Material Lens Switcher */}
          <div
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
            role="group"
            aria-label="Supply chain flow lens"
          >
            <button
              type="button"
              data-testid="sankey-lens-value"
              aria-pressed={lens === 'value'}
              onClick={() => setLens('value')}
              className={`px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                lens === 'value'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Value Flow ($B)
            </button>
            <button
              type="button"
              data-testid="sankey-lens-material"
              aria-pressed={lens === 'material'}
              onClick={() => setLens('material')}
              className={`px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                lens === 'material'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Material &amp; Volume
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200/70">
        <div>
          <dt className="text-xs text-slate-500">Net End-Market Throughput</dt>
          <dd
            data-testid="sankey-throughput"
            className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
          >
            {baseModel.formattedThroughput}
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {lens === 'value' ? 'Annualized Stage 4 delivery' : baseModel.unitLabel}
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Mapped Subsidiary Nodes</dt>
          <dd
            data-testid="sankey-subsidiary-count"
            className="mt-1 font-mono text-xl font-semibold text-[#304FD6] tabular-nums"
          >
            {baseModel.subsidiaryNodeCount}{' '}
            <span className="text-sm font-normal text-slate-500">units</span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {baseModel.interSubsidiaryLinksCount} cross-subsidiary handoffs
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Goods vs. Services Split</dt>
          <dd
            data-testid="sankey-inter-sub-count"
            className="mt-1 font-mono text-xl font-semibold text-[#0F766E] tabular-nums"
          >
            {baseModel.goodsCorridorCount}G / {baseModel.servicesCorridorCount}S
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Goods &amp; physical vs. Services &amp; IP
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Active Supply Corridors</dt>
          <dd
            data-testid="sankey-corridor-count"
            className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
          >
            {model.corridorCount}{' '}
            <span className="text-sm font-normal text-slate-500">corridors</span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {mediumFilter === 'all'
              ? '4-stage directional DAG'
              : `Filtered to ${mediumFilter} corridors`}
          </div>
        </div>
      </dl>

      {/* Stage Legend & Goods/Services Filter Row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-slate-600">
          {STAGE_META.map((item) => (
            <span key={item.stage} className="inline-flex items-center gap-1.5">
              <span
                className={`w-2.5 h-2.5 rounded-xs inline-block ${STAGE_SWATCH_CLASSES[item.stage]}`}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] text-slate-400">
                {item.indexLabel}
              </span>
              <span className="font-medium text-slate-800">{item.label}</span>
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100/90 border border-slate-200/70 text-[11px]"
            role="group"
            aria-label="Filter supply corridors by goods or services"
          >
            <button
              type="button"
              data-testid="sankey-medium-all"
              aria-pressed={mediumFilter === 'all'}
              onClick={() => setMediumFilter('all')}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mediumFilter === 'all'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              All ({baseModel.corridorCount})
            </button>
            <button
              type="button"
              data-testid="sankey-medium-goods"
              aria-pressed={mediumFilter === 'goods'}
              onClick={() => setMediumFilter('goods')}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mediumFilter === 'goods'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Goods ({baseModel.goodsCorridorCount})
            </button>
            <button
              type="button"
              data-testid="sankey-medium-services"
              aria-pressed={mediumFilter === 'services'}
              onClick={() => setMediumFilter('services')}
              className={`px-2.5 py-1 rounded-md font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                mediumFilter === 'services'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Services ({baseModel.servicesCorridorCount})
            </button>
          </div>

          {(activeNodeIndex !== null || activeLinkIndex !== null) && (
            <button
              type="button"
              onClick={() => {
                setActiveNodeIndex(null);
                setActiveLinkIndex(null);
              }}
              className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Clear selection
            </button>
          )}
        </div>
      </div>

      {/* Main Visualization Viewport: Sankey Diagram OR Directed Graph */}
      {model.links.length === 0 ? (
        <div
          data-testid="supply-chain-empty-state"
          className="mt-4 py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/60"
        >
          <p className="text-sm font-medium text-slate-800">
            No {mediumFilter} corridors recorded for {corporation.shortName}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            This corporation’s mapped supply flows are concentrated in{' '}
            {mediumFilter === 'goods' ? 'services & digital IP' : 'physical goods & infrastructure'}.
          </p>
          <button
            type="button"
            onClick={() => setMediumFilter('all')}
            className="mt-3 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Show all corridors
          </button>
        </div>
      ) : diagramMode === 'sankey' ? (
        <div
          className="mt-2 w-full h-[350px]"
          data-testid="chart-supply-chain-sankey"
        >
          <ResponsiveContainer width="100%" height="100%">
            <Sankey
              data={{
                nodes: model.nodes,
                links: model.links,
              }}
              sort={false}
              nodeWidth={14}
              nodePadding={26}
              iterations={32}
              margin={{ top: 18, right: 20, bottom: 18, left: 16 }}
              node={renderCustomNode}
              link={renderCustomLink}
            >
              <Tooltip content={<SupplyChainTooltip model={model} />} />
            </Sankey>
          </ResponsiveContainer>
        </div>
      ) : (
        <div
          className="mt-3 w-full overflow-x-auto"
          data-testid="chart-supply-chain-directed"
        >
          <div className="min-w-[760px]">
            <svg
              viewBox="0 0 920 356"
              role="img"
              aria-label={`Directed supply chain flow graph for ${corporation.name}`}
              className="w-full h-[356px] select-none"
            >
              <defs>
                <marker
                  id="sc-arrow-goods"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  markerUnits="userSpaceOnUse"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#304FD6" />
                </marker>
                <marker
                  id="sc-arrow-services"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="8"
                  markerHeight="8"
                  markerUnits="userSpaceOnUse"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0F766E" />
                </marker>
              </defs>

              {/* Column Headers */}
              {STAGE_META.map((item) => {
                const colX = directedGraphLayout.columnX[item.stage];
                return (
                  <g key={`dg-col-${item.stage}`}>
                    <text
                      x={colX + 4}
                      y={22}
                      fill="#475569"
                      fontSize={11}
                      fontWeight={600}
                      fontFamily="Plus Jakarta Sans, DM Sans, sans-serif"
                    >
                      {item.indexLabel}. {item.label}
                    </text>
                    <line
                      x1={colX}
                      y1={30}
                      x2={colX + directedGraphLayout.nodeWidth}
                      y2={30}
                      stroke={STAGE_COLORS[item.stage]}
                      strokeOpacity={0.35}
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })}

              {/* Directed Edges */}
              {model.links.map((link, idx) => {
                const srcBox = directedGraphLayout.nodeBoxes.get(link.source);
                const tgtBox = directedGraphLayout.nodeBoxes.get(link.target);
                if (!srcBox || !tgtBox) return null;

                const startX = srcBox.x + srcBox.width;
                const startY = srcBox.cy;
                const endX = tgtBox.x - 5;
                const endY = tgtBox.cy;
                const dx = Math.max(40, (endX - startX) * 0.48);
                const pathD = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

                const isConnectedToSelectedNode =
                  activeNodeIndex !== null &&
                  (link.source === activeNodeIndex || link.target === activeNodeIndex);
                const isSelectedLink = activeLinkIndex === idx;

                let strokeOpacity = 0.52;
                if (activeNodeIndex !== null) {
                  strokeOpacity = isConnectedToSelectedNode ? 0.92 : 0.1;
                } else if (activeLinkIndex !== null) {
                  strokeOpacity = isSelectedLink ? 0.95 : 0.12;
                }

                const strokeWidth =
                  1.6 + (link.value / directedGraphLayout.maxLinkValue) * 3.8;
                const isGoods = link.flowMedium === 'goods';

                return (
                  <g
                    key={`dg-link-${idx}`}
                    data-testid={`directed-link-${idx}`}
                    className="cursor-pointer"
                    opacity={strokeOpacity}
                    onClick={() => {
                      setActiveNodeIndex(null);
                      setActiveLinkIndex((prev) => (prev === idx ? null : idx));
                    }}
                  >
                    <title>
                      {`${model.nodes[link.source]?.shortName} → ${model.nodes[link.target]?.shortName} (${formatSupplyChainFlowValue(link.value, model.lens)} · ${isGoods ? 'Goods' : 'Services'}) - ${link.flowCategory}`}
                    </title>
                    {/* Wider transparent hit target */}
                    <path d={pathD} fill="none" stroke="transparent" strokeWidth={12} />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isGoods ? '#304FD6' : '#0F766E'}
                      strokeWidth={isSelectedLink ? strokeWidth + 1 : strokeWidth}
                      strokeDasharray={isGoods ? undefined : '5 4'}
                      markerEnd={
                        isGoods ? 'url(#sc-arrow-goods)' : 'url(#sc-arrow-services)'
                      }
                    />
                  </g>
                );
              })}

              {/* Directed Nodes */}
              {model.nodes.map((node, idx) => {
                const box = directedGraphLayout.nodeBoxes.get(idx);
                if (!box) return null;

                const isSelected = activeNodeIndex === idx;
                const isDimmed =
                  activeNodeIndex !== null &&
                  !isSelected &&
                  !model.links.some(
                    (l) =>
                      (l.source === activeNodeIndex && l.target === idx) ||
                      (l.target === activeNodeIndex && l.source === idx)
                  );
                const accent = STAGE_COLORS[node.stage];

                return (
                  <g
                    key={`dg-node-${idx}`}
                    data-testid={`directed-node-${idx}`}
                    data-node-name={node.shortName}
                    className="cursor-pointer"
                    opacity={isDimmed ? 0.35 : 1}
                    onClick={() => {
                      setActiveLinkIndex(null);
                      setActiveNodeIndex((prev) => (prev === idx ? null : idx));
                    }}
                  >
                    <rect
                      x={box.x}
                      y={box.y}
                      width={box.width}
                      height={box.height}
                      rx={10}
                      fill={isSelected ? '#EEF2FF' : '#FFFFFF'}
                      stroke={isSelected ? '#304FD6' : '#CBD5E1'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    {/* Top hairline stage color bar inside node */}
                    <rect
                      x={box.x + 12}
                      y={box.y + 8}
                      width={26}
                      height={3}
                      rx={1.5}
                      fill={accent}
                    />
                    <text
                      x={box.x + 12}
                      y={box.y + 25}
                      fill="#0F172A"
                      fontSize={11.5}
                      fontWeight={700}
                      fontFamily="Plus Jakarta Sans, DM Sans, sans-serif"
                    >
                      {truncateSvgLabel(node.shortName, 24)}
                    </text>
                    <text
                      x={box.x + 12}
                      y={box.y + 40}
                      fill="#64748B"
                      fontSize={10}
                      fontFamily="DM Sans, sans-serif"
                    >
                      {truncateSvgLabel(node.jurisdiction, 26)}
                    </text>
                    {box.height >= 60 && (
                      <text
                        x={box.x + 12}
                        y={box.y + 56}
                        fill="#304FD6"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {formatSupplyChainFlowValue(box.totalVolume, model.lens)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Directed Graph Line Style Legend */}
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <svg width="24" height="8" aria-hidden="true">
                    <line x1="0" y1="4" x2="22" y2="4" stroke="#304FD6" strokeWidth="2.2" />
                  </svg>
                  <span className="text-slate-700 font-medium">Solid arrow: Physical Goods &amp; Hardware</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <svg width="24" height="8" aria-hidden="true">
                    <line
                      x1="0"
                      y1="4"
                      x2="22"
                      y2="4"
                      stroke="#0F766E"
                      strokeWidth="2.2"
                      strokeDasharray="4 3"
                    />
                  </svg>
                  <span className="text-slate-700 font-medium">Dashed arrow: Services, Cloud &amp; IP</span>
                </span>
              </div>
              <span>Click any node or directional corridor to inspect</span>
            </div>
          </div>
        </div>
      )}

      {/* Selected Node / Link Context Banner (only shown on click) */}
      {(selectedNode || selectedLink) && (
        <div
          data-testid="sankey-selection-detail"
          className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-start justify-between gap-4 text-xs"
        >
          {selectedNode ? (
            <div className="space-y-1 min-w-0 flex-1">
              <div className="font-mono text-[11px] text-slate-500">
                {selectedNode.stageLabel} · {selectedNode.jurisdiction} ·{' '}
                {selectedNode.flowType}
              </div>
              <div className="font-display font-semibold text-slate-950">
                {selectedNode.name}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-slate-600">
                {focusedNodeCorridors.map((c, idx) => (
                  <span
                    key={`${c.sourceName}-${c.targetName}-${idx}`}
                    className="font-mono tabular-nums"
                  >
                    {c.sourceName} → {c.targetName} ({c.formattedValue} ·{' '}
                    {c.flowMedium === 'goods' ? 'Goods' : 'Services'})
                  </span>
                ))}
              </div>
            </div>
          ) : selectedLink ? (
            <div className="space-y-1 min-w-0 flex-1">
              <div className="font-mono text-[11px] text-slate-500">
                {selectedLink.flowCategory} ·{' '}
                {selectedLink.flowMedium === 'goods' ? 'Goods & Hardware' : 'Services & IP'} ·{' '}
                {formatSupplyChainFlowValue(selectedLink.value, model.lens)}
              </div>
              <div className="font-display font-semibold text-slate-950">
                {model.nodes[selectedLink.source]?.name} →{' '}
                {model.nodes[selectedLink.target]?.name}
              </div>
              <p className="text-slate-600">{selectedLink.description}</p>
            </div>
          ) : null}

          {selectedNode?.entityId && (
            <button
              type="button"
              onClick={() => onInspectEntityOnMap(selectedNode.entityId!)}
              className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 transition-colors cursor-pointer"
            >
              <span>Inspect subsidiary</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Key Regional Trade Partners Strip */}
      {baseModel.regionalTradePartners.length > 0 && (
        <div
          data-testid="supply-chain-regional-partners"
          className="mt-4 pt-4 border-t border-slate-200/70"
        >
          <div className="flex items-baseline justify-between gap-2 pb-2.5">
            <h3 className="font-display text-xs font-semibold text-slate-900">
              Key Regional Trade Partners
            </h3>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {baseModel.regionalTradePartners.filter((p) => p.direction === 'upstream').length}{' '}
              upstream supply ·{' '}
              {baseModel.regionalTradePartners.filter((p) => p.direction === 'downstream').length}{' '}
              export markets
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {baseModel.regionalTradePartners.map((partner) => (
              <div
                key={`${partner.direction}-${partner.name}`}
                className="py-2.5 px-3 rounded-lg bg-slate-50/80 border border-slate-200/70 flex flex-col justify-between gap-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span
                    className={`font-semibold ${
                      partner.direction === 'upstream' ? 'text-sky-700' : 'text-slate-700'
                    }`}
                  >
                    {partner.direction === 'upstream' ? 'Upstream Supply' : 'Export Market'}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {partner.formattedValue}
                  </span>
                </div>
                <div className="font-display font-semibold text-slate-950 truncate">
                  {partner.shortName}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {partner.jurisdiction} · {partner.flowType}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Value & Material Corridors Table */}
      <div className="mt-4 pt-4 border-t border-slate-200/70">
        <div className="flex items-baseline justify-between gap-2 pb-2">
          <h3 className="font-display text-xs font-semibold text-slate-900">
            Top Goods &amp; Services Corridors
          </h3>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            Showing top {model.topCorridors.length} of {model.corridorCount} flows
          </span>
        </div>

        <ul
          data-testid="sankey-corridor-list"
          className="grid grid-cols-1 md:grid-cols-2 gap-x-6 divide-y md:divide-y-0 border-t border-slate-200/70 text-xs"
        >
          {model.topCorridors.map((corridor) => (
            <li
              key={corridor.id}
              className="py-3 border-b border-slate-200/70 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 text-slate-950 font-semibold">
                  <span>
                    {corridor.sourceName} → {corridor.targetName}
                  </span>
                  <span className="font-mono text-[11px] font-normal text-slate-500">
                    · {corridor.flowCategory} ·{' '}
                    {corridor.flowMedium === 'goods' ? 'Goods' : 'Services'}
                  </span>
                </div>
                <p className="mt-0.5 text-slate-600 leading-snug">
                  {corridor.description}
                </p>
              </div>

              <div className="shrink-0 text-right space-y-1">
                <div className="font-mono font-semibold text-slate-950 tabular-nums">
                  {corridor.formattedValue}
                </div>
                {corridor.targetEntityId && (
                  <button
                    type="button"
                    onClick={() => onInspectEntityOnMap(corridor.targetEntityId!)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 transition-colors cursor-pointer"
                  >
                    <span>Inspect unit</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
