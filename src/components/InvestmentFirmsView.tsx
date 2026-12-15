import { ArrowUpRight, Building2, Globe2, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  INVESTMENT_FIRMS,
  type InvestmentFirm,
  type InvestmentFirmCategory,
} from '../data/investmentFirms';

interface InvestmentFirmsViewProps {
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

const CATEGORY_FILTERS: Array<{ id: 'all' | InvestmentFirmCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'asset-manager', label: 'Asset Managers' },
  { id: 'quant-market-maker', label: 'Quant & MM' },
  { id: 'hedge-fund', label: 'Hedge Funds' },
  { id: 'holding-sovereign', label: 'Holdings & SWF' },
];

export function InvestmentFirmsView({ onJumpToEntity }: InvestmentFirmsViewProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | InvestmentFirmCategory>('all');
  const [query, setQuery] = useState('');
  const [selectedFirmId, setSelectedFirmId] = useState<string>(INVESTMENT_FIRMS[0].id);

  const filteredFirms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INVESTMENT_FIRMS.filter((firm) => {
      if (activeCategory !== 'all' && firm.category !== activeCategory) return false;
      if (!q) return true;
      return (
        firm.name.toLowerCase().includes(q) ||
        firm.categoryLabel.toLowerCase().includes(q) ||
        firm.headquarters.toLowerCase().includes(q) ||
        firm.platformsAndDesks.some((p) => p.toLowerCase().includes(q)) ||
        firm.leaders.some((l) => l.name.toLowerCase().includes(q)) ||
        firm.atlasHoldings.some((h) => h.corporationName.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, query]);

  const selectedFirm: InvestmentFirm = useMemo(() => {
    const found = filteredFirms.find((f) => f.id === selectedFirmId);
    if (found) return found;
    return filteredFirms[0] ?? INVESTMENT_FIRMS[0];
  }, [filteredFirms, selectedFirmId]);

  return (
    <div
      data-testid="investment-firms-view"
      className="flex-1 flex flex-col lg:flex-row lg:gap-2.5 min-h-0 overflow-hidden bg-transparent"
    >
      {/* Left Institutional Roster */}
      <aside
        aria-label="Institutional investment firms roster"
        className="w-full lg:w-[320px] xl:w-[340px] shrink-0 m3-glass-sheet lg:rounded-[24px] flex flex-col max-h-[42vh] lg:max-h-none overflow-hidden"
      >
        <div className="p-4 border-b border-slate-200/60 space-y-3 shrink-0">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-950">
              Investment Firms &amp; Market Makers
            </h2>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {filteredFirms.length}/{INVESTMENT_FIRMS.length}
            </span>
          </div>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter BlackRock, Jane Street, desks..."
              aria-label="Filter investment firms"
              className="m3-glass-input w-full pl-9 pr-3 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by firm category"
            className="flex flex-wrap gap-1.5"
          >
            {CATEGORY_FILTERS.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-full transition-all whitespace-nowrap ${
                    active
                      ? 'm3-expressive-btn-primary'
                      : 'bg-white/60 border border-white/80 text-slate-600 hover:bg-white/90 hover:text-slate-950'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {filteredFirms.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No investment firms match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredFirms.map((firm) => {
              const isSelected = firm.id === selectedFirm.id;
              return (
                <button
                  key={firm.id}
                  type="button"
                  data-testid={`investor-card-${firm.id}`}
                  onClick={() => setSelectedFirmId(firm.id)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`w-full text-left px-3.5 py-3 rounded-2xl transition-all flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-indigo-100/80 border border-indigo-200/80 text-slate-950 shadow-[0_2px_10px_rgba(48,79,214,0.10),inset_0_1px_0_rgba(255,255,255,0.85)]'
                      : 'bg-transparent border border-transparent hover:bg-white/65 hover:border-white/80 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold truncate ${
                        isSelected ? 'text-indigo-950' : 'text-slate-950'
                      }`}
                    >
                      {firm.shortName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 truncate">
                      {firm.categoryLabel}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400 truncate">
                      {firm.headquarters} · {firm.atlasHoldings.length}{' '}
                      {firm.atlasHoldings.length === 1 ? 'tracked link' : 'tracked links'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isSelected ? 'text-indigo-700' : 'text-slate-900'
                      }`}
                    >
                      {firm.scaleMetricValue}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {firm.category === 'quant-market-maker' ? 'Net Rev' : 'Scale'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Firm Deep-Dive Workspace */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
          {/* Firm Header */}
          <div className="pb-5 border-b border-slate-200">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-medium text-blue-700">{selectedFirm.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedFirm.structure}</span>
              {selectedFirm.ticker && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {selectedFirm.ticker}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>Founded {selectedFirm.founded}</span>
            </div>
            <h1
              data-testid="investor-detail-name"
              className="mt-1 font-display text-2xl font-bold text-slate-950 tracking-tight"
            >
              {selectedFirm.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-3xl">
              {selectedFirm.summary}
            </p>
          </div>

          {/* 4-Column Flat KPI Strip */}
          <section
            aria-label="Firm scale metrics"
            className="bg-white border border-slate-200 rounded-lg"
          >
            <dl className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-slate-200 lg:divide-x">
              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">{selectedFirm.scaleMetricLabel}</dt>
                <dd
                  data-testid="investor-scale-metric"
                  className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
                >
                  {selectedFirm.scaleMetricValue}
                </dd>
              </div>
              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">{selectedFirm.secondaryMetricLabel}</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  {selectedFirm.secondaryMetricValue}
                </dd>
              </div>
              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">Workforce</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  {selectedFirm.employees}
                </dd>
              </div>
              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">Headquarters &amp; Hubs</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-950 truncate">
                  {selectedFirm.headquarters}
                </dd>
                <div className="mt-0.5 text-xs text-slate-500 truncate">
                  {selectedFirm.globalOffices.join(' · ')}
                </div>
              </div>
            </dl>
          </section>

          {/* Strategy Mix Chart + Core Platforms / Trading Desks */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-display text-sm font-semibold text-slate-950">
                  Capital, Revenue &amp; Desk Allocation
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Estimated mix across core investment strategies and trading verticals
                </p>
              </div>

              <div
                className="mt-4 w-full h-[220px]"
                data-testid="chart-investor-strategy"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={selectedFirm.strategyAllocation}
                    layout="vertical"
                    margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="bucket"
                      width={160}
                      tick={{ fontSize: 11, fill: '#334155', fontFamily: 'DM Sans, sans-serif' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#CBD5E1',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                      formatter={(value: unknown) => [`${value}%`, 'Share']}
                    />
                    <Bar
                      dataKey="sharePct"
                      radius={[0, 4, 4, 0]}
                      barSize={20}
                      animationDuration={220}
                    >
                      {selectedFirm.strategyAllocation.map((item) => (
                        <Cell key={item.bucket} fill={item.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="pb-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-950">
                    Core Platforms &amp; Trading Desks
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Operating engines and market infrastructure
                  </p>
                </div>
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </div>

              <ul className="mt-2 divide-y divide-slate-100 flex-1">
                {selectedFirm.platformsAndDesks.map((desk, idx) => (
                  <li key={desk} className="py-3 flex items-baseline gap-3 text-sm text-slate-800">
                    <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{desk}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Key Principals & Leadership */}
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-950">
                  Key Principals &amp; Executive Leadership
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Managing partners, chief investment officers, and governance leads
                </p>
              </div>
              <Users className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              {selectedFirm.leaders.map((leader) => (
                <div key={leader.name} className="p-5">
                  <div className="text-sm font-semibold text-slate-950">{leader.name}</div>
                  <div className="mt-0.5 text-xs font-medium text-blue-700">{leader.title}</div>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{leader.focus}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Tracked Global Corporation Holdings & Liquidity Links */}
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-950">
                  Tracked Global Corporation Positions &amp; Market Footprint
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Direct equity holdings or institutional market-making links across Consortia corporations
                </p>
              </div>
              <Globe2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            </div>

            <div className="divide-y divide-slate-100">
              {selectedFirm.atlasHoldings.map((holding) => (
                <div
                  key={`${holding.corporationId}-${holding.entityId ?? 'root'}`}
                  className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-slate-950">
                        {holding.corporationName}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {holding.ticker}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-xs font-medium text-sky-800 tabular-nums">
                        {holding.stakeLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{holding.roleDescription}</p>
                  </div>

                  <button
                    type="button"
                    data-testid={`jump-holding-${holding.corporationId}`}
                    onClick={() =>
                      onJumpToEntity(holding.corporationId, holding.entityId ?? '')
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Inspect in Map</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
