import { AlertTriangle, ArrowUpRight, ShieldAlert, X } from 'lucide-react';
import type { RiskAlertNotification } from '../utils/riskNotifications';

interface RiskAlertToasterProps {
  alerts: RiskAlertNotification[];
  onDismiss: (alertId: string) => void;
  onDismissAll: () => void;
  onViewRiskSummary: (corporationId: string) => void;
}

export function RiskAlertToaster({
  alerts,
  onDismiss,
  onDismissAll,
  onViewRiskSummary,
}: RiskAlertToasterProps) {
  if (alerts.length === 0) return null;

  return (
    <section
      aria-label="Jurisdiction risk threshold alerts"
      data-testid="risk-alert-toaster"
      className="fixed top-16 right-4 z-50 w-[400px] max-w-[calc(100vw-2rem)] space-y-2.5 pointer-events-none"
    >
      {alerts.map((alert) => {
        const triggerBadge =
          alert.triggerAction === 'entity-added'
            ? 'Entity Added'
            : 'Relationship Modified';
        const formattedDelta = alert.delta >= 0 ? `+${alert.delta.toFixed(1)}` : alert.delta.toFixed(1);

        return (
          <div
            key={alert.id}
            role="alert"
            aria-live="assertive"
            data-testid="risk-alert-card"
            className="pointer-events-auto m3-glass-modal rounded-[24px] ring-1 ring-red-400/40 overflow-hidden"
          >
            {/* Subtle top hairline alert accent */}
            <div
              className="h-1 w-full bg-gradient-to-r from-red-500 via-rose-500 to-amber-500"
              aria-hidden="true"
            />

            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 w-8 h-8 rounded-full bg-red-500/12 border border-red-300/60 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-4 h-4 text-red-700" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
                        High Jurisdiction Risk Threshold Breached
                      </h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">{alert.corporationName}</span>
                      {' · '}
                      <span>{triggerBadge}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDismiss(alert.id)}
                  aria-label={`Dismiss risk alert for ${alert.corporationName}`}
                  className="inline-flex items-center justify-center w-7 h-7 -mr-1 -mt-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-white/75 shrink-0 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Score Shift Glass Strip */}
              <div className="mt-3 px-3.5 py-2.5 bg-red-50/75 border border-red-200/70 rounded-2xl flex items-center justify-between gap-3">
                <div className="text-xs text-red-900">
                  <span className="text-red-700/80">Aggregated Score</span>
                  <div
                    data-testid="risk-alert-score-shift"
                    className="mt-0.5 font-mono text-sm font-semibold text-red-950 tabular-nums"
                  >
                    {alert.previousScore.toFixed(1)} → {alert.newScore.toFixed(1)}
                    <span className="text-xs font-normal text-red-700"> / 100</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-xs font-semibold text-red-700 tabular-nums">
                    {formattedDelta} pts
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                    Threshold ≥ {alert.threshold}
                  </div>
                </div>
              </div>

              {/* Trigger & Top Driver Detail */}
              <div className="mt-2.5 text-xs text-slate-600 leading-relaxed space-y-1">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle
                    className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    Trigger: <span className="font-medium text-slate-900">{alert.triggerLabel}</span>
                  </span>
                </div>
                {alert.topDriverName && (
                  <p className="pl-5 text-[11px] text-slate-500">
                    Primary driver: {alert.topDriverName}
                    {alert.topDriverJurisdiction ? ` (${alert.topDriverJurisdiction})` : ''}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="mt-3 pt-2.5 border-t border-white/75 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onViewRiskSummary(alert.corporationId)}
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold"
                >
                  <span>Inspect Risk Summary</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(alert.id)}
                  className="px-2.5 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-white/70 transition-colors"
                >
                  Acknowledge
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {alerts.length > 1 && (
        <div className="flex justify-end pointer-events-auto">
          <button
            type="button"
            onClick={onDismissAll}
            className="m3-glass-chrome px-3 py-1 text-xs font-semibold text-slate-700 rounded-full hover:text-slate-950"
          >
            Dismiss all ({alerts.length})
          </button>
        </div>
      )}
    </section>
  );
}
