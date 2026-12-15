import { ArrowUpRight, Workflow } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  buildEntityStakeholderSankey,
  formatCapitalUsdB,
  type EntitySankeyLink,
  type SankeyMetricMode,
} from '../utils/entityStakeholderSankey';

interface EntityStakeholderSankeyProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
}

const FLOW_CATEGORY_LABEL: Record<EntitySankeyLink['flowCategory'], string> = {
  ownership: 'Equity Ownership',
  voting: 'Voting Control',
  'joint-venture': 'Joint Venture',
  governance: 'Governance / Exec',
  residual: 'Public Float / Other',
};

export function EntityStakeholderSankey({
  corporation,
  selectedEntity,
  onSelectEntity,
}: EntityStakeholderSankeyProps) {
  const [metricMode, setMetricMode] = useState<SankeyMetricMode>('ownership');
  const [focusedLinkId, setFocusedLinkId] = useState<string | null>(null);

  const model = useMemo(
    () => buildEntityStakeholderSankey(corporation, selectedEntity, metricMode),
    [corporation, selectedEntity, metricMode]
  );

  useEffect(() => {
    setFocusedLinkId(null);
  }, [corporation.id, selectedEntity.id]);

  const activeLink: EntitySankeyLink | null =
    model.links.find((l) => l.id === focusedLinkId) ??
    model.links.find((l) => !l.id.includes('residual')) ??
    model.links[0] ??
    null;

  if (model.links.length === 0) {
    return (
      <section
        data-testid="entity-stakeholder-sankey"
        aria-label="Stakeholder capital and ownership Sankey flow"
        className="pt-4 border-t border-slate-200 space-y-2"
      >
        <h3 className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
          <Workflow className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
          <span>Capital &amp; Ownership Flow</span>
        </h3>
        <p className="text-xs text-slate-500">
          No direct capital or ownership links recorded for {selectedEntity.name}.
        </p>
      </section>
    );
  }

  const incomingNodes = model.nodes.filter((n) => n.column === 'incoming');
  const outgoingNodes = model.nodes.filter((n) => n.column === 'outgoing');
  const centerNode = model.nodes.find((n) => n.column === 'center');

  return (
    <section
      data-testid="entity-stakeholder-sankey"
      aria-label="Stakeholder capital and ownership Sankey flow"
      className="pt-4 border-t border-slate-200 space-y-2.5"
    >
      {/* Header + Mode Switcher */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
            <Workflow className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
            <span>Capital &amp; Ownership Sankey</span>
          </h3>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
            {model.capitalBaseLabel} · {model.links.length} flows
          </div>
        </div>

        <div
          role="group"
          aria-label="Sankey flow metric lens"
          className="inline-flex items-center p-0.5 rounded-full bg-slate-100/90 border border-slate-200/80 text-[10px] shrink-0"
        >
          <button
            type="button"
            data-testid="sankey-mode-ownership"
            aria-pressed={metricMode === 'ownership'}
            onClick={() => setMetricMode('ownership')}
            className={`px-2 py-0.5 rounded-full font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metricMode === 'ownership'
                ? 'bg-white text-indigo-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Stake %
          </button>
          <button
            type="button"
            data-testid="sankey-mode-capital"
            aria-pressed={metricMode === 'capital'}
            onClick={() => setMetricMode('capital')}
            className={`px-2 py-0.5 rounded-full font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metricMode === 'capital'
                ? 'bg-white text-indigo-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Capital $
          </button>
        </div>
      </div>

      {/* Column Role Headings */}
      <div className="flex items-center justify-between text-[10px] font-medium text-slate-400 px-0.5">
        <span>
          {incomingNodes.length > 0 ? 'Stakeholders & Owners' : selectedEntity.name}
        </span>
        {model.layoutColumns === 3 && <span className="text-slate-500">Selected</span>}
        <span>
          {outgoingNodes.length > 0 ? 'Controlled & Linked' : selectedEntity.name}
        </span>
      </div>

      {/* Interactive SVG Sankey Diagram */}
      <div className="rounded-xl bg-white/75 border border-slate-200/80 px-2 py-1.5">
        <svg
          data-testid="entity-sankey-svg"
          viewBox={`0 0 ${model.viewBoxWidth} ${model.viewBoxHeight}`}
          role="img"
          aria-label={`Sankey diagram of ${
            metricMode === 'ownership' ? 'ownership percentage' : 'capital'
          } flows for ${selectedEntity.name}`}
          className="w-full h-auto block select-none overflow-visible"
        >
          {/* Center Anchor Title */}
          {centerNode && (
            <text
              x={
                model.layoutColumns === 3
                  ? centerNode.x + centerNode.width / 2
                  : centerNode.x === 2
                    ? centerNode.x
                    : centerNode.x + centerNode.width
              }
              y={13}
              textAnchor={
                model.layoutColumns === 3
                  ? 'middle'
                  : centerNode.x === 2
                    ? 'start'
                    : 'end'
              }
              className="fill-slate-900 text-[9.5px] font-semibold"
            >
              {centerNode.shortName}
            </text>
          )}

          {/* Curved Sankey Ribbons */}
          <g>
            {model.links.map((link) => {
              const isFocused = activeLink?.id === link.id;
              return (
                <path
                  key={link.id}
                  data-testid={`entity-sankey-link-${link.id}`}
                  d={link.pathD}
                  fill={link.colorHex}
                  fillOpacity={isFocused ? 0.5 : 0.22}
                  stroke={link.colorHex}
                  strokeOpacity={isFocused ? 0.85 : 0.32}
                  strokeWidth={isFocused ? 1 : 0.5}
                  className="transition-opacity duration-150 cursor-pointer"
                  onMouseEnter={() => setFocusedLinkId(link.id)}
                  onClick={() => setFocusedLinkId(link.id)}
                >
                  <title>
                    {link.direction === 'incoming'
                      ? `${link.peerName} → ${selectedEntity.name}`
                      : `${selectedEntity.name} → ${link.peerName}`}
                    {` · ${
                      link.ownershipPct !== null ? `${link.ownershipPct}%` : link.label
                    } · ${formatCapitalUsdB(link.capitalUsdB)}`}
                  </title>
                </path>
              );
            })}
          </g>

          {/* Nodes & Crisp Haloed Labels */}
          <g>
            {model.nodes.map((node) => {
              const relatedLink =
                node.column === 'center'
                  ? null
                  : model.links.find((l) =>
                      node.column === 'incoming'
                        ? l.sourceId === node.id
                        : l.targetId === node.id
                    );
              const isFocused = Boolean(relatedLink && activeLink?.id === relatedLink.id);
              const isClickablePeer = Boolean(node.entityId && !node.isSynthetic && node.column !== 'center');
              const labelY = node.y + node.height / 2;

              const valueTag =
                relatedLink &&
                (metricMode === 'capital'
                  ? formatCapitalUsdB(relatedLink.capitalUsdB)
                  : relatedLink.ownershipPct !== null
                    ? `${relatedLink.ownershipPct}%`
                    : 'Gov');

              return (
                <g
                  key={node.id}
                  data-testid={`entity-sankey-node-${node.id}`}
                  className={isClickablePeer ? 'cursor-pointer' : undefined}
                  onMouseEnter={() => {
                    if (relatedLink) setFocusedLinkId(relatedLink.id);
                  }}
                  onClick={() => {
                    if (relatedLink) setFocusedLinkId(relatedLink.id);
                    if (isClickablePeer && node.entityId) {
                      onSelectEntity(node.entityId);
                    }
                  }}
                >
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.width}
                    height={node.height}
                    rx={2.5}
                    fill={node.colorHex}
                    fillOpacity={isFocused || node.column === 'center' ? 1 : 0.82}
                    stroke="#FFFFFF"
                    strokeWidth={0.9}
                  />

                  {node.column === 'incoming' && (
                    <text
                      x={node.x + node.width + 5}
                      y={labelY}
                      dominantBaseline="central"
                      textAnchor="start"
                      paintOrder="stroke"
                      stroke="rgba(255,255,255,0.92)"
                      strokeWidth={3}
                      strokeLinejoin="round"
                      className={`text-[9px] ${
                        isFocused
                          ? 'fill-slate-950 font-semibold'
                          : 'fill-slate-700 font-medium'
                      }`}
                    >
                      {node.shortName}
                      {valueTag ? ` · ${valueTag}` : ''}
                    </text>
                  )}

                  {node.column === 'outgoing' && (
                    <text
                      x={node.x - 5}
                      y={labelY}
                      dominantBaseline="central"
                      textAnchor="end"
                      paintOrder="stroke"
                      stroke="rgba(255,255,255,0.92)"
                      strokeWidth={3}
                      strokeLinejoin="round"
                      className={`text-[9px] ${
                        isFocused
                          ? 'fill-slate-950 font-semibold'
                          : 'fill-slate-700 font-medium'
                      }`}
                    >
                      {valueTag ? `${valueTag} · ` : ''}
                      {node.shortName}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Focused Stakeholder Flow Readout */}
      {activeLink && (
        <div
          data-testid="entity-sankey-detail"
          className="rounded-xl bg-slate-50/85 border border-slate-200/80 px-3 py-2 text-xs space-y-1"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold text-slate-900 truncate">
              {activeLink.direction === 'incoming'
                ? `${activeLink.peerName} → ${selectedEntity.name}`
                : `${selectedEntity.name} → ${activeLink.peerName}`}
            </span>
            <span className="font-mono text-[11px] font-semibold text-indigo-800 tabular-nums shrink-0">
              {metricMode === 'capital'
                ? formatCapitalUsdB(activeLink.capitalUsdB)
                : activeLink.ownershipPct !== null
                  ? `${activeLink.ownershipPct}%`
                  : 'Oversight'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="truncate">
              {FLOW_CATEGORY_LABEL[activeLink.flowCategory]} · {activeLink.label}
              {metricMode === 'ownership'
                ? ` · ${formatCapitalUsdB(activeLink.capitalUsdB)}`
                : activeLink.ownershipPct !== null && !activeLink.label.includes('%')
                  ? ` · ${activeLink.ownershipPct}% stake`
                  : ''}
            </span>

            {activeLink.peerEntityId && (
              <button
                type="button"
                data-testid="entity-sankey-inspect-peer"
                onClick={() => onSelectEntity(activeLink.peerEntityId!)}
                className="inline-flex items-center gap-0.5 font-medium text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Inspect</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
