import { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { Corporation } from '../types/corporate';
import {
  computeStakeholderInfluence,
  type StakeholderCategoryKey,
} from '../utils/stakeholderInfluence';

interface StakeholderInfluenceRadarProps {
  corporation: Corporation;
  allCorporations: Corporation[];
}

const CATEGORY_ACCENT: Record<StakeholderCategoryKey, string> = {
  institutional: '#1D4ED8',
  privateEquity: '#0F766E',
  retail: '#0369A1',
  government: '#B45309',
  management: '#0F172A',
};

export function StakeholderInfluenceRadar({
  corporation,
  allCorporations,
}: StakeholderInfluenceRadarProps) {
  const [showPeerBenchmark, setShowPeerBenchmark] = useState(true);
  const [selectedKey, setSelectedKey] = useState<StakeholderCategoryKey | null>(null);

  const profile = useMemo(
    () => computeStakeholderInfluence(corporation, allCorporations),
    [corporation, allCorporations]
  );

  const focusedAxis =
    profile.axes.find((a) => a.key === selectedKey) ?? profile.dominantStakeholder;

  return (
    <section
      data-testid="stakeholder-influence-radar"
      aria-labelledby="stakeholder-influence-heading"
      className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2
            id="stakeholder-influence-heading"
            className="font-display text-sm font-semibold text-slate-950"
          >
            Stakeholder Influence Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Multi-axis governance, voting leverage, and oversight profile across 5 stakeholder blocs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-3 text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block"
                aria-hidden="true"
              />
              <span className="font-medium text-slate-800">{corporation.shortName}</span>
            </span>
            {showPeerBenchmark && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0 border-t-2 border-dashed border-slate-400 inline-block"
                  aria-hidden="true"
                />
                <span className="text-slate-500">Global Peer Avg</span>
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="toggle-peer-benchmark-btn"
            aria-pressed={showPeerBenchmark}
            onClick={() => setShowPeerBenchmark((prev) => !prev)}
            className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
              showPeerBenchmark
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {showPeerBenchmark ? 'Peer Overlay: On' : 'Peer Overlay: Off'}
          </button>
        </div>
      </div>

      {/* Main Split: Radar Chart + Tabular Breakdown */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Recharts Radar Chart */}
        <div className="lg:col-span-6 flex flex-col">
          <div
            className="w-full h-[300px]"
            data-testid="chart-stakeholder-radar"
          >
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                cx="50%"
                cy="50%"
                outerRadius="72%"
                data={profile.axes}
              >
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis
                  dataKey="category"
                  tick={{
                    fontSize: 11,
                    fill: '#334155',
                    fontFamily: 'DM Sans, sans-serif',
                    fontWeight: 500,
                  }}
                />
                <PolarRadiusAxis
                  angle={54}
                  domain={[0, 100]}
                  tickCount={5}
                  tick={{
                    fontSize: 10,
                    fill: '#94A3B8',
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                  axisLine={false}
                />
                {showPeerBenchmark && (
                  <Radar
                    name="Global Peer Avg"
                    dataKey="peerAverageScore"
                    stroke="#64748B"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    fill="#94A3B8"
                    fillOpacity={0.1}
                    isAnimationActive={false}
                  />
                )}
                <Radar
                  name={corporation.shortName}
                  dataKey="influenceScore"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="#1D4ED8"
                  fillOpacity={0.18}
                  dot={{ r: 3.5, fill: '#1D4ED8', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: '#1D4ED8', stroke: '#FFFFFF', strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'DM Sans, sans-serif',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    `${value} / 100`,
                    String(name),
                  ]}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div>
              <span className="text-slate-500">Dominant Bloc: </span>
              <span
                data-testid="dominant-stakeholder-label"
                className="font-semibold text-slate-900"
              >
                {profile.dominantStakeholder.category}
              </span>{' '}
              <span className="font-mono text-blue-700 tabular-nums">
                ({profile.dominantStakeholder.influenceScore}/100)
              </span>
            </div>
            <div className="font-mono text-slate-500 tabular-nums">
              Influence Concentration: {profile.concentrationIndex}/100
            </div>
          </div>
        </div>

        {/* Right: Structured Stakeholder Category Table & Drivers */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-4">
          <ul className="divide-y divide-slate-100 border border-slate-200/80 rounded-md overflow-hidden">
            {profile.axes.map((axis) => {
              const isSelected = focusedAxis.key === axis.key;
              const delta = axis.influenceScore - axis.peerAverageScore;
              return (
                <li key={axis.key}>
                  <button
                    type="button"
                    data-testid={`stakeholder-row-${axis.key}`}
                    onClick={() => setSelectedKey(axis.key)}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                      isSelected ? 'bg-blue-50/60' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: CATEGORY_ACCENT[axis.key] }}
                          aria-hidden="true"
                        />
                        <span
                          className={`truncate ${
                            isSelected ? 'font-semibold text-slate-950' : 'font-medium text-slate-800'
                          }`}
                        >
                          {axis.category}
                        </span>
                      </span>

                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="text-slate-500 text-[11px]">
                          {axis.estimatedSharePct}% share
                        </span>
                        <span
                          className={`text-[11px] ${
                            delta > 0
                              ? 'text-blue-700'
                              : delta < 0
                                ? 'text-slate-500'
                                : 'text-slate-400'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta} vs avg
                        </span>
                        <span className="font-semibold text-slate-950 w-12 text-right">
                          {axis.influenceScore}
                          <span className="text-slate-400 font-normal">/100</span>
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full rounded-xs transition-all duration-200"
                        style={{
                          width: `${axis.influenceScore}%`,
                          backgroundColor: CATEGORY_ACCENT[axis.key],
                        }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Active Stakeholder Drivers & Structural Note */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-md px-3.5 py-3 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {focusedAxis.category} - Key Drivers
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Score {focusedAxis.influenceScore}/100 · Peer {focusedAxis.peerAverageScore}/100
              </span>
            </div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              {focusedAxis.drivers.join(' · ')}
            </p>
            <p className="mt-2 pt-2 border-t border-slate-200/70 text-[11px] text-slate-500">
              {profile.governanceModelNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
