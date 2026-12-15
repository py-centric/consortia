import { AlertCircle, RefreshCw, ShieldAlert, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  buildCorporateStrategicDossier,
  type StrategicAiInsightsResponse,
  type ThreatSeverity,
} from '../utils/strategicAiInsights';

interface StrategicAiInsightsPanelProps {
  corporation: Corporation;
  allCorporations: Corporation[];
}

const SEVERITY_TEXT_CLASSES: Record<ThreatSeverity, string> = {
  Critical: 'text-rose-700 font-semibold',
  Elevated: 'text-amber-700 font-semibold',
  Watch: 'text-slate-600 font-medium',
};

export function StrategicAiInsightsPanel({
  corporation,
  allCorporations,
}: StrategicAiInsightsPanelProps) {
  const [report, setReport] = useState<StrategicAiInsightsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const dossier = useMemo(
    () => buildCorporateStrategicDossier(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const fetchStrategicOutlook = useCallback(
    async (refresh = false, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch('/api/strategic-insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            dossier,
            refresh,
          }),
        });

        const payload = (await resp.json().catch(() => ({}))) as Partial<StrategicAiInsightsResponse> & {
          error?: string;
        };

        if (!resp.ok) {
          throw new Error(
            payload.error ||
              `Unable to generate Gemini Strategic Outlook (${resp.status}).`
          );
        }

        if (
          !Array.isArray(payload.growthOpportunities) ||
          !Array.isArray(payload.governanceThreats)
        ) {
          throw new Error('Unexpected Strategic Outlook payload received.');
        }

        setReport(payload as StrategicAiInsightsResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setReport(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to generate Strategic AI Insights for this corporation.'
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [dossier]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchStrategicOutlook(false, controller.signal);
    return () => controller.abort();
  }, [fetchStrategicOutlook]);

  return (
    <section
      data-testid="strategic-ai-insights-panel"
      aria-labelledby="strategic-ai-insights-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Panel Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="strategic-ai-insights-heading"
            className="font-display text-sm font-semibold text-slate-950"
          >
            Strategic AI Insights - Strategic Outlook
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{corporation.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{corporation.ticker}</span>
            {report && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="strategic-insights-posture"
                  className="font-medium text-indigo-700"
                >
                  {report.strategicPosture}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          data-testid="strategic-insights-refresh-btn"
          disabled={loading}
          onClick={() => void fetchStrategicOutlook(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Analyzing…' : 'Regenerate Outlook'}</span>
        </button>
      </div>

      {/* Corporate Data Telemetry Context Strip */}
      <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50/60 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 font-mono tabular-nums">
        <span className="font-sans font-medium text-slate-500">Analyzed Data:</span>
        <span>Gov {dossier.governanceScore.toFixed(0)}/100</span>
        <span aria-hidden="true">·</span>
        <span>Risk {dossier.jurisdictionRiskScore.toFixed(0)}/100</span>
        <span aria-hidden="true">·</span>
        <span>ESG {dossier.esgCompositeScore.toFixed(0)}/100</span>
        <span aria-hidden="true">·</span>
        <span>{dossier.subsidiaryCount} Subsidiaries</span>
        <span aria-hidden="true">·</span>
        <span>{dossier.marketSharePct.toFixed(1)}% Share</span>
      </div>

      {/* Loading State */}
      {loading && !report && (
        <div
          data-testid="strategic-insights-loading"
          className="px-5 py-10 flex flex-col items-center justify-center gap-2 text-center"
        >
          <RefreshCw className="w-5 h-5 text-indigo-600 animate-spin" aria-hidden="true" />
          <div className="text-xs font-medium text-slate-700">
            Generating Gemini Strategic Outlook for {corporation.shortName}…
          </div>
          <div className="text-[11px] text-slate-500">
            Synthesizing subsidiary scale, governance maturity gaps, and jurisdictional exposure
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          data-testid="strategic-insights-error"
          className="px-5 py-6 flex flex-wrap items-center justify-between gap-4 bg-amber-50/50"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertCircle
              className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-950">
                Strategic AI Insights Unavailable
              </div>
              <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchStrategicOutlook(true)}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Retry Analysis
          </button>
        </div>
      )}

      {/* Strategic Outlook Report Content */}
      {report && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          {/* Executive Verdict */}
          <div className="px-5 py-4 border-b border-slate-200">
            <div className="text-xs font-semibold text-slate-900">
              Executive Strategic Outlook
            </div>
            <p
              data-testid="strategic-insights-summary"
              className="mt-1 text-sm text-slate-700 leading-relaxed"
            >
              {report.executiveSummary}
            </p>
          </div>

          {/* Two-Column Bulleted Report: Growth Opportunities vs Governance Threats */}
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Growth Opportunities */}
            <div
              data-testid="strategic-growth-opportunities"
              className="px-5 py-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-semibold text-slate-950 inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Potential Growth Opportunities</span>
                </h3>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {report.growthOpportunities.length} drivers
                </span>
              </div>

              <ul className="space-y-3.5 list-disc pl-4 marker:text-emerald-600">
                {report.growthOpportunities.map((item) => (
                  <li key={item.id} className="text-xs leading-relaxed text-slate-700 pl-1">
                    <div className="font-semibold text-slate-950">{item.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                      {item.horizon} · {item.impactLevel} Impact
                    </div>
                    <p className="mt-1 text-slate-600">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </div>

            {/* Governance Threats */}
            <div
              data-testid="strategic-governance-threats"
              className="px-5 py-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-semibold text-slate-950 inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-700" aria-hidden="true" />
                  <span>Governance Threats &amp; Oversight Risks</span>
                </h3>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {report.governanceThreats.length} risks
                </span>
              </div>

              <ul className="space-y-3.5 list-disc pl-4 marker:text-rose-600">
                {report.governanceThreats.map((item) => (
                  <li key={item.id} className="text-xs leading-relaxed text-slate-700 pl-1">
                    <div className="font-semibold text-slate-950">{item.title}</div>
                    <div className="mt-0.5 text-[11px]">
                      <span className={SEVERITY_TEXT_CLASSES[item.severity]}>
                        {item.severity}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        {' '}
                        ·{' '}
                      </span>
                      <span className="text-slate-500">{item.governancePillar}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommended Board Action Priorities */}
          {report.boardActionPriorities.length > 0 && (
            <div
              data-testid="strategic-board-priorities"
              className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/50 space-y-2"
            >
              <div className="text-xs font-semibold text-slate-900">
                Board Action Priorities
              </div>
              <ol className="space-y-1.5 list-decimal pl-4 text-xs text-slate-700 leading-relaxed">
                {report.boardActionPriorities.map((action, idx) => (
                  <li key={idx} className="pl-1">
                    {action}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
