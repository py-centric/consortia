import { Leaf, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  computeEsgPerformance,
  ESG_TIER_THRESHOLDS,
  type EsgPillarKey,
  type EsgTierDefinition,
} from '../utils/esgPerformance';

interface EsgPerformanceModuleProps {
  corporation: Corporation;
  allCorporations: Corporation[];
}

function getSegmentFillFraction(score: number, tier: EsgTierDefinition): number {
  if (score <= tier.min) return 0;
  if (score >= tier.max + 1) return 1;
  const span = tier.max + 1 - tier.min;
  return Math.max(0, Math.min(1, (score - tier.min) / span));
}

function getTierWidthFlex(tier: EsgTierDefinition): number {
  if (tier.tierIndex === 1) return 45; // 0-49
  if (tier.tierIndex === 2) return 21; // 50-69
  if (tier.tierIndex === 3) return 17; // 70-84
  return 17; // 85-100
}

function PillarIcon({ pillarKey }: { pillarKey: EsgPillarKey }) {
  if (pillarKey === 'environmental') {
    return <Leaf className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />;
  }
  if (pillarKey === 'social') {
    return <Users className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />;
  }
  return <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />;
}

export function EsgPerformanceModule({
  corporation,
  allCorporations,
}: EsgPerformanceModuleProps) {
  const profile = useMemo(
    () => computeEsgPerformance(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const [focusedPillarKey, setFocusedPillarKey] = useState<EsgPillarKey>('environmental');

  useEffect(() => {
    setFocusedPillarKey('environmental');
  }, [corporation.id]);

  const focusedPillar =
    profile.pillars.find((p) => p.key === focusedPillarKey) ?? profile.pillars[0];

  return (
    <section
      data-testid="esg-performance-module"
      aria-labelledby="esg-performance-heading"
      className="m3-glass-card overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="esg-performance-heading"
            className="font-display text-base font-semibold text-slate-950"
          >
            ESG Performance
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {profile.reportingStandard} · Tiered Environmental, Social &amp; Governance rating progression
          </p>
        </div>

        <div className="flex items-baseline gap-4 font-mono tabular-nums">
          <div className="text-right">
            <div className="text-[11px] font-sans text-slate-500">Composite ESG</div>
            <div
              data-testid="esg-composite-score"
              className="text-lg font-bold text-slate-950"
            >
              {profile.compositeScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-400"> / 100</span>
            </div>
          </div>
          <div className="h-7 w-px bg-slate-200/80" aria-hidden="true" />
          <div className="text-right">
            <div className="text-[11px] font-sans text-slate-500">Tier &amp; Grade</div>
            <div className="text-sm font-bold text-indigo-800">
              {profile.compositeTier} ({profile.ratingGrade})
            </div>
          </div>
        </div>
      </div>

      {/* Tier Threshold Scale Strip */}
      <div className="px-6 py-2.5 bg-white/35 border-b border-slate-200/65 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
        <span className="font-medium text-slate-700">Maturity Tier Thresholds</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
          {ESG_TIER_THRESHOLDS.map((t) => (
            <span key={t.tierIndex} className="inline-flex items-center gap-1.5">
              <span className="font-sans font-medium text-slate-700">
                T{t.tierIndex} {t.tier}
              </span>
              <span className="text-slate-400">{t.rangeLabel}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Tiered Progress Display for E, S, G Pillars + Interactive Sub-Metric Drawer */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Tiered Progress Bars */}
        <div className="lg:col-span-7 space-y-4">
          {profile.pillars.map((pillar) => {
            const isSelected = focusedPillar.key === pillar.key;
            const peerDelta = pillar.score - pillar.peerBenchmark;
            return (
              <button
                key={pillar.key}
                type="button"
                data-testid={`esg-pillar-${pillar.key}`}
                aria-pressed={isSelected}
                onClick={() => setFocusedPillarKey(pillar.key)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-white/85 border-indigo-500/35 shadow-sm'
                    : 'bg-white/40 border-white/75 hover:bg-white/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PillarIcon pillarKey={pillar.key} />
                    <span className="font-display text-sm font-semibold text-slate-950">
                      {pillar.title}
                    </span>
                    <span className="text-xs text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className={`text-xs font-semibold ${pillar.textClass}`}>
                      Tier {pillar.tierIndex}: {pillar.tier}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                    <span
                      className={`text-[11px] ${
                        peerDelta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {peerDelta >= 0 ? `+${peerDelta}` : peerDelta} vs peer
                    </span>
                    <span className="text-base font-bold text-slate-950">
                      {pillar.score}
                      <span className="text-xs font-normal text-slate-400">/100</span>
                    </span>
                  </div>
                </div>

                {/* 4-Segment Tiered Progress Track */}
                <div
                  className="mt-3 flex items-center gap-1.5"
                  role="progressbar"
                  aria-valuenow={pillar.score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${pillar.title} ESG score ${pillar.score} out of 100 (${pillar.tier})`}
                >
                  {ESG_TIER_THRESHOLDS.map((tierDef) => {
                    const fillFraction = getSegmentFillFraction(pillar.score, tierDef);
                    const reached = pillar.tierIndex >= tierDef.tierIndex;
                    return (
                      <div
                        key={tierDef.tierIndex}
                        style={{ flexGrow: getTierWidthFlex(tierDef) }}
                        className="space-y-1"
                      >
                        <div className="h-2.5 rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.round(fillFraction * 100)}%`,
                              backgroundColor: pillar.accentHex,
                              opacity: reached ? 1 : 0.85,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                          <span>{tierDef.tier}</span>
                          <span>{tierDef.max === 100 ? '100' : `${tierDef.max}+`}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                  {pillar.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Right: Focused Pillar Sub-Metrics Breakdown */}
        <div
          data-testid="esg-pillar-detail"
          className="lg:col-span-5 p-5 rounded-2xl bg-white/55 border border-white/85 space-y-4"
        >
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200/70">
            <div>
              <div className="text-xs text-slate-500">Focused Pillar Drivers</div>
              <h3 className="mt-0.5 font-display text-sm font-semibold text-slate-950 flex items-center gap-1.5">
                <PillarIcon pillarKey={focusedPillar.key} />
                <span>{focusedPillar.title} Breakdown</span>
              </h3>
            </div>
            <span className={`font-mono text-sm font-bold tabular-nums ${focusedPillar.textClass}`}>
              {focusedPillar.score}/100
            </span>
          </div>

          <ul className="space-y-3.5">
            {focusedPillar.subMetrics.map((sub) => (
              <li key={sub.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800">{sub.label}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {sub.value} · {sub.score}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${sub.score}%`,
                      backgroundColor: focusedPillar.accentHex,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="pt-3 border-t border-slate-200/70 text-[11px] text-slate-500 leading-relaxed">
            {corporation.shortName} achieves{' '}
            <span className="font-semibold text-slate-800">
              Tier {focusedPillar.tierIndex} ({focusedPillar.tier})
            </span>{' '}
            in {focusedPillar.title.toLowerCase()} relative to the{' '}
            <span className="font-mono tabular-nums">{focusedPillar.peerBenchmark}/100</span>{' '}
            tracked global peer benchmark.
          </div>
        </div>
      </div>
    </section>
  );
}
