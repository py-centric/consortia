import { ArrowUpRight, CircleDot } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  buildStakeholderBubbleHeatmap,
  type InfluenceMetricBasis,
  type StakeholderBubbleDatum,
} from '../utils/stakeholderBubbleHeatmap';

interface StakeholderInfluenceBubbleChartProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

const HEAT_SCALE_LEGEND: Array<{
  label: string;
  range: string;
  swatchClass: string;
}> = [
  { label: 'Minor', range: '<3%', swatchClass: 'bg-slate-200 border border-slate-400' },
  { label: 'Moderate', range: '3-7.5%', swatchClass: 'bg-teal-600' },
  { label: 'Significant', range: '7.5-16%', swatchClass: 'bg-sky-700' },
  { label: 'Anchor', range: '16-32%', swatchClass: 'bg-indigo-700' },
  { label: 'Controlling', range: '32%+', swatchClass: 'bg-rose-800' },
];

export function StakeholderInfluenceBubbleChart({
  corporation,
  onInspectEntityOnMap,
}: StakeholderInfluenceBubbleChartProps) {
  const [basis, setBasis] = useState<InfluenceMetricBasis>('voting');

  const model = useMemo(
    () => buildStakeholderBubbleHeatmap(corporation, basis, 560, 380),
    [corporation, basis]
  );

  const [selectedBubbleId, setSelectedBubbleId] = useState<string>(
    model.dominantHolder?.id ?? ''
  );

  useEffect(() => {
    setSelectedBubbleId(model.dominantHolder?.id ?? '');
  }, [corporation.id, model.dominantHolder?.id]);

  const activeBubble: StakeholderBubbleDatum | undefined = useMemo(
    () =>
      model.bubbles.find((b) => b.id === selectedBubbleId) ??
      model.dominantHolder,
    [model.bubbles, selectedBubbleId, model.dominantHolder]
  );

  return (
    <section
      data-testid="stakeholder-influence-bubble-heatmap"
      aria-labelledby="stakeholder-bubble-heading"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Header & Basis Toggle */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CircleDot className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h2
              id="stakeholder-bubble-heading"
              className="font-display text-sm font-semibold text-slate-950"
            >
              Stakeholder Influence Heatmap (D3 Power &amp; Voting Bubble Map)
            </h2>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span>{model.concentrationRegimeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Top-3 hold {model.top3ConcentrationPct.toFixed(1)}%
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Control HHI {model.herfindahlControlIndex}
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Influence bubble sizing and heat metric"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0"
        >
          <button
            type="button"
            data-testid="bubble-basis-voting"
            aria-pressed={basis === 'voting'}
            onClick={() => setBasis('voting')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              basis === 'voting'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Voting Influence %
          </button>
          <button
            type="button"
            data-testid="bubble-basis-economic"
            aria-pressed={basis === 'economic'}
            onClick={() => setBasis('economic')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              basis === 'economic'
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Economic Shareholding %
          </button>
        </div>
      </div>

      {/* Heat Color Scale Legend */}
      <div className="px-5 py-2.5 bg-slate-50/75 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-slate-500 font-medium">
            {basis === 'voting'
              ? 'Voting Power Heat Scale:'
              : 'Shareholding Heat Scale:'}
          </span>
          {HEAT_SCALE_LEGEND.map((step) => (
            <span
              key={step.label}
              className="inline-flex items-center gap-1.5 text-slate-700"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full inline-block ${step.swatchClass}`}
                aria-hidden="true"
              />
              <span>{step.label}</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                ({step.range})
              </span>
            </span>
          ))}
        </div>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          {model.bubbles.length} mapped power centers
        </span>
      </div>

      {/* Main Split: D3 Packed Bubble SVG + Stakeholder Detail & Ranked Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {/* Left: D3 Circle-Packed SVG */}
        <div className="lg:col-span-7 p-4 flex items-center justify-center bg-slate-50/35">
          <svg
            data-testid="stakeholder-d3-bubble-svg"
            viewBox={`0 0 ${model.width} ${model.height}`}
            role="img"
            aria-label={`D3 stakeholder influence bubble chart for ${corporation.name}`}
            className="w-full max-w-[560px] h-auto select-none"
          >
            {model.bubbles.map((bubble) => {
              const isSelected = activeBubble?.id === bubble.id;
              const canFitTwoLines = bubble.r >= 34;
              const canFitPctOnly = bubble.r >= 20 && bubble.r < 34;
              const truncatedLabel =
                bubble.shortLabel.length > Math.floor(bubble.r / 3.6)
                  ? `${bubble.shortLabel.slice(0, Math.max(4, Math.floor(bubble.r / 3.6) - 1))}…`
                  : bubble.shortLabel;

              return (
                <g
                  key={bubble.id}
                  data-testid={`stakeholder-bubble-node-${bubble.id}`}
                  transform={`translate(${bubble.x}, ${bubble.y})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${bubble.name}: ${bubble.activeMetricPct.toFixed(1)}% ${basis === 'voting' ? 'voting influence' : 'economic shareholding'}`}
                  onClick={() => setSelectedBubbleId(bubble.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBubbleId(bubble.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {isSelected && (
                    <circle
                      r={bubble.r + 3.5}
                      fill="none"
                      stroke="#0F172A"
                      strokeWidth={2}
                      strokeDasharray="4 2"
                    />
                  )}
                  <circle
                    r={bubble.r}
                    fill={bubble.fillHex}
                    stroke={isSelected ? '#0F172A' : bubble.strokeHex}
                    strokeWidth={isSelected ? 2 : 1.25}
                    fillOpacity={isSelected ? 0.98 : 0.9}
                  />

                  {canFitTwoLines && (
                    <>
                      <text
                        y={-5}
                        textAnchor="middle"
                        fill={bubble.textHex}
                        fontSize={bubble.r >= 58 ? 12 : 10.5}
                        fontWeight={600}
                      >
                        {truncatedLabel}
                      </text>
                      <text
                        y={11}
                        textAnchor="middle"
                        fill={bubble.textHex}
                        fontSize={bubble.r >= 58 ? 12 : 10}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        fontWeight={700}
                      >
                        {bubble.activeMetricPct.toFixed(1)}%
                      </text>
                    </>
                  )}

                  {canFitPctOnly && (
                    <text
                      y={3.5}
                      textAnchor="middle"
                      fill={bubble.textHex}
                      fontSize={9.5}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fontWeight={700}
                    >
                      {bubble.activeMetricPct.toFixed(1)}%
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right: Focused Bubble Inspector + Ranked Power Distribution Table */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          {activeBubble && (
            <div
              data-testid="stakeholder-bubble-inspector"
              className="p-4 border-b border-slate-200 bg-slate-50/55 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">
                    {activeBubble.role} · {activeBubble.heatBandLabel}
                  </div>
                  <h3 className="mt-0.5 font-display text-sm font-semibold text-slate-950">
                    {activeBubble.name}
                  </h3>
                  <div className="text-xs text-slate-600">{activeBubble.roleTitle}</div>
                </div>
                {activeBubble.linkedEntityId && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeBubble.linkedEntityId) {
                        onInspectEntityOnMap(activeBubble.linkedEntityId);
                      }
                    }}
                    className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Map Node</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <dt className="text-slate-500">Voting Influence</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-indigo-700 tabular-nums">
                    {activeBubble.votingInfluencePct.toFixed(1)}%
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Economic Shareholding</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {activeBubble.economicSharePct.toFixed(1)}%
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-600 leading-relaxed">
                {activeBubble.controlMechanism}
              </p>
            </div>
          )}

          <div className="max-h-[225px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-white sticky top-0">
                  <th className="py-2 pl-4 pr-2 font-medium">Stakeholder</th>
                  <th className="py-2 px-2 font-medium text-right">Vote %</th>
                  <th className="py-2 pl-2 pr-4 font-medium text-right">Equity %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {model.bubbles.map((b) => {
                  const isFocused = activeBubble?.id === b.id;
                  return (
                    <tr
                      key={b.id}
                      className={
                        isFocused ? 'bg-indigo-50/65' : 'hover:bg-slate-50 transition-colors'
                      }
                    >
                      <td className="py-2 pl-4 pr-2">
                        <button
                          type="button"
                          onClick={() => setSelectedBubbleId(b.id)}
                          className="text-left font-medium text-slate-900 hover:text-indigo-700 cursor-pointer"
                        >
                          {b.shortLabel}
                        </button>
                        <div className="text-[11px] text-slate-500">{b.role}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {b.votingInfluencePct.toFixed(1)}%
                      </td>
                      <td className="py-2 pl-2 pr-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {b.economicSharePct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
