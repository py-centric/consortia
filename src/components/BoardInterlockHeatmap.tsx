import { ArrowUpRight, Grid3x3, Link2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  buildBoardInterlockMatrix,
  type InterlockMatrixCell,
  type InterlockStrengthTier,
} from '../utils/interlockMatrix';

interface BoardInterlockHeatmapProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

function getCellColorClasses(tier: InterlockStrengthTier, isSelected: boolean): string {
  const ring = isSelected ? 'ring-2 ring-indigo-600 ring-offset-2 ring-offset-white/80 z-10 scale-[1.03]' : '';
  switch (tier) {
    case 'direct':
      return `bg-[#16224F] text-white hover:bg-[#1E2E68] shadow-xs ${ring}`;
    case 'strong':
      return `bg-indigo-600 text-white hover:bg-indigo-700 shadow-xs ${ring}`;
    case 'moderate':
      return `bg-indigo-200/85 text-indigo-950 hover:bg-indigo-300/90 ${ring}`;
    case 'low':
      return `bg-indigo-50/90 text-slate-700 hover:bg-indigo-100/90 ${ring}`;
    default:
      return `bg-white/60 text-slate-400 hover:bg-white/85 ${ring}`;
  }
}

const TIER_LABELS: Record<InterlockStrengthTier, string> = {
  direct: 'Direct Repository Interlock',
  strong: 'Strong Institutional / Governance Tie',
  moderate: 'Moderate Mandate Overlap',
  low: 'Indirect Stewardship Exposure',
  none: 'No Recorded Overlap',
};

const LEGEND_STEPS: Array<{ label: string; range: string; swatchClass: string }> = [
  { label: '0-11', range: 'None', swatchClass: 'bg-slate-50 border border-slate-200' },
  { label: '12-31', range: 'Low', swatchClass: 'bg-blue-50 border border-blue-200' },
  { label: '32-54', range: 'Moderate', swatchClass: 'bg-blue-200 border border-blue-300' },
  { label: '55-79', range: 'Strong', swatchClass: 'bg-blue-700 border border-blue-800' },
  { label: '80-100', range: 'Direct', swatchClass: 'bg-slate-900 border border-slate-950' },
];

export function BoardInterlockHeatmap({
  corporation,
  allCorporations,
  onJumpToEntity,
}: BoardInterlockHeatmapProps) {
  const [scope, setScope] = useState<'active' | 'global'>('active');

  const matrix = useMemo(
    () => buildBoardInterlockMatrix(corporation, allCorporations, scope),
    [corporation, allCorporations, scope]
  );

  // Pick the strongest cell by default so the analytical detail bar is immediately informative
  const strongestCellKey = useMemo(() => {
    let bestKey: string | null = null;
    let bestScore = -1;
    for (const [key, cell] of Object.entries(matrix.cells)) {
      if (cell.strength > bestScore) {
        bestScore = cell.strength;
        bestKey = key;
      }
    }
    return bestKey;
  }, [matrix.cells]);

  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(strongestCellKey);

  useEffect(() => {
    setSelectedCellKey(strongestCellKey);
  }, [strongestCellKey, corporation.id, scope]);

  const activeCell: InterlockMatrixCell | null =
    (selectedCellKey && matrix.cells[selectedCellKey]) ||
    (strongestCellKey ? matrix.cells[strongestCellKey] : null);

  const activeRow = activeCell
    ? matrix.rows.find((r) => r.rowId === activeCell.rowId) ?? null
    : null;
  const activeColumn = activeCell
    ? matrix.columns.find((c) => c.key === activeCell.columnKey) ?? null
    : null;

  return (
    <section
      aria-labelledby="board-interlock-heatmap-heading"
      data-testid="board-interlock-heatmap"
      className="bg-white border border-slate-200 rounded-lg p-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="min-w-0 max-w-xl">
          <div className="flex items-center gap-2">
            <Grid3x3 className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
            <h2
              id="board-interlock-heatmap-heading"
              className="font-display text-sm font-semibold text-slate-950"
            >
              Board &amp; External Interlocks Strength Matrix
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Relationship strength (0-100) between key board directors and external interlock networks
          </p>
        </div>

        {/* Scope Toggle */}
        <div
          role="group"
          aria-label="Board interlock matrix scope"
          className="m3-glass-pill-group inline-flex items-center p-1 shrink-0"
        >
          <button
            type="button"
            data-testid="interlock-scope-active"
            aria-pressed={scope === 'active'}
            onClick={() => setScope('active')}
            className={`px-3 py-1 text-xs font-semibold rounded-full transition-all duration-150 ${
              scope === 'active'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {corporation.shortName} Board
          </button>
          <button
            type="button"
            data-testid="interlock-scope-global"
            aria-pressed={scope === 'global'}
            onClick={() => setScope('global')}
            className={`px-3 py-1 text-xs font-semibold rounded-full transition-all duration-150 ${
              scope === 'global'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            All Tracked Boards
          </button>
        </div>
      </div>

      {/* Summary Strip + Continuous Legend */}
      <div className="py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-slate-600">
          <span>
            Directors mapped:{' '}
            <strong className="font-mono text-slate-950 tabular-nums">{matrix.rows.length}</strong>
          </span>
          <span>
            External interlocks:{' '}
            <strong className="font-mono text-slate-950 tabular-nums">
              {matrix.columns.length}
            </strong>
          </span>
          <span>
            Strong/Direct ties (≥55):{' '}
            <strong className="font-mono text-blue-700 tabular-nums">
              {matrix.strongLinkCount}
            </strong>
          </span>
          <span>
            Peak strength:{' '}
            <strong className="font-mono text-slate-950 tabular-nums">
              {matrix.maxStrength}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5" aria-label="Strength scale legend">
          <span className="text-[11px] text-slate-400">Strength:</span>
          {LEGEND_STEPS.map((step) => (
            <span key={step.label} className="inline-flex items-center gap-1 text-[11px] text-slate-600">
              <span className={`w-3 h-3 rounded-xs inline-block ${step.swatchClass}`} aria-hidden="true" />
              <span className="font-mono tabular-nums">{step.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Heat Map Matrix Table */}
      {matrix.rows.length === 0 || matrix.columns.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          No board governance interlock data available for this selection.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-xs">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="text-left pb-2 pr-3 font-semibold text-slate-500 min-w-[200px] align-bottom"
                >
                  Key Board Member
                </th>
                {matrix.columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className="pb-2 px-1 text-center align-bottom min-w-[96px]"
                  >
                    <div className="font-semibold text-slate-800 leading-tight">
                      {col.shortLabel}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] font-normal text-slate-400 tabular-nums">
                      {col.category === 'institutional'
                        ? 'Inst.'
                        : col.category === 'consortium'
                          ? 'Consort.'
                          : 'Gov.'}{' '}
                      · {col.appearanceCount}
                    </div>
                  </th>
                ))}
                <th
                  scope="col"
                  className="pb-2 pl-2 text-right font-semibold text-slate-500 align-bottom whitespace-nowrap"
                >
                  Peak
                </th>
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((row) => (
                <tr key={row.rowId}>
                  <th
                    scope="row"
                    className="text-left pr-3 py-1 font-normal align-middle bg-transparent"
                  >
                    <button
                      type="button"
                      onClick={() => onJumpToEntity(row.corporationId, row.entityId)}
                      className="group text-left max-w-[220px] block focus-visible:outline-2 focus-visible:outline-indigo-600 rounded-md"
                    >
                      <div className="text-xs font-semibold text-slate-900 group-hover:text-indigo-700 truncate">
                        {row.entityName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {scope === 'global' ? `${row.corporationShortName} · ` : ''}
                        {row.roleOrSector}
                      </div>
                    </button>
                  </th>

                  {matrix.columns.map((col) => {
                    const cellKey = `${row.rowId}|${col.key}`;
                    const cell = matrix.cells[cellKey];
                    const isSelected = activeCell?.rowId === row.rowId && activeCell?.columnKey === col.key;

                    if (!cell) {
                      return <td key={col.key} className="p-0" />;
                    }

                    return (
                      <td key={col.key} className="p-0 align-middle">
                        <button
                          type="button"
                          data-testid={`heatmap-cell-${row.entityId}-${col.key}`}
                          aria-label={`${row.entityName} with ${col.label}: strength ${cell.strength} out of 100`}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedCellKey(cellKey)}
                          className={`relative w-full h-10 rounded-xl font-mono text-xs font-semibold tabular-nums transition-all duration-150 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-indigo-600 ${getCellColorClasses(
                            cell.tier,
                            isSelected
                          )}`}
                        >
                          <span>{cell.strength}</span>
                          {cell.directMatch && (
                            <span
                              title="Direct interlock logged in repository"
                              className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </td>
                    );
                  })}

                  <td className="pl-2 text-right font-mono text-xs font-semibold text-slate-700 tabular-nums align-middle whitespace-nowrap">
                    {row.peakStrength}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Selected Cell Analytical Inspector Bar */}
      {activeCell && activeRow && activeColumn && (
        <div
          data-testid="interlock-heatmap-detail"
          className="mt-4 pt-4 border-t border-white/75 flex flex-wrap items-start justify-between gap-4 bg-white/45 -mx-5 -mb-5 px-5 py-4 rounded-b-[24px]"
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <Link2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-slate-950">{activeRow.entityName}</span>
              <span className="text-slate-400" aria-hidden="true">
                ×
              </span>
              <span className="font-semibold text-indigo-800">{activeColumn.label}</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {activeCell.strength} / 100
              </span>
              <span className="text-slate-500">({TIER_LABELS[activeCell.tier]})</span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {activeCell.rationale}
            </p>

            <div className="text-[11px] text-slate-500">
              Interlock spans:{' '}
              <span className="font-medium text-slate-700">
                {activeCell.sharedCorporations.join(', ')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onJumpToEntity(activeRow.corporationId, activeRow.entityId)}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold shrink-0"
          >
            <span>Inspect {activeRow.entityName.split(' ')[0]}</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
