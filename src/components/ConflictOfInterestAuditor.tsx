import { AlertTriangle, ArrowUpRight, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  auditConflictsOfInterest,
  type ConflictSeverity,
  type ConflictVectorKind,
} from '../utils/conflictOfInterestAuditor';

interface ConflictOfInterestAuditorProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  onJumpToEntity: (corporationId: string, entityId: string) => void;
  onSelectCorporation: (corporationId: string) => void;
}

type VectorFilter = 'all' | ConflictVectorKind;

function getSeverityTextClasses(severity: ConflictSeverity): string {
  switch (severity) {
    case 'critical':
      return 'text-red-700 font-semibold';
    case 'elevated':
      return 'text-amber-700 font-semibold';
    case 'monitor':
      return 'text-slate-600 font-medium';
  }
}

function getSeverityLabel(severity: ConflictSeverity): string {
  switch (severity) {
    case 'critical':
      return 'Critical Conflict';
    case 'elevated':
      return 'Elevated Overlap';
    case 'monitor':
      return 'Governance Monitor';
  }
}

export function ConflictOfInterestAuditor({
  corporation,
  allCorporations,
  onJumpToEntity,
  onSelectCorporation,
}: ConflictOfInterestAuditorProps) {
  const [vectorFilter, setVectorFilter] = useState<VectorFilter>('all');

  const report = useMemo(
    () => auditConflictsOfInterest(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const visibleAlerts = useMemo(() => {
    if (vectorFilter === 'all') return report.alerts;
    return report.alerts.filter((a) => a.vectorKind === vectorFilter);
  }, [report.alerts, vectorFilter]);

  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(
    report.alerts[0]?.id ?? null
  );

  useEffect(() => {
    setVectorFilter('all');
    setSelectedAlertId(report.alerts[0]?.id ?? null);
  }, [corporation.id, report.alerts]);

  const activeAlert = useMemo(
    () =>
      visibleAlerts.find((a) => a.id === selectedAlertId) ??
      visibleAlerts[0] ??
      null,
    [visibleAlerts, selectedAlertId]
  );

  return (
    <section
      data-testid="conflict-of-interest-auditor"
      aria-labelledby="coi-auditor-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header & Vector Filter */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" aria-hidden="true" />
            <h2
              id="coi-auditor-heading"
              className="font-display text-sm font-semibold text-slate-950"
            >
              Conflict of Interest Auditor
            </h2>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>Automated Interlocks &amp; Joint Venture Competitor Scan</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {report.totalAlerts} flagged ties
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {report.sharedBoardCount} board / consortium overlaps
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter conflict alerts by vector"
          className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
        >
          {(
            [
              { key: 'all', label: 'All Alerts' },
              { key: 'shared-board-interlock', label: 'Shared Board' },
              { key: 'competitor-joint-venture', label: 'Joint Ventures' },
              { key: 'common-institutional-voting', label: 'Voting Blocs' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              data-testid={`coi-filter-${tab.key}`}
              aria-pressed={vectorFilter === tab.key}
              onClick={() => setVectorFilter(tab.key)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                vectorFilter === tab.key
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column Exposure Summary Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200">
        <div className="px-5 py-3.5">
          <dt className="text-xs text-slate-500">Conflict Exposure Score</dt>
          <dd
            data-testid="coi-exposure-score"
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              report.overallExposureScore >= 75
                ? 'text-red-700'
                : report.overallExposureScore >= 55
                  ? 'text-amber-700'
                  : 'text-slate-900'
            }`}
          >
            {report.overallExposureScore}
            <span className="text-sm font-normal text-slate-400"> / 100</span>
          </dd>
          <div className="mt-0.5 text-xs text-slate-500">
            Interlock &amp; JV rivalry index
          </div>
        </div>

        <div className="px-5 py-3.5">
          <dt className="text-xs text-slate-500">Critical Board / Rival Alerts</dt>
          <dd
            data-testid="coi-critical-count"
            className="mt-1 font-mono text-xl font-semibold text-red-700 tabular-nums"
          >
            {report.criticalCount}
          </dd>
          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {report.elevatedCount} elevated · {report.monitorCount} monitored
          </div>
        </div>

        <div className="px-5 py-3.5">
          <dt className="text-xs text-slate-500">Shared Board / Consortium</dt>
          <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
            {report.sharedBoardCount}
          </dd>
          <div className="mt-0.5 text-xs text-slate-500">
            Cross-seated governance links
          </div>
        </div>

        <div className="px-5 py-3.5">
          <dt className="text-xs text-slate-500">Competitor Joint Ventures</dt>
          <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
            {report.competitorJvCount}
          </dd>
          <div className="mt-0.5 text-xs text-slate-500">
            Co-ventures with commercial peers
          </div>
        </div>
      </dl>

      {/* Main Split: Clickable Alert List + Selected Conflict Forensic Dossier */}
      {visibleAlerts.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-600">
          <p>No conflict alerts match the selected filter vector.</p>
          <button
            type="button"
            onClick={() => setVectorFilter('all')}
            className="mt-2 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
          >
            Show all {report.totalAlerts} conflict alerts
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Clickable Alert List */}
          <ul
            data-testid="coi-alert-list"
            aria-label="Flagged conflict of interest alerts"
            className="lg:col-span-7 divide-y divide-slate-100 max-h-[380px] overflow-y-auto"
          >
            {visibleAlerts.map((alert) => {
              const isSelected = activeAlert?.id === alert.id;
              return (
                <li key={alert.id}>
                  <button
                    type="button"
                    data-testid={`coi-alert-item-${alert.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedAlertId(alert.id)}
                    className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                      isSelected ? 'bg-indigo-50/65' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className={getSeverityTextClasses(alert.severity)}>
                          {getSeverityLabel(alert.severity)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-600">{alert.vectorLabel}</span>
                        {alert.isDirectSectorCompetitor && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-red-700 font-medium">
                              Direct Sector Rival
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-1 text-xs font-semibold text-slate-950 leading-snug">
                        {alert.headline}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                        <span>Counterparty: {alert.competitorName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {alert.exposureMetric}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                      <span
                        className={`font-semibold ${
                          alert.severity === 'critical'
                            ? 'text-red-700'
                            : alert.severity === 'elevated'
                              ? 'text-amber-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {alert.severityScore}
                      </span>
                      <span className="text-[11px] text-slate-400">/100</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Right: Forensic Conflict Detail & Navigation Actions */}
          {activeAlert && (
            <div
              data-testid="coi-selected-detail"
              className="lg:col-span-5 p-5 bg-slate-50/55 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          activeAlert.severity === 'critical'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                        aria-hidden="true"
                      />
                      <span className={getSeverityTextClasses(activeAlert.severity)}>
                        {getSeverityLabel(activeAlert.severity)} ({activeAlert.severityScore}/100)
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-sm font-semibold text-slate-950">
                      {activeAlert.sharedActorName}
                    </h3>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                    {activeAlert.competitorTicker}
                  </span>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-xs pt-2 border-t border-slate-200">
                  <div>
                    <dt className="text-slate-500">Competitive Overlap Domain</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {activeAlert.overlapDomain}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Statutory / Governance Standard</dt>
                    <dd className="font-medium text-slate-800 mt-0.5">
                      {activeAlert.statutoryTrigger}
                    </dd>
                  </div>
                </dl>

                <div className="pt-2 border-t border-slate-200 space-y-2 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    {activeAlert.auditRationale}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    <span className="font-semibold text-slate-900">
                      Recommended Safeguard:
                    </span>{' '}
                    {activeAlert.recommendedSafeguard}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="coi-inspect-local-btn"
                  onClick={() =>
                    onJumpToEntity(corporation.id, activeAlert.localEntityId)
                  }
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Inspect {activeAlert.localEntityName}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                {activeAlert.competitorCorpId && (
                  <button
                    type="button"
                    data-testid="coi-switch-competitor-btn"
                    onClick={() => {
                      if (activeAlert.competitorCorpId) {
                        onSelectCorporation(activeAlert.competitorCorpId);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Switch to {activeAlert.competitorName}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
