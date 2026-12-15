import { ArrowLeftRight, ArrowUpRight, Scale, X } from 'lucide-react';
import { useMemo } from 'react';
import type { CorporateEntity, Corporation, EntityType } from '../types/corporate';
import {
  buildEntityQuickCompare,
  suggestQuickComparePeers,
} from '../utils/entityQuickCompare';
import { ENTITY_VISUALS } from '../utils/entityStyles';

interface EntityQuickCompareProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  compareEntityId: string;
  onCompareEntityChange: (entityId: string) => void;
  onSelectEntity: (entityId: string) => void;
  onSwapEntities: (nextPrimaryId: string, nextCompareId: string) => void;
}

const GROUP_ORDER: Array<{ type: EntityType; label: string }> = [
  { type: 'parent', label: 'Parent Holding' },
  { type: 'subsidiary', label: 'Subsidiaries' },
  { type: 'partner', label: 'Partners & Stakeholders' },
  { type: 'executive', label: 'Executives' },
  { type: 'board', label: 'Board of Directors' },
];

function getRiskTextClass(tierKey: string): string {
  if (tierKey === 'risk-elevated') return 'text-red-700';
  if (tierKey === 'risk-moderate') return 'text-amber-700';
  return 'text-emerald-700';
}

export function EntityQuickCompare({
  corporation,
  selectedEntity,
  compareEntityId,
  onCompareEntityChange,
  onSelectEntity,
  onSwapEntities,
}: EntityQuickCompareProps) {
  const otherEntities = useMemo(
    () => corporation.entities.filter((e) => e.id !== selectedEntity.id),
    [corporation.entities, selectedEntity.id]
  );

  const groupedOptions = useMemo(() => {
    return GROUP_ORDER.map((grp) => ({
      ...grp,
      items: otherEntities.filter((e) => e.type === grp.type),
    })).filter((grp) => grp.items.length > 0);
  }, [otherEntities]);

  const suggestedPeers = useMemo(
    () => suggestQuickComparePeers(corporation, selectedEntity, 3),
    [corporation, selectedEntity]
  );

  const comparedEntity = useMemo(
    () => otherEntities.find((e) => e.id === compareEntityId) ?? null,
    [otherEntities, compareEntityId]
  );

  const comparison = useMemo(() => {
    if (!comparedEntity) return null;
    return buildEntityQuickCompare(corporation, selectedEntity, comparedEntity);
  }, [corporation, selectedEntity, comparedEntity]);

  if (otherEntities.length === 0) {
    return null;
  }

  return (
    <section
      id="entity-quick-compare-section"
      data-testid="entity-quick-compare"
      aria-label="Entity Quick-Compare"
      className="pt-4 border-t border-slate-200 space-y-2.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
          <Scale className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
          <span>Entity Quick-Compare</span>
        </h3>
        {comparedEntity && (
          <button
            type="button"
            data-testid="quick-compare-clear-btn"
            onClick={() => onCompareEntityChange('')}
            aria-label="Clear entity comparison"
            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <span>Clear</span>
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Entity Picker */}
      <div>
        <label
          htmlFor="quick-compare-select"
          className="block text-[11px] text-slate-500 mb-1"
        >
          Compare {selectedEntity.name} against another entity
        </label>
        <div className="flex items-center gap-1.5">
          <select
            id="quick-compare-select"
            data-testid="quick-compare-select"
            value={comparedEntity ? comparedEntity.id : ''}
            onChange={(e) => onCompareEntityChange(e.target.value)}
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white/85 border border-slate-200/90 rounded-lg text-slate-800 focus:bg-white focus:border-indigo-600 focus:outline-none"
          >
            <option value="">Select peer from current graph...</option>
            {groupedOptions.map((group) => (
              <optgroup key={group.type} label={group.label}>
                {group.items.map((entity) => (
                  <option key={entity.id} value={entity.id}>
                    {entity.name} ({ENTITY_VISUALS[entity.type].shortLabel})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {comparedEntity && (
            <button
              type="button"
              data-testid="quick-compare-swap-btn"
              onClick={() => onSwapEntities(comparedEntity.id, selectedEntity.id)}
              title="Swap primary and compared entities"
              aria-label={`Swap ${selectedEntity.name} and ${comparedEntity.name}`}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/85 border border-slate-200/90 text-slate-600 hover:text-indigo-700 hover:border-indigo-400 transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Quick-Pick Peers when Empty */}
      {!comparison ? (
        <div className="space-y-1.5">
          <p className="text-[11px] text-slate-500 leading-snug">
            Quick-pick a peer to compare risk scores, ownership stakes, and jurisdictions:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggestedPeers.map((peer) => (
              <button
                key={peer.id}
                type="button"
                data-testid={`quick-compare-suggest-${peer.id}`}
                onClick={() => onCompareEntityChange(peer.id)}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white/80 border border-slate-200/90 hover:border-indigo-400 hover:text-indigo-900 rounded-md transition-colors truncate max-w-[148px] cursor-pointer"
              >
                vs {peer.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Side-by-Side Comparison Table */}
          <div className="rounded-xl bg-white/85 border border-slate-200/90 overflow-hidden">
            <table
              data-testid="quick-compare-table"
              className="w-full table-fixed border-collapse text-left"
            >
              <colgroup>
                <col className="w-[74px]" />
                <col className="w-[calc((100%-74px)/2)]" />
                <col className="w-[calc((100%-74px)/2)]" />
              </colgroup>
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/85">
                  <th
                    scope="col"
                    className="py-2 pl-2.5 pr-1.5 text-[10px] font-semibold text-slate-500 align-bottom"
                  >
                    Metric
                  </th>
                  <th
                    scope="col"
                    className="py-2 px-2 text-[11px] font-semibold text-indigo-950 border-l border-slate-200/70 align-bottom"
                  >
                    <div className="text-[9px] font-medium text-indigo-600">Selected</div>
                    <div className="truncate" title={comparison.primary.entity.name}>
                      {comparison.primary.entity.name}
                    </div>
                  </th>
                  <th
                    scope="col"
                    className="py-2 pl-2 pr-2.5 text-[11px] font-semibold text-slate-900 border-l border-slate-200/70 align-bottom"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-medium text-slate-500">Compared</span>
                      <button
                        type="button"
                        data-testid="quick-compare-inspect-btn"
                        onClick={() => onSelectEntity(comparison.compared.entity.id)}
                        aria-label={`Inspect ${comparison.compared.entity.name}`}
                        className="inline-flex items-center text-[9px] font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-2.5 h-2.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="truncate" title={comparison.compared.entity.name}>
                      {comparison.compared.entity.name}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {/* Row 1: Risk Score */}
                <tr data-testid="quick-compare-row-risk">
                  <th
                    scope="row"
                    className="py-2 pl-2.5 pr-1.5 font-medium text-slate-500 align-top"
                  >
                    Risk Score
                  </th>
                  <td className="py-2 px-2 border-l border-slate-100 align-top">
                    <div
                      data-testid="quick-compare-primary-risk"
                      className={`font-mono text-xs font-semibold tabular-nums ${getRiskTextClass(
                        comparison.primary.riskTierKey
                      )}`}
                    >
                      {comparison.primary.riskScore}
                      <span className="text-[10px] font-normal text-slate-400">/100</span>
                    </div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      {comparison.primary.riskTierLabel}
                    </div>
                  </td>
                  <td className="py-2 pl-2 pr-2.5 border-l border-slate-100 align-top">
                    <div
                      data-testid="quick-compare-target-risk"
                      className={`font-mono text-xs font-semibold tabular-nums ${getRiskTextClass(
                        comparison.compared.riskTierKey
                      )}`}
                    >
                      {comparison.compared.riskScore}
                      <span className="text-[10px] font-normal text-slate-400">/100</span>
                    </div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      {comparison.compared.riskTierLabel}
                    </div>
                  </td>
                </tr>

                {/* Row 2: Ownership % */}
                <tr data-testid="quick-compare-row-ownership">
                  <th
                    scope="row"
                    className="py-2 pl-2.5 pr-1.5 font-medium text-slate-500 align-top"
                  >
                    Ownership
                  </th>
                  <td className="py-2 px-2 border-l border-slate-100 align-top">
                    <div
                      data-testid="quick-compare-primary-ownership"
                      className="font-mono text-xs font-semibold text-slate-900 tabular-nums"
                    >
                      {comparison.primary.ownershipDisplay}
                    </div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">
                      {comparison.primary.ownershipDetail}
                    </div>
                  </td>
                  <td className="py-2 pl-2 pr-2.5 border-l border-slate-100 align-top">
                    <div
                      data-testid="quick-compare-target-ownership"
                      className="font-mono text-xs font-semibold text-slate-900 tabular-nums"
                    >
                      {comparison.compared.ownershipDisplay}
                    </div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">
                      {comparison.compared.ownershipDetail}
                    </div>
                  </td>
                </tr>

                {/* Row 3: Jurisdiction */}
                <tr data-testid="quick-compare-row-jurisdiction">
                  <th
                    scope="row"
                    className="py-2 pl-2.5 pr-1.5 font-medium text-slate-500 align-top"
                  >
                    Jurisdiction
                  </th>
                  <td
                    data-testid="quick-compare-primary-jurisdiction"
                    className="py-2 px-2 border-l border-slate-100 align-top text-slate-800 leading-snug break-words"
                  >
                    {comparison.primary.jurisdiction}
                  </td>
                  <td
                    data-testid="quick-compare-target-jurisdiction"
                    className="py-2 pl-2 pr-2.5 border-l border-slate-100 align-top text-slate-800 leading-snug break-words"
                  >
                    {comparison.compared.jurisdiction}
                  </td>
                </tr>

                {/* Row 4: Sector / Role */}
                <tr data-testid="quick-compare-row-sector">
                  <th
                    scope="row"
                    className="py-2 pl-2.5 pr-1.5 font-medium text-slate-500 align-top"
                  >
                    Sector
                  </th>
                  <td className="py-2 px-2 border-l border-slate-100 align-top text-slate-700 leading-snug break-words">
                    <div>{comparison.primary.entity.roleOrSector}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {ENTITY_VISUALS[comparison.primary.entity.type].shortLabel}
                    </div>
                  </td>
                  <td className="py-2 pl-2 pr-2.5 border-l border-slate-100 align-top text-slate-700 leading-snug break-words">
                    <div>{comparison.compared.entity.roleOrSector}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {ENTITY_VISUALS[comparison.compared.entity.type].shortLabel}
                    </div>
                  </td>
                </tr>

                {/* Row 5: Links & Screening */}
                <tr data-testid="quick-compare-row-links">
                  <th
                    scope="row"
                    className="py-2 pl-2.5 pr-1.5 font-medium text-slate-500 align-top"
                  >
                    Links
                  </th>
                  <td className="py-2 px-2 border-l border-slate-100 align-top">
                    <div className="font-mono text-[11px] font-medium text-slate-800 tabular-nums">
                      {comparison.primary.directConnectionCount} links
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        comparison.primary.hasSanctionsAlert
                          ? 'text-red-700 font-medium'
                          : 'text-emerald-700'
                      }`}
                    >
                      {comparison.primary.sanctionsStatusLabel}
                    </div>
                  </td>
                  <td className="py-2 pl-2 pr-2.5 border-l border-slate-100 align-top">
                    <div className="font-mono text-[11px] font-medium text-slate-800 tabular-nums">
                      {comparison.compared.directConnectionCount} links
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        comparison.compared.hasSanctionsAlert
                          ? 'text-red-700 font-medium'
                          : 'text-emerald-700'
                      }`}
                    >
                      {comparison.compared.sanctionsStatusLabel}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Unboxed Delta Summary Line */}
          <div
            data-testid="quick-compare-summary"
            className="rounded-lg bg-slate-50/90 border border-slate-200/80 px-2.5 py-2 text-[11px] text-slate-600 space-y-1 leading-snug"
          >
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold text-slate-800">
                {comparison.riskDeltaSummary}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{comparison.jurisdictionComparisonLabel}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] text-slate-500">
              <span>{comparison.ownershipDeltaSummary}</span>
              {comparison.shortestPathHops !== null && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-mono tabular-nums">
                    {comparison.isDirectlyLinked
                      ? 'Direct link (1 hop)'
                      : `${comparison.shortestPathHops} hops apart`}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
