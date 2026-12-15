import {
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  GitMerge,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  DEFAULT_MERGER_OPTIONS,
  MERGER_STRUCTURE_METADATA,
  pickDefaultTargetCorporationId,
  simulateStrategicMerger,
  type MergerSimulationOptions,
  type MergerStructureKind,
  type ProjectedMergerNode,
} from '../utils/strategicMergerSimulator';

interface StrategicMaSimulatorModalProps {
  isOpen: boolean;
  initialAcquirerId: string;
  corporations: Corporation[];
  onClose: () => void;
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

type StructureFilterTab = 'all' | 'subsidiaries' | 'leadership' | 'interlocks';

const STRUCTURE_MODES: MergerStructureKind[] = [
  'full-acquisition',
  'merger-of-equals',
  'majority-control',
];

export function StrategicMaSimulatorModal({
  isOpen,
  initialAcquirerId,
  corporations,
  onClose,
  onJumpToEntity,
}: StrategicMaSimulatorModalProps) {
  const [acquirerId, setAcquirerId] = useState<string>(initialAcquirerId);
  const [targetId, setTargetId] = useState<string>(() => {
    const acq =
      corporations.find((c) => c.id === initialAcquirerId) ?? corporations[0];
    return pickDefaultTargetCorporationId(acq, corporations);
  });
  const [options, setOptions] = useState<MergerSimulationOptions>(
    DEFAULT_MERGER_OPTIONS
  );
  const [structureTab, setStructureTab] = useState<StructureFilterTab>('all');

  useEffect(() => {
    if (!isOpen) return;
    const acq =
      corporations.find((c) => c.id === initialAcquirerId) ?? corporations[0];
    setAcquirerId(acq.id);
    setTargetId((prev) => {
      if (prev && prev !== acq.id && corporations.some((c) => c.id === prev)) {
        return prev;
      }
      return pickDefaultTargetCorporationId(acq, corporations);
    });
    setStructureTab('all');
  }, [isOpen, initialAcquirerId, corporations]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const acquirerCorp = useMemo(
    () => corporations.find((c) => c.id === acquirerId) ?? corporations[0],
    [corporations, acquirerId]
  );

  const targetCorp = useMemo(() => {
    const found = corporations.find((c) => c.id === targetId && c.id !== acquirerCorp.id);
    if (found) return found;
    const fallbackId = pickDefaultTargetCorporationId(acquirerCorp, corporations);
    return corporations.find((c) => c.id === fallbackId) ?? corporations[0];
  }, [corporations, targetId, acquirerCorp]);

  const result = useMemo(
    () =>
      simulateStrategicMerger(acquirerCorp, targetCorp, corporations, options),
    [acquirerCorp, targetCorp, corporations, options]
  );

  const filteredNodes = useMemo<ProjectedMergerNode[]>(() => {
    const all = result.projectedStructure.nodes;
    if (structureTab === 'subsidiaries') {
      return all.filter((n) => n.type === 'subsidiary');
    }
    if (structureTab === 'leadership') {
      return all.filter((n) => n.type === 'board' || n.type === 'executive');
    }
    if (structureTab === 'interlocks') {
      return all.filter((n) => n.type === 'partner' || n.isSharedInterlock);
    }
    return all;
  }, [result.projectedStructure.nodes, structureTab]);

  if (!isOpen) return null;

  const handleSelectAcquirer = (nextAcquirerId: string) => {
    if (nextAcquirerId === targetCorp.id) {
      // Swap cleanly when user chooses the current target as acquirer
      setTargetId(acquirerCorp.id);
    }
    setAcquirerId(nextAcquirerId);
  };

  const handleSwapRoles = () => {
    const prevAcq = acquirerCorp.id;
    const prevTgt = targetCorp.id;
    setAcquirerId(prevTgt);
    setTargetId(prevAcq);
  };

  return (
    <div
      data-testid="strategic-ma-simulator-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="strategic-ma-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-slate-900">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 bg-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
              <h2
                id="strategic-ma-modal-title"
                className="font-display text-lg font-bold text-slate-950 tracking-tight"
              >
                Strategic M&amp;A Simulator
              </h2>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span>Pro-Forma Entity Consolidation</span>
              <span aria-hidden="true">·</span>
              <span>Post-Merger Market Share &amp; HHI</span>
              <span aria-hidden="true">·</span>
              <span>Combined 6-Axis Governance</span>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-strategic-ma-modal-btn"
            aria-label="Close Strategic M&A Simulator"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Deal Selector & Policy Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-end">
              <div className="lg:col-span-5">
                <label
                  htmlFor="ma-sim-acquirer-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Acquirer / Lead Corporation
                </label>
                <select
                  id="ma-sim-acquirer-select"
                  data-testid="ma-sim-acquirer-select"
                  value={acquirerCorp.id}
                  onChange={(e) => handleSelectAcquirer(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {corporations.map((corp) => (
                    <option key={corp.id} value={corp.id}>
                      {corp.name} ({corp.ticker}) · {corp.marketSharePct.toFixed(1)}% share
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-1 flex justify-center">
                <button
                  type="button"
                  data-testid="ma-sim-swap-btn"
                  onClick={handleSwapRoles}
                  title="Swap Acquirer and Target roles"
                  aria-label="Swap Acquirer and Target corporations"
                  className="w-full lg:w-10 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="lg:hidden">Swap Roles</span>
                </button>
              </div>

              <div className="lg:col-span-5">
                <label
                  htmlFor="ma-sim-target-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Target / Merger Counterparty
                </label>
                <select
                  id="ma-sim-target-select"
                  data-testid="ma-sim-target-select"
                  value={targetCorp.id}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {corporations.map((corp) => (
                    <option
                      key={corp.id}
                      value={corp.id}
                      disabled={corp.id === acquirerCorp.id}
                    >
                      {corp.name} ({corp.ticker}) · {corp.marketSharePct.toFixed(1)}% share
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Transaction Architecture & Governance Levers */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Transaction legal structure"
                className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/75 rounded-lg"
              >
                {STRUCTURE_MODES.map((kind) => {
                  const isActive = options.structureKind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      data-testid={`ma-structure-${kind}`}
                      aria-pressed={isActive}
                      onClick={() =>
                        setOptions((prev) => ({ ...prev, structureKind: kind }))
                      }
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {MERGER_STRUCTURE_METADATA[kind].shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="ma-opt-harmonize-gov"
                    checked={options.harmonizeBestGovernance}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        harmonizeBestGovernance: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-medium">Harmonize Best Governance</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    data-testid="ma-opt-divest-risk"
                    checked={options.divestHighRiskOverlap}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        divestHighRiskOverlap: e.target.checked,
                      }))
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-medium">Divest High-Risk Units (&ge;70)</span>
                </label>
              </div>
            </div>
          </div>

          {/* 4-Column Pro-Forma KPI Strip */}
          <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-white">
            <div className="px-4 py-3.5">
              <dt className="text-xs text-slate-500">Post-Merger Market Share</dt>
              <dd
                data-testid="ma-sim-post-market-share"
                className="mt-1 font-mono text-xl font-semibold text-indigo-700 tabular-nums"
              >
                {result.postMergerMarketSharePct.toFixed(1)}%
              </dd>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                {result.marketShareDeltaPct >= 0 ? '+' : ''}
                {result.marketShareDeltaPct.toFixed(1)}% vs {result.acquirer.shortName} · +
                {result.hhiDeltaPoints} HHI
              </div>
            </div>

            <div className="px-4 py-3.5">
              <dt className="text-xs text-slate-500">Combined Governance Score</dt>
              <dd
                data-testid="ma-sim-combined-governance"
                className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
              >
                {result.combinedGovernanceScore.toFixed(1)}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </dd>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                {result.combinedGovernanceTier} ·{' '}
                {result.governanceDeltaVsAcquirer >= 0 ? '+' : ''}
                {result.governanceDeltaVsAcquirer.toFixed(1)} pts vs standalone
              </div>
            </div>

            <div className="px-4 py-3.5">
              <dt className="text-xs text-slate-500">Pro-Forma Combined Scale</dt>
              <dd
                data-testid="ma-sim-combined-scale"
                className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
              >
                {result.formattedCombinedMarketCap}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                Rev {result.formattedCombinedRevenue} · Split{' '}
                {result.acquirerEquityWeightPct.toFixed(0)}/
                {result.targetEquityWeightPct.toFixed(0)}
              </div>
            </div>

            <div className="px-4 py-3.5">
              <dt className="text-xs text-slate-500">Consolidated Jurisdiction Risk</dt>
              <dd
                data-testid="ma-sim-combined-risk"
                className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
                  result.combinedRiskScore >= 70
                    ? 'text-red-700'
                    : result.combinedRiskScore >= 40
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {result.combinedRiskScore.toFixed(1)}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </dd>
              <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                {result.combinedRiskBandLabel} ·{' '}
                {result.riskDeltaVsAcquirer >= 0 ? '+' : ''}
                {result.riskDeltaVsAcquirer.toFixed(1)} pts delta
              </div>
            </div>
          </dl>

          {/* Two-Column Analytical Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Projected Post-Merger Entity Structure */}
            <section
              data-testid="ma-sim-projected-structure"
              aria-labelledby="projected-structure-heading"
              className="lg:col-span-7 border border-slate-200 rounded-xl bg-white overflow-hidden"
            >
              <div className="px-4 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3
                    id="projected-structure-heading"
                    className="font-display text-sm font-semibold text-slate-950 flex items-center gap-1.5"
                  >
                    <Building2 className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                    <span>Projected Post-Merger Entity Structure</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {result.consolidationTypeLabel} · {result.addressableSegmentLabel}
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {result.projectedStructure.totalConsolidatedEntities} active nodes
                </span>
              </div>

              {/* Architectural Hierarchy Diagram */}
              <div className="p-4 bg-slate-50/70 border-b border-slate-200 space-y-3">
                {/* Surviving / NewCo Root Holding */}
                <div className="bg-white border border-indigo-200 rounded-lg p-3.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-display text-sm font-bold text-slate-950">
                      {result.projectedStructure.parentTitle}
                    </span>
                    <span className="font-mono text-xs text-indigo-700 tabular-nums">
                      {result.structureLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {result.projectedStructure.parentSubtitle}
                  </p>
                  <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-600 tabular-nums">
                    <span>
                      {result.projectedStructure.activeSubsidiaryCount} subsidiaries
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{result.projectedStructure.unifiedBoardSeats} board seats</span>
                    <span aria-hidden="true">·</span>
                    <span>{result.projectedStructure.executiveBenchCount} executives</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {result.projectedStructure.partnerAndInvestorCount} partners
                    </span>
                    {result.projectedStructure.divestedUnitCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-semibold">
                          {result.projectedStructure.divestedUnitCount} divested
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Two-Branch Operating Group Split */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white border border-slate-200 rounded-lg p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {result.acquirer.shortName} Core Tier
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {result.acquirerEquityWeightPct.toFixed(0)}% equity
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                      Val {result.acquirer.valuationLabel} · Gov{' '}
                      {result.acquirer.governanceScore.toFixed(1)} · Risk{' '}
                      {result.acquirer.riskScore.toFixed(1)}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {result.target.shortName} Integrated Tier
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {options.structureKind === 'majority-control'
                          ? '65% Stake'
                          : options.structureKind === 'full-acquisition'
                            ? '100% Sub'
                            : `${result.targetEquityWeightPct.toFixed(0)}% equity`}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                      Val {result.target.valuationLabel} · Gov{' '}
                      {result.target.governanceScore.toFixed(1)} · Risk{' '}
                      {result.target.riskScore.toFixed(1)}
                    </div>
                  </div>
                </div>

                {result.projectedStructure.sharedInterlockCount > 0 && (
                  <div className="bg-indigo-50/65 border border-indigo-200/80 rounded-lg px-3 py-2 text-xs text-indigo-950">
                    <span className="font-semibold">
                      {result.projectedStructure.sharedInterlockCount} Shared Institutional
                      / Partner Interlock
                      {result.projectedStructure.sharedInterlockCount === 1 ? '' : 's'}{' '}
                      Consolidated:
                    </span>{' '}
                    <span className="text-indigo-900">
                      {result.projectedStructure.sharedInterlockNames.join(' · ')}
                    </span>
                  </div>
                )}
              </div>

              {/* Filter Tabs & Consolidated Entity Roster */}
              <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="Filter projected entities"
                  className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs"
                >
                  {(
                    [
                      { key: 'all', label: 'All Units' },
                      { key: 'subsidiaries', label: 'Subsidiaries' },
                      { key: 'leadership', label: 'Board & Execs' },
                      { key: 'interlocks', label: 'Partners & Interlocks' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStructureTab(tab.key)}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        structureTab === tab.key
                          ? 'bg-white text-slate-950 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  Showing {filteredNodes.length}
                </span>
              </div>

              <ul className="divide-y divide-slate-100 max-h-[290px] overflow-y-auto">
                {filteredNodes.map((node) => {
                  const isDivested = node.integrationStatus === 'Divested / Carve-Out';
                  return (
                    <li
                      key={node.id}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                        isDivested ? 'bg-amber-50/40 opacity-75' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToEntity(node.originCorpId, node.entityId);
                              onClose();
                            }}
                            className={`font-semibold text-left truncate hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer ${
                              isDivested
                                ? 'line-through text-slate-500'
                                : 'text-slate-900'
                            }`}
                          >
                            <span className="truncate">{node.name}</span>
                            <ArrowUpRight
                              className="w-3 h-3 text-slate-400 shrink-0"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">
                            {node.originShortName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{node.roleOrSector}</span>
                          <span aria-hidden="true">·</span>
                          <span>{node.jurisdiction}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0 font-mono text-[11px] tabular-nums">
                        <div
                          className={`font-sans font-medium ${
                            isDivested
                              ? 'text-amber-800'
                              : node.isSharedInterlock
                                ? 'text-indigo-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {node.integrationStatus}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {node.postMergerOwnershipPct !== undefined
                            ? `${node.postMergerOwnershipPct}% stake · `
                            : ''}
                          Risk {node.riskScore}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Right Column: Combined 6-Axis Governance & Antitrust Scrutiny */}
            <div className="lg:col-span-5 space-y-4">
              <section
                aria-labelledby="combined-gov-heading"
                className="border border-slate-200 rounded-xl bg-white p-4"
              >
                <div className="pb-3 border-b border-slate-200 flex items-baseline justify-between gap-2">
                  <div>
                    <h3
                      id="combined-gov-heading"
                      className="font-display text-sm font-semibold text-slate-950 flex items-center gap-1.5"
                    >
                      <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                      <span>Combined 6-Axis Governance Profile</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {result.acquirer.shortName} vs {result.target.shortName} vs Pro-Forma
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                    {result.combinedGovernanceScore.toFixed(1)} / 100
                  </span>
                </div>

                <div className="mt-3 space-y-3">
                  {result.governanceAxes.map((axis) => (
                    <div key={axis.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800">
                          {axis.indicator}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-600">
                          <span className="text-slate-400">
                            {axis.acquirerScore} / {axis.targetScore} →{' '}
                          </span>
                          <span className="font-semibold text-slate-950">
                            {axis.combinedScore}
                          </span>{' '}
                          <span
                            className={
                              axis.deltaVsAcquirer >= 0
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }
                          >
                            ({axis.deltaVsAcquirer >= 0 ? '+' : ''}
                            {axis.deltaVsAcquirer})
                          </span>
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="h-2 w-full rounded-xs overflow-hidden block"
                      >
                        <rect x="0" y="0" width="100" height="6" className="fill-slate-100" />
                        <rect
                          x="0"
                          y="0"
                          width={axis.combinedScore}
                          height="6"
                          className="fill-indigo-600"
                        />
                      </svg>
                    </div>
                  ))}
                </div>
              </section>

              <section
                aria-labelledby="antitrust-assessment-heading"
                className="border border-slate-200 rounded-xl bg-slate-50/80 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id="antitrust-assessment-heading"
                    className="font-display text-xs font-semibold text-slate-900 flex items-center gap-1.5"
                  >
                    <Scale className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
                    <span>Antitrust &amp; Legal Integration Notes</span>
                  </h3>
                  <span
                    data-testid="ma-sim-antitrust-status"
                    className={`text-xs font-semibold ${
                      result.antitrustScrutiny === 'Phase II In-Depth Review'
                        ? 'text-red-700'
                        : result.antitrustScrutiny === 'Conditional Remedies'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {result.antitrustScrutiny}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {result.antitrustSummary}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-200">
                  {result.projectedStructure.legalArchitectureNote}
                </p>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
