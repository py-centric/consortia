import { arc as d3Arc } from 'd3-shape';
import { ribbon as d3Ribbon, type Chord, type ChordGroup } from 'd3-chord';
import { ArrowUpRight, Network } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  buildEntityConnectivityModel,
  type ConnectivityChordLink,
  type ConnectivityFilterMode,
} from '../utils/entityConnectivity';

interface EntityConnectivityChordProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  onSelectCorporation?: (corporationId: string) => void;
}

const INNER_RADIUS = 132;
const OUTER_RADIUS = 148;

function getRibbonStrokeAndFill(
  dominantKind: ConnectivityChordLink['dominantKind']
): { fill: string; stroke: string } {
  switch (dominantKind) {
    case 'joint-venture':
      return { fill: '#4F46E5', stroke: '#4338CA' };
    case 'board-interlock':
      return { fill: '#0D9488', stroke: '#0F766E' };
    case 'hybrid':
      return { fill: '#7C3AED', stroke: '#6D28D9' };
  }
}

export function EntityConnectivityChord({
  corporation,
  allCorporations,
  onSelectCorporation,
}: EntityConnectivityChordProps) {
  const [filterMode, setFilterMode] = useState<ConnectivityFilterMode>('all');
  const [selectedNodeIndex, setSelectedNodeIndex] = useState<number | null>(null);
  const [selectedLinkKey, setSelectedLinkKey] = useState<string | null>(null);

  const model = useMemo(
    () => buildEntityConnectivityModel(corporation, allCorporations, filterMode),
    [corporation, allCorporations, filterMode]
  );

  useEffect(() => {
    setSelectedNodeIndex(null);
    setSelectedLinkKey(null);
  }, [corporation.id, filterMode]);

  const arcGenerator = useMemo(
    () => d3Arc<ChordGroup>().innerRadius(INNER_RADIUS).outerRadius(OUTER_RADIUS).cornerRadius(3),
    []
  );

  const ribbonGenerator = useMemo(
    () => d3Ribbon<Chord, Chord['source']>().radius(INNER_RADIUS - 3),
    []
  );

  const linkLookup = useMemo(() => {
    const map = new Map<string, ConnectivityChordLink>();
    for (const l of model.links) {
      map.set(`${l.sourceIndex}-${l.targetIndex}`, l);
      map.set(`${l.targetIndex}-${l.sourceIndex}`, l);
    }
    return map;
  }, [model.links]);

  // Visible links in the right-hand ledger depending on selection
  const visibleLinks = useMemo(() => {
    if (selectedLinkKey) {
      const exact = model.links.find((l) => l.key === selectedLinkKey);
      if (exact) return [exact];
    }
    if (selectedNodeIndex !== null && selectedNodeIndex > 0) {
      return model.links.filter(
        (l) => l.sourceIndex === selectedNodeIndex || l.targetIndex === selectedNodeIndex
      );
    }
    return model.links;
  }, [model.links, selectedLinkKey, selectedNodeIndex]);

  const focusedNode =
    selectedNodeIndex !== null ? model.nodes[selectedNodeIndex] ?? null : null;

  return (
    <section
      data-testid="entity-connectivity-map"
      aria-labelledby="entity-connectivity-heading"
      className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Network className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
            <span>{model.nodes.length} connected industry players</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {model.totalJvLinks} JV ties · {model.totalInterlockLinks} board/inst. interlocks
            </span>
          </div>
          <h2
            id="entity-connectivity-heading"
            className="mt-1 font-display text-sm font-semibold text-slate-950"
          >
            Entity Connectivity Map
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            D3 chord diagram of joint-venture flows and shared board interlocks between {corporation.shortName} and major industry players
          </p>
        </div>

        {/* Relationship Mode Filter */}
        <div
          role="group"
          aria-label="Filter connectivity chord diagram"
          className="m3-glass-pill-group p-0.5 inline-flex items-center gap-0.5 text-xs"
        >
          <button
            type="button"
            data-testid="chord-filter-all"
            aria-pressed={filterMode === 'all'}
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${
              filterMode === 'all'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            All Flows
          </button>
          <button
            type="button"
            data-testid="chord-filter-jv"
            aria-pressed={filterMode === 'joint-venture'}
            onClick={() => setFilterMode('joint-venture')}
            className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${
              filterMode === 'joint-venture'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Joint Ventures
          </button>
          <button
            type="button"
            data-testid="chord-filter-interlock"
            aria-pressed={filterMode === 'board-interlock'}
            onClick={() => setFilterMode('board-interlock')}
            className={`px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap shrink-0 ${
              filterMode === 'board-interlock'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Board Interlocks
          </button>
        </div>
      </div>

      {/* Main Split: D3 Chord SVG + Relationship Flow Ledger */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: D3 Chord Diagram */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 mb-1">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" aria-hidden="true" />
                <span>Joint Venture</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" aria-hidden="true" />
                <span>Shared Board Interlock</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-violet-600 inline-block" aria-hidden="true" />
                <span>Dual JV + Interlock</span>
              </span>
            </div>

            {(selectedNodeIndex !== null || selectedLinkKey !== null) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeIndex(null);
                  setSelectedLinkKey(null);
                }}
                className="text-indigo-700 hover:text-indigo-900 font-medium underline underline-offset-2 whitespace-nowrap"
              >
                Show all flows
              </button>
            )}
          </div>

          <div className="w-full max-w-[540px] aspect-[540/410]">
            <svg
              data-testid="d3-chord-svg"
              viewBox="-270 -205 540 410"
              role="img"
              aria-label={`D3 chord diagram of joint ventures and shared board interlocks for ${corporation.name}`}
              className="w-full h-full select-none overflow-visible"
            >
              {/* Subtle Reference Ring */}
              <circle
                cx={0}
                cy={0}
                r={OUTER_RADIUS + 4}
                fill="none"
                stroke="#E2E8F0"
                strokeDasharray="3 3"
                strokeWidth={1}
              />

              {/* Inner Chord Ribbons */}
              <g data-testid="d3-chord-ribbons">
                {model.chords.map((chordItem) => {
                  const sIdx = chordItem.source.index;
                  const tIdx = chordItem.target.index;
                  const canonicalKey =
                    sIdx < tIdx ? `${sIdx}-${tIdx}` : `${tIdx}-${sIdx}`;
                  const linkMeta = linkLookup.get(canonicalKey);
                  const { fill, stroke } = getRibbonStrokeAndFill(
                    linkMeta?.dominantKind ?? 'joint-venture'
                  );

                  const isSelectedRibbon = selectedLinkKey === canonicalKey;
                  const isConnectedToNode =
                    selectedNodeIndex === null ||
                    sIdx === selectedNodeIndex ||
                    tIdx === selectedNodeIndex;
                  const isDimmed =
                    (selectedLinkKey !== null && !isSelectedRibbon) ||
                    (selectedLinkKey === null && !isConnectedToNode);

                  const pathData = ribbonGenerator(chordItem) ?? '';

                  return (
                    <path
                      key={`ribbon-${canonicalKey}`}
                      data-testid={`chord-ribbon-${canonicalKey}`}
                      d={pathData}
                      fill={fill}
                      fillOpacity={isDimmed ? 0.1 : isSelectedRibbon ? 0.68 : 0.4}
                      stroke={stroke}
                      strokeOpacity={isDimmed ? 0.16 : 0.78}
                      strokeWidth={isSelectedRibbon ? 1.6 : 0.9}
                      className="cursor-pointer transition-opacity duration-150"
                      onClick={() => {
                        setSelectedNodeIndex(null);
                        setSelectedLinkKey((prev) =>
                          prev === canonicalKey ? null : canonicalKey
                        );
                      }}
                    >
                      <title>
                        {linkMeta
                          ? `${linkMeta.sourceName} ↔ ${linkMeta.targetName}: ${linkMeta.relationships
                              .map((r) => r.title)
                              .join(' | ')}`
                          : ''}
                      </title>
                    </path>
                  );
                })}
              </g>

              {/* Outer Player Arcs & Polar Labels */}
              <g data-testid="d3-chord-arcs">
                {model.chords.groups.map((group) => {
                  const node = model.nodes[group.index];
                  if (!node) return null;

                  const arcPath = arcGenerator(group) ?? '';
                  const midAngle = (group.startAngle + group.endAngle) / 2;
                  // Convert D3 12-o'clock clockwise angle to Cartesian (x, y)
                  const polarAngle = midAngle - Math.PI / 2;
                  const labelRadius = OUTER_RADIUS + 14;
                  const lx = Math.cos(polarAngle) * labelRadius;
                  const ly = Math.sin(polarAngle) * labelRadius;
                  const isRightSide = Math.cos(polarAngle) >= 0;

                  const isNodeSelected = selectedNodeIndex === node.index;
                  const isActiveCorp = node.index === 0;

                  return (
                    <g
                      key={node.id}
                      data-testid={`chord-arc-${node.index}`}
                      className="cursor-pointer"
                      onClick={() => {
                        setSelectedLinkKey(null);
                        setSelectedNodeIndex((prev) =>
                          prev === node.index ? null : node.index
                        );
                      }}
                    >
                      <path
                        d={arcPath}
                        fill={node.color}
                        stroke={isNodeSelected ? '#0F172A' : '#FFFFFF'}
                        strokeWidth={isNodeSelected ? 2.2 : 1.4}
                      />

                      {/* Small radial tick */}
                      <line
                        x1={Math.cos(polarAngle) * OUTER_RADIUS}
                        y1={Math.sin(polarAngle) * OUTER_RADIUS}
                        x2={Math.cos(polarAngle) * (OUTER_RADIUS + 8)}
                        y2={Math.sin(polarAngle) * (OUTER_RADIUS + 8)}
                        stroke="#94A3B8"
                        strokeWidth={1}
                      />

                      <text
                        x={lx}
                        y={ly}
                        dy="0.32em"
                        textAnchor={isRightSide ? 'start' : 'end'}
                        fontSize={isActiveCorp ? 12 : 11}
                        fontWeight={isActiveCorp || isNodeSelected ? 700 : 600}
                        fill={isActiveCorp ? '#312E81' : '#0F172A'}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {node.shortName}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        </div>

        {/* Right: Relationship & Interlock Flow Ledger */}
        <div className="lg:col-span-5 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-5">
          <div className="flex items-baseline justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold text-slate-900 truncate">
                {focusedNode
                  ? `${focusedNode.name} (${focusedNode.roleTag})`
                  : selectedLinkKey
                    ? 'Selected Corridor Detail'
                    : 'Joint Ventures & Interlock Corridors'}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Click any chord ribbon or outer player arc to isolate ties
              </p>
            </div>

            {focusedNode &&
              focusedNode.linkedCorporationId &&
              focusedNode.linkedCorporationId !== corporation.id &&
              onSelectCorporation && (
                <button
                  type="button"
                  data-testid={`chord-jump-peer-${focusedNode.linkedCorporationId}`}
                  onClick={() => onSelectCorporation(focusedNode.linkedCorporationId!)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open {focusedNode.shortName}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
          </div>

          <ul
            data-testid="chord-corridors-list"
            className="divide-y divide-slate-100 max-h-[330px] overflow-y-auto pr-1 mt-1"
          >
            {visibleLinks.map((link) => {
              const peerIndex =
                link.sourceIndex === 0 ? link.targetIndex : link.sourceIndex;
              const peerNode = model.nodes[peerIndex];

              return (
                <li key={link.key} className="py-3 first:pt-2 last:pb-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-950">
                      {link.sourceName} <span className="text-slate-400">↔</span> {link.targetName}
                    </div>
                    {peerNode?.linkedCorporationId &&
                      peerNode.linkedCorporationId !== corporation.id &&
                      onSelectCorporation && (
                        <button
                          type="button"
                          onClick={() => onSelectCorporation(peerNode.linkedCorporationId!)}
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>Peer profile</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                  </div>

                  <div className="mt-1.5 space-y-2">
                    {link.relationships.map((rel) => (
                      <div key={rel.id} className="text-xs">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                          <span className="font-medium text-slate-800">{rel.title}</span>
                          <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                            {rel.stakeOrStrength}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          <span
                            className={
                              rel.kind === 'joint-venture'
                                ? 'text-indigo-700 font-medium'
                                : 'text-teal-700 font-medium'
                            }
                          >
                            {rel.kind === 'joint-venture' ? 'Joint Venture' : 'Board / Inst. Interlock'}
                          </span>
                          <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
                          <span>{rel.detail}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
