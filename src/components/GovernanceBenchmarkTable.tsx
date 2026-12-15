import { Download, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  buildGovernanceBenchmarkMatrix,
  MAX_BENCHMARK_CORPS,
  MIN_BENCHMARK_CORPS,
  pickDefaultBenchmarkCorporationIds,
  type BenchmarkMetricGroup,
  type BenchmarkSectionFilter,
} from '../utils/governanceBenchmark';

interface GovernanceBenchmarkTableProps {
  activeCorporation: Corporation;
  allCorporations: Corporation[];
  onSelectCorporation: (corporationId: string) => void;
}

const SECTION_HEADINGS: Record<BenchmarkMetricGroup, string> = {
  governance: '01. Governance Maturity Scores',
  'board-composition': '02. Board Composition & Structure',
  'executive-diversity': '03. Board & Executive Diversity',
};

const SECTION_ORDER: BenchmarkMetricGroup[] = [
  'governance',
  'board-composition',
  'executive-diversity',
];

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function GovernanceBenchmarkTable({
  activeCorporation,
  allCorporations,
  onSelectCorporation,
}: GovernanceBenchmarkTableProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    pickDefaultBenchmarkCorporationIds(activeCorporation, allCorporations)
  );
  const [sectionFilter, setSectionFilter] = useState<BenchmarkSectionFilter>('all');

  // Keep active corporation anchored first whenever the user switches corporations
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.includes(activeCorporation.id)) {
        return [
          activeCorporation.id,
          ...prev.filter((id) => id !== activeCorporation.id),
        ];
      }
      return pickDefaultBenchmarkCorporationIds(activeCorporation, allCorporations);
    });
  }, [activeCorporation, allCorporations]);

  const matrix = useMemo(
    () =>
      buildGovernanceBenchmarkMatrix(
        selectedIds,
        allCorporations,
        activeCorporation.id
      ),
    [selectedIds, allCorporations, activeCorporation.id]
  );

  const availableToAdd = useMemo(
    () =>
      allCorporations.filter(
        (corp) => !matrix.columns.some((col) => col.corporationId === corp.id)
      ),
    [allCorporations, matrix.columns]
  );

  const visibleGroups = useMemo(
    () =>
      sectionFilter === 'all'
        ? SECTION_ORDER
        : SECTION_ORDER.filter((g) => g === sectionFilter),
    [sectionFilter]
  );

  const handleAddCorporation = (corpId: string) => {
    if (!corpId) return;
    setSelectedIds((prev) => {
      if (prev.includes(corpId) || prev.length >= MAX_BENCHMARK_CORPS) {
        return prev;
      }
      return [...prev, corpId];
    });
  };

  const handleRemoveCorporation = (corpId: string) => {
    setSelectedIds((prev) => {
      if (prev.length <= MIN_BENCHMARK_CORPS) return prev;
      return prev.filter((id) => id !== corpId);
    });
  };

  const applyPreset = (preset: 'sector' | 'global' | 'king-iv') => {
    if (preset === 'sector') {
      setSelectedIds(
        pickDefaultBenchmarkCorporationIds(activeCorporation, allCorporations)
      );
      return;
    }
    if (preset === 'global') {
      const targetIds = ['alphabet', 'siemens', 'airbus', 'sony', 'lvmh'];
      const merged = [
        activeCorporation.id,
        ...targetIds.filter((id) => id !== activeCorporation.id),
      ]
        .filter((id) => allCorporations.some((c) => c.id === id))
        .slice(0, 5);
      setSelectedIds(merged);
      return;
    }
    const kingIvIds = ['standard-bank', 'firstrand', 'bidvest', 'mtn-group', 'naspers'];
    const merged = [
      activeCorporation.id,
      ...kingIvIds.filter((id) => id !== activeCorporation.id),
    ]
      .filter((id) => allCorporations.some((c) => c.id === id))
      .slice(0, 5);
    setSelectedIds(merged);
  };

  const handleExportCsv = () => {
    const visibleRows = matrix.rows.filter(
      (r) => sectionFilter === 'all' || r.group === sectionFilter
    );
    const header = [
      'Metric Category',
      'Metric',
      ...matrix.columns.map((c) => `${c.shortName} (${c.ticker})`),
      'Peer Average',
    ];
    const csvLines = [
      header.map(escapeCsvCell).join(','),
      ...visibleRows.map((row) =>
        [
          SECTION_HEADINGS[row.group],
          row.label,
          ...row.values.map((v) => v.displayValue),
          row.peerAverageDisplay,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `governance-benchmark-${activeCorporation.id}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      data-testid="governance-benchmark-table"
      aria-labelledby="governance-benchmark-heading"
      className="m3-glass-card p-6 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div>
          <h2
            id="governance-benchmark-heading"
            className="font-display text-base font-semibold text-slate-950"
          >
            Multi-Corporation Governance &amp; Diversity Benchmark
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Side-by-side comparison of governance scores, board composition, and executive diversity across{' '}
            <span className="font-mono tabular-nums">{matrix.columns.length}</span> selected corporations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Metric Group Segmented Filter */}
          <div
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
            role="group"
            aria-label="Benchmark metric groups"
          >
            {(
              [
                { key: 'all', label: 'All Metrics' },
                { key: 'governance', label: 'Governance Scores' },
                { key: 'board-composition', label: 'Board Composition' },
                { key: 'executive-diversity', label: 'Executive Diversity' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                data-testid={`benchmark-section-${tab.key}`}
                aria-pressed={sectionFilter === tab.key}
                onClick={() => setSectionFilter(tab.key)}
                className={`px-3 py-1 rounded-full font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  sectionFilter === tab.key
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="benchmark-export-csv-btn"
            onClick={handleExportCsv}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Peer Set Selector & Quick Presets */}
      <div className="mt-4 pb-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 font-medium">Selected Peers:</span>
          {matrix.columns.map((col) => {
            const canRemove = matrix.columns.length > MIN_BENCHMARK_CORPS;
            return (
              <span
                key={col.corporationId}
                data-testid={`benchmark-selected-chip-${col.corporationId}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${
                  col.isActiveCorporation
                    ? 'bg-indigo-50/90 border-indigo-200 text-indigo-950'
                    : 'bg-white/90 border-slate-200 text-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCorporation(col.corporationId)}
                  className="hover:underline whitespace-nowrap cursor-pointer"
                  title={`Switch active corporation to ${col.name}`}
                >
                  {col.shortName}
                </button>
                {canRemove && (
                  <button
                    type="button"
                    aria-label={`Remove ${col.shortName} from benchmark`}
                    onClick={() => handleRemoveCorporation(col.corporationId)}
                    className="text-slate-400 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            );
          })}

          {matrix.columns.length < MAX_BENCHMARK_CORPS && availableToAdd.length > 0 && (
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <Plus className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <select
                data-testid="benchmark-add-corp-select"
                aria-label="Add corporation to benchmark"
                value=""
                onChange={(e) => handleAddCorporation(e.target.value)}
                className="bg-white border border-slate-200 rounded-md px-2.5 py-1 text-xs font-medium text-slate-800 hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
              >
                <option value="">Add corporation ({matrix.columns.length}/{MAX_BENCHMARK_CORPS})</option>
                {availableToAdd.map((corp) => (
                  <option key={corp.id} value={corp.id}>
                    {corp.shortName} ({corp.ticker}) - {corp.country}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-400 mr-1">Presets:</span>
          <button
            type="button"
            data-testid="benchmark-preset-sector"
            onClick={() => applyPreset('sector')}
            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Sector Peers
          </button>
          <button
            type="button"
            data-testid="benchmark-preset-global"
            onClick={() => applyPreset('global')}
            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Global Leaders
          </button>
          <button
            type="button"
            data-testid="benchmark-preset-king-iv"
            onClick={() => applyPreset('king-iv')}
            className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            SA King IV
          </button>
        </div>
      </div>

      {/* 3-Column Benchmark KPI Summary Strip */}
      <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-200/70">
        <div>
          <dt className="text-xs text-slate-500">Governance Maturity Leader</dt>
          <dd
            data-testid="benchmark-gov-leader"
            className="mt-1 font-display text-lg font-semibold text-slate-950"
          >
            {matrix.topGovernanceCorpName}
          </dd>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            Peer avg {matrix.peerAvgGovernanceScore.toFixed(1)} / 100
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Executive Diversity Leader</dt>
          <dd
            data-testid="benchmark-diversity-leader"
            className="mt-1 font-display text-lg font-semibold text-emerald-800"
          >
            {matrix.topDiversityCorpName}
          </dd>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            Peer avg index {matrix.peerAvgExecDiversityIndex.toFixed(1)} / 100
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Peer Set Board Gender Avg.</dt>
          <dd
            data-testid="benchmark-board-women-avg"
            className="mt-1 font-mono text-lg font-semibold text-[#304FD6] tabular-nums"
          >
            {matrix.peerAvgBoardWomenPct.toFixed(1)}%{' '}
            <span className="text-xs font-sans font-normal text-slate-500">women on board</span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Across {matrix.columns.length} benchmarked corporations
          </div>
        </div>
      </dl>

      {/* Side-by-Side Tabular Benchmark Matrix */}
      <div className="mt-4 overflow-x-auto">
        <table
          data-testid="governance-benchmark-matrix"
          className="w-full min-w-[680px] border-collapse text-xs"
        >
          <thead>
            <tr className="border-b border-slate-200 text-left">
              <th
                scope="col"
                className="py-3 pr-4 font-display font-semibold text-slate-700 w-[230px]"
              >
                Benchmark Metric
              </th>
              {matrix.columns.map((col) => (
                <th
                  key={col.corporationId}
                  scope="col"
                  data-testid={`benchmark-col-header-${col.corporationId}`}
                  className={`py-3 px-3 text-right align-bottom min-w-[138px] ${
                    col.isActiveCorporation ? 'bg-indigo-50/55' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCorporation(col.corporationId)}
                    className="font-display font-semibold text-slate-950 hover:text-indigo-700 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    {col.shortName}
                  </button>
                  <div className="mt-0.5 font-mono text-[10px] font-normal text-slate-500 tabular-nums whitespace-nowrap">
                    {col.ticker} · {col.country}
                  </div>
                  {col.isActiveCorporation && (
                    <div className="mt-0.5 text-[10px] font-semibold text-indigo-700 whitespace-nowrap">
                      Active Corporation
                    </div>
                  )}
                </th>
              ))}
              <th
                scope="col"
                className="py-3 pl-3 text-right align-bottom font-display font-semibold text-slate-600 border-l border-slate-200/80"
              >
                Peer Avg
                <div className="mt-0.5 font-mono text-[10px] font-normal text-slate-400 tabular-nums">
                  n = {matrix.columns.length}
                </div>
              </th>
            </tr>
          </thead>

          <tbody>
            {visibleGroups.map((group) => {
              const groupRows = matrix.rows.filter((r) => r.group === group);
              return (
                <FragmentGroup
                  key={group}
                  heading={SECTION_HEADINGS[group]}
                  colSpan={matrix.columns.length + 2}
                  columns={matrix.columns}
                  rows={groupRows}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FragmentGroup({
  heading,
  colSpan,
  columns,
  rows,
}: {
  heading: string;
  colSpan: number;
  columns: ReturnType<typeof buildGovernanceBenchmarkMatrix>['columns'];
  rows: ReturnType<typeof buildGovernanceBenchmarkMatrix>['rows'];
}) {
  return (
    <>
      <tr className="bg-slate-50/90 border-y border-slate-200/80">
        <th
          colSpan={colSpan}
          scope="colgroup"
          className="py-2 px-2 text-left font-display text-[11px] font-semibold text-slate-800"
        >
          {heading}
        </th>
      </tr>
      {rows.map((row) => (
        <tr
          key={row.id}
          data-testid={`benchmark-row-${row.id}`}
          className="border-b border-slate-100 hover:bg-slate-50/60 transition-colors"
        >
          <th
            scope="row"
            className="py-2.5 pr-4 text-left font-medium text-slate-700"
          >
            {row.label}
          </th>

          {row.values.map((cell, idx) => {
            const col = columns[idx];
            const isNumeric = row.format !== 'text';
            return (
              <td
                key={`${row.id}-${cell.corporationId}`}
                className={`py-2.5 px-3 align-middle ${
                  isNumeric ? 'text-right font-mono tabular-nums' : 'text-right font-sans'
                } ${col?.isActiveCorporation ? 'bg-indigo-50/35' : ''}`}
              >
                <span
                  className={
                    cell.isLeader
                      ? 'font-semibold text-emerald-800'
                      : row.id === 'overall-governance-score' || row.id === 'exec-diversity-index'
                        ? 'font-semibold text-slate-950'
                        : 'text-slate-700'
                  }
                >
                  {cell.displayValue}
                </span>
                {cell.isLeader && (
                  <span className="ml-1.5 font-sans text-[10px] font-semibold text-emerald-700">
                    Top
                  </span>
                )}
              </td>
            );
          })}

          <td className="py-2.5 pl-3 text-right font-mono text-slate-600 tabular-nums border-l border-slate-200/80">
            {row.peerAverageDisplay}
          </td>
        </tr>
      ))}
    </>
  );
}
