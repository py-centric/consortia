import {
  AlertCircle,
  ArrowUpRight,
  Clock,
  ExternalLink,
  FileText,
  Globe2,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  matchAlertToCorporationEntity,
  mergeStreamedComplianceAlerts,
  type ComplianceAlertSeverity,
  type ComplianceAlertsPollResponse,
  type ComplianceFilingAlert,
} from '../utils/complianceAlertsStream';
import type { GroundingSource } from '../utils/newsTicker';

interface ComplianceAlertsStreamModuleProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
  onOpenEntityReport?: (corporationId: string, entityId: string) => void;
}

type PollingIntervalOption = {
  seconds: number;
  label: string;
};

const POLLING_INTERVALS: PollingIntervalOption[] = [
  { seconds: 45, label: '45s' },
  { seconds: 90, label: '90s' },
  { seconds: 180, label: '3m' },
];

const SEVERITY_META: Record<
  ComplianceAlertSeverity,
  { label: string; textClass: string }
> = {
  critical: { label: 'Critical Filing', textClass: 'text-rose-700' },
  material: { label: 'Material Disclosure', textClass: 'text-amber-700' },
  routine: { label: 'Routine Filing', textClass: 'text-teal-700' },
};

export function ComplianceAlertsStreamModule({
  corporation,
  onInspectEntityOnMap,
  onOpenEntityReport,
}: ComplianceAlertsStreamModuleProps) {
  const [streamAlerts, setStreamAlerts] = useState<ComplianceFilingAlert[]>([]);
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [searchQueries, setSearchQueries] = useState<string[]>([]);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pollingInFlight, setPollingInFlight] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isAutoMonitorActive, setIsAutoMonitorActive] = useState<boolean>(true);
  const [intervalSec, setIntervalSec] = useState<number>(60);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);
  const [pollCount, setPollCount] = useState<number>(0);
  const [lastPolledAt, setLastPolledAt] = useState<string | null>(null);
  const [lastNewBatchCount, setLastNewBatchCount] = useState<number>(0);
  const [severityFilter, setSeverityFilter] = useState<'all' | ComplianceAlertSeverity>('all');

  const distinctJurisdictions = useMemo(() => {
    const set = new Set<string>();
    for (const entity of corporation.entities) {
      const countryPart = entity.jurisdiction.split(',').pop()?.trim();
      if (countryPart) set.add(countryPart);
    }
    return Array.from(set).slice(0, 6);
  }, [corporation.entities]);

  const pollFilings = useCallback(
    async (options: { forceRefresh?: boolean; isBackgroundTick?: boolean; signal?: AbortSignal } = {}) => {
      const { forceRefresh = false, isBackgroundTick = false, signal } = options;
      if (isBackgroundTick) {
        setPollingInFlight(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          name: corporation.name,
          ticker: corporation.ticker,
          exchange: corporation.exchange,
          country: corporation.country,
          jurisdictions: distinctJurisdictions.join(', '),
        });
        if (forceRefresh || isBackgroundTick) {
          params.set('refresh', '1');
        }

        const response = await fetch(`/api/compliance-alerts-monitor?${params.toString()}`, {
          signal,
        });
        const payload = (await response.json().catch(() => ({}))) as Partial<ComplianceAlertsPollResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error ||
              `Unable to monitor live regulatory filings (${response.status}).`
          );
        }

        const incoming = Array.isArray(payload.alerts) ? payload.alerts : [];
        setStreamAlerts((prev) => {
          const merged = mergeStreamedComplianceAlerts(prev, incoming);
          setLastNewBatchCount(merged.newCount);
          return merged.mergedAlerts;
        });

        if (Array.isArray(payload.sources) && payload.sources.length > 0) {
          setSources(payload.sources);
        }
        if (Array.isArray(payload.searchQueries) && payload.searchQueries.length > 0) {
          setSearchQueries(payload.searchQueries);
        }

        setLastPolledAt(payload.polledAt ?? new Date().toISOString());
        setPollCount((c) => c + 1);
        setSecondsRemaining(intervalSec);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to monitor regulatory filings via Google Search.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setPollingInFlight(false);
        }
      }
    },
    [
      corporation.country,
      corporation.exchange,
      corporation.name,
      corporation.ticker,
      distinctJurisdictions,
      intervalSec,
    ]
  );

  // Reset stream and start initial Google Search poll whenever active corporation changes
  useEffect(() => {
    const controller = new AbortController();
    setStreamAlerts([]);
    setSources([]);
    setSearchQueries([]);
    setSelectedAlertId(null);
    setPollCount(0);
    setLastNewBatchCount(0);
    setSeverityFilter('all');
    setSecondsRemaining(intervalSec);
    void pollFilings({ forceRefresh: false, isBackgroundTick: false, signal: controller.signal });
    return () => controller.abort();
  }, [corporation.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Periodic polling countdown timer
  useEffect(() => {
    if (!isAutoMonitorActive) return undefined;

    const timer = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          void pollFilings({ forceRefresh: true, isBackgroundTick: true });
          return intervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isAutoMonitorActive, intervalSec, pollFilings]);

  const filteredAlerts = useMemo(() => {
    if (severityFilter === 'all') return streamAlerts;
    return streamAlerts.filter((item) => item.severity === severityFilter);
  }, [severityFilter, streamAlerts]);

  const selectedAlert = useMemo(
    () =>
      filteredAlerts.find((a) => a.id === selectedAlertId) ??
      streamAlerts.find((a) => a.id === selectedAlertId) ??
      filteredAlerts[0] ??
      null,
    [filteredAlerts, selectedAlertId, streamAlerts]
  );

  const selectedEntityMatch = useMemo(
    () =>
      selectedAlert ? matchAlertToCorporationEntity(selectedAlert, corporation) : null,
    [corporation, selectedAlert]
  );

  const formattedLastPollTime = useMemo(() => {
    if (!lastPolledAt) return 'Pending first scan';
    try {
      return new Date(lastPolledAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return 'Recent';
    }
  }, [lastPolledAt]);

  return (
    <section
      id="compliance-alerts-stream-module"
      data-testid="compliance-alerts-stream-module"
      aria-labelledby="compliance-alerts-stream-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-indigo-800">
              <Globe2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <span>Google Search Periodic Monitor</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{corporation.ticker}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums" data-testid="compliance-stream-poll-status">
              {isAutoMonitorActive
                ? `Auto-poll in ${secondsRemaining}s`
                : 'Auto-poll paused'}
            </span>
          </div>
          <h2
            id="compliance-alerts-stream-heading"
            className="mt-0.5 font-display text-base font-semibold text-slate-950"
          >
            Live Regulatory Filing Compliance Alerts Stream
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Periodically monitors SEC EDGAR, EU DMA, FCA RNS, JSE SENS &amp; EDINET via Google Search for new {corporation.shortName} filings
          </p>
        </div>

        {/* Interactive Monitor Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Periodic polling cadence"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          >
            {POLLING_INTERVALS.map((opt) => {
              const active = intervalSec === opt.seconds;
              return (
                <button
                  key={opt.seconds}
                  type="button"
                  data-testid={`compliance-poll-interval-${opt.seconds}`}
                  aria-pressed={active}
                  onClick={() => {
                    setIntervalSec(opt.seconds);
                    setSecondsRemaining(opt.seconds);
                  }}
                  className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap shrink-0 transition-all ${
                    active ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="compliance-monitor-toggle-btn"
            aria-pressed={isAutoMonitorActive}
            onClick={() => setIsAutoMonitorActive((prev) => !prev)}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[36px]"
          >
            {isAutoMonitorActive ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause Monitor</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Resume Monitor</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="compliance-alerts-poll-now-btn"
            disabled={loading || pollingInFlight}
            onClick={() =>
              void pollFilings({ forceRefresh: true, isBackgroundTick: streamAlerts.length > 0 })
            }
            className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 min-h-[36px]"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading || pollingInFlight ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Poll New Filings</span>
          </button>
        </div>
      </div>

      {/* Telemetry & Filter Sub-Bar */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200/70 bg-white/35 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums">
          <span className="inline-flex items-center gap-1 text-slate-700">
            <Clock className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
            <span>Last scan: {formattedLastPollTime}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Scans run: {pollCount}</span>
          <span aria-hidden="true">·</span>
          <span>Stream total: {streamAlerts.length}</span>
          {lastNewBatchCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700">
                +{lastNewBatchCount} new in latest scan
              </span>
            </>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter compliance alerts by severity"
          className="inline-flex items-center gap-1 text-xs"
        >
          {(['all', 'critical', 'material', 'routine'] as const).map((sev) => {
            const isActive = severityFilter === sev;
            const label =
              sev === 'all'
                ? 'All Alerts'
                : sev === 'critical'
                  ? 'Critical'
                  : sev === 'material'
                    ? 'Material'
                    : 'Routine';
            return (
              <button
                key={sev}
                type="button"
                data-testid={`compliance-alert-filter-${sev}`}
                aria-pressed={isActive}
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white/60'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area: Clickable Stream List + Selected Filing Inspector */}
      <div className="p-4 sm:p-6 space-y-4">
        {loading && streamAlerts.length === 0 ? (
          <div data-testid="compliance-alerts-loading" className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-700" aria-hidden="true" />
              <span>
                Scanning SEC EDGAR, EU DMA, FCA RNS &amp; global registries via Google Search for {corporation.name}…
              </span>
            </div>
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-18 rounded-2xl bg-white/55 border border-white/75 animate-pulse"
              />
            ))}
          </div>
        ) : error && streamAlerts.length === 0 ? (
          <div
            data-testid="compliance-alerts-error"
            role="alert"
            className="p-4 rounded-2xl bg-amber-50/85 border border-amber-200/90 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <div className="font-semibold">
                  Live Google Search Filing Monitor Temporarily Rate-Limited
                </div>
                <p className="text-amber-900/90 leading-relaxed">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void pollFilings({ forceRefresh: true })}
              className="px-3.5 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              Retry Filing Scan
            </button>
          </div>
        ) : filteredAlerts.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 space-y-2">
            <p>No compliance filing alerts matched the selected severity filter.</p>
            {severityFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setSeverityFilter('all')}
                className="font-semibold text-indigo-700 hover:underline"
              >
                Show all streamed compliance alerts
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Stream of Clickable Compliance Alerts */}
            <div
              data-testid="compliance-alerts-stream-list"
              className="lg:col-span-7 divide-y divide-slate-200/70 bg-white/60 border border-white/85 rounded-2xl overflow-hidden"
            >
              {filteredAlerts.map((alert) => {
                const isSelected = selectedAlert?.id === alert.id;
                const sev = SEVERITY_META[alert.severity];
                return (
                  <button
                    key={alert.id}
                    type="button"
                    data-testid={`compliance-stream-alert-${alert.id}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedAlertId(alert.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex flex-col gap-1.5 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-indigo-600 ${
                      isSelected
                        ? 'bg-indigo-50/85'
                        : 'hover:bg-white/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-600">
                        <span className="font-mono font-semibold text-slate-900">
                          {alert.filingCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.authority}</span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.jurisdiction}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${sev.textClass}`}>{sev.label}</span>
                      </div>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {alert.filedAtLabel}
                      </span>
                    </div>

                    <div className="font-display text-sm font-bold text-slate-950 leading-snug">
                      {alert.title}
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {alert.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right: Selected Compliance Alert Detail Drawer */}
            {selectedAlert && (
              <aside
                data-testid="compliance-alert-detail-panel"
                aria-label="Selected compliance filing alert details"
                className="lg:col-span-5 bg-white/80 border border-white/90 rounded-2xl p-4 sm:p-5 space-y-4"
              >
                <div className="space-y-1.5 pb-3 border-b border-slate-200/70">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-indigo-800">
                      {selectedAlert.filingCode} · {selectedAlert.authority}
                    </span>
                    <span
                      className={`font-semibold ${SEVERITY_META[selectedAlert.severity].textClass}`}
                    >
                      {SEVERITY_META[selectedAlert.severity].label}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-950 leading-snug">
                    {selectedAlert.title}
                  </h3>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                    <span>Jurisdiction: {selectedAlert.jurisdiction}</span>
                    <span aria-hidden="true">·</span>
                    <span>Filed: {selectedAlert.filedAtLabel}</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700">Filing Disclosure Summary</div>
                    <p className="mt-1 text-slate-600 leading-relaxed">
                      {selectedAlert.summary}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-200/60">
                    <div className="font-semibold text-slate-700">
                      Board &amp; Legal Compliance Implication
                    </div>
                    <p className="mt-1 text-slate-800 leading-relaxed">
                      {selectedAlert.complianceImplication}
                    </p>
                  </div>
                </div>

                {selectedEntityMatch && (
                  <div className="pt-3 border-t border-slate-200/70 space-y-2">
                    <div className="text-[11px] text-slate-500">
                      Mapped Corporate Node:{' '}
                      <span className="font-semibold text-slate-900">
                        {selectedEntityMatch.entityName}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="compliance-alert-inspect-entity-btn"
                        onClick={() => onInspectEntityOnMap(selectedEntityMatch.entityId)}
                        className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <span>Inspect Entity on Map</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      {onOpenEntityReport && (
                        <button
                          type="button"
                          data-testid="compliance-alert-open-report-btn"
                          onClick={() =>
                            onOpenEntityReport(corporation.id, selectedEntityMatch.entityId)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full bg-white border border-slate-200 text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Entity Dossier</span>
                        </button>
                      )}

                      {selectedAlert.sourceUrl && (
                        <a
                          href={selectedAlert.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid="compliance-alert-source-link"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap shrink-0 ml-auto"
                        >
                          <span>{selectedAlert.sourceName}</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </aside>
            )}
          </div>
        )}

        {(sources.length > 0 || searchQueries.length > 0) && (
          <div className="pt-3 border-t border-slate-200/70 space-y-2">
            {searchQueries.length > 0 && (
              <div className="text-[11px] text-slate-500 font-mono truncate">
                Monitored Search Queries: {searchQueries.join(' · ')}
              </div>
            )}
            {sources.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/75 border border-white/85 text-[11px] text-slate-700 hover:text-indigo-800 max-w-[240px] truncate"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
