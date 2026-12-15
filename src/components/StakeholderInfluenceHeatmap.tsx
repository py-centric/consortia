import { ArrowUpRight, Flame, Shield } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  buildExecutiveGovernmentHeatmap,
  type ExecutiveGovernmentTie,
} from '../utils/stakeholderGovHeatmap';

interface StakeholderInfluenceHeatmapProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
}

function formatCompactPersonName(fullName: string): string {
  if (fullName.length <= 13) return fullName;
  const cleaned = fullName.replace(/\(.*?\)/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const candidate = `${parts[0][0]}. ${parts[parts.length - 1]}`;
    if (candidate.length <= 13) return candidate;
    return `${candidate.slice(0, 12)}…`;
  }
  return `${cleaned.slice(0, 12)}…`;
}

function compactGovCategory(category: 'Sovereign Owner' | 'Sector Regulator' | 'Ministry / Treasury'): string {
  if (category === 'Sovereign Owner') return 'Sovereign';
  if (category === 'Sector Regulator') return 'Regulator';
  return 'Ministry';
}

export function StakeholderInfluenceHeatmap({
  corporation,
  selectedEntity,
  onSelectEntity,
}: StakeholderInfluenceHeatmapProps) {
  const uid = useId().replace(/:/g, '');
  const data = useMemo(
    () => buildExecutiveGovernmentHeatmap(corporation, selectedEntity),
    [corporation, selectedEntity]
  );

  const defaultTieId = useMemo(() => {
    if (data.ties.length === 0) return null;
    // Prefer strongest tie connected to selectedEntity if inspecting an executive/board member
    const directMatches = data.ties.filter((t) => t.execId === selectedEntity.id);
    if (directMatches.length > 0) {
      return directMatches[directMatches.length - 1].id;
    }
    return data.peakTie?.id ?? data.ties[data.ties.length - 1].id;
  }, [data, selectedEntity.id]);

  const [pinnedTieId, setPinnedTieId] = useState<string | null>(defaultTieId);
  const [hoveredTieId, setHoveredTieId] = useState<string | null>(null);
  const [focusedNodeKey, setFocusedNodeKey] = useState<string | null>(null);

  useEffect(() => {
    setPinnedTieId(defaultTieId);
    setHoveredTieId(null);
    setFocusedNodeKey(null);
  }, [defaultTieId, corporation.id, selectedEntity.id]);

  if (data.executives.length === 0 || data.governmentEntities.length === 0) {
    return null;
  }

  const execById = new Map(data.executives.map((e) => [e.entityId, e]));
  const govById = new Map(data.governmentEntities.map((g) => [g.id, g]));

  const activeTie: ExecutiveGovernmentTie | null =
    data.ties.find((t) => t.id === hoveredTieId) ??
    data.ties.find((t) => t.id === pinnedTieId) ??
    data.peakTie;

  const activeExecNode = activeTie ? execById.get(activeTie.execId) : undefined;
  const activeGovNode = activeTie ? govById.get(activeTie.govId) : undefined;

  const focusNodeStrongestTie = (nodeType: 'exec' | 'gov', id: string) => {
    const matches = data.ties.filter((t) =>
      nodeType === 'exec' ? t.execId === id : t.govId === id
    );
    if (matches.length > 0) {
      setPinnedTieId(matches[matches.length - 1].id);
    }
  };

  return (
    <section
      data-testid="stakeholder-influence-heatmap"
      aria-labelledby="inspector-heatmap-heading"
      className="pt-4 border-t border-slate-200/80 space-y-2.5"
    >
      {/* Section Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3
            id="inspector-heatmap-heading"
            className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
          >
            <Flame className="w-3.5 h-3.5 text-orange-600 shrink-0" aria-hidden="true" />
            <span>Stakeholder Influence Heatmap</span>
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
            {data.focusContextLabel}
          </p>
        </div>
        {data.peakTie && (
          <div className="shrink-0 text-right">
            <span
              className="font-mono text-xs font-semibold tabular-nums"
              style={{ color: data.peakTie.heatColorHex }}
            >
              {data.peakTie.strength}/100
            </span>
            <div className="text-[10px] text-slate-400">Peak tie</div>
          </div>
        )}
      </div>

      {/* Node-Link Diagram Fragment inside Frosted Liquid Glass Surface */}
      <div className="rounded-2xl bg-white/60 border border-white/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_6px_18px_-12px_rgba(30,58,138,0.18)] px-2 pt-2 pb-1.5">
        <div className="flex items-center justify-between px-1.5 pb-1 text-[10px] font-medium text-slate-500">
          <span>Executives</span>
          <span>Gov. &amp; Regulators</span>
        </div>

        <svg
          data-testid="stakeholder-gov-svg"
          viewBox="0 0 304 196"
          className="w-full h-auto block select-none overflow-visible"
          role="img"
          aria-label={`Executive to government influence node-link heatmap for ${corporation.shortName}`}
        >
          <defs>
            <filter id={`heat-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <clipPath id={`exec-clip-${uid}`}>
              <rect x="33" y="0" width="69" height="196" />
            </clipPath>
            <clipPath id={`gov-clip-${uid}`}>
              <rect x="206" y="0" width="90" height="196" />
            </clipPath>
          </defs>

          {/* Subtle central thermal backdrop band */}
          <rect
            x="108"
            y="14"
            width="88"
            height="168"
            rx="14"
            fill="rgba(226, 232, 240, 0.24)"
          />

          {/* Bipartite Weighted Bézier Ties */}
          <g>
            {data.ties.map((tie) => {
              const exec = execById.get(tie.execId);
              const gov = govById.get(tie.govId);
              if (!exec || !gov) return null;

              const pathD = `M 106 ${exec.y} C 150 ${exec.y}, 154 ${gov.y}, 198 ${gov.y}`;
              const isActive = activeTie?.id === tie.id;
              const matchesFocusedNode =
                focusedNodeKey === null ||
                focusedNodeKey === `exec:${tie.execId}` ||
                focusedNodeKey === `gov:${tie.govId}`;

              const baseOpacity = isActive
                ? 0.96
                : focusedNodeKey !== null
                  ? matchesFocusedNode
                    ? 0.82
                    : 0.14
                  : tie.isEmphasized
                    ? 0.72
                    : 0.34;

              return (
                <g
                  key={tie.id}
                  data-testid={`heatmap-tie-${tie.id}`}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredTieId(tie.id)}
                  onMouseLeave={() => setHoveredTieId(null)}
                  onClick={() => {
                    setPinnedTieId(tie.id);
                    setFocusedNodeKey(null);
                  }}
                >
                  {/* Thermal Halo for high-intensity or active links */}
                  {(tie.strength >= 72 || isActive) && matchesFocusedNode && (
                    <path
                      d={pathD}
                      fill="none"
                      stroke={tie.heatColorHex}
                      strokeWidth={tie.strokeWidth + (isActive ? 4.2 : 2.6)}
                      strokeOpacity={isActive ? 0.28 : 0.14}
                      strokeLinecap="round"
                      filter={`url(#heat-glow-${uid})`}
                    />
                  )}
                  {/* Primary Weighted Tie */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={tie.heatColorHex}
                    strokeWidth={isActive ? tie.strokeWidth + 0.7 : tie.strokeWidth}
                    strokeOpacity={baseOpacity}
                    strokeLinecap="round"
                  />
                  {/* Generous invisible pointer target */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={11}
                  />
                </g>
              );
            })}
          </g>

          {/* Active Tie Midpoint Score Marker */}
          {activeTie && activeExecNode && activeGovNode && (
            <g className="pointer-events-none">
              <rect
                x={137}
                y={(activeExecNode.y + activeGovNode.y) / 2 - 9.5}
                width={30}
                height={19}
                rx={9.5}
                fill="#FFFFFF"
                fillOpacity={0.96}
                stroke={activeTie.heatColorHex}
                strokeWidth={1.4}
              />
              <text
                x={152}
                y={(activeExecNode.y + activeGovNode.y) / 2 + 3.2}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={700}
                fontFamily="var(--font-mono)"
                fill={activeTie.heatColorHex}
              >
                {activeTie.strength}
              </text>
            </g>
          )}

          {/* Left Column: Executive Nodes */}
          <g>
            {data.executives.map((exec) => {
              const isTieEndpoint = activeTie?.execId === exec.entityId;
              const isNodeFocused = focusedNodeKey === `exec:${exec.entityId}`;
              const fillColor = exec.isSelected
                ? 'rgba(238, 243, 255, 0.96)'
                : isTieEndpoint
                  ? 'rgba(255, 255, 255, 0.98)'
                  : 'rgba(255, 255, 255, 0.84)';
              const strokeColor = exec.isSelected
                ? '#304FD6'
                : isTieEndpoint || isNodeFocused
                  ? exec.heatColorHex
                  : 'rgba(148, 163, 184, 0.42)';

              return (
                <g
                  key={exec.entityId}
                  data-testid={`heatmap-exec-${exec.entityId}`}
                  className="cursor-pointer"
                  onMouseEnter={() => {
                    setFocusedNodeKey(`exec:${exec.entityId}`);
                    focusNodeStrongestTie('exec', exec.entityId);
                  }}
                  onMouseLeave={() => setFocusedNodeKey(null)}
                  onClick={() => {
                    focusNodeStrongestTie('exec', exec.entityId);
                    if (exec.entityId !== selectedEntity.id) {
                      onSelectEntity(exec.entityId);
                    }
                  }}
                >
                  <title>{`${exec.name} (${exec.role}) - Click to inspect`}</title>
                  <rect
                    x={3}
                    y={exec.y - 19}
                    width={103}
                    height={38}
                    rx={11}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={exec.isSelected || isTieEndpoint ? 1.5 : 1}
                  />
                  {/* Initials badge with thermal intensity ring */}
                  <circle
                    cx={19.5}
                    cy={exec.y}
                    r={10.5}
                    fill={exec.isSelected ? '#304FD6' : '#F1F5F9'}
                    stroke={exec.heatColorHex}
                    strokeWidth={1.6}
                  />
                  <text
                    x={19.5}
                    y={exec.y + 3}
                    textAnchor="middle"
                    fontSize={8.5}
                    fontWeight={700}
                    fill={exec.isSelected ? '#FFFFFF' : '#1E293B'}
                  >
                    {exec.initials}
                  </text>
                  <g clipPath={`url(#exec-clip-${uid})`}>
                    <text
                      x={34}
                      y={exec.y - 2.5}
                      fontSize={9.2}
                      fontWeight={600}
                      fill="#0F172A"
                    >
                      {formatCompactPersonName(exec.name)}
                    </text>
                    <text
                      x={34}
                      y={exec.y + 9.5}
                      fontSize={7.8}
                      fontFamily="var(--font-mono)"
                      fill="#64748B"
                    >
                      {exec.isSelected ? 'Selected' : `Max ${exec.maxTieStrength}`}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>

          {/* Right Column: Government / Sovereign / Regulator Nodes */}
          <g>
            {data.governmentEntities.map((gov) => {
              const isTieEndpoint = activeTie?.govId === gov.id;
              const isNodeFocused = focusedNodeKey === `gov:${gov.id}`;
              const strokeColor =
                isTieEndpoint || isNodeFocused
                  ? gov.heatColorHex
                  : 'rgba(148, 163, 184, 0.42)';

              return (
                <g
                  key={gov.id}
                  data-testid={`heatmap-gov-${gov.id}`}
                  className="cursor-pointer"
                  onMouseEnter={() => {
                    setFocusedNodeKey(`gov:${gov.id}`);
                    focusNodeStrongestTie('gov', gov.id);
                  }}
                  onMouseLeave={() => setFocusedNodeKey(null)}
                  onClick={() => focusNodeStrongestTie('gov', gov.id)}
                >
                  <title>{`${gov.name} (${gov.category}) - Peak tie ${gov.maxTieStrength}/100`}</title>
                  {/* Soft thermal bloom behind critical/high sovereign nodes */}
                  {gov.maxTieStrength >= 75 && (
                    <rect
                      x={198}
                      y={gov.y - 19}
                      width={103}
                      height={38}
                      rx={11}
                      fill={gov.heatColorHex}
                      fillOpacity={isTieEndpoint ? 0.16 : 0.08}
                      filter={`url(#heat-glow-${uid})`}
                    />
                  )}
                  <rect
                    x={198}
                    y={gov.y - 19}
                    width={103}
                    height={38}
                    rx={11}
                    fill={isTieEndpoint ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 255, 255, 0.86)'}
                    stroke={strokeColor}
                    strokeWidth={isTieEndpoint ? 1.5 : 1}
                  />
                  {/* Left thermal intensity edge bar */}
                  <rect
                    x={199}
                    y={gov.y - 13}
                    width={3}
                    height={26}
                    rx={1.5}
                    fill={gov.heatColorHex}
                  />
                  <g clipPath={`url(#gov-clip-${uid})`}>
                    <text
                      x={207}
                      y={gov.y - 2.5}
                      fontSize={9.2}
                      fontWeight={600}
                      fill="#0F172A"
                    >
                      {gov.shortName}
                    </text>
                    <text
                      x={207}
                      y={gov.y + 9.5}
                      fontSize={7.8}
                      fontFamily="var(--font-mono)"
                      fill="#64748B"
                    >
                      {`${compactGovCategory(gov.category)} · ${gov.maxTieStrength}`}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Active Tie Detail Readout */}
      {activeTie && (
        <div
          data-testid="heatmap-active-tie-readout"
          className="pt-1 text-xs space-y-1"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold text-slate-900 truncate">
              {activeTie.execName} ↔ {activeTie.govName}
            </span>
            <span
              className="font-mono font-semibold tabular-nums shrink-0"
              style={{ color: activeTie.heatColorHex }}
            >
              {activeTie.strength}/100
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700 truncate">
              <Shield className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{activeTie.channelLabel}</span>
            </span>
            {activeGovNode?.linkedEntityId &&
              activeGovNode.linkedEntityId !== selectedEntity.id && (
                <button
                  type="button"
                  onClick={() => onSelectEntity(activeGovNode.linkedEntityId!)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-blue-700 hover:text-blue-900 shrink-0"
                >
                  <span>Inspect node</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {activeTie.rationale}
          </p>
        </div>
      )}

      {/* Compact Thermal Scale Legend */}
      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-teal-700 inline-block" aria-hidden="true" />
          Low
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-600 inline-block" aria-hidden="true" />
          Mod
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-orange-600 inline-block" aria-hidden="true" />
          High
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-red-600 inline-block" aria-hidden="true" />
          Critical 80+
        </span>
      </div>
    </section>
  );
}
