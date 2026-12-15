import { ArrowUpRight, Check, FileDown, FileText, GitMerge, Pin } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CORPORATION_PRODUCTS } from '../data/products';
import type { Corporation } from '../types/corporate';
import {
  calculateAggregatedJurisdictionRisk,
  type AggregatedCorporationRisk,
} from '../utils/aggregatedRisk';
import { computeCorporationSummary } from '../utils/corporationStats';
import type { CorporateNewsItem } from '../utils/newsTicker';
import {
  isCorporationPinnedOrInPinnedSector,
  resolveCanonicalSector,
  SECTOR_BY_KEY,
  type CanonicalSectorKey,
  type PinnedWatchlistState,
} from '../utils/pinnedWatchlist';
import type { RiskAlertNotification } from '../utils/riskNotifications';
import {
  simulatePolicyImpact,
  type PolicyToggleKey,
} from '../utils/impactSimulation';
import type { VoiceImpactSimulationAction } from '../utils/voiceCommandMatcher';
import { BoardInterlockHeatmap } from './BoardInterlockHeatmap';
import { BoardSentimentVisualizer } from './BoardSentimentVisualizer';
import { ComplianceAlertsStreamModule } from './ComplianceAlertsStreamModule';
import { ComplianceFeedModule } from './ComplianceFeedModule';
import { ComparativeSectorBenchmarkWidget } from './ComparativeSectorBenchmarkWidget';
import { ConflictOfInterestAuditor } from './ConflictOfInterestAuditor';
import { CorporateNewsTicker } from './CorporateNewsTicker';
import { DebtSustainabilityChart } from './DebtSustainabilityChart';
import { DebtToEquityGauge } from './DebtToEquityGauge';
import { EntityConnectivityChord } from './EntityConnectivityChord';
import { EsgPerformanceModule } from './EsgPerformanceModule';
import { ExecutivePayPerformance } from './ExecutivePayPerformance';
import { ExecutiveTurnoverChart } from './ExecutiveTurnoverChart';
import { GovernanceBenchmarkTable } from './GovernanceBenchmarkTable';
import { GovernanceCalendar } from './GovernanceCalendar';
import { GovernanceMaturityRadar } from './GovernanceMaturityRadar';
import { GovernanceSentimentChart } from './GovernanceSentimentChart';
import { ImpactSimulationPanel } from './ImpactSimulationPanel';
import { MarketLandscapeChart } from './MarketLandscapeChart';
import { MaSynergySimulator } from './MaSynergySimulator';
import { OpinionPollModule } from './OpinionPollModule';
import { OwnershipSunburst } from './OwnershipSunburst';
import { PoliticalAlignmentModule } from './PoliticalAlignmentModule';
import { PortfolioComparison } from './PortfolioComparison';
import { ProductContributionTreemap } from './ProductContributionTreemap';
import { ProductsDrilldown } from './ProductsDrilldown';
import { ProjectedRiskTrendChart } from './ProjectedRiskTrendChart';
import { RegulatoryComplianceModule } from './RegulatoryComplianceModule';
import { RegulatoryComplianceSandbox } from './RegulatoryComplianceSandbox';
import { RegulatoryComplianceScorecard } from './RegulatoryComplianceScorecard';
import { RegulatoryFilingTimeline } from './RegulatoryFilingTimeline';
import { RiskStructureMap } from './RiskStructureMap';
import { SectorPerformanceTrendWidget } from './SectorPerformanceTrendWidget';
import { StakeholderInfluenceBubbleChart } from './StakeholderInfluenceBubbleChart';
import { StakeholderInfluenceRadar } from './StakeholderInfluenceRadar';
import { StrategicAiInsightsPanel } from './StrategicAiInsightsPanel';
import { SubsidiaryGeoRiskHeatmap } from './SubsidiaryGeoRiskHeatmap';
import { SubsidiaryRiskList } from './SubsidiaryRiskList';
import { SupplyChainSankey } from './SupplyChainSankey';
import { TaxNexusView } from './TaxNexusView';

interface SummaryDashboardProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  aggregatedRisk?: AggregatedCorporationRisk;
  riskAlerts?: RiskAlertNotification[];
  pinnedWatchlist: PinnedWatchlistState;
  onTogglePinCorporation: (corporationId: string) => void;
  onTogglePinSector: (sectorKey: CanonicalSectorKey) => void;
  onSimulatedRiskChange?: (simulatedRisk: AggregatedCorporationRisk | null) => void;
  onInspectEntityOnMap: (entityId: string) => void;
  onJumpToEntity: (corporationId: string, entityId: string) => void;
  onSelectCorporation: (corporationId: string) => void;
  onOpenStructureMap: () => void;
  onOpenEntityReport?: (corporationId: string, entityId: string) => void;
  onExportHierarchyPdf?: () => void;
  hierarchyPdfExported?: boolean;
  onOpenStrategicMaModal?: () => void;
  activePolicies?: PolicyToggleKey[];
  onTogglePolicy?: (key: PolicyToggleKey) => void;
  onApplyAllPolicies?: () => void;
  onResetPolicies?: () => void;
  onTriggerVoiceImpactCommand?: (action: VoiceImpactSimulationAction) => void;
  voiceImpactFeedback?: string | null;
  onDismissVoiceImpactFeedback?: () => void;
}

export function SummaryDashboard({
  corporation,
  allCorporations,
  aggregatedRisk,
  riskAlerts = [],
  pinnedWatchlist,
  onTogglePinCorporation,
  onTogglePinSector,
  onSimulatedRiskChange,
  onInspectEntityOnMap,
  onJumpToEntity,
  onSelectCorporation,
  onOpenStructureMap,
  onOpenEntityReport,
  onExportHierarchyPdf,
  hierarchyPdfExported = false,
  onOpenStrategicMaModal,
  activePolicies: controlledPolicies,
  onTogglePolicy: controlledTogglePolicy,
  onApplyAllPolicies: controlledApplyAllPolicies,
  onResetPolicies: controlledResetPolicies,
  onTriggerVoiceImpactCommand,
  voiceImpactFeedback,
  onDismissVoiceImpactFeedback,
}: SummaryDashboardProps) {
  const stats = useMemo(() => computeCorporationSummary(corporation), [corporation]);
  const corpRisk = useMemo(
    () => aggregatedRisk ?? calculateAggregatedJurisdictionRisk(corporation),
    [aggregatedRisk, corporation]
  );
  const market = corporation.isPublic ? corporation.publicMarketData : undefined;
  const productCatalog = CORPORATION_PRODUCTS[corporation.id];
  const [focusedSubsidiaryId, setFocusedSubsidiaryId] = useState<string | null>(null);
  const [activeSummaryTab, setActiveSummaryTab] = useState<'overview' | 'tax-nexus'>('overview');
  const [localPolicies, setLocalPolicies] = useState<PolicyToggleKey[]>([]);
  const activePolicies = controlledPolicies ?? localPolicies;
  const [liveTickerState, setLiveTickerState] = useState<{
    corpId: string;
    items: CorporateNewsItem[];
  }>({ corpId: corporation.id, items: [] });

  useEffect(() => {
    setFocusedSubsidiaryId(null);
    setLocalPolicies([]);
    setLiveTickerState({ corpId: corporation.id, items: [] });
  }, [corporation.id]);

  const impactSimulation = useMemo(
    () => simulatePolicyImpact(corporation, allCorporations, activePolicies),
    [corporation, allCorporations, activePolicies]
  );

  const activeCorpRisk = impactSimulation.isSimulated
    ? impactSimulation.simulatedRisk
    : corpRisk;

  useEffect(() => {
    onSimulatedRiskChange?.(
      impactSimulation.isSimulated ? impactSimulation.simulatedRisk : null
    );
  }, [impactSimulation.isSimulated, impactSimulation.simulatedRisk, onSimulatedRiskChange]);

  useEffect(() => {
    return () => {
      onSimulatedRiskChange?.(null);
    };
  }, [onSimulatedRiskChange]);

  const handleTogglePolicy = useCallback(
    (key: PolicyToggleKey) => {
      if (controlledTogglePolicy) {
        controlledTogglePolicy(key);
        return;
      }
      setLocalPolicies((prev) =>
        prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
      );
    },
    [controlledTogglePolicy]
  );

  const handleApplyAllPolicies = useCallback(() => {
    if (controlledApplyAllPolicies) {
      controlledApplyAllPolicies();
      return;
    }
    setLocalPolicies(impactSimulation.policyOptions.map((opt) => opt.key));
  }, [controlledApplyAllPolicies, impactSimulation.policyOptions]);

  const handleResetPolicies = useCallback(() => {
    if (controlledResetPolicies) {
      controlledResetPolicies();
      return;
    }
    setLocalPolicies([]);
  }, [controlledResetPolicies]);

  const handleTickerHeadlinesLoaded = useCallback(
    (corpId: string, items: CorporateNewsItem[]) => {
      setLiveTickerState({ corpId, items });
    },
    []
  );

  const activeLiveTickerItems =
    liveTickerState.corpId === corporation.id ? liveTickerState.items : [];

  const canonicalSector = useMemo(
    () => resolveCanonicalSector(corporation.sector),
    [corporation.sector]
  );
  const isCorpPinned = pinnedWatchlist.pinnedCorporationIds.includes(corporation.id);
  const isSectorPinned = pinnedWatchlist.pinnedSectorKeys.includes(canonicalSector.key);
  const pinnedCompanies = useMemo(
    () =>
      allCorporations.filter(
        (c) => isCorporationPinnedOrInPinnedSector(c, pinnedWatchlist).isMatched
      ),
    [allCorporations, pinnedWatchlist]
  );

  return (
    <div
      data-testid="summary-dashboard"
      className="flex-1 overflow-y-auto bg-transparent"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-6 py-4 lg:py-5 space-y-5">
        {/* Header Row */}
        <div className="pb-4 border-b border-white/75 space-y-2.5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                  {corporation.ticker}
                </span>
                <span aria-hidden="true">·</span>
                <span>{corporation.exchange}</span>
                <span aria-hidden="true">·</span>
                <span>{canonicalSector.label}</span>
                <span aria-hidden="true">·</span>
                <span>Founded {corporation.founded}</span>
              </div>
              <h1 className="mt-1 font-display text-2xl sm:text-[28px] font-extrabold text-slate-950 tracking-tight">
                {corporation.name} Summary Dashboard
              </h1>
              <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                {corporation.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="summary-pin-corp-btn"
                aria-pressed={isCorpPinned}
                onClick={() => onTogglePinCorporation(corporation.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isCorpPinned
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'm3-expressive-btn-tonal'
                }`}
              >
                <Pin
                  className={`w-3.5 h-3.5 ${isCorpPinned ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>{isCorpPinned ? 'Pinned Company' : 'Pin Company'}</span>
              </button>

              <button
                type="button"
                data-testid="summary-pin-sector-btn"
                aria-pressed={isSectorPinned}
                onClick={() => onTogglePinSector(canonicalSector.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isSectorPinned
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'm3-expressive-btn-tonal'
                }`}
              >
                <Pin
                  className={`w-3.5 h-3.5 ${isSectorPinned ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {isSectorPinned
                    ? `${canonicalSector.shortLabel} Pinned`
                    : `Pin ${canonicalSector.shortLabel}`}
                </span>
              </button>

              {onOpenStrategicMaModal && (
                <button
                  type="button"
                  data-testid="open-strategic-ma-modal-btn"
                  onClick={onOpenStrategicMaModal}
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Strategic M&amp;A Simulator</span>
                </button>
              )}

              {onExportHierarchyPdf && (
                <button
                  type="button"
                  data-testid="summary-export-hierarchy-pdf-btn"
                  onClick={onExportHierarchyPdf}
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {hierarchyPdfExported ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Hierarchy PDF Downloaded</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Export Hierarchy PDF</span>
                    </>
                  )}
                </button>
              )}

              {onOpenEntityReport && (
                <button
                  type="button"
                  data-testid="summary-open-report-btn"
                  onClick={() =>
                    onOpenEntityReport(corporation.id, corporation.rootEntityId)
                  }
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export Dossier PDF</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenStructureMap}
                className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Structure Map</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {pinnedCompanies.length > 0 && (
            <div
              data-testid="summary-pinned-strip"
              className="pt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600"
            >
              <span className="font-semibold text-indigo-800 inline-flex items-center gap-1 mr-1">
                <Pin className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Pinned Watchlist:</span>
              </span>
              {pinnedWatchlist.pinnedSectorKeys.map((secKey) => (
                <button
                  key={`sec-${secKey}`}
                  type="button"
                  onClick={() => onTogglePinSector(secKey)}
                  title="Click to unpin sector"
                  className="px-2 py-0.5 rounded-md bg-indigo-100/80 hover:bg-indigo-200/80 text-indigo-900 font-medium text-[11px] whitespace-nowrap transition-colors cursor-pointer"
                >
                  Sector: {SECTOR_BY_KEY[secKey].shortLabel} ×
                </button>
              ))}
              {pinnedCompanies.map((item) => {
                const isCurrent = item.id === corporation.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectCorporation(item.id)}
                    className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-slate-900 text-white'
                        : 'bg-white/85 hover:bg-white border border-slate-200 text-slate-800 hover:text-indigo-800'
                    }`}
                  >
                    {item.shortName}
                  </button>
                );
              })}
            </div>
          )}

          {productCatalog && productCatalog.divisions.length > 0 && (
            <div
              data-testid="flagship-products-strip"
              className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-slate-600"
            >
              <span className="font-semibold text-slate-900">Flagship Products &amp; Services:</span>
              <span className="text-slate-700">
                {productCatalog.divisions
                  .flatMap((d) => d.offerings.map((o) => o.name))
                  .slice(0, 6)
                  .join(' · ')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveSummaryTab('overview');
                  window.setTimeout(() => {
                    document
                      .getElementById('products-drilldown-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 50);
                }}
                className="text-indigo-700 hover:text-indigo-900 font-semibold hover:underline whitespace-nowrap"
              >
                View all {productCatalog.divisions.reduce((s, d) => s + d.offerings.length, 0)} offerings →
              </button>
            </div>
          )}
        </div>

        {/* Summary Dashboard Sub-Navigation Tabs */}
        <div
          data-testid="summary-dashboard-tabs"
          role="tablist"
          aria-label="Summary dashboard views"
          className="m3-glass-pill-group p-1 inline-flex items-center gap-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            data-testid="summary-tab-overview"
            aria-selected={activeSummaryTab === 'overview'}
            onClick={() => setActiveSummaryTab('overview')}
            className={`px-4 py-1.5 rounded-full font-semibold transition-all ${
              activeSummaryTab === 'overview'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Overview &amp; Analytics
          </button>
          <button
            type="button"
            role="tab"
            data-testid="summary-tab-tax-nexus"
            aria-selected={activeSummaryTab === 'tax-nexus'}
            onClick={() => setActiveSummaryTab('tax-nexus')}
            className={`px-4 py-1.5 rounded-full font-semibold transition-all ${
              activeSummaryTab === 'tax-nexus'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            Tax Nexus
          </button>
        </div>

        {activeSummaryTab === 'tax-nexus' ? (
          <TaxNexusView
            corporation={corporation}
            allCorporations={allCorporations}
            onInspectEntityOnMap={onJumpToEntity}
          />
        ) : (
          <>
        {/* Corporate News Ticker: Regulatory Filings, M&A Announcements & Headlines via Google Search */}
        <CorporateNewsTicker
          corporation={corporation}
          onHeadlinesLoaded={handleTickerHeadlinesLoaded}
        />

        {/* Periodic Google Search Regulatory Filing Monitor & Clickable Compliance Alerts Stream */}
        <ComplianceAlertsStreamModule
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
          onOpenEntityReport={onOpenEntityReport}
        />

        {/* Public Market Valuation & Equity Strip (Conditional for Listed Corporations) */}
        {market ? (
          <section
            aria-labelledby="public-market-heading"
            className="bg-white border border-slate-200 rounded-lg"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="public-market-heading"
                className="font-display text-sm font-semibold text-slate-900"
              >
                Public Market Valuation &amp; Listing Profile
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {corporation.ticker} · {corporation.exchange}
              </span>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 divide-x-0 lg:divide-x divide-slate-200">
              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">Market Cap</dt>
                <dd
                  data-testid="metric-market-cap"
                  className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
                >
                  {market.marketCap}
                </dd>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  EV {market.enterpriseValue}
                </div>
              </div>

              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">Market Share</dt>
                <dd
                  data-testid="metric-market-share"
                  className="mt-1 font-mono text-xl font-semibold text-blue-700 tabular-nums"
                >
                  {corporation.marketSharePct.toFixed(1)}%
                </dd>
                <div className="mt-1 text-xs text-slate-500 truncate">
                  {corporation.marketShareSegment}
                </div>
              </div>

              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">Share Price</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  {market.sharePrice}
                </dd>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  52W {market.fiftyTwoWeekRange}
                </div>
              </div>

              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">P/E Ratio &amp; Yield</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  {market.peRatio}
                </dd>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  Div. Yield {market.dividendYield}
                </div>
              </div>

              <div className="px-5 py-4">
                <dt className="text-xs text-slate-500">Public Free Float</dt>
                <dd className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums">
                  {market.freeFloatPct.toFixed(1)}%
                </dd>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  Op. Margin {market.operatingMarginPct.toFixed(1)}%
                </div>
              </div>
            </dl>
          </section>
        ) : (
          <section className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-slate-500">Listing Status</div>
              <div className="mt-1 text-sm text-slate-800">
                Private or unlisted holding entity - public equity valuation metrics are not applicable.
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Market Share ({corporation.marketShareSegment})</div>
              <div
                data-testid="metric-market-share"
                className="mt-0.5 font-mono text-xl font-semibold text-blue-700 tabular-nums"
              >
                {corporation.marketSharePct.toFixed(1)}%
              </div>
            </div>
          </section>
        )}

        {/* Corporate Structure Aggregate KPIs */}
        <section
          aria-label="Corporate structure aggregate statistics"
          className="bg-white border border-slate-200 rounded-lg"
        >
          <dl className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 divide-slate-200 lg:divide-x">
            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Total Subsidiaries</dt>
              <dd
                data-testid="metric-subsidiary-count"
                className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
              >
                {stats.totalSubsidiaries}
              </dd>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {stats.whollyOwnedSubsidiaries} wholly owned (100%)
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Avg. Subsidiary Ownership</dt>
              <dd
                data-testid="metric-avg-ownership"
                className="mt-1 font-mono text-2xl font-semibold text-sky-800 tabular-nums"
              >
                {stats.averageSubsidiaryOwnershipPct !== null
                  ? `${stats.averageSubsidiaryOwnershipPct.toFixed(1)}%`
                  : '-'}
              </dd>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {stats.averagePartnerStakePct !== null
                  ? `Partners avg ${stats.averagePartnerStakePct.toFixed(1)}%`
                  : 'No partner equity stakes'}
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Aggregated Jurisdiction Risk</dt>
              <dd
                data-testid="metric-aggregated-risk"
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  activeCorpRisk.band === 'elevated'
                    ? 'text-red-700'
                    : activeCorpRisk.band === 'moderate'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {activeCorpRisk.aggregatedScore.toFixed(1)}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </dd>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {impactSimulation.isSimulated ? (
                  <span className="text-emerald-700 font-medium">
                    Sim {impactSimulation.riskDelta <= 0 ? impactSimulation.riskDelta.toFixed(1) : `+${impactSimulation.riskDelta.toFixed(1)}`} vs {corpRisk.aggregatedScore.toFixed(1)}
                  </span>
                ) : (
                  <>
                    {activeCorpRisk.bandLabel} · {activeCorpRisk.unitCount} weighted units
                  </>
                )}
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Executives &amp; Board</dt>
              <dd
                data-testid="metric-leadership-count"
                className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
              >
                {stats.leadershipTotal}
              </dd>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {stats.executiveCount} exec · {stats.boardCount} board ({stats.boardSharePct}% board)
              </div>
            </div>

            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Mapped Network Scale</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums">
                {stats.totalEntities}
              </dd>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {corporation.edges.length} links · {stats.partnerCount} partners
              </div>
            </div>
          </dl>
        </section>

        {/* 12-Month Sector Valuation Growth & Risk Volatility Trend Widget */}
        <SectorPerformanceTrendWidget
          corporation={corporation}
          allCorporations={allCorporations}
          onSelectCorporation={onSelectCorporation}
        />

        {/* Comparative Sector Performance vs. S&P 500 & Global Benchmarks (Live Google Search + Dual-Line Recharts) */}
        <ComparativeSectorBenchmarkWidget corporation={corporation} />

        {/* Strategic AI Insights Panel (Gemini Strategic Outlook: Growth Opportunities & Governance Threats) */}
        <StrategicAiInsightsPanel
          corporation={corporation}
          allCorporations={allCorporations}
        />

        {/* Executive Pay-to-Performance Dashboard Module (Google Search Grounding + Correlation) */}
        <ExecutivePayPerformance
          corporation={corporation}
          allCorporations={allCorporations}
        />

        {/* Regulatory Compliance Sandbox Panel (Regional Tax & Labor Law Sliders + Predictive D3 Sparklines) */}
        <RegulatoryComplianceSandbox
          corporation={corporation}
          allCorporations={allCorporations}
        />

        {/* Global Supply Chain Flow: Sankey Diagram & Directed Graph of Goods & Services */}
        <SupplyChainSankey
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Multi-Corporation Governance, Board Composition & Executive Diversity Benchmark */}
        <GovernanceBenchmarkTable
          activeCorporation={corporation}
          allCorporations={allCorporations}
          onSelectCorporation={onSelectCorporation}
        />

        {/* Conflict of Interest Auditor: Shared Competitor Board Seats & Joint Ventures */}
        <ConflictOfInterestAuditor
          corporation={corporation}
          allCorporations={allCorporations}
          onJumpToEntity={onJumpToEntity}
          onSelectCorporation={onSelectCorporation}
        />

        {/* Stakeholder Influence Heatmap: D3 Circle-Packing Power & Voting Bubble Chart */}
        <StakeholderInfluenceBubbleChart
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Political Views & Public Policy Alignment Mapping (Where Verified Data Is Available) */}
        <PoliticalAlignmentModule
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Board News & Social Sentiment Visualizer (Gemini Interpretation + Search Grounding) */}
        <BoardSentimentVisualizer corporation={corporation} />

        {/* Regulatory Filing Timeline (Public Filings & Corporate Governance Changes via Google Search) */}
        <RegulatoryFilingTimeline corporation={corporation} />

        {/* Financial Leverage & Debt-to-Equity Ratio Gauge */}
        <DebtToEquityGauge corporation={corporation} />

        {/* 5-Year Debt Maturity Profile & Liquidity Ratio Sustainability Stacked Bar Chart */}
        <DebtSustainabilityChart corporation={corporation} />

        {/* Side-by-Side Portfolio Comparison Tool */}
        <PortfolioComparison
          activeCorporation={corporation}
          allCorporations={allCorporations}
        />

        {/* Market Landscape Quadrant Chart */}
        <MarketLandscapeChart
          corporation={corporation}
          onSelectCorporation={onSelectCorporation}
        />

        {/* D3 Chord Diagram of Joint-Venture Flows & Shared Board Interlocks */}
        <EntityConnectivityChord
          corporation={corporation}
          allCorporations={allCorporations}
          onSelectCorporation={onSelectCorporation}
        />

        {/* Corporate Structure Graph Colored by Jurisdictional Risk, Jurisdiction Heat, or Ownership Concentration */}
        <RiskStructureMap
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Projected 12-Month Risk Trend Recharts Forecast Driven by Upcoming Timeline Events */}
        <ProjectedRiskTrendChart
          corporation={corporation}
          aggregatedRisk={activeCorpRisk}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Product & Service Line Revenue / Market Share Contribution Treemap */}
        <ProductContributionTreemap
          corporation={corporation}
          catalog={productCatalog}
          onSelectSubsidiary={setFocusedSubsidiaryId}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Hierarchical Ownership Sunburst + Products & Offerings Drill-Down */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <div className="xl:col-span-5 flex flex-col [&>section]:flex-1">
            <OwnershipSunburst
              corporation={corporation}
              productCatalog={productCatalog}
              focusedSubsidiaryId={focusedSubsidiaryId}
              onSelectSubsidiary={setFocusedSubsidiaryId}
              onInspectEntityOnMap={onInspectEntityOnMap}
            />
          </div>
          <div className="xl:col-span-7 flex flex-col [&>section]:flex-1">
            <ProductsDrilldown
              corporation={corporation}
              catalog={productCatalog}
              focusedSubsidiaryId={focusedSubsidiaryId}
              onClearSubsidiaryFilter={() => setFocusedSubsidiaryId(null)}
              onInspectEntityOnMap={onInspectEntityOnMap}
            />
          </div>
        </div>

        {/* M&A Synergy Simulation Module */}
        <MaSynergySimulator
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
          onOpenStrategicMaModal={onOpenStrategicMaModal}
        />

        {/* Geospatial Regulatory Risk Heatmap of Subsidiaries & Joint Ventures */}
        <SubsidiaryGeoRiskHeatmap
          corporation={corporation}
          allCorporations={allCorporations}
          simulatedRisk={
            impactSimulation.isSimulated ? impactSimulation.simulatedRisk : undefined
          }
          onInspectEntityOnMap={onJumpToEntity}
          onOpenEntityReport={onOpenEntityReport}
        />

        {/* Subsidiary List Highlighting High Jurisdiction Risk Entities */}
        <SubsidiaryRiskList
          corporation={corporation}
          aggregatedRisk={activeCorpRisk}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Regulatory Compliance & Alerts Linkage (Search Grounding + Risk Threshold Alerts) */}
        <RegulatoryComplianceModule
          corporation={corporation}
          aggregatedRisk={activeCorpRisk}
          riskAlerts={riskAlerts}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* International Agency Regulatory Compliance Scorecard (IMF, OECD, FATF, FSB) */}
        <RegulatoryComplianceScorecard
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Real-Time International Compliance Feed (Filings, Enforcement Actions & Press Releases via Search Grounding) */}
        <ComplianceFeedModule corporation={corporation} />

        {/* Stakeholder Influence Distribution Radar Chart */}
        <StakeholderInfluenceRadar
          corporation={corporation}
          allCorporations={allCorporations}
        />

        {/* Real-Time Policy Impact Simulation Panel (Recalculates Governance Maturity & Aggregated Jurisdiction Risk) */}
        <ImpactSimulationPanel
          corporation={corporation}
          simulation={impactSimulation}
          onTogglePolicy={handleTogglePolicy}
          onApplyAllPolicies={handleApplyAllPolicies}
          onResetPolicies={handleResetPolicies}
          onTriggerVoiceCommand={onTriggerVoiceImpactCommand}
          voiceFeedbackNotice={voiceImpactFeedback}
          onDismissVoiceFeedback={onDismissVoiceImpactFeedback}
        />

        {/* Corporate Governance Maturity Radar Chart */}
        <GovernanceMaturityRadar
          corporation={corporation}
          allCorporations={allCorporations}
          simulation={impactSimulation}
        />

        {/* 5-Year Executive & Board Turnover Trend LineChart */}
        <ExecutiveTurnoverChart
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* 12-Month Horizontal Governance Calendar (Board Meetings, Shareholder Votes & AGMs) */}
        <GovernanceCalendar
          corporation={corporation}
          onInspectEntityOnMap={onInspectEntityOnMap}
        />

        {/* Tiered ESG Performance Module */}
        <EsgPerformanceModule
          corporation={corporation}
          allCorporations={allCorporations}
        />

        {/* Board Member × External Interlocks Strength Heat Map Matrix */}
        <BoardInterlockHeatmap
          corporation={corporation}
          allCorporations={allCorporations}
          onJumpToEntity={onJumpToEntity}
        />

        {/* Primary Charts Row: Ownership Stakes BarChart + Executive & Governance Distribution PieChart */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* Chart 1: Subsidiary & Partner Ownership Percentages */}
          <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-950">
                  Ownership &amp; Equity Stake Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Direct ownership percentages across subsidiaries and consortium partners
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-sky-700 inline-block" aria-hidden="true" />
                  Subsidiary
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" aria-hidden="true" />
                  Partner
                </span>
              </div>
            </div>

            {stats.ownershipProfile.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-500">
                No ownership stake figures recorded for this corporation.
              </div>
            ) : (
              <div className="mt-4 w-full h-[290px]" data-testid="chart-ownership-stakes">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.ownershipProfile}
                    layout="vertical"
                    margin={{ top: 24, right: 24, left: 8, bottom: 8 }}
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
                      dataKey="shortName"
                      width={136}
                      tick={{ fontSize: 11, fill: '#334155', fontFamily: 'DM Sans, sans-serif' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(219, 231, 255, 0.35)' }}
                      contentStyle={{
                        backgroundColor: 'rgba(255, 255, 255, 0.92)',
                        backdropFilter: 'blur(18px)',
                        borderColor: 'rgba(255, 255, 255, 0.9)',
                        borderRadius: '16px',
                        boxShadow: '0 12px 28px -8px rgba(27, 46, 110, 0.2)',
                        fontSize: '12px',
                        fontFamily: 'Plus Jakarta Sans, sans-serif',
                      }}
                      formatter={(value: unknown, _name: unknown, item: { payload?: { category?: string } }) => [
                        `${value}% (${item?.payload?.category ?? 'Stake'})`,
                        'Ownership',
                      ]}
                      labelFormatter={(_label, payload) =>
                        (payload?.[0]?.payload as { name?: string } | undefined)?.name ?? ''
                      }
                    />
                    {stats.averageSubsidiaryOwnershipPct !== null && (
                      <ReferenceLine
                        x={stats.averageSubsidiaryOwnershipPct}
                        stroke="#1D4ED8"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                        label={{
                          value: `Sub avg ${stats.averageSubsidiaryOwnershipPct}%`,
                          position: 'top',
                          fill: '#1D4ED8',
                          fontSize: 10,
                          fontFamily: 'IBM Plex Mono, monospace',
                        }}
                      />
                    )}
                    <Bar
                      dataKey="ownershipPct"
                      radius={[0, 4, 4, 0]}
                      barSize={18}
                      animationDuration={220}
                      onClick={(data) => {
                        if (data && typeof data.id === 'string') {
                          onInspectEntityOnMap(data.id);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {stats.ownershipProfile.map((entry) => (
                        <Cell key={entry.id} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Chart 2: Key Executive & Board Governance Distribution */}
          <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
            <div className="pb-4 border-b border-slate-100">
              <h2 className="font-display text-sm font-semibold text-slate-950">
                Key Executive &amp; Governance Distribution
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Breakdown of C-suite leadership, division heads, and board oversight
              </p>
            </div>

            {stats.leadershipDistribution.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-500">
                No executive or board profiles mapped.
              </div>
            ) : (
              <div className="mt-4 flex-1 flex flex-col justify-between gap-4">
                <div className="w-full h-[188px]" data-testid="chart-executive-distribution">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.leadershipDistribution}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={2}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                        animationBegin={0}
                        animationDuration={220}
                      >
                        {stats.leadershipDistribution.map((entry) => (
                          <Cell key={entry.key} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgba(255, 255, 255, 0.92)',
                          backdropFilter: 'blur(18px)',
                          borderColor: 'rgba(255, 255, 255, 0.9)',
                          borderRadius: '16px',
                          boxShadow: '0 12px 28px -8px rgba(27, 46, 110, 0.2)',
                          fontSize: '12px',
                        }}
                        formatter={(value: unknown, name: unknown) => [
                          `${value} ${Number(value) === 1 ? 'leader' : 'leaders'}`,
                          String(name),
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Clean Tabular Breakdown List */}
                <ul className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                  {stats.leadershipDistribution.map((bucket) => (
                    <li
                      key={bucket.key}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: bucket.fill }}
                          aria-hidden="true"
                        />
                        <span>{bucket.name}</span>
                      </span>
                      <span className="font-mono text-slate-900 font-medium tabular-nums">
                        {bucket.count}{' '}
                        <span className="text-slate-400 font-normal">({bucket.sharePct}%)</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Secondary Row: Entity Composition BarChart + Regional Jurisdiction Footprint */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
            <div className="pb-4 border-b border-slate-100">
              <h2 className="font-display text-sm font-semibold text-slate-950">
                Corporate Entity Composition
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Node count by structural category across {corporation.shortName}
              </p>
            </div>

            <div className="mt-4 w-full h-[210px]" data-testid="chart-entity-mix">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.entityMix}
                  margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#334155', fontFamily: 'DM Sans, sans-serif' }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(219, 231, 255, 0.35)' }}
                    contentStyle={{
                      backgroundColor: 'rgba(255, 255, 255, 0.92)',
                      backdropFilter: 'blur(18px)',
                      borderColor: 'rgba(255, 255, 255, 0.9)',
                      borderRadius: '16px',
                      boxShadow: '0 12px 28px -8px rgba(27, 46, 110, 0.2)',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${value} entities`, 'Count']}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} barSize={38} animationDuration={220}>
                    {stats.entityMix.map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
            <div className="pb-4 border-b border-slate-100 flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-950">
                  Jurisdiction Footprint
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Geographic distribution of mapped entities &amp; leadership
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {stats.jurisdictionBreakdown.length} regions
              </span>
            </div>

            <ul className="mt-3 divide-y divide-slate-100 text-sm flex-1">
              {stats.jurisdictionBreakdown.map((item) => (
                <li key={item.region} className="py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800">{item.region}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count} ({item.sharePct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-slate-800 rounded-xs"
                      style={{ width: `${item.sharePct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* 30-Day Governance & Ticker Headline Sentiment Line Chart */}
        <GovernanceSentimentChart
          corporation={corporation}
          liveTickerItems={activeLiveTickerItems}
        />

        {/* Interactive Governance & Strategic Opinion Poll Module */}
        <OpinionPollModule corporation={corporation} />
          </>
        )}
      </div>
    </div>
  );
}
