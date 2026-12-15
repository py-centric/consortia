import { ArrowUpRight, Compass, Flame, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import { getInitials } from '../utils/entityStyles';
import {
  buildStakeholderMatrix,
  getStakeholderRiskColor,
  STAKEHOLDER_QUADRANT_BY_ID,
  STAKEHOLDER_QUADRANTS,
  type StakeholderQuadrantId,
} from '../utils/stakeholderMatrix';
import { Tooltip } from './Tooltip';

interface EntityStakeholderMatrixProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
}

const CHART_W = 296;
const CHART_H = 232;
const PAD_LEFT = 32;
const PAD_RIGHT = 14;
const PAD_TOP = 18;
const PAD_BOTTOM = 30;
const PLOT_W = CHART_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = CHART_H - PAD_TOP - PAD_BOTTOM;

function toSvgX(score: number): number {
  const clamped = Math.max(0, Math.min(100, score));
  // Inset horizontally by 12px from edges so 10px radius circles never clip borders
  return PAD_LEFT + 12 + (clamped / 100) * (PLOT_W - 24);
}

function toSvgY(score: number): number {
  const clamped = Math.max(0, Math.min(100, score));
  // Reserve 22px at top and 18px at bottom so quadrant labels stay completely unobstructed
  return PAD_TOP + 22 + (1 - clamped / 100) * (PLOT_H - 40);
}

export function EntityStakeholderMatrix({
  corporation,
  selectedEntity,
  onSelectEntity,
}: EntityStakeholderMatrixProps) {
  const [activeQuadrant, setActiveQuadrant] = useState<StakeholderQuadrantId | 'all'>('all');
  const [influenceThreshold, setInfluenceThreshold] = useState<number>(55);
  const [votingThreshold, setVotingThreshold] = useState<number>(55);
  const [showThresholdControls, setShowThresholdControls] = useState<boolean>(false);
  const [showRiskHeatmap, setShowRiskHeatmap] = useState<boolean>(true);
  const [focusedStakeholderId, setFocusedStakeholderId] = useState<string>('');

  const matrix = useMemo(
    () =>
      buildStakeholderMatrix(corporation, {
        selectedEntityId: selectedEntity.id,
        influenceThreshold,
        votingThreshold,
      }),
    [corporation, selectedEntity.id, influenceThreshold, votingThreshold]
  );

  // Sync focused point when switching corporation or clicking an executive/board member
  useEffect(() => {
    const matchingSelected = matrix.entries.find(
      (entry) => entry.entityId === selectedEntity.id
    );
    if (matchingSelected) {
      setFocusedStakeholderId(matchingSelected.entityId);
      return;
    }
    setFocusedStakeholderId((prev) =>
      matrix.entries.some((e) => e.entityId === prev)
        ? prev
        : (matrix.topPowerBroker?.entityId ?? '')
    );
  }, [corporation.id, matrix.entries, matrix.topPowerBroker?.entityId, selectedEntity.id]);

  // Reset filter on corporation change
  useEffect(() => {
    setActiveQuadrant('all');
  }, [corporation.id]);

  if (matrix.entries.length === 0) {
    return null;
  }

  const visibleEntries =
    activeQuadrant === 'all'
      ? matrix.entries
      : matrix.entries.filter((e) => e.quadrant === activeQuadrant);

  const focusedEntry =
    visibleEntries.find((e) => e.entityId === focusedStakeholderId) ??
    matrix.entries.find((e) => e.entityId === focusedStakeholderId) ??
    visibleEntries[0] ??
    matrix.entries[0];

  const thresholdX = toSvgX(votingThreshold);
  const thresholdY = toSvgY(influenceThreshold);

  return (
    <section
      data-testid="entity-stakeholder-matrix"
      aria-label="Executive and board stakeholder influence and voting power matrix"
      className="m3-glass-card p-3.5 space-y-3"
    >
      {/* Header */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950 whitespace-nowrap">
            <Compass className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
            <span>Stakeholder Matrix</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Tooltip
              content="Voting-Power × Risk Heatmap"
              detail="Overlay 2D risk exposure concentration across executives & directors"
              placement="bottom"
            >
              <button
                type="button"
                data-testid="stakeholder-matrix-heatmap-toggle-btn"
                aria-pressed={showRiskHeatmap}
                onClick={() => setShowRiskHeatmap((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showRiskHeatmap
                    ? 'bg-orange-600 text-white shadow-2xs'
                    : 'bg-white/80 border border-slate-200 text-slate-700 hover:bg-white hover:text-orange-700'
                }`}
              >
                <Flame className="w-3 h-3" aria-hidden="true" />
                <span>Heatmap</span>
              </button>
            </Tooltip>

            <button
              type="button"
              data-testid="stakeholder-matrix-thresholds-btn"
              aria-expanded={showThresholdControls}
              onClick={() => setShowThresholdControls((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showThresholdControls
                  ? 'bg-indigo-700 text-white'
                  : 'bg-white/80 border border-slate-200 text-slate-700 hover:bg-white hover:text-indigo-900'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
              <span>Cutoffs</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 leading-snug">
          {matrix.entries.length} executives &amp; board directors · Influence vs. Voting Power
        </p>
      </div>

      {/* Optional Threshold Calibration Sliders */}
      {showThresholdControls && (
        <div
          data-testid="stakeholder-matrix-threshold-controls"
          className="rounded-xl bg-white/75 border border-white/90 px-2.5 py-2 space-y-2 text-[11px]"
        >
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-slate-700">
              <label htmlFor={`matrix-inf-cut-${corporation.id}`} className="font-medium">
                Influence Cutoff (Y)
              </label>
              <span className="font-mono font-semibold text-indigo-900 tabular-nums">
                {influenceThreshold}
              </span>
            </div>
            <input
              id={`matrix-inf-cut-${corporation.id}`}
              data-testid="matrix-influence-threshold-slider"
              type="range"
              min={30}
              max={80}
              step={5}
              value={influenceThreshold}
              onChange={(e) => setInfluenceThreshold(Number(e.target.value))}
              className="w-full accent-indigo-700 cursor-pointer"
            />
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-slate-700">
              <label htmlFor={`matrix-vote-cut-${corporation.id}`} className="font-medium">
                Voting Power Cutoff (X)
              </label>
              <span className="font-mono font-semibold text-indigo-900 tabular-nums">
                {votingThreshold}
              </span>
            </div>
            <input
              id={`matrix-vote-cut-${corporation.id}`}
              data-testid="matrix-voting-threshold-slider"
              type="range"
              min={30}
              max={80}
              step={5}
              value={votingThreshold}
              onChange={(e) => setVotingThreshold(Number(e.target.value))}
              className="w-full accent-indigo-700 cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* Quadrant Filter Buttons */}
      <div
        role="group"
        aria-label="Filter stakeholder matrix by quadrant"
        className="flex flex-wrap items-center gap-1"
      >
        <button
          type="button"
          data-testid="matrix-filter-all"
          aria-pressed={activeQuadrant === 'all'}
          onClick={() => setActiveQuadrant('all')}
          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer ${
            activeQuadrant === 'all'
              ? 'bg-slate-900 text-white'
              : 'bg-white/75 text-slate-700 border border-slate-200/80 hover:bg-white'
          }`}
        >
          All ({matrix.entries.length})
        </button>
        {STAKEHOLDER_QUADRANTS.map((q) => {
          const isActive = activeQuadrant === q.id;
          const count = matrix.countsByQuadrant[q.id];
          return (
            <button
              key={q.id}
              type="button"
              data-testid={`matrix-filter-${q.id}`}
              aria-pressed={isActive}
              onClick={() => setActiveQuadrant(isActive ? 'all' : q.id)}
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'text-white shadow-2xs'
                  : 'bg-white/75 text-slate-700 border border-slate-200/80 hover:bg-white'
              }`}
              style={isActive ? { backgroundColor: q.accentHex } : undefined}
            >
              {q.shortLabel}{' '}
              <span className="font-mono tabular-nums opacity-85">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive 2x2 Quadrant SVG Scatter Plot */}
      <div className="rounded-xl bg-white/85 border border-white p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          role="img"
          aria-label="2 by 2 Stakeholder Matrix plotting Voting Power on horizontal axis and Strategic Influence on vertical axis"
          className="w-full h-auto block select-none"
        >
          {/* 4 Shaded Quadrants */}
          {/* Top-Left: Operational Drivers (High Influence, Lower Voting) */}
          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={Math.max(0, thresholdX - PAD_LEFT)}
            height={Math.max(0, thresholdY - PAD_TOP)}
            fill={STAKEHOLDER_QUADRANT_BY_ID['operational-driver'].fillHex}
          />
          {/* Top-Right: Key Power Brokers (High Influence, High Voting) */}
          <rect
            x={thresholdX}
            y={PAD_TOP}
            width={Math.max(0, PAD_LEFT + PLOT_W - thresholdX)}
            height={Math.max(0, thresholdY - PAD_TOP)}
            fill={STAKEHOLDER_QUADRANT_BY_ID['power-broker'].fillHex}
          />
          {/* Bottom-Left: Advisory & Oversight (Lower Influence, Lower Voting) */}
          <rect
            x={PAD_LEFT}
            y={thresholdY}
            width={Math.max(0, thresholdX - PAD_LEFT)}
            height={Math.max(0, PAD_TOP + PLOT_H - thresholdY)}
            fill={STAKEHOLDER_QUADRANT_BY_ID['advisory-oversight'].fillHex}
          />
          {/* Bottom-Right: Voting Anchors (Lower Influence, High Voting) */}
          <rect
            x={thresholdX}
            y={thresholdY}
            width={Math.max(0, PAD_LEFT + PLOT_W - thresholdX)}
            height={Math.max(0, PAD_TOP + PLOT_H - thresholdY)}
            fill={STAKEHOLDER_QUADRANT_BY_ID['voting-anchor'].fillHex}
          />

          {/* 6x6 Voting-Power × Risk Exposure Visual Heatmap Overlay */}
          {showRiskHeatmap && (
            <g
              data-testid="stakeholder-matrix-heatmap-overlay"
              aria-label="Voting-power and risk exposure heatmap overlay"
            >
              {matrix.heatmapGrid.map((cell) => {
                const cellW = PLOT_W / 6;
                const cellH = PLOT_H / 6;
                return (
                  <rect
                    key={`hm-${cell.row}-${cell.col}`}
                    x={PAD_LEFT + cell.col * cellW}
                    y={PAD_TOP + cell.row * cellH}
                    width={cellW + 0.4}
                    height={cellH + 0.4}
                    fill={cell.fillRgba}
                  />
                );
              })}
            </g>
          )}

          {/* Outer Plot Border */}
          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={PLOT_W}
            height={PLOT_H}
            rx={6}
            fill="none"
            stroke="rgba(148, 163, 184, 0.45)"
            strokeWidth={1}
          />

          {/* Quadrant Cutoff Crosshairs */}
          <line
            x1={thresholdX}
            y1={PAD_TOP}
            x2={thresholdX}
            y2={PAD_TOP + PLOT_H}
            stroke="rgba(71, 85, 105, 0.45)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
          <line
            x1={PAD_LEFT}
            y1={thresholdY}
            x2={PAD_LEFT + PLOT_W}
            y2={thresholdY}
            stroke="rgba(71, 85, 105, 0.45)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />

          {/* Quadrant Corner Labels */}
          <text
            x={PAD_LEFT + 5}
            y={PAD_TOP + 11}
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#0369A1"
          >
            OPERATIONAL
          </text>
          <text
            x={PAD_LEFT + PLOT_W - 5}
            y={PAD_TOP + 11}
            textAnchor="end"
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
            fill="#6D28D9"
          >
            POWER BROKERS
          </text>
          <text
            x={PAD_LEFT + 5}
            y={PAD_TOP + PLOT_H - 5}
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#475569"
          >
            OVERSIGHT
          </text>
          <text
            x={PAD_LEFT + PLOT_W - 5}
            y={PAD_TOP + PLOT_H - 5}
            textAnchor="end"
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#B45309"
          >
            VOTING ANCHORS
          </text>

          {/* Axis Ticks & Labels */}
          <text
            x={PAD_LEFT - 5}
            y={PAD_TOP + 4}
            textAnchor="end"
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748B"
          >
            100
          </text>
          <text
            x={PAD_LEFT - 5}
            y={thresholdY + 3}
            textAnchor="end"
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fill="#475569"
          >
            {influenceThreshold}
          </text>
          <text
            x={PAD_LEFT - 5}
            y={PAD_TOP + PLOT_H}
            textAnchor="end"
            fontSize="8"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748B"
          >
            0
          </text>

          <text
            x={PAD_LEFT + PLOT_W / 2}
            y={CHART_H - 6}
            textAnchor="middle"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#475569"
          >
            VOTING POWER → ({votingThreshold} cutoff)
          </text>

          <text
            x={10}
            y={PAD_TOP + PLOT_H / 2}
            textAnchor="middle"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#475569"
            transform={`rotate(-90, 10, ${PAD_TOP + PLOT_H / 2})`}
          >
            INFLUENCE →
          </text>

          {/* Interactive Plotted Stakeholder Points (Circle = Executive, Diamond = Board) */}
          {matrix.entries.map((entry) => {
            const cx = toSvgX(entry.plotX);
            const cy = toSvgY(entry.plotY);
            const isFocused = focusedEntry?.entityId === entry.entityId;
            const isInspected = selectedEntity.id === entry.entityId;
            const isFilteredOut =
              activeQuadrant !== 'all' && entry.quadrant !== activeQuadrant;
            const initials = getInitials(entry.name);

            return (
              <g
                key={entry.entityId}
                data-testid={`matrix-point-${entry.entityId}`}
                data-quadrant={entry.quadrant}
                role="button"
                tabIndex={0}
                aria-label={`${entry.name} (${entry.entityType === 'board' ? 'Board' : 'Executive'}): Influence ${entry.influenceScore}, Voting Power ${entry.votingPowerScore}, ${entry.quadrantLabel}`}
                aria-pressed={isFocused}
                transform={`translate(${cx}, ${cy})`}
                className="outline-none cursor-pointer"
                style={{
                  opacity: isFilteredOut ? 0.2 : 1,
                  transition: 'opacity 140ms ease',
                }}
                onClick={() => setFocusedStakeholderId(entry.entityId)}
                onDoubleClick={() => onSelectEntity(entry.entityId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFocusedStakeholderId(entry.entityId);
                  }
                }}
              >
                {/* Risk Exposure Radial Aura when Heatmap is Active */}
                {showRiskHeatmap && (
                  <circle
                    r={16 + (entry.riskExposureScore / 100) * 6}
                    fill={getStakeholderRiskColor(entry.riskSeverity)}
                    opacity={isFocused ? 0.24 : 0.14}
                  />
                )}

                {/* Focus / Selection Halo */}
                {(isFocused || isInspected) && (
                  <circle
                    r={14.5}
                    fill="none"
                    stroke={
                      showRiskHeatmap
                        ? getStakeholderRiskColor(entry.riskSeverity)
                        : isFocused
                          ? entry.accentHex
                          : '#1E293B'
                    }
                    strokeWidth={isFocused ? 2 : 1.25}
                    strokeDasharray={isFocused ? undefined : '2.5 2'}
                    opacity={0.9}
                  />
                )}

                {entry.entityType === 'board' ? (
                  <polygon
                    points="0,-11 11,0 0,11 -11,0"
                    fill={isFocused ? entry.accentHex : '#FFFFFF'}
                    stroke={entry.accentHex}
                    strokeWidth={isFocused ? 2 : 1.75}
                  />
                ) : (
                  <circle
                    r={10}
                    fill={isFocused ? entry.accentHex : '#FFFFFF'}
                    stroke={entry.accentHex}
                    strokeWidth={isFocused ? 2 : 1.75}
                  />
                )}

                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="7.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="700"
                  fill={isFocused ? '#FFFFFF' : '#0F172A'}
                >
                  {initials}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend Strip: Circle vs Diamond + Risk Heatmap Scale */}
        <div className="px-2 pb-1 pt-1 space-y-1 text-[10px] text-slate-500">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-sky-700 bg-white inline-block" />
                Executive
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rotate-45 border-2 border-amber-700 bg-white inline-block" />
                Board
              </span>
            </div>
            <span className="font-mono tabular-nums">
              Avg {matrix.averageInfluence} inf · {matrix.averageVotingPower} vote
            </span>
          </div>

          {showRiskHeatmap && (
            <div
              data-testid="stakeholder-matrix-heatmap-legend"
              className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70"
            >
              <div className="inline-flex items-center gap-1.5">
                <span className="font-semibold text-slate-600">Risk Heat:</span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-emerald-500/75" />
                  Low
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-amber-500/80" />
                  Mod
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-orange-600/85" />
                  Elev
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-red-600/90" />
                  Crit
                </span>
              </div>
              {matrix.topRiskExposureStakeholder && (
                <span className="font-mono text-[9.5px] text-slate-600 tabular-nums truncate max-w-[140px]">
                  Peak: {matrix.topRiskExposureStakeholder.name.split(' ')[0]} · R
                  {matrix.topRiskExposureStakeholder.riskExposureScore}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Active Stakeholder Detail Card */}
      {focusedEntry && (
        <div
          data-testid="stakeholder-matrix-detail-card"
          className="rounded-xl bg-white/80 border border-white/95 p-2.5 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: focusedEntry.accentHex }}
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-slate-950 truncate">
                  {focusedEntry.name}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                {focusedEntry.roleTitle}
              </div>
            </div>

            {focusedEntry.entityId !== selectedEntity.id && (
              <button
                type="button"
                data-testid="stakeholder-matrix-inspect-btn"
                onClick={() => onSelectEntity(focusedEntry.entityId)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-full text-[10.5px] font-semibold bg-indigo-50 text-indigo-800 hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Inspect</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
            <span
              className="font-semibold"
              style={{ color: focusedEntry.accentHex }}
            >
              {focusedEntry.quadrantLabel}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              Inf {focusedEntry.influenceScore}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              Vote {focusedEntry.votingPowerScore}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span
              data-testid="stakeholder-detail-risk-score"
              className="font-mono font-semibold tabular-nums"
              style={{ color: getStakeholderRiskColor(focusedEntry.riskSeverity) }}
            >
              Risk {focusedEntry.riskExposureScore}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-slate-700 tabular-nums">
              P×R {focusedEntry.votingRiskComposite}
            </span>
            {focusedEntry.disclosedVotingPct !== null && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono font-semibold text-indigo-900 tabular-nums">
                  {focusedEntry.disclosedVotingPct}% disclosed
                </span>
              </>
            )}
          </div>

          <p className="text-[11px] text-slate-600 leading-snug">
            {focusedEntry.rationale}
          </p>

          {showRiskHeatmap && focusedEntry.riskFactors.length > 0 && (
            <div className="pt-1 border-t border-slate-200/70 text-[10.5px] text-slate-600">
              <span className="font-semibold text-slate-700">Exposure Driver: </span>
              <span>{focusedEntry.riskFactors[0]}</span>
            </div>
          )}
        </div>
      )}

      {/* Compact Ranked Roster for Filtered Quadrant */}
      <ul
        data-testid="stakeholder-matrix-roster"
        className="divide-y divide-slate-200/70 max-h-36 overflow-y-auto rounded-xl bg-white/55 border border-white/85 px-2"
      >
        {visibleEntries.length === 0 ? (
          <li className="py-2 text-[11px] text-slate-500 text-center">
            No executives or directors in this quadrant at current cutoffs.
          </li>
        ) : (
          visibleEntries.map((entry) => {
            const isFocused = focusedEntry?.entityId === entry.entityId;
            return (
              <li key={entry.entityId}>
                <button
                  type="button"
                  onClick={() => setFocusedStakeholderId(entry.entityId)}
                  className={`w-full py-1.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    isFocused ? 'text-indigo-950 font-semibold' : 'text-slate-700 hover:text-slate-950'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: entry.accentHex }}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] truncate">{entry.name}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                    I:{entry.influenceScore} V:{entry.votingPowerScore}
                    {showRiskHeatmap && (
                      <span
                        className="ml-1 font-semibold"
                        style={{ color: getStakeholderRiskColor(entry.riskSeverity) }}
                      >
                        R:{entry.riskExposureScore}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
