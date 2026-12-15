import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import type { EntityEquityValidationContext } from '../utils/equityValidation';

interface EntityEquityValidatorProps {
  validation: EntityEquityValidationContext;
  isDraftPreview?: boolean;
  onSelectEntity: (entityId: string) => void;
}

export function EntityEquityValidator({
  validation,
  isDraftPreview = false,
  onSelectEntity,
}: EntityEquityValidatorProps) {
  const {
    report,
    entityCircularLoops,
    entityStakeOverflow,
    incomingEquityTotalPct,
    incomingHolders,
    isEntityAffected,
  } = validation;

  const hasAnyCorpIssues = !report.isValid;
  const otherCorpLoops = report.circularLoops.filter(
    (loop) => !entityCircularLoops.some((l) => l.id === loop.id)
  );
  const otherCorpOverflows = report.stakeOverflows.filter(
    (ov) => ov.entityId !== entityStakeOverflow?.entityId
  );

  return (
    <section
      data-testid="equity-validation-panel"
      aria-label="Real-time equity ownership validation"
      className={
        hasAnyCorpIssues
          ? 'rounded-2xl p-3.5 border bg-red-50/75 border-red-200/90 space-y-2.5'
          : 'rounded-2xl p-3 border bg-white/65 border-white/90 space-y-1.5'
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {hasAnyCorpIssues ? (
            <AlertTriangle
              className="w-4 h-4 text-red-700 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="w-4 h-4 text-emerald-700 shrink-0"
              aria-hidden="true"
            />
          )}
          <h3 className="text-xs font-semibold text-slate-950 truncate">
            {isDraftPreview
              ? 'Live Draft Equity Validation'
              : 'Real-Time Equity Validation'}
          </h3>
        </div>

        <span
          data-testid="equity-validation-status"
          className={`font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 ${
            hasAnyCorpIssues ? 'text-red-800' : 'text-emerald-800'
          }`}
        >
          {hasAnyCorpIssues
            ? `${report.totalIssues} ${report.totalIssues === 1 ? 'Flag' : 'Flags'}`
            : 'Validated'}
        </span>
      </div>

      {/* Compact clean summary line when no violations exist */}
      {!hasAnyCorpIssues ? (
        <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>0 circular loops</span>
          <span aria-hidden="true">·</span>
          <span>All stakes ≤ 100%</span>
          {incomingHolders.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-800 tabular-nums">
                Incoming: {incomingEquityTotalPct}% ({incomingHolders.length}{' '}
                {incomingHolders.length === 1 ? 'holder' : 'holders'})
              </span>
            </>
          )}
        </div>
      ) : (
        <div
          role="alert"
          data-testid="equity-validation-alert"
          className="space-y-2"
        >
          <p className="text-[11px] text-red-900 leading-snug">
            {isDraftPreview
              ? 'Unsaved relationship edit triggers equity integrity violations:'
              : isEntityAffected
                ? 'Active ownership anomalies directly affect this entity:'
                : 'Corporation-wide equity anomalies detected in the ownership graph:'}
          </p>

          {/* Stake Overflow Violations (> 100%) */}
          {(entityStakeOverflow ? [entityStakeOverflow] : []).map((ov) => (
            <div
              key={`ov-${ov.entityId}`}
              data-testid={`equity-overflow-alert-${ov.entityId}`}
              className="rounded-xl bg-white/90 border border-red-200 p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-red-900 inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                  <span>Total Stake Overflow (&gt;100%)</span>
                </span>
                <span className="font-mono font-bold text-red-700 tabular-nums whitespace-nowrap">
                  {ov.totalStakePct}% (+{ov.overflowPct}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-700">
                <strong className="text-slate-950">{ov.entityName}</strong> exceeds 100% issued equity across{' '}
                {ov.holders.length} holders:
              </div>
              <ul className="space-y-1 pt-0.5">
                {ov.holders.map((holder) => (
                  <li
                    key={holder.edgeId}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectEntity(holder.holderId)}
                      className="text-left text-slate-800 hover:text-indigo-800 hover:underline truncate"
                    >
                      {holder.holderName}
                    </button>
                    <span className="font-mono font-semibold text-red-800 tabular-nums shrink-0">
                      {holder.ownershipPct}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Circular Ownership Loops */}
          {entityCircularLoops.map((loop) => (
            <div
              key={loop.id}
              data-testid={`equity-cycle-alert-${loop.id}`}
              className="rounded-xl bg-white/90 border border-red-200 p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-red-900 inline-flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5 text-red-700 shrink-0" aria-hidden="true" />
                  <span>
                    {loop.isSelfLoop
                      ? 'Self-Ownership Loop'
                      : 'Circular Ownership Loop'}
                  </span>
                </span>
                <span className="font-mono text-[10px] font-semibold text-red-700 tabular-nums whitespace-nowrap">
                  {loop.nodeIds.length}-node cycle
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-800 leading-relaxed break-words">
                {loop.formattedPath}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[11px]">
                {loop.nodeIds.map((nodeId, idx) => (
                  <button
                    key={`${loop.id}-${nodeId}`}
                    type="button"
                    onClick={() => onSelectEntity(nodeId)}
                    className="text-indigo-800 hover:underline font-medium"
                  >
                    Inspect {loop.nodeNames[idx]}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {/* Other Corporation-Wide Issues (when inspecting an unaffected entity) */}
          {(otherCorpOverflows.length > 0 || otherCorpLoops.length > 0) && (
            <div className="rounded-xl bg-white/75 border border-red-200/70 p-2 space-y-1 text-[11px]">
              <div className="font-semibold text-slate-800">
                Other flagged entities in corporation:
              </div>
              {otherCorpOverflows.map((ov) => (
                <div
                  key={`other-ov-${ov.entityId}`}
                  className="flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectEntity(ov.entityId)}
                    className="text-left text-red-900 hover:underline truncate"
                  >
                    {ov.entityName} · Stake overflow
                  </button>
                  <span className="font-mono font-semibold text-red-700 tabular-nums shrink-0">
                    {ov.totalStakePct}%
                  </span>
                </div>
              ))}
              {otherCorpLoops.map((loop) => (
                <div
                  key={`other-cycle-${loop.id}`}
                  className="flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => onSelectEntity(loop.nodeIds[0])}
                    className="text-left text-red-900 hover:underline truncate"
                  >
                    Cycle: {loop.nodeNames.join(' ↔ ')}
                  </button>
                  <span className="font-mono text-[10px] font-semibold text-red-700 shrink-0">
                    Loop
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
