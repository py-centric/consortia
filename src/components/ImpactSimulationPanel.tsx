import { CheckCircle2, Leaf, Mic, RotateCcw, ShieldCheck, Sliders } from 'lucide-react';
import { useState } from 'react';
import type { Corporation } from '../types/corporate';
import type {
  ImpactSimulationResult,
  PolicyToggleKey,
} from '../utils/impactSimulation';
import type { VoiceImpactSimulationAction } from '../utils/voiceCommandMatcher';
import { ImpactVoiceCommandBar } from './ImpactVoiceCommandBar';

interface ImpactSimulationPanelProps {
  corporation: Corporation;
  simulation: ImpactSimulationResult;
  onTogglePolicy: (key: PolicyToggleKey) => void;
  onApplyAllPolicies: () => void;
  onResetPolicies: () => void;
  onTriggerVoiceCommand?: (action: VoiceImpactSimulationAction) => void;
  voiceFeedbackNotice?: string | null;
  onDismissVoiceFeedback?: () => void;
}

export function ImpactSimulationPanel({
  corporation,
  simulation,
  onTogglePolicy,
  onApplyAllPolicies,
  onResetPolicies,
  onTriggerVoiceCommand,
  voiceFeedbackNotice,
  onDismissVoiceFeedback,
}: ImpactSimulationPanelProps) {
  const [isVoiceBarOpen, setIsVoiceBarOpen] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const activeSet = new Set<PolicyToggleKey>(simulation.activePolicies);
  const allSelected = simulation.activePolicies.length === simulation.policyOptions.length;
  const envSim = simulation.environmentalImpact;

  const riskScoreColor =
    simulation.simulatedRisk.band === 'elevated'
      ? 'text-red-700'
      : simulation.simulatedRisk.band === 'moderate'
        ? 'text-amber-700'
        : 'text-emerald-700';

  return (
    <section
      id="impact-simulation-section"
      data-testid="impact-simulation-panel"
      aria-labelledby="impact-simulation-heading"
      className="m3-glass-card p-6 flex flex-col space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Sliders className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
            <span>Real-time governance, ESG &amp; risk policy sandbox</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {simulation.activePolicies.length} of {simulation.policyOptions.length} active
            </span>
          </div>
          <h2
            id="impact-simulation-heading"
            className="mt-1 font-display text-base font-semibold text-slate-950"
          >
            Impact Simulation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Toggle theoretical policy reforms and Sustainability &amp; ESG Audits for {corporation.shortName} to recalculate Governance Maturity, Environmental Impact, and Aggregated Jurisdiction Risk in real time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onTriggerVoiceCommand && (
            <button
              type="button"
              data-testid="impact-sim-voice-btn"
              aria-expanded={isVoiceBarOpen}
              onClick={() => setIsVoiceBarOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isVoiceListening
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : isVoiceBarOpen
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-indigo-900 border-indigo-200/90 hover:bg-indigo-50'
              }`}
            >
              <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isVoiceListening ? 'Listening…' : 'Voice Command'}</span>
            </button>
          )}
          {!allSelected && (
            <button
              type="button"
              data-testid="impact-sim-apply-all"
              onClick={onApplyAllPolicies}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-900 border border-indigo-200/90 hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Apply All Reforms
            </button>
          )}
          <button
            type="button"
            data-testid="impact-sim-reset"
            disabled={!simulation.isSimulated}
            onClick={onResetPolicies}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              simulation.isSimulated
                ? 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50 cursor-pointer'
                : 'bg-slate-50/70 text-slate-400 border-slate-200/60 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Baseline</span>
          </button>
        </div>
      </div>

      {onTriggerVoiceCommand && (
        <ImpactVoiceCommandBar
          isOpen={isVoiceBarOpen}
          onClose={() => setIsVoiceBarOpen(false)}
          onExecuteCommand={onTriggerVoiceCommand}
          onRecordingStateChange={setIsVoiceListening}
        />
      )}

      {voiceFeedbackNotice && (
        <div
          role="status"
          aria-live="polite"
          data-testid="impact-sim-voice-feedback"
          className="rounded-xl bg-indigo-50/80 border border-indigo-200/90 px-3.5 py-2 flex items-center justify-between gap-3 text-xs text-indigo-950"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <span className="truncate font-medium">{voiceFeedbackNotice}</span>
          </div>
          {onDismissVoiceFeedback && (
            <button
              type="button"
              onClick={onDismissVoiceFeedback}
              className="text-[11px] font-medium text-indigo-700 hover:text-indigo-950 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Real-Time Recalculated 3-Column Scoreboard Strip */}
      <dl className="grid grid-cols-1 lg:grid-cols-3 gap-4 pb-4 border-b border-slate-200/75">
        <div className="flex items-center justify-between gap-3 lg:pr-4 lg:border-r lg:border-slate-200/75">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-slate-500">
              Simulated Governance Maturity
            </dt>
            <div className="mt-1 text-xs text-slate-600 truncate">
              {simulation.isSimulated ? (
                <>
                  Baseline {simulation.baselineGovernance.overallScore} (
                  {simulation.baselineGovernance.maturityTier}) →{' '}
                  <span className="font-semibold text-slate-900">
                    {simulation.simulatedGovernance.maturityTier}
                  </span>
                </>
              ) : (
                <>
                  Tier:{' '}
                  <span className="font-medium text-slate-800">
                    {simulation.baselineGovernance.maturityTier}
                  </span>{' '}
                  · {simulation.simulatedGovernance.axes.length} pillars
                </>
              )}
            </div>
          </div>
          <dd className="text-right shrink-0">
            <div
              data-testid="impact-sim-governance-score"
              className={`font-mono text-2xl font-semibold tabular-nums ${simulation.simulatedGovernance.tierTextClass}`}
            >
              {simulation.simulatedGovernance.overallScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-400"> / 100</span>
            </div>
            <div
              data-testid="impact-sim-governance-delta"
              className={`font-mono text-xs font-medium tabular-nums ${
                simulation.governanceDelta > 0 ? 'text-teal-700' : 'text-slate-400'
              }`}
            >
              {simulation.governanceDelta > 0
                ? `+${simulation.governanceDelta.toFixed(1)} pts vs baseline`
                : '0.0 pts (Baseline)'}
            </div>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 lg:px-2 lg:border-r lg:border-slate-200/75">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-slate-500">
              Simulated Jurisdiction Risk
            </dt>
            <div className="mt-1 text-xs text-slate-600 truncate">
              {simulation.isSimulated ? (
                simulation.divestedEntityNames.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-emerald-800">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      Ring-fenced: {simulation.divestedEntityNames.slice(0, 2).join(', ')}
                    </span>
                  </span>
                ) : (
                  <>
                    Base {simulation.baselineRisk.aggregatedScore.toFixed(1)} →{' '}
                    <span className="font-semibold text-slate-900">
                      {simulation.simulatedRisk.bandLabel}
                    </span>
                  </>
                )
              ) : (
                <>
                  {simulation.baselineRisk.bandLabel} · {simulation.baselineRisk.unitCount} units
                </>
              )}
            </div>
          </div>
          <dd className="text-right shrink-0">
            <div
              data-testid="impact-sim-risk-score"
              className={`font-mono text-2xl font-semibold tabular-nums ${riskScoreColor}`}
            >
              {simulation.simulatedRisk.aggregatedScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-400"> / 100</span>
            </div>
            <div
              data-testid="impact-sim-risk-delta"
              className={`font-mono text-xs font-medium tabular-nums ${
                simulation.riskDelta < 0 ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {simulation.riskDelta < 0
                ? `${simulation.riskDelta.toFixed(1)} pts vs baseline`
                : '0.0 pts (Baseline)'}
            </div>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-3 lg:pl-2">
          <div className="min-w-0">
            <dt className="text-xs font-medium text-slate-500 inline-flex items-center gap-1">
              <Leaf
                className={`w-3.5 h-3.5 shrink-0 ${
                  envSim.enabled ? 'text-emerald-600' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>Simulated Environmental Impact</span>
            </dt>
            <div className="mt-1 text-xs text-slate-600 truncate">
              {envSim.enabled ? (
                <span className={`font-medium ${envSim.carbonAlignmentTextClass}`}>
                  {envSim.carbonAlignmentTier} · −{envSim.projectedCarbonReductionPct}% Scope 1-3
                </span>
              ) : (
                <>
                  Baseline ESG {envSim.baselineEsgComposite.toFixed(1)} · Enable ESG Audit
                </>
              )}
            </div>
          </div>
          <dd className="text-right shrink-0">
            <div
              data-testid="impact-sim-env-impact-score"
              className={`font-mono text-2xl font-semibold tabular-nums ${
                envSim.enabled ? 'text-emerald-700' : 'text-slate-700'
              }`}
            >
              {envSim.simulatedEnvironmentalScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-400"> / 100</span>
            </div>
            <div
              data-testid="impact-sim-env-impact-delta"
              className={`font-mono text-xs font-medium tabular-nums ${
                envSim.environmentalDelta > 0 ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {envSim.environmentalDelta > 0
                ? `+${envSim.environmentalDelta.toFixed(1)} pts vs baseline`
                : '0.0 pts (Baseline)'}
            </div>
          </dd>
        </div>
      </dl>

      {/* Active Sustainability & ESG Audit Carbon-Reduction Initiatives Callout */}
      {envSim.enabled && (
        <div
          data-testid="impact-sim-esg-audit-summary"
          className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 px-4 py-3 space-y-2"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-950">
              <Leaf className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Sustainability &amp; ESG Audit Active - Carbon-Reduction Initiatives</span>
            </div>
            <div className="font-mono text-[11px] text-emerald-900 tabular-nums">
              Env {envSim.baselineEnvironmentalScore.toFixed(0)} →{' '}
              <span className="font-semibold">{envSim.simulatedEnvironmentalScore.toFixed(1)}</span>
              {' · '}ESG Composite {envSim.baselineEsgComposite.toFixed(1)} →{' '}
              <span className="font-semibold">{envSim.simulatedEsgComposite.toFixed(1)}</span>
              {' · '}Projected Cut{' '}
              <span className="font-semibold">−{envSim.projectedCarbonReductionPct}% CO2e</span>
            </div>
          </div>

          <ul className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] text-emerald-950/90 leading-snug">
            {envSim.initiatives.map((initiative) => (
              <li
                key={initiative}
                className="bg-white/75 border border-emerald-200/70 rounded-xl px-3 py-2"
              >
                {initiative}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Interactive Policy Toggle Cards */}
      <div
        role="group"
        aria-label="Corporate policy simulation toggles"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
      >
        {simulation.policyOptions.map((option) => {
          const isActive = activeSet.has(option.key);
          const isEsgOption = option.key === 'sustainabilityEsgAudit';
          return (
            <button
              key={option.key}
              type="button"
              role="switch"
              aria-checked={isActive}
              data-testid={`policy-toggle-${option.key}`}
              onClick={() => onTogglePolicy(option.key)}
              className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                isEsgOption ? 'md:col-span-2 lg:col-span-3' : ''
              } ${
                isActive
                  ? isEsgOption
                    ? 'bg-emerald-50/60 border-emerald-500 shadow-sm'
                    : 'bg-white border-indigo-500 shadow-sm'
                  : 'bg-white/60 border-slate-200/85 hover:bg-white/90 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div
                      className={`text-[11px] ${
                        isEsgOption ? 'text-emerald-700 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {option.category}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-slate-950 leading-snug">
                      {option.title}
                    </div>
                  </div>

                  {/* Accessible Visual Switch Track */}
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                      isActive
                        ? isEsgOption
                          ? 'bg-emerald-600 justify-end'
                          : 'bg-indigo-600 justify-end'
                        : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs block" />
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                  {option.description}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                <span
                  className={`truncate ${
                    isActive
                      ? isEsgOption
                        ? 'text-emerald-800 font-semibold'
                        : 'text-teal-800 font-semibold'
                      : 'text-teal-700'
                  }`}
                >
                  {option.governanceImpactPreview}
                </span>
                <span
                  className={`whitespace-nowrap shrink-0 ${
                    isActive ? 'text-indigo-800 font-semibold' : 'text-slate-600'
                  }`}
                >
                  {option.riskImpactPreview}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
