import { ArrowRight, Calculator, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  calculateEquityDilution,
  estimateDefaultPreMoneyValuationBn,
  isDilutionEligibleEntity,
} from '../utils/equityDilution';

interface EquityDilutionCalculatorProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
}

export function EquityDilutionCalculator({
  corporation,
  selectedEntity,
  onSelectEntity,
}: EquityDilutionCalculatorProps) {
  const isEligible = isDilutionEligibleEntity(selectedEntity);
  const defaultValuation = useMemo(
    () => estimateDefaultPreMoneyValuationBn(selectedEntity),
    [selectedEntity]
  );

  const [newIssuancePct, setNewIssuancePct] = useState<number>(15);
  const [parentProRataPct, setParentProRataPct] = useState<number>(0);
  const [preMoneyValuationBn, setPreMoneyValuationBn] = useState<number>(defaultValuation);
  const [tierOverrides, setTierOverrides] = useState<Record<string, number>>({});

  // Reset interactive inputs cleanly when switching inspected entity or corporation
  useEffect(() => {
    setNewIssuancePct(15);
    setParentProRataPct(0);
    setPreMoneyValuationBn(estimateDefaultPreMoneyValuationBn(selectedEntity));
    setTierOverrides({});
  }, [corporation.id, selectedEntity]);

  const result = useMemo(
    () =>
      calculateEquityDilution(corporation, selectedEntity, {
        newIssuancePct,
        parentProRataParticipationPct: parentProRataPct,
        preMoneyValuationBn,
        tierStakeOverrides: tierOverrides,
      }),
    [
      corporation,
      selectedEntity,
      newIssuancePct,
      parentProRataPct,
      preMoneyValuationBn,
      tierOverrides,
    ]
  );

  if (!isEligible || !result.isEligible) {
    return null;
  }

  const hasCustomTierOverrides = Object.keys(tierOverrides).length > 0;
  const isModified =
    newIssuancePct !== 15 ||
    parentProRataPct !== 0 ||
    preMoneyValuationBn !== defaultValuation ||
    hasCustomTierOverrides;

  const handleReset = () => {
    setNewIssuancePct(0);
    setParentProRataPct(0);
    setPreMoneyValuationBn(defaultValuation);
    setTierOverrides({});
  };

  return (
    <section
      data-testid="equity-dilution-calculator"
      aria-label="Equity stake dilution and multi-tier ownership calculator"
      className="m3-glass-card p-3.5 space-y-3.5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
            <Calculator className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
            <span>Equity Dilution &amp; Multi-Tier Calculator</span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
            {result.tierCount}-tier ownership chain ·{' '}
            {selectedEntity.type === 'partner' ? 'Joint Venture / Partner' : 'Subsidiary'} scenario
          </p>
        </div>

        <button
          type="button"
          data-testid="dilution-reset-btn"
          onClick={handleReset}
          title="Reset dilution issuance to 0% and restore baseline tier stakes"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isModified || newIssuancePct > 0
              ? 'bg-white/85 border border-slate-200 text-slate-700 hover:bg-white hover:text-indigo-900'
              : 'text-slate-400 cursor-default'
          }`}
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Baseline</span>
        </button>
      </div>

      {/* Headline Pre vs Post Multi-Tier Effective Stake Grid */}
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-xl bg-white/75 border border-white/90 px-2.5 py-2">
          <dt className="text-[10px] text-slate-500 truncate">Pre-Dilution</dt>
          <dd
            data-testid="dilution-pre-effective"
            className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums"
          >
            {result.preDilutionEffectivePct.toFixed(1)}%
          </dd>
          <div className="text-[10px] text-slate-500 font-mono tabular-nums truncate">
            Direct {result.preDilutionDirectStakePct.toFixed(1)}%
          </div>
        </div>

        <div className="rounded-xl bg-indigo-50/75 border border-indigo-200/80 px-2.5 py-2">
          <dt className="text-[10px] text-indigo-700 truncate">Post-Dilution</dt>
          <dd
            data-testid="dilution-post-effective"
            className="mt-0.5 font-mono text-sm font-bold text-indigo-950 tabular-nums"
          >
            {result.postDilutionEffectivePct.toFixed(1)}%
          </dd>
          <div className="text-[10px] text-indigo-700 font-mono tabular-nums truncate">
            Direct {result.postDilutionDirectStakePct.toFixed(1)}%
          </div>
        </div>

        <div className="rounded-xl bg-white/75 border border-white/90 px-2.5 py-2">
          <dt className="text-[10px] text-slate-500 truncate">Net Impact</dt>
          <dd
            data-testid="dilution-delta-bps"
            className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
              result.effectiveDeltaPct < 0
                ? 'text-rose-700'
                : result.effectiveDeltaPct > 0
                  ? 'text-emerald-700'
                  : 'text-slate-700'
            }`}
          >
            {result.effectiveDeltaPct > 0 ? '+' : ''}
            {result.effectiveDeltaPct.toFixed(1)}pp
          </dd>
          <div className="text-[10px] text-slate-500 font-mono tabular-nums truncate">
            {result.effectiveDeltaBps > 0 ? '+' : ''}
            {result.effectiveDeltaBps} bps
          </div>
        </div>
      </dl>

      {/* Control Posture Transition Row (Unboxed clean metadata) */}
      <div
        data-testid="dilution-control-posture"
        className={`flex flex-wrap items-center justify-between gap-1.5 text-[11px] px-2.5 py-1.5 rounded-xl border ${
          result.controlThresholdCrossed
            ? 'bg-amber-50/80 border-amber-200 text-amber-950'
            : 'bg-white/60 border-white/85 text-slate-700'
        }`}
      >
        <span className="font-medium text-slate-600">Control Posture</span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <span className={result.preControlPosture.textClass}>
            {result.preControlPosture.label}
          </span>
          {result.controlThresholdCrossed && (
            <>
              <ArrowRight className="w-3 h-3 text-amber-700 shrink-0" aria-hidden="true" />
              <span className={result.postControlPosture.textClass}>
                {result.postControlPosture.label}
              </span>
            </>
          )}
        </span>
      </div>

      {/* Primary Dilution Controls */}
      <div className="space-y-2.5 pt-1">
        {/* New Equity Issuance % */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              htmlFor={`dilution-issuance-${selectedEntity.id}`}
              className="font-medium text-slate-700"
            >
              New Equity Issuance (Post-Money %)
            </label>
            <span className="font-mono font-semibold text-indigo-900 tabular-nums">
              {newIssuancePct}%
            </span>
          </div>
          <input
            id={`dilution-issuance-${selectedEntity.id}`}
            data-testid="dilution-issuance-slider"
            type="range"
            min={0}
            max={75}
            step={1}
            value={newIssuancePct}
            onChange={(e) => setNewIssuancePct(Number(e.target.value))}
            className="w-full accent-indigo-700 cursor-pointer"
          />
        </div>

        {/* Parent Pro-Rata Participation % */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <label
              htmlFor={`dilution-prorata-${selectedEntity.id}`}
              className="font-medium text-slate-700"
            >
              Parent Pro-Rata Participation
            </label>
            <span className="font-mono font-semibold text-slate-800 tabular-nums">
              {parentProRataPct}%
            </span>
          </div>
          <input
            id={`dilution-prorata-${selectedEntity.id}`}
            data-testid="dilution-prorata-slider"
            type="range"
            min={0}
            max={100}
            step={5}
            value={parentProRataPct}
            onChange={(e) => setParentProRataPct(Number(e.target.value))}
            className="w-full accent-indigo-700 cursor-pointer"
          />
        </div>

        {/* Pre-Money Valuation Input */}
        <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
          <label
            htmlFor={`dilution-valuation-${selectedEntity.id}`}
            className="font-medium text-slate-700"
          >
            Pre-Money Valuation ($B)
          </label>
          <input
            id={`dilution-valuation-${selectedEntity.id}`}
            data-testid="dilution-valuation-input"
            type="number"
            min={0.1}
            max={2000}
            step={0.5}
            value={preMoneyValuationBn}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (Number.isFinite(val) && val > 0) {
                setPreMoneyValuationBn(val);
              }
            }}
            className="w-24 px-2 py-1 text-right font-mono text-xs bg-white/90 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:border-indigo-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Post-Money Cap Table Conservation Bar */}
      <div className="space-y-1.5 pt-2 border-t border-white/80">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span className="font-semibold text-slate-700">Post-Money Cap Table Split</span>
          <span className="font-mono tabular-nums">100.0%</span>
        </div>
        <div
          className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200/80"
          aria-label="Post-money ownership split bar"
        >
          <div
            style={{ width: `${result.postDilutionDirectStakePct}%` }}
            className="bg-indigo-600 transition-all duration-150"
            title={`Parent Direct: ${result.postDilutionDirectStakePct}%`}
          />
          <div
            style={{ width: `${result.existingMinorityPostStakePct}%` }}
            className="bg-sky-400 transition-all duration-150"
            title={`Existing Co-Owners: ${result.existingMinorityPostStakePct}%`}
          />
          <div
            style={{ width: `${result.newInvestorPostStakePct}%` }}
            className="bg-amber-500 transition-all duration-150"
            title={`New Investor: ${result.newInvestorPostStakePct}%`}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10.5px] font-mono tabular-nums text-slate-600">
          <span>
            <strong className="text-indigo-800">Parent</strong>{' '}
            {result.postDilutionDirectStakePct.toFixed(1)}%
          </span>
          <span>
            <strong className="text-sky-700">Co-Owners</strong>{' '}
            {result.existingMinorityPostStakePct.toFixed(1)}%
          </span>
          <span>
            <strong className="text-amber-700">New Issue</strong>{' '}
            {result.newInvestorPostStakePct.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Multi-Tier Chain Breakdown & Per-Tier Stake Sliders */}
      <div
        data-testid="dilution-tiers-list"
        className="space-y-2 pt-2 border-t border-white/80"
      >
        <div className="text-[11px] font-semibold text-slate-700">
          Multi-Tier Chain Breakdown ({result.tierCount}{' '}
          {result.tierCount === 1 ? 'hop' : 'hops'})
        </div>
        <ol className="space-y-1.5">
          {result.tiers.map((tier) => (
            <li
              key={tier.entityId}
              className="rounded-xl bg-white/70 border border-white/90 px-2.5 py-2 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onSelectEntity(tier.entityId)}
                  className="text-left font-semibold text-slate-900 hover:text-indigo-800 hover:underline truncate"
                >
                  <span className="font-mono text-[10px] text-indigo-700 mr-1.5">
                    T{tier.tierIndex}
                  </span>
                  {tier.entityName}
                </button>
                <span className="font-mono text-[11px] font-semibold text-indigo-900 tabular-nums shrink-0">
                  {tier.cumulativePostDilutionPct.toFixed(1)}% eff.
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 whitespace-nowrap">
                  Tier stake
                </span>
                <input
                  data-testid={`dilution-tier-slider-${tier.entityId}`}
                  aria-label={`Tier ${tier.tierIndex} stake in ${tier.entityName}`}
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  value={tier.simulatedStakePct}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setTierOverrides((prev) => ({
                      ...prev,
                      [tier.entityId]: nextVal,
                    }));
                  }}
                  className="flex-1 accent-indigo-700 cursor-pointer"
                />
                <span className="font-mono text-[11px] font-medium text-slate-800 tabular-nums w-10 text-right">
                  {tier.simulatedStakePct.toFixed(0)}%
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Implied Capital & Parent Economic Value Readout */}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-white/80 text-[11px]">
        <div>
          <dt className="text-slate-500">New Capital Raised</dt>
          <dd className="font-mono font-semibold text-slate-900 tabular-nums">
            ${result.newCapitalRaisedBn.toFixed(2)}B
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Post-Money Valuation</dt>
          <dd className="font-mono font-semibold text-slate-900 tabular-nums">
            ${result.postMoneyValuationBn.toFixed(2)}B
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Parent Cash Outlay</dt>
          <dd className="font-mono font-semibold text-slate-900 tabular-nums">
            ${result.parentCapitalContributionBn.toFixed(2)}B
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Parent Eff. Value</dt>
          <dd className="font-mono font-semibold text-indigo-900 tabular-nums">
            ${result.parentPreEconomicValueBn.toFixed(1)}B → ${result.parentPostEconomicValueBn.toFixed(1)}B
          </dd>
        </div>
      </dl>
    </section>
  );
}
