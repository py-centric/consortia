import {
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  Link2,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import type { AggregatedCorporationRisk } from '../utils/aggregatedRisk';
import {
  isRegulatoryUpdateLinkedToAlert,
  type RegulatoryComplianceResponse,
  type RegulatoryImpactLevel,
  type RegulatoryUpdateItem,
} from '../utils/regulatoryCompliance';
import type { RiskAlertNotification } from '../utils/riskNotifications';
import { screenCorporationSanctions } from '../utils/sanctionsScreening';

interface RegulatoryComplianceModuleProps {
  corporation: Corporation;
  aggregatedRisk: AggregatedCorporationRisk;
  riskAlerts: RiskAlertNotification[];
  onInspectEntityOnMap: (entityId: string) => void;
}

type ComplianceFilter = 'all' | 'high' | 'linked';

const IMPACT_META: Record<
  RegulatoryImpactLevel,
  { label: string; textClass: string; dotHex: string }
> = {
  high: { label: 'High Impact', textClass: 'text-red-700', dotHex: '#DC2626' },
  moderate: { label: 'Moderate', textClass: 'text-amber-700', dotHex: '#D97706' },
  advisory: { label: 'Advisory', textClass: 'text-teal-700', dotHex: '#0F766E' },
};

export function RegulatoryComplianceModule({
  corporation,
  aggregatedRisk,
  riskAlerts,
  onInspectEntityOnMap,
}: RegulatoryComplianceModuleProps) {
  const [data, setData] = useState<RegulatoryComplianceResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ComplianceFilter>('all');

  const sanctionsSummary = useMemo(
    () => screenCorporationSanctions(corporation),
    [corporation]
  );

  const corpAlerts = useMemo(
    () => riskAlerts.filter((a) => a.corporationId === corporation.id),
    [riskAlerts, corporation.id]
  );

  const activeAlertsForDisplay = corpAlerts.length > 0 ? corpAlerts : riskAlerts;

  const distinctJurisdictions = useMemo(() => {
    const set = new Set<string>();
    for (const e of corporation.entities) {
      const part = e.jurisdiction.split(',').pop()?.trim();
      if (part) set.add(part);
    }
    return Array.from(set).slice(0, 5).join(', ');
  }, [corporation.entities]);

  const fetchComplianceUpdates = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          name: corporation.name,
          ticker: corporation.ticker,
          country: corporation.country,
          sector: corporation.sector,
          jurisdictions: distinctJurisdictions,
        });
        if (refresh) params.set('refresh', '1');

        const response = await fetch(`/api/regulatory-compliance?${params.toString()}`, {
          signal,
        });
        const payload = (await response.json().catch(() => ({}))) as Partial<RegulatoryComplianceResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(
            payload.error ||
              `Unable to retrieve Search Grounding regulatory updates (${response.status}).`
          );
        }

        if (!Array.isArray(payload.updates)) {
          throw new Error('Unexpected regulatory compliance payload received from server.');
        }

        setData(payload as RegulatoryComplianceResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load live international regulator updates.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [corporation.country, corporation.name, corporation.sector, corporation.ticker, distinctJurisdictions]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchComplianceUpdates(false, controller.signal);
    return () => controller.abort();
  }, [fetchComplianceUpdates]);

  const primaryAlertJurisdiction =
    activeAlertsForDisplay[0]?.topDriverJurisdiction ??
    aggregatedRisk.topRiskDriver?.jurisdiction;

  const updatesWithLinkage = useMemo(() => {
    const list = data?.updates ?? [];
    return list.map((item) => ({
      item,
      isLinked: isRegulatoryUpdateLinkedToAlert(
        item,
        primaryAlertJurisdiction,
        corporation.country
      ),
    }));
  }, [data?.updates, primaryAlertJurisdiction, corporation.country]);

  const filteredUpdates = useMemo(() => {
    if (filter === 'high') {
      return updatesWithLinkage.filter((u) => u.item.impactLevel === 'high');
    }
    if (filter === 'linked') {
      return updatesWithLinkage.filter((u) => u.isLinked);
    }
    return updatesWithLinkage;
  }, [filter, updatesWithLinkage]);

  const sources = data?.sources ?? [];

  return (
    <section
      id="regulatory-compliance-module"
      data-testid="regulatory-compliance-module"
      aria-labelledby="regulatory-compliance-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header Row */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="regulatory-compliance-heading"
              className="font-display text-base font-semibold text-slate-950"
            >
              Regulatory Compliance &amp; Alerts Linkage
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time international financial regulator feeds via Search Grounding linked to risk alerts &amp; sanctions screening
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter regulatory updates"
            className="m3-glass-pill-group p-1 inline-flex items-center gap-0.5 text-xs"
          >
            <button
              type="button"
              data-testid="reg-filter-all"
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                filter === 'all' ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              All
            </button>
            <button
              type="button"
              data-testid="reg-filter-high"
              aria-pressed={filter === 'high'}
              onClick={() => setFilter('high')}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                filter === 'high' ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              High Impact
            </button>
            <button
              type="button"
              data-testid="reg-filter-linked"
              aria-pressed={filter === 'linked'}
              onClick={() => setFilter('linked')}
              className={`px-3 py-1 rounded-full font-medium transition-all ${
                filter === 'linked' ? 'm3-glass-pill-active' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Alert-Linked
            </button>
          </div>

          <button
            type="button"
            data-testid="reg-compliance-refresh-btn"
            disabled={loading}
            onClick={() => void fetchComplianceUpdates(true)}
            className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Split: Left Linked Risk Alerts & Sanctions Triggers | Right Live Regulator Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70">
        {/* Left: Linked Risk Alerts + Automated Sanctions Cross-Reference */}
        <div
          data-testid="reg-linked-alerts-panel"
          className="lg:col-span-5 p-5 space-y-5 bg-white/30"
        >
          {/* Active Risk Threshold Alerts Linkage */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                <span>Linked Risk Threshold Alerts</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {activeAlertsForDisplay.length} active
              </span>
            </div>

            {activeAlertsForDisplay.length > 0 ? (
              <ul className="space-y-2.5">
                {activeAlertsForDisplay.map((alert) => {
                  const deltaStr =
                    alert.delta >= 0 ? `+${alert.delta.toFixed(1)}` : alert.delta.toFixed(1);
                  return (
                    <li
                      key={alert.id}
                      data-testid="reg-linked-alert-item"
                      className="p-3 rounded-2xl bg-red-50/75 border border-red-200/80 space-y-1.5"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-red-950 truncate">
                          {alert.corporationName}
                        </span>
                        <span className="font-mono font-semibold text-red-700 tabular-nums shrink-0">
                          {alert.previousScore.toFixed(1)} → {alert.newScore.toFixed(1)} ({deltaStr})
                        </span>
                      </div>
                      <p className="text-[11px] text-red-900/90 leading-snug">
                        Trigger: {alert.triggerLabel}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
                        <span className="truncate">
                          {alert.topDriverJurisdiction
                            ? `Regime: ${alert.topDriverJurisdiction}`
                            : `Threshold ≥ ${alert.threshold}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFilter('linked')}
                          className="font-semibold text-indigo-700 hover:text-indigo-900 shrink-0"
                        >
                          Filter linked rules
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="pt-1 text-xs text-slate-600 leading-relaxed space-y-2">
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-slate-700">
                  <span>Current Risk: {aggregatedRisk.aggregatedScore.toFixed(1)} / 100</span>
                  <span>Alert Trigger ≥ 70.0</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  No threshold breach triggered in this session. Adding high-risk subsidiaries or raising ownership stakes above threshold automatically links alerts to matching regulator advisories here.
                </p>
                {aggregatedRisk.topRiskDriver && (
                  <button
                    type="button"
                    onClick={() => onInspectEntityOnMap(aggregatedRisk.topRiskDriver!.entityId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                  >
                    <span>
                      Inspect top risk unit: {aggregatedRisk.topRiskDriver.entityName} (
                      {aggregatedRisk.topRiskDriver.individualRiskScore}/100)
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Sanctions Cross-Reference Summary */}
          <div className="pt-4 border-t border-slate-200/75 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                {sanctionsSummary.flaggedCount > 0 ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                )}
                <span>OFAC / EU / UN Sanctions Watch</span>
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {sanctionsSummary.flaggedCount} / {sanctionsSummary.totalScreened} flagged
              </span>
            </div>

            {sanctionsSummary.flaggedEntities.length === 0 ? (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                All {sanctionsSummary.totalScreened} mapped {corporation.shortName} entities currently clear OFAC, EU, UK OFSI, UNSC, and BIS screening lists.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200/60">
                {sanctionsSummary.flaggedEntities.slice(0, 4).map((flagged) => (
                  <li key={flagged.entityId} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onInspectEntityOnMap(flagged.entityId)}
                        className="font-semibold text-slate-900 hover:text-indigo-700 text-left truncate"
                      >
                        {flagged.entityName}
                      </button>
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                          flagged.status === 'high-confidence-match'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {flagged.authorities.join(' · ')} ({flagged.highestConfidence}%)
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                      {flagged.matches[0]?.listProgram}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right: Real-Time Search Grounding International Financial Regulator Feed */}
        <div className="lg:col-span-7 p-5 flex flex-col justify-between space-y-4">
          {loading ? (
            <div data-testid="reg-compliance-loading" className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" aria-hidden="true" />
                <span>
                  Querying SEC, OFAC, ESMA, FATF, FCA &amp; {corporation.country} regulators via Search Grounding…
                </span>
              </div>
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-16 rounded-2xl bg-slate-200/50 animate-pulse"
                />
              ))}
            </div>
          ) : error ? (
            <div
              data-testid="reg-compliance-error"
              role="alert"
              className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex flex-wrap items-start justify-between gap-3 text-xs text-amber-950"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="font-semibold">Live Regulator Search Grounding Unavailable</div>
                  <p className="text-amber-900/90 leading-relaxed">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void fetchComplianceUpdates(true)}
                className="px-3 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-950 hover:bg-amber-100 shrink-0"
              >
                Retry Feed
              </button>
            </div>
          ) : filteredUpdates.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 space-y-2">
              <p>No regulatory updates matched the active filter.</p>
              {filter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="font-semibold text-indigo-700 hover:underline"
                >
                  Show all regulator updates
                </button>
              )}
            </div>
          ) : (
            <ul data-testid="reg-compliance-list" className="divide-y divide-slate-200/70">
              {filteredUpdates.map(({ item, isLinked }: { item: RegulatoryUpdateItem; isLinked: boolean }) => {
                const impact = IMPACT_META[item.impactLevel];
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                        <span className="font-mono font-semibold text-slate-900">
                          {item.regulator}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500">{item.jurisdiction}</span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className={`font-medium ${impact.textClass}`}>
                          {impact.label}
                        </span>
                        {isLinked && activeAlertsForDisplay.length > 0 && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              Alert-Linked
                            </span>
                          </>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {item.publishedLabel}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-slate-950 leading-snug">
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.summary}</p>

                    {item.sourceUrl && (
                      <div className="pt-0.5">
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 hover:underline"
                        >
                          <span>{item.sourceName}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {sources.length > 0 && (
            <div className="pt-3 border-t border-slate-200/70">
              <div className="text-[11px] text-slate-500 mb-1.5">
                Verified Grounding Sources ({sources.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 border border-white/85 text-[11px] text-slate-700 hover:text-indigo-800 max-w-[230px] truncate"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
