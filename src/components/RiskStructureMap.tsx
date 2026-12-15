import { ArrowUpRight, Flame } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Corporation, PositionedNode } from '../types/corporate';
import { EDGE_VISUALS, ENTITY_VISUALS } from '../utils/entityStyles';
import {
  computeJurisdictionHeatMap,
  summarizeGraphColorLens,
  type ColorTierKey,
  type GraphColorLens,
} from '../utils/graphColoring';
import { computeGraphBounds, computeGraphLayout } from '../utils/graphLayout';

interface RiskStructureMapProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1)}…`;
}

function computeCurvePath(source: PositionedNode, target: PositionedNode): string {
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
    return `M ${source.x} ${source.y} C ${source.x} ${source.y + dy * 0.48}, ${target.x} ${target.y - dy * 0.48}, ${target.x} ${target.y}`;
  }
  return `M ${source.x} ${source.y} C ${source.x + dx * 0.48} ${source.y}, ${target.x - dx * 0.48} ${target.y}, ${target.x} ${target.y}`;
}

export function RiskStructureMap({
  corporation,
  onInspectEntityOnMap,
}: RiskStructureMapProps) {
  const [lens, setLens] = useState<GraphColorLens>('jurisdictional-risk');
  const [heatOverlayEnabled, setHeatOverlayEnabled] = useState(false);
  const [spotlightTier, setSpotlightTier] = useState<ColorTierKey | null>(null);
  const [hoveredEntityId, setHoveredEntityId] = useState<string | null>(null);

  const positionedNodes = useMemo(
    () =>
      computeGraphLayout(
        corporation.entities,
        corporation.edges,
        corporation.rootEntityId,
        'constellation'
      ),
    [corporation.entities, corporation.edges, corporation.rootEntityId]
  );

  const bounds = useMemo(() => computeGraphBounds(positionedNodes, 56), [positionedNodes]);

  const nodeById = useMemo(
    () => new Map(positionedNodes.map((n) => [n.entity.id, n])),
    [positionedNodes]
  );

  const effectiveLens: GraphColorLens = heatOverlayEnabled ? 'jurisdictional-risk' : lens;

  const { nodeMap, tiers } = useMemo(
    () => summarizeGraphColorLens(corporation, effectiveLens),
    [corporation, effectiveLens]
  );

  const heatSummary = useMemo(
    () => computeJurisdictionHeatMap(corporation),
    [corporation]
  );

  const hoveredEntity = useMemo(
    () => corporation.entities.find((e) => e.id === hoveredEntityId) ?? null,
    [corporation.entities, hoveredEntityId]
  );

  const hoveredClassification = hoveredEntity ? nodeMap.get(hoveredEntity.id) ?? null : null;
  const hoveredHeat = hoveredEntity ? heatSummary.byEntityId.get(hoveredEntity.id) ?? null : null;

  const handleLensChange = (nextLens: GraphColorLens) => {
    setLens(nextLens);
    if (nextLens === 'ownership-concentration') {
      setHeatOverlayEnabled(false);
    }
    setSpotlightTier(null);
  };

  const handleToggleHeatOverlay = () => {
    setHeatOverlayEnabled((prev) => {
      const next = !prev;
      if (next) {
        setLens('jurisdictional-risk');
      }
      return next;
    });
    setSpotlightTier(null);
  };

  const toggleSpotlightTier = (tierKey: ColorTierKey) => {
    setSpotlightTier((prev) => (prev === tierKey ? null : tierKey));
  };

  return (
    <section
      data-testid="risk-structure-map-section"
      aria-labelledby="risk-structure-map-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header + Jurisdiction Heat Toggle + Lens Segmented Control */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="risk-structure-map-heading"
            className="font-display text-sm font-bold tracking-tight text-slate-950"
          >
            Corporate Structure Risk &amp; Ownership Overlay
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {heatOverlayEnabled
              ? 'Jurisdiction Heat intensity map active - radial thermal blooms and risk-coded nodes highlight jurisdictional hotspots.'
              : lens === 'jurisdictional-risk'
                ? 'Nodes colored by regulatory and cross-border jurisdictional risk tier. Click any node to open in the map.'
                : 'Nodes colored by parent equity control and ownership concentration tier. Click any node to open in the map.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Jurisdiction Heat Intensity Map Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={heatOverlayEnabled}
            data-testid="jurisdiction-heat-toggle"
            onClick={handleToggleHeatOverlay}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              heatOverlayEnabled
                ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white border-orange-500/80 shadow-[0_4px_14px_rgba(234,88,12,0.34),inset_0_1px_0_rgba(255,255,255,0.4)]'
                : 'bg-white/75 text-slate-700 border-slate-300/80 hover:bg-white hover:text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
            }`}
          >
            <Flame
              className={`w-3.5 h-3.5 ${heatOverlayEnabled ? 'text-amber-200' : 'text-orange-600'}`}
              aria-hidden="true"
            />
            <span>Jurisdiction Heat</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                heatOverlayEnabled ? 'bg-white/30' : 'bg-slate-200'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                  heatOverlayEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <div
            role="group"
            aria-label="Structure overlay coloring mode"
            className="m3-glass-pill-group inline-flex items-center gap-1 p-1 rounded-full shrink-0"
          >
            <button
              type="button"
              onClick={() => handleLensChange('jurisdictional-risk')}
              aria-pressed={effectiveLens === 'jurisdictional-risk'}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
                effectiveLens === 'jurisdictional-risk'
                  ? 'm3-glass-pill-active font-semibold'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Jurisdictional Risk
            </button>
            <button
              type="button"
              onClick={() => handleLensChange('ownership-concentration')}
              aria-pressed={effectiveLens === 'ownership-concentration'}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
                effectiveLens === 'ownership-concentration'
                  ? 'm3-glass-pill-active font-semibold'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Ownership Concentration
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Tier Legend + Proportional Bar OR Thermal Intensity Scale */}
      <div className="px-5 py-3 bg-slate-50/65 border-b border-slate-200/70 space-y-2.5">
        <div
          role="group"
          aria-label="Filter graph spotlight by tier"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            {tiers.map((tier) => {
              const isSpotlighted = spotlightTier === tier.tierKey;
              return (
                <button
                  key={tier.tierKey}
                  type="button"
                  onClick={() => toggleSpotlightTier(tier.tierKey)}
                  aria-pressed={isSpotlighted}
                  disabled={tier.count === 0}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full border transition-all whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                    isSpotlighted
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white/85 text-slate-700 border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: tier.accentHex,
                      border: isSpotlighted ? '1px solid rgba(255,255,255,0.6)' : undefined,
                    }}
                    aria-hidden="true"
                  />
                  <span>{tier.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isSpotlighted ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {tier.count} ({tier.sharePct}%)
                  </span>
                </button>
              );
            })}
          </div>

          {heatOverlayEnabled ? (
            <div
              data-testid="jurisdiction-heat-scale"
              className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600"
            >
              <span className="font-mono tabular-nums">
                Avg Heat: <strong className="text-slate-900">{heatSummary.averageHeat}</strong>
              </span>
              <span className="font-mono tabular-nums">
                Peak: <strong className="text-rose-700">{heatSummary.peakHeat}</strong>
              </span>
              <div className="inline-flex items-center gap-1.5">
                <span className="text-emerald-700 font-medium">Low</span>
                <span
                  aria-hidden="true"
                  className="w-24 h-2 rounded-full inline-block"
                  style={{
                    background:
                      'linear-gradient(90deg, #10B981 0%, #F59E0B 48%, #F97316 74%, #DC2626 100%)',
                  }}
                />
                <span className="text-red-700 font-medium">Critical</span>
              </div>
            </div>
          ) : (
            spotlightTier && (
              <button
                type="button"
                onClick={() => setSpotlightTier(null)}
                className="text-xs font-medium text-indigo-700 hover:underline whitespace-nowrap shrink-0"
              >
                Show all tiers
              </button>
            )
          )}
        </div>

        {/* Stacked Proportional Distribution Strip */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden flex"
        >
          {tiers
            .filter((t) => t.count > 0)
            .map((tier) => (
              <div
                key={`bar-${tier.tierKey}`}
                style={{
                  width: `${(tier.count / Math.max(1, corporation.entities.length)) * 100}%`,
                  backgroundColor: tier.accentHex,
                  opacity: spotlightTier && spotlightTier !== tier.tierKey ? 0.25 : 1,
                  transition: 'opacity 150ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            ))}
        </div>
      </div>

      {/* Colored SVG Structure Graph */}
      <div
        className="relative canvas-dot-grid h-[380px] sm:h-[430px] w-full transition-colors duration-300"
        style={
          heatOverlayEnabled
            ? {
                backgroundImage:
                  'radial-gradient(circle at 50% 48%, rgba(254, 242, 242, 0.55) 0%, rgba(255, 247, 237, 0.35) 50%, rgba(248, 250, 252, 0.4) 100%)',
              }
            : undefined
        }
      >
        <svg
          data-testid="risk-structure-svg"
          data-lens={effectiveLens}
          data-heat-overlay={heatOverlayEnabled ? 'true' : 'false'}
          role="img"
          aria-label={`Corporate structure graph ${
            heatOverlayEnabled
              ? 'with Jurisdiction Heat thermal intensity map overlay'
              : effectiveLens === 'jurisdictional-risk'
                ? 'colored by jurisdictional risk levels'
                : 'colored by ownership concentration'
          }`}
          viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
        >
          {/* Radial Thermal Bloom Gradients for Jurisdiction Heat Overlay */}
          {heatOverlayEnabled && (
            <defs>
              {positionedNodes.map((node) => {
                const heat = heatSummary.byEntityId.get(node.entity.id);
                if (!heat) return null;
                return (
                  <radialGradient
                    key={`heat-grad-${node.entity.id}`}
                    id={`heat-grad-${corporation.id}-${node.entity.id}`}
                    cx="50%"
                    cy="50%"
                    r="50%"
                  >
                    <stop offset="0%" stopColor={heat.haloCoreHex} stopOpacity={heat.haloOpacity} />
                    <stop
                      offset="52%"
                      stopColor={heat.haloMidHex}
                      stopOpacity={heat.haloOpacity * 0.42}
                    />
                    <stop offset="100%" stopColor={heat.haloMidHex} stopOpacity={0} />
                  </radialGradient>
                );
              })}
            </defs>
          )}

          {/* Thermal Heat Intensity Blooms Layer (Rendered beneath edges & nodes) */}
          {heatOverlayEnabled && (
            <g data-testid="jurisdiction-heat-blooms" aria-hidden="true">
              {positionedNodes.map((node) => {
                const heat = heatSummary.byEntityId.get(node.entity.id);
                const info = nodeMap.get(node.entity.id);
                if (!heat || !info) return null;
                const matchesSpotlight = !spotlightTier || info.tierKey === spotlightTier;

                return (
                  <ellipse
                    key={`heat-bloom-${node.entity.id}`}
                    cx={node.x}
                    cy={node.y}
                    rx={heat.haloRadius * 1.28}
                    ry={heat.haloRadius * 0.78}
                    fill={`url(#heat-grad-${corporation.id}-${node.entity.id})`}
                    style={{
                      opacity: matchesSpotlight ? 1 : 0.14,
                      transition: 'opacity 200ms ease',
                    }}
                  />
                );
              })}
            </g>
          )}

          {/* Edges */}
          <g aria-hidden="true">
            {corporation.edges.map((edge) => {
              const source = nodeById.get(edge.source);
              const target = nodeById.get(edge.target);
              if (!source || !target) return null;

              const sourceInfo = nodeMap.get(edge.source);
              const targetInfo = nodeMap.get(edge.target);
              const sourceHeat = heatSummary.byEntityId.get(edge.source);
              const targetHeat = heatSummary.byEntityId.get(edge.target);
              const edgeVisual = EDGE_VISUALS[edge.kind];

              const matchesSpotlight =
                !spotlightTier ||
                sourceInfo?.tierKey === spotlightTier ||
                targetInfo?.tierKey === spotlightTier;

              const isHoveredEdge =
                hoveredEntityId !== null &&
                (edge.source === hoveredEntityId || edge.target === hoveredEntityId);

              const maxEdgeHeat = Math.max(
                sourceHeat?.riskScore ?? 0,
                targetHeat?.riskScore ?? 0
              );

              const heatEdgeStroke =
                maxEdgeHeat >= 75
                  ? '#EF4444'
                  : maxEdgeHeat >= 40
                    ? '#F59E0B'
                    : '#10B981';

              const strokeColor = isHoveredEdge
                ? (targetInfo?.accentHex ?? '#1D4ED8')
                : heatOverlayEnabled
                  ? heatEdgeStroke
                  : spotlightTier && matchesSpotlight
                    ? (sourceInfo?.tierKey === spotlightTier
                        ? sourceInfo.strokeHex
                        : targetInfo?.strokeHex ?? '#94A3B8')
                    : '#CBD5E1';

              return (
                <path
                  key={`ov-${edge.id}`}
                  d={computeCurvePath(source, target)}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={
                    isHoveredEdge
                      ? 2.4
                      : heatOverlayEnabled && maxEdgeHeat >= 75
                        ? 2.1
                        : 1.35
                  }
                  strokeDasharray={edgeVisual.dashed ? '5 4' : undefined}
                  style={{
                    opacity: !matchesSpotlight
                      ? 0.16
                      : isHoveredEdge
                        ? 1
                        : heatOverlayEnabled
                          ? 0.72
                          : 0.85,
                    transition: 'opacity 150ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              );
            })}
          </g>

          {/* Colored Nodes */}
          <g>
            {positionedNodes.map((node) => {
              const { entity, x, y, width, height } = node;
              const info = nodeMap.get(entity.id);
              const heat = heatSummary.byEntityId.get(entity.id);
              if (!info) return null;

              const isHovered = hoveredEntityId === entity.id;
              const matchesSpotlight = !spotlightTier || info.tierKey === spotlightTier;
              const left = x - width / 2;
              const top = y - height / 2;
              const isParent = entity.type === 'parent';

              const activeFill =
                heatOverlayEnabled && heat ? heat.cardFillHex : info.fillHex;
              const activeStroke =
                heatOverlayEnabled && heat ? heat.cardStrokeHex : info.strokeHex;

              return (
                <g
                  key={`ov-node-${entity.id}`}
                  role="button"
                  tabIndex={0}
                  data-tier={info.tierKey}
                  data-heat-score={heat?.riskScore}
                  aria-label={`${entity.name} - ${info.tierLabel} (${info.detailValue}${
                    heatOverlayEnabled && heat ? `, Risk Heat ${heat.riskScore}/100` : ''
                  })`}
                  className="outline-none"
                  transform={`translate(${left}, ${top})`}
                  style={{
                    opacity: matchesSpotlight ? 1 : 0.24,
                    cursor: 'pointer',
                    transition: 'opacity 150ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  onClick={() => onInspectEntityOnMap(entity.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onInspectEntityOnMap(entity.id);
                    }
                  }}
                  onMouseEnter={() => setHoveredEntityId(entity.id)}
                  onMouseLeave={() => setHoveredEntityId(null)}
                >
                  <rect
                    x={0}
                    y={2}
                    width={width}
                    height={height}
                    rx={12}
                    fill={
                      heatOverlayEnabled && heat
                        ? `${heat.haloCoreHex}26`
                        : 'rgba(15, 23, 42, 0.06)'
                    }
                  />
                  <rect
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                    rx={12}
                    fill={activeFill}
                    stroke={activeStroke}
                    strokeWidth={
                      isHovered
                        ? 2.6
                        : heatOverlayEnabled
                          ? isParent
                            ? 2.4
                            : 1.85
                          : isParent
                            ? 2.1
                            : 1.4
                    }
                    strokeDasharray={entity.type === 'partner' ? '5 3' : undefined}
                  />

                  {/* Top Row: Entity Type + Explicit Risk / Heat Score Badge */}
                  <text
                    x={12}
                    y={isParent ? 21 : 19}
                    fontSize="9"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="700"
                    fill={info.accentHex}
                  >
                    {heatOverlayEnabled && heat ? heat.heatLabel.toUpperCase() : info.shortTag}
                  </text>

                  {heatOverlayEnabled && heat ? (
                    <g transform={`translate(${width - 38}, ${isParent ? 10 : 8})`}>
                      <rect
                        width={28}
                        height={15}
                        rx={7.5}
                        fill={heat.badgeBgHex}
                      />
                      <text
                        x={14}
                        y={10.5}
                        textAnchor="middle"
                        fontSize="9"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight="700"
                        fill={heat.badgeTextHex}
                      >
                        {heat.riskScore}
                      </text>
                    </g>
                  ) : (
                    <text
                      x={width - 12}
                      y={isParent ? 21 : 19}
                      textAnchor="end"
                      fontSize="9"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="500"
                      fill="#64748B"
                    >
                      {ENTITY_VISUALS[entity.type].shortLabel.toUpperCase()}
                    </text>
                  )}

                  {/* Entity Name */}
                  <text
                    x={12}
                    y={isParent ? 44 : 38}
                    fontSize={isParent ? '13.5' : '12'}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontWeight="700"
                    fill="#0F172A"
                  >
                    {truncateText(entity.name, isParent ? 23 : 22)}
                  </text>

                  {/* Contextual Subtitle (Jurisdiction or Stake) */}
                  <text
                    x={12}
                    y={isParent ? 64 : 53}
                    fontSize="10"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fill={info.textHex}
                  >
                    {truncateText(info.detailValue, 26)}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Bottom Contextual Readout Bar */}
      <div className="px-5 py-3 border-t border-slate-200/70 bg-white/60 flex flex-wrap items-center justify-between gap-2 text-xs min-h-[44px]">
        {hoveredEntity && hoveredClassification ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700 min-w-0">
              <span className="font-semibold text-slate-950">{hoveredEntity.name}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span
                className="font-medium"
                style={{ color: hoveredClassification.accentHex }}
              >
                {hoveredClassification.tierLabel}
                {heatOverlayEnabled && hoveredHeat
                  ? ` (Heat ${hoveredHeat.riskScore}/100)`
                  : ''}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-600">{hoveredClassification.rationale}</span>
            </div>
            <span className="inline-flex items-center gap-1 font-medium text-indigo-700 whitespace-nowrap shrink-0">
              <span>Click to inspect</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </>
        ) : (
          <div className="text-slate-500">
            {heatOverlayEnabled
              ? `Jurisdiction Heat active across ${corporation.entities.length} nodes (${heatSummary.hotNodeCount} elevated hotspots; peak ${heatSummary.peakHeat}/100 at ${heatSummary.peakEntityName}). Hover any node for risk breakdown.`
              : `Hover any node to view its ${
                  effectiveLens === 'jurisdictional-risk'
                    ? 'regulatory risk rationale'
                    : 'ownership concentration classification'
                }, toggle Jurisdiction Heat for thermal intensity blooms, or click a node to inspect it on the full structure map.`}
          </div>
        )}
      </div>
    </section>
  );
}
