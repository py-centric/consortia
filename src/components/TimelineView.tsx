import {
  ArrowDownUp,
  ArrowUpRight,
  Briefcase,
  Building2,
  Check,
  Download,
  GitCommitHorizontal,
  GitMerge,
  Palette,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PersonCompanyStatus, PersonTimelineEventKind } from '../data/personCareerTimelines';
import { resolveSocialHandlesForPersonName } from '../data/socialHandles';
import { getAllTimelineEvents } from '../data/timelines';
import type {
  CorporateTimelineEvent,
  Corporation,
  TimelineEventCategory,
} from '../types/corporate';
import {
  CUSTOM_COMPANY_EVENTS_STORAGE_KEY,
  filterPersonTimelineEvents,
  getCuratedPeopleRoster,
  parseCustomCompanyEventsStore,
  resolveCompanyConnectionHistory,
  resolvePersonCareerProfile,
  type CompanyConnectionStatus,
  type PersonTimelineFilter,
  type ResolvedPersonHistory,
} from '../utils/entityHistory';
import {
  buildPersonCareerDossierData,
  downloadPersonCareerDossierPdf,
} from '../utils/personCareerDossierPdf';
import {
  computeTimelineSummary,
  filterAndSortTimelineEvents,
  isMaTimelineEvent,
  type TimelineFilterCategory,
  type TimelineSortOrder,
} from '../utils/timelineQueries';
import { BrandRebrandTimeline } from './BrandRebrandTimeline';
import { SocialHandlesBar } from './SocialHandlesBar';
import { Tooltip } from './Tooltip';

export interface TimelineLaunchRequest {
  mode: 'company' | 'people' | 'rebrands';
  personId?: string;
  brandId?: string;
  nonce: number;
}

interface TimelineViewProps {
  corporation: Corporation;
  allCorporations?: Corporation[];
  launchRequest?: TimelineLaunchRequest | null;
  onInspectEntityOnMap: (entityId: string) => void;
  onJumpToEntity?: (corpId: string, entityId: string) => void;
  onOpenStructureMap: () => void;
}

const CATEGORY_META: Record<
  TimelineEventCategory,
  { label: string; textClass: string; markerClass: string }
> = {
  acquisition: {
    label: 'Acquisition / Merger',
    textClass: 'text-purple-700',
    markerClass: 'border-purple-700 bg-purple-700 ring-4 ring-purple-200/70',
  },
  divestiture: {
    label: 'Sell-Off / Divestiture',
    textClass: 'text-rose-700',
    markerClass: 'border-rose-600 bg-rose-50 ring-4 ring-rose-200/70',
  },
  'joint-venture': {
    label: 'Joint Venture',
    textClass: 'text-teal-700',
    markerClass: 'border-teal-700 bg-teal-600 ring-4 ring-teal-200/70',
  },
  milestone: {
    label: 'Corporate Milestone',
    textClass: 'text-slate-700',
    markerClass: 'border-slate-600 bg-white',
  },
};

const FILTER_OPTIONS: Array<{ id: TimelineFilterCategory; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'ma-all', label: 'M&A & Sell-Offs' },
  { id: 'acquisition', label: 'Acquisitions & Mergers' },
  { id: 'divestiture', label: 'Sell-Offs' },
  { id: 'joint-venture', label: 'Joint Ventures' },
  { id: 'milestone', label: 'Milestones' },
];

const COMPANY_STATUS_META: Record<
  CompanyConnectionStatus,
  { label: string; badgeClass: string }
> = {
  parent: {
    label: 'Parent',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
  },
  subsidiary: {
    label: 'Subsidiary',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/80',
  },
  partner: {
    label: 'Partner / JV',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/80',
  },
  acquired: {
    label: 'Acquired',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200/80',
  },
  merged: {
    label: 'Merged',
    badgeClass: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200/80',
  },
  'sold-off': {
    label: 'Sold Off',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200/80',
  },
};

const PERSON_COMPANY_STATUS_META: Record<
  PersonCompanyStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
  },
  'co-founder': {
    label: 'Co-Founder',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
  },
  merged: {
    label: 'Merged',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200/80',
  },
  'sold-off': {
    label: 'Sold Off',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200/80',
  },
  departed: {
    label: 'Departed',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/80',
  },
  former: {
    label: 'Former',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200/80',
  },
};

const PERSON_EVENT_KIND_META: Record<
  PersonTimelineEventKind,
  { label: string; textClass: string; markerClass: string; isDiamond: boolean }
> = {
  founded: {
    label: 'Founded',
    textClass: 'text-indigo-700',
    markerClass: 'border-indigo-600 bg-indigo-600 ring-4 ring-indigo-200/70',
    isDiamond: false,
  },
  leadership: {
    label: 'Leadership',
    textClass: 'text-blue-700',
    markerClass: 'border-blue-600 bg-blue-600 ring-4 ring-blue-100/80',
    isDiamond: false,
  },
  board: {
    label: 'Board Role',
    textClass: 'text-slate-700',
    markerClass: 'border-slate-600 bg-white',
    isDiamond: false,
  },
  joined: {
    label: 'Joined',
    textClass: 'text-teal-700',
    markerClass: 'border-teal-600 bg-teal-600 ring-4 ring-teal-100/80',
    isDiamond: false,
  },
  acquisition: {
    label: 'Acquisition',
    textClass: 'text-purple-700',
    markerClass: 'border-purple-700 bg-purple-700 ring-4 ring-purple-200/70',
    isDiamond: true,
  },
  merger: {
    label: 'Merger',
    textClass: 'text-fuchsia-700',
    markerClass: 'border-fuchsia-700 bg-fuchsia-700 ring-4 ring-fuchsia-200/70',
    isDiamond: true,
  },
  'sell-off': {
    label: 'Sell-Off / Exit',
    textClass: 'text-rose-700',
    markerClass: 'border-rose-600 bg-rose-50 ring-4 ring-rose-200/70',
    isDiamond: true,
  },
  departed: {
    label: 'Departed',
    textClass: 'text-amber-700',
    markerClass: 'border-amber-600 bg-amber-50 ring-4 ring-amber-200/60',
    isDiamond: false,
  },
};

const PERSON_FILTER_OPTIONS: Array<{ id: PersonTimelineFilter; label: string }> = [
  { id: 'all', label: 'All Career' },
  { id: 'founded', label: 'Founded' },
  { id: 'leadership', label: 'Leadership & Board' },
  { id: 'deals', label: 'Acq & Mergers' },
  { id: 'sell-off', label: 'Exits & Sell-Offs' },
];

type DealFormKind = 'acquisition' | 'merger' | 'divestiture' | 'joint-venture' | 'milestone';

export function TimelineView({
  corporation,
  allCorporations,
  launchRequest = null,
  onInspectEntityOnMap,
  onJumpToEntity,
  onOpenStructureMap,
}: TimelineViewProps) {
  const [viewMode, setViewMode] = useState<'company' | 'people' | 'rebrands'>('company');
  const [requestedBrandId, setRequestedBrandId] = useState<string | undefined>(undefined);
  const [personPdfFeedback, setPersonPdfFeedback] = useState<string | null>(null);

  // Company M&A & Sell-Off state
  const [activeCategory, setActiveCategory] = useState<TimelineFilterCategory>('all');
  const [sortOrder, setSortOrder] = useState<TimelineSortOrder>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [companyConnFilter, setCompanyConnFilter] = useState<
    'all' | 'active' | 'deals' | 'sold-off'
  >('all');

  // Custom user-logged M&A / Sell-Off events (persisted in localStorage)
  const [customEventsStore, setCustomEventsStore] = useState<
    Record<string, CorporateTimelineEvent[]>
  >(() => {
    if (typeof window === 'undefined') return {};
    try {
      return parseCustomCompanyEventsStore(
        window.localStorage.getItem(CUSTOM_COMPANY_EVENTS_STORAGE_KEY)
      );
    } catch {
      return {};
    }
  });

  // Log Deal / Sell-Off modal state
  const [isLogDealOpen, setIsLogDealOpen] = useState(false);
  const [dealKind, setDealKind] = useState<DealFormKind>('divestiture');
  const [dealTitle, setDealTitle] = useState('');
  const [dealCounterparty, setDealCounterparty] = useState('');
  const [dealDate, setDealDate] = useState('2025-03');
  const [dealValue, setDealValue] = useState('');
  const [dealSummary, setDealSummary] = useState('');
  const [dealImpact, setDealImpact] = useState('');
  const [dealFormError, setDealFormError] = useState<string | null>(null);

  // People & Leaders Career Timeline state
  const [selectedPersonId, setSelectedPersonId] = useState<string>('person-elon-musk');
  const [personFilter, setPersonFilter] = useState<PersonTimelineFilter>('all');
  const [personSortOrder, setPersonSortOrder] = useState<'desc' | 'asc'>('desc');
  const [personSearchQuery, setPersonSearchQuery] = useState('');
  const [rosterFilterQuery, setRosterFilterQuery] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CUSTOM_COMPANY_EVENTS_STORAGE_KEY,
        JSON.stringify(customEventsStore)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customEventsStore]);

  useEffect(() => {
    setActiveCategory('all');
    setSearchQuery('');
    setCompanyConnFilter('all');
  }, [corporation.id]);

  useEffect(() => {
    if (!launchRequest) return;
    setViewMode(launchRequest.mode);
    if (launchRequest.mode === 'people' && launchRequest.personId) {
      setSelectedPersonId(launchRequest.personId);
      setPersonFilter('all');
      setPersonSearchQuery('');
    } else if (launchRequest.mode === 'rebrands' && launchRequest.brandId) {
      setRequestedBrandId(launchRequest.brandId);
    }
  }, [launchRequest]);

  // Build combined company timeline (custom user-logged deals + dataset events)
  const customCorpEvents = useMemo(
    () => customEventsStore[corporation.id] ?? [],
    [corporation.id, customEventsStore]
  );

  const rawEvents = useMemo(
    () => [...customCorpEvents, ...getAllTimelineEvents(corporation.id)],
    [corporation.id, customCorpEvents]
  );

  const entityMap = useMemo(
    () => new Map(corporation.entities.map((e) => [e.id, e])),
    [corporation.entities]
  );

  const rootEntity = useMemo(
    () => entityMap.get(corporation.rootEntityId) ?? corporation.entities[0],
    [corporation.entities, corporation.rootEntityId, entityMap]
  );

  const companyHistory = useMemo(
    () => resolveCompanyConnectionHistory(rootEntity, corporation, customCorpEvents),
    [corporation, customCorpEvents, rootEntity]
  );

  const visibleConnectedCompanies = useMemo(
    () =>
      companyHistory.connectedCompanies.filter((item) => {
        if (companyConnFilter === 'active') {
          return (
            item.status === 'parent' ||
            item.status === 'subsidiary' ||
            item.status === 'partner'
          );
        }
        if (companyConnFilter === 'deals') {
          return item.status === 'acquired' || item.status === 'merged';
        }
        if (companyConnFilter === 'sold-off') {
          return item.status === 'sold-off';
        }
        return true;
      }),
    [companyConnFilter, companyHistory.connectedCompanies]
  );

  const summary = useMemo(() => computeTimelineSummary(rawEvents), [rawEvents]);

  const visibleEvents = useMemo(
    () =>
      filterAndSortTimelineEvents(rawEvents, {
        category: activeCategory,
        sortOrder,
        searchQuery,
      }),
    [rawEvents, activeCategory, sortOrder, searchQuery]
  );

  const hasActiveFilters = activeCategory !== 'all' || searchQuery.trim().length > 0;

  // Build People Roster: Curated global leaders (Elon Musk first!) + executives of active corp
  const peopleRoster = useMemo<ResolvedPersonHistory[]>(() => {
    const curated = getCuratedPeopleRoster();
    const seenNames = new Set(curated.map((p) => p.fullName.toLowerCase()));
    const corps = allCorporations ?? [corporation];
    const extras: ResolvedPersonHistory[] = [];

    for (const ent of corporation.entities) {
      if (ent.type !== 'executive' && ent.type !== 'board') continue;
      if (seenNames.has(ent.name.toLowerCase())) continue;
      seenNames.add(ent.name.toLowerCase());
      extras.push(resolvePersonCareerProfile(ent, corporation, corps));
    }

    return [...curated, ...extras];
  }, [allCorporations, corporation]);

  const filteredRoster = useMemo(() => {
    const q = rosterFilterQuery.trim().toLowerCase();
    if (!q) return peopleRoster;
    return peopleRoster.filter((p) => {
      const companiesText = p.connectedCompanies.map((c) => c.companyName).join(' ');
      return `${p.fullName} ${p.headline} ${p.primaryAffiliation} ${companiesText}`
        .toLowerCase()
        .includes(q);
    });
  }, [peopleRoster, rosterFilterQuery]);

  const selectedPerson = useMemo(
    () =>
      peopleRoster.find((p) => p.personId === selectedPersonId) ??
      peopleRoster[0],
    [peopleRoster, selectedPersonId]
  );

  const visiblePersonEvents = useMemo(() => {
    if (!selectedPerson) return [];
    return filterPersonTimelineEvents(
      selectedPerson.timelineEvents,
      personFilter,
      personSearchQuery,
      personSortOrder
    );
  }, [personFilter, personSearchQuery, personSortOrder, selectedPerson]);

  const handleLogDealSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = dealTitle.trim();
    const cleanCounterparty = dealCounterparty.trim();
    const cleanSummary = dealSummary.trim();

    if (!cleanTitle) {
      setDealFormError('Please enter a deal or sell-off headline.');
      return;
    }
    if (!cleanCounterparty) {
      setDealFormError('Please enter the counterparty or target company name.');
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(dealDate.trim())) {
      setDealFormError('Please enter a valid year and month (YYYY-MM).');
      return;
    }

    const [yrStr, moStr] = dealDate.trim().split('-');
    const yearNum = Number(yrStr);
    const monthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const moIdx = Math.max(0, Math.min(11, Number(moStr) - 1));
    const displayDate = `${monthNames[moIdx]} ${yearNum}`;

    const category: TimelineEventCategory =
      dealKind === 'merger' ? 'acquisition' : dealKind;

    const newEvent: CorporateTimelineEvent = {
      id: `custom-${corporation.id}-${Date.now()}`,
      date: dealDate.trim(),
      displayDate,
      year: yearNum,
      category,
      title: cleanTitle,
      summary:
        cleanSummary ||
        `${
          dealKind === 'divestiture'
            ? 'Divested / sold off'
            : dealKind === 'merger'
              ? 'Strategic merger involving'
              : dealKind === 'acquisition'
                ? 'Acquired'
                : 'Transaction with'
        } ${cleanCounterparty}.`,
      strategicImpact:
        dealImpact.trim() ||
        (dealKind === 'divestiture'
          ? 'Streamlines portfolio and reallocates capital to core strategic divisions.'
          : 'Expands strategic footprint and operating capabilities across connected units.'),
      counterparty: cleanCounterparty,
      dealValue: dealValue.trim() || undefined,
      maDetails:
        category !== 'milestone'
          ? {
              transactionType:
                dealKind === 'divestiture'
                  ? 'Carve-Out / Spin-Off'
                  : dealKind === 'merger'
                    ? 'Strategic Merger'
                    : dealKind === 'joint-venture'
                      ? 'Joint Venture'
                      : 'Full Buyout',
              targetOrPartner: cleanCounterparty,
              growthImpactMetric:
                dealKind === 'divestiture'
                  ? 'Capital unlocked via sell-off'
                  : 'Strategic portfolio expansion',
            }
          : undefined,
    };

    setCustomEventsStore((prev) => ({
      ...prev,
      [corporation.id]: [newEvent, ...(prev[corporation.id] ?? [])],
    }));

    setDealTitle('');
    setDealCounterparty('');
    setDealValue('');
    setDealSummary('');
    setDealImpact('');
    setDealFormError(null);
    setIsLogDealOpen(false);
  };

  const handleDeleteCustomEvent = (eventId: string) => {
    setCustomEventsStore((prev) => ({
      ...prev,
      [corporation.id]: (prev[corporation.id] ?? []).filter((e) => e.id !== eventId),
    }));
  };

  return (
    <div
      data-testid="timeline-view"
      className="flex-1 overflow-y-auto bg-transparent"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
        {/* Header Row + Dual Mode Switcher */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/75">
          <div className="min-w-0 space-y-2">
            {/* 3-Mode Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Timeline intelligence mode"
              className="m3-glass-pill-group inline-flex flex-wrap items-center p-1 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'company'}
                data-testid="timeline-mode-company"
                onClick={() => setViewMode('company')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                  viewMode === 'company'
                    ? 'm3-glass-pill-active text-indigo-950'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Company M&amp;A &amp; Sell-Offs</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'people'}
                data-testid="timeline-mode-people"
                onClick={() => setViewMode('people')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                  viewMode === 'people'
                    ? 'm3-glass-pill-active text-indigo-950'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>People &amp; Leaders</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'rebrands'}
                data-testid="timeline-mode-rebrands"
                onClick={() => setViewMode('rebrands')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                  viewMode === 'rebrands'
                    ? 'm3-glass-pill-active text-indigo-950'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Brand Rebrands</span>
              </button>
            </div>

            {viewMode === 'company' ? (
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-purple-700 tabular-nums">
                    {corporation.ticker}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{corporation.structureType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Founded {corporation.founded}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{summary.spanLabel}</span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 tracking-tight">
                  {corporation.name} Connected Companies &amp; M&amp;A Timeline
                </h1>
                <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                  Connected subsidiaries, acquisitions, strategic mergers, and sell-offs / divestitures across {corporation.shortName}.
                </p>
              </div>
            ) : viewMode === 'people' ? (
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-indigo-700">
                    Executive Career Intelligence
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{peopleRoster.length} Tracked Leaders</span>
                  <span aria-hidden="true">·</span>
                  <span>Founded Ventures, Mergers &amp; Exits</span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 tracking-tight">
                  People Connected Companies &amp; Career Timelines
                </h1>
                <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                  Explore every company a leader founded, led, merged, or exited - including Elon Musk (PayPal, SpaceX, Tesla, OpenAI, xAI) and global corporate leaders.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-indigo-700">
                    Corporate Identity Archive
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Jaguar, Kia, Pepsi, Meta, X &amp; Global Peers</span>
                  <span aria-hidden="true">·</span>
                  <span>Verified Social Handles Included</span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-slate-950 tracking-tight">
                  Brand Rebrand &amp; Visual Identity Timeline
                </h1>
                <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                  Track landmark corporate rebrands, wordmark &amp; palette shifts, strategic rationale, market reception, and verified social channels.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {viewMode === 'company' && (
              <button
                type="button"
                data-testid="open-log-deal-modal-btn"
                onClick={() => {
                  setDealFormError(null);
                  setIsLogDealOpen(true);
                }}
                className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Deal / Sell-Off</span>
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

        {/* ================================================================= */}
        {/* MODE 1: COMPANY CONNECTED COMPANIES + M&A / MERGERS / SELL-OFFS   */}
        {/* ================================================================= */}
        {viewMode === 'company' && (
          <>
            {/* 4-Column Chronology & M&A Summary Strip */}
            <section
              aria-label="Corporate timeline metrics"
              className="m3-glass-card overflow-hidden"
            >
              <dl className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-slate-200/70 sm:divide-x">
                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Tracked Events</dt>
                  <dd
                    data-testid="timeline-count-total"
                    className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
                  >
                    {summary.total}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                    {summary.spanLabel}
                  </div>
                </div>

                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">M&amp;A &amp; Sell-Off Deals</dt>
                  <dd
                    data-testid="timeline-count-ma"
                    className="mt-1 font-mono text-2xl font-semibold text-purple-700 tabular-nums"
                  >
                    {summary.maTransactions}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                    {summary.acquisitions} acq · {summary.jointVentures} JV · {summary.divestitures} sell-off
                  </div>
                </div>

                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Acquisitions &amp; Mergers</dt>
                  <dd
                    data-testid="timeline-count-acquisitions"
                    className="mt-1 font-mono text-2xl font-semibold text-indigo-700 tabular-nums"
                  >
                    {summary.acquisitions}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {companyHistory.stats.mergersCount} strategic merger
                    {companyHistory.stats.mergersCount === 1 ? '' : 's'}
                  </div>
                </div>

                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Sell-Offs &amp; Spin-Offs</dt>
                  <dd
                    data-testid="timeline-count-divestitures"
                    className="mt-1 font-mono text-2xl font-semibold text-rose-700 tabular-nums"
                  >
                    {summary.divestitures}
                    <span className="text-sm font-normal text-slate-400">
                      {' '}
                      / {summary.milestones}
                    </span>
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Divestitures / Milestones
                  </div>
                </div>
              </dl>
            </section>

            {/* Connected Companies & Divested Counterparties Network */}
            <section
              data-testid="company-connected-companies-panel"
              aria-label={`${corporation.name} connected companies`}
              className="m3-glass-card p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-slate-950 flex items-center gap-2">
                    <GitMerge className="w-4 h-4 text-purple-700 shrink-0" aria-hidden="true" />
                    <span>
                      Connected Companies ({companyHistory.connectedCompanies.length})
                    </span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Active subsidiaries &amp; JVs alongside acquired, merged, and sold-off businesses.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Filter connected companies"
                  className="m3-glass-pill-group inline-flex flex-wrap items-center gap-1 p-1"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'active', label: 'Active Holdings' },
                      { id: 'deals', label: 'Acquired / Merged' },
                      { id: 'sold-off', label: 'Sold Off' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`company-conn-filter-${opt.id}`}
                      onClick={() => setCompanyConnFilter(opt.id)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                        companyConnFilter === opt.id
                          ? 'm3-glass-pill-active text-indigo-950'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {visibleConnectedCompanies.length === 0 ? (
                <div className="rounded-xl bg-white/60 border border-slate-200/70 px-4 py-6 text-center text-xs text-slate-500">
                  No connected companies under this status filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleConnectedCompanies.map((conn) => {
                    const meta = COMPANY_STATUS_META[conn.status];
                    return (
                      <div
                        key={conn.id}
                        className="rounded-2xl bg-white/75 border border-white/90 p-3.5 shadow-2xs flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-display text-sm font-bold text-slate-950 leading-snug">
                              {conn.companyName}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-700 line-clamp-1">
                            {conn.relationshipLabel}
                          </p>
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                            {conn.summary}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2 font-mono text-slate-600 tabular-nums">
                            {conn.year && <span>{conn.year}</span>}
                            {conn.dealValue && (
                              <span className="font-semibold text-slate-900">
                                {conn.dealValue}
                              </span>
                            )}
                            {typeof conn.ownershipPct === 'number' &&
                              !conn.relationshipLabel.includes('%') && (
                                <span className="font-semibold text-indigo-700">
                                  {conn.ownershipPct}%
                                </span>
                              )}
                          </div>

                          {conn.linkedEntityId && (
                            <button
                              type="button"
                              onClick={() => onInspectEntityOnMap(conn.linkedEntityId!)}
                              className="inline-flex items-center gap-0.5 font-semibold text-purple-700 hover:text-purple-950 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Inspect</span>
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Filter, Search & Sort Control Bar */}
            <div className="m3-glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filter timeline events by category"
                className="m3-glass-pill-group flex flex-wrap items-center gap-1 p-1 rounded-full"
              >
                {FILTER_OPTIONS.map((opt) => {
                  const isSelected = activeCategory === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`timeline-filter-${opt.id}`}
                      aria-pressed={isSelected}
                      onClick={() => setActiveCategory(opt.id)}
                      className={`px-3 py-1 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'm3-glass-pill-active font-semibold'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                <div className="relative flex-1 sm:w-52 sm:flex-initial min-w-[150px]">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search deals, sell-offs..."
                    aria-label="Search corporate timeline events"
                    className="m3-glass-input w-full pl-9 pr-3.5 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="button"
                  data-testid="timeline-sort-toggle"
                  onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowDownUp className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
                  <span>{sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
                </button>
              </div>
            </div>

            {/* Vertical Rail Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-2 font-medium text-purple-900">
                  <span
                    className="w-3 h-3 rotate-45 border-2 border-purple-700 bg-purple-700 inline-block"
                    aria-hidden="true"
                  />
                  Acquisition / Merger Node
                </span>
                <span className="inline-flex items-center gap-2 font-medium text-rose-800">
                  <span
                    className="w-3 h-3 rotate-45 border-2 border-rose-600 bg-rose-50 inline-block"
                    aria-hidden="true"
                  />
                  Sell-Off / Divestiture Node
                </span>
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full border-2 border-slate-600 bg-white inline-block"
                    aria-hidden="true"
                  />
                  Corporate Milestone
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Showing {visibleEvents.length} of {rawEvents.length} nodes
              </span>
            </div>

            {/* Vertical Chronological Timeline */}
            {visibleEvents.length === 0 ? (
              <div
                data-testid="timeline-empty-state"
                className="m3-glass-card px-6 py-12 text-center"
              >
                <p className="text-sm font-medium text-slate-900">
                  No timeline events match the current filter.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try selecting another category or logging a custom acquisition or sell-off.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('all');
                      setSearchQuery('');
                    }}
                    className="mt-4 m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset filters</span>
                  </button>
                )}
              </div>
            ) : (
              <ol
                aria-label={`${corporation.name} chronological events`}
                data-testid="timeline-list"
                className="relative space-y-5"
              >
                {visibleEvents.map((event, index) => {
                  const meta = CATEGORY_META[event.category];
                  const linkedEntity = event.relatedEntityId
                    ? entityMap.get(event.relatedEntityId)
                    : undefined;
                  const isLast = index === visibleEvents.length - 1;
                  const isMaNode = isMaTimelineEvent(event);
                  const isCustom = event.id.startsWith('custom-');

                  return (
                    <li
                      key={event.id}
                      data-testid={`timeline-item-${event.id}`}
                      data-ma-node={isMaNode ? 'true' : 'false'}
                      className="relative grid grid-cols-[20px_1fr] sm:grid-cols-[108px_28px_1fr] gap-x-3 sm:gap-x-4 items-start"
                    >
                      {/* Desktop Left Date Column */}
                      <div className="hidden sm:block pt-4 text-right pr-1">
                        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {event.year}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {event.displayDate}
                        </div>
                      </div>

                      {/* Continuous Vertical Rail + Distinct M&A Diamond vs Milestone Circle Marker */}
                      <div className="relative flex flex-col items-center self-stretch">
                        {index > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute top-0 h-5 w-px bg-purple-200"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className={`relative z-10 mt-[18px] w-3.5 h-3.5 border-2 shrink-0 ${
                            isMaNode ? 'rotate-45 rounded-[3px]' : 'rounded-full'
                          } ${meta.markerClass}`}
                        />
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="w-px flex-1 bg-purple-200 -mb-5"
                          />
                        )}
                      </div>

                      {/* Event Dossier Card */}
                      <article
                        data-event-status={event.status ?? 'historical'}
                        className={`m3-glass-card p-5 transition-all ${
                          event.category === 'divestiture'
                            ? 'ring-1 ring-rose-300/60 hover:border-white'
                            : event.status === 'upcoming'
                              ? 'ring-1 ring-purple-500/25 hover:ring-purple-500/40'
                              : isMaNode
                                ? 'ring-1 ring-purple-300/45 hover:border-white'
                                : 'hover:border-white'
                        }`}
                      >
                        {/* Category + Counterparty + Deal Value */}
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                            <span className="sm:hidden font-mono font-semibold text-slate-900 tabular-nums">
                              {event.displayDate}
                            </span>
                            <span className="sm:hidden text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            {isMaNode && (
                              <>
                                <span
                                  className={`inline-flex items-center gap-1 font-mono font-bold uppercase tracking-wider text-[10px] ${
                                    event.category === 'divestiture'
                                      ? 'text-rose-700'
                                      : 'text-purple-800'
                                  }`}
                                >
                                  {event.category === 'divestiture' ? (
                                    <Scissors className="w-3 h-3" aria-hidden="true" />
                                  ) : (
                                    <GitCommitHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  {event.category === 'divestiture' ? 'Sell-Off' : 'M&A Node'}
                                </span>
                                <span className="text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                              </>
                            )}
                            <span className={`font-semibold ${meta.textClass}`}>
                              {meta.label}
                            </span>
                            {event.status === 'upcoming' && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-semibold text-indigo-700">
                                  Upcoming · Scheduled
                                </span>
                              </>
                            )}
                            {event.counterparty && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-600">{event.counterparty}</span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {typeof event.projectedRiskDelta === 'number' &&
                              event.projectedRiskDelta !== 0 && (
                                <span
                                  className={`font-mono text-xs font-semibold tabular-nums ${
                                    event.projectedRiskDelta > 0
                                      ? 'text-rose-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {event.projectedRiskDelta > 0 ? '+' : ''}
                                  {event.projectedRiskDelta.toFixed(1)} risk pts
                                </span>
                              )}
                            {event.dealValue && (
                              <span className="font-mono text-xs font-semibold text-slate-950 tabular-nums">
                                {event.dealValue}
                              </span>
                            )}
                            {isCustom && (
                              <button
                                type="button"
                                aria-label={`Remove custom event ${event.title}`}
                                onClick={() => handleDeleteCustomEvent(event.id)}
                                className="p-1 rounded-full text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        <h2 className="mt-1.5 font-display text-base font-semibold text-slate-950 leading-snug">
                          {event.title}
                        </h2>

                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                          {event.summary}
                        </p>

                        {/* Distinct M&A Transaction Deal Ledger Bar */}
                        {event.maDetails && (
                          <div
                            className={`mt-3 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border ${
                              event.category === 'divestiture'
                                ? 'bg-rose-50/75 border-rose-200/70'
                                : 'bg-purple-50/70 border-purple-200/60'
                            }`}
                          >
                            <div
                              className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 ${
                                event.category === 'divestiture'
                                  ? 'text-rose-950'
                                  : 'text-purple-950'
                              }`}
                            >
                              <span
                                className={`font-mono font-semibold ${
                                  event.category === 'divestiture'
                                    ? 'text-rose-700'
                                    : 'text-purple-800'
                                }`}
                              >
                                {event.maDetails.transactionType}
                              </span>
                              <span aria-hidden="true" className="opacity-40">
                                ·
                              </span>
                              <span className="font-medium">
                                {event.maDetails.targetOrPartner}
                              </span>
                              {event.maDetails.valuationMultiple && (
                                <>
                                  <span aria-hidden="true" className="opacity-40">
                                    ·
                                  </span>
                                  <span className="font-mono text-[11px] tabular-nums">
                                    {event.maDetails.valuationMultiple}
                                  </span>
                                </>
                              )}
                            </div>
                            <span className="font-mono text-[11px] text-slate-700">
                              {event.maDetails.growthImpactMetric}
                            </span>
                          </div>
                        )}

                        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="text-slate-600 min-w-0 flex-1">
                            <span className="font-medium text-slate-800">Impact:</span>{' '}
                            <span>{event.strategicImpact}</span>
                          </div>

                          {linkedEntity && (
                            <button
                              type="button"
                              onClick={() => onInspectEntityOnMap(linkedEntity.id)}
                              className="inline-flex items-center gap-1 font-medium text-purple-700 hover:text-purple-900 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Inspect {linkedEntity.name}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}

        {/* ================================================================= */}
        {/* MODE 2: PEOPLE & LEADERS CONNECTED COMPANIES + CAREER TIMELINE    */}
        {/* ================================================================= */}
        {viewMode === 'people' && selectedPerson && (
          <div data-testid="people-timeline-workspace" className="space-y-6">
            {/* Interactive Leader Roster Selector */}
            <section
              aria-label="Select leader profile"
              className="m3-glass-card p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold text-slate-950">
                    Select Leader or Executive ({filteredRoster.length})
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    data-testid="people-roster-search"
                    value={rosterFilterQuery}
                    onChange={(e) => setRosterFilterQuery(e.target.value)}
                    placeholder="Filter leader or company (e.g. Musk, PayPal)..."
                    aria-label="Filter leaders by name or connected company"
                    className="m3-glass-input w-full pl-9 pr-3.5 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="flex flex-nowrap overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap gap-2">
                {filteredRoster.map((person) => {
                  const isActive = person.personId === selectedPerson.personId;
                  return (
                    <button
                      key={person.personId}
                      type="button"
                      data-testid={`person-roster-${person.personId}`}
                      aria-pressed={isActive}
                      onClick={() => {
                        setSelectedPersonId(person.personId);
                        setPersonFilter('all');
                        setPersonSearchQuery('');
                      }}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl text-left border transition-all cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
                          : 'bg-white/75 text-slate-800 border-white/90 hover:bg-white hover:border-indigo-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight whitespace-nowrap">
                          {person.fullName}
                        </div>
                        <div
                          className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                            isActive ? 'text-indigo-100' : 'text-slate-500'
                          }`}
                        >
                          {person.stats.connectedCount} companies · {person.stats.spanLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Person Dossier Hero + 4-Column KPIs */}
            <section
              data-testid="selected-person-header"
              className="m3-glass-card overflow-hidden"
            >
              <div className="p-5 sm:p-6 border-b border-slate-200/70 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-indigo-700">
                        {selectedPerson.primaryAffiliation}
                      </span>
                      {selectedPerson.nationality && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{selectedPerson.nationality}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {selectedPerson.stats.spanLabel}
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
                      {selectedPerson.fullName}
                    </h2>
                    <p className="text-xs font-semibold text-indigo-800">
                      {selectedPerson.headline}
                    </p>
                    <p className="text-sm text-slate-600 leading-relaxed pt-0.5">
                      {selectedPerson.bio}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Tooltip
                      content="Export standalone executive PDF"
                      detail={`Download A4 career dossier for ${selectedPerson.fullName}`}
                      placement="bottom"
                    >
                      <button
                        type="button"
                        data-testid="timeline-export-person-pdf-btn"
                        onClick={() => {
                          const dossier = buildPersonCareerDossierData({
                            personHistory: selectedPerson,
                          });
                          const res = downloadPersonCareerDossierPdf(dossier);
                          setPersonPdfFeedback(
                            `Exported ${res.filename} (${res.pageCount}p)`
                          );
                          window.setTimeout(() => setPersonPdfFeedback(null), 4000);
                        }}
                        className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        {personPdfFeedback ? (
                          <Check className="w-3.5 h-3.5 text-emerald-200" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {personPdfFeedback ? 'PDF Dossier Saved' : 'Export PDF Dossier'}
                        </span>
                      </button>
                    </Tooltip>
                    {personPdfFeedback && (
                      <span
                        role="status"
                        data-testid="timeline-export-person-pdf-feedback"
                        className="text-[10.5px] font-medium text-emerald-700"
                      >
                        {personPdfFeedback}
                      </span>
                    )}
                  </div>
                </div>

                <SocialHandlesBar
                  handles={resolveSocialHandlesForPersonName(selectedPerson.fullName)}
                  label={`${selectedPerson.fullName} Verified Social Channels`}
                  testId={`timeline-person-social-handles-${selectedPerson.personId}`}
                />
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-slate-200/70 sm:divide-x">
                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Connected Companies</dt>
                  <dd
                    data-testid="person-kpi-connected"
                    className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
                  >
                    {selectedPerson.stats.connectedCount}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Ventures, boards &amp; roles
                  </div>
                </div>

                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Active Mandates</dt>
                  <dd
                    data-testid="person-kpi-active"
                    className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums"
                  >
                    {selectedPerson.stats.activeCount}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {selectedPerson.stats.foundedCount} founded
                  </div>
                </div>

                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Exits, Mergers &amp; Sell-Offs</dt>
                  <dd
                    data-testid="person-kpi-exits"
                    className="mt-1 font-mono text-2xl font-semibold text-rose-700 tabular-nums"
                  >
                    {selectedPerson.stats.exitsAndSellOffsCount}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Sold, merged, or departed
                  </div>
                </div>

                <div className="px-5 py-4">
                  <dt className="text-xs text-slate-500">Timeline Span</dt>
                  <dd
                    data-testid="person-kpi-span"
                    className="mt-1 font-mono text-2xl font-semibold text-indigo-700 tabular-nums"
                  >
                    {selectedPerson.stats.spanLabel}
                  </dd>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {selectedPerson.timelineEvents.length} recorded milestones
                  </div>
                </div>
              </dl>
            </section>

            {/* Connected Companies Portfolio Grid */}
            <section
              data-testid="person-connected-companies"
              aria-label={`${selectedPerson.fullName} connected companies`}
              className="m3-glass-card p-5 space-y-4"
            >
              <div>
                <h3 className="font-display text-base font-bold text-slate-950 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
                  <span>
                    Connected Companies - {selectedPerson.fullName} (
                    {selectedPerson.connectedCompanies.length})
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Every company founded, led, merged, acquired, or exited across their career.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedPerson.connectedCompanies.map((comp) => {
                  const statusMeta = PERSON_COMPANY_STATUS_META[comp.status];
                  const canJump = Boolean(
                    comp.linkedCorporationId && comp.linkedEntityId && onJumpToEntity
                  );
                  return (
                    <article
                      key={comp.id}
                      data-testid={`person-company-card-${comp.id}`}
                      className="rounded-2xl bg-white/80 border border-white/95 p-4 shadow-2xs flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="font-display text-sm font-bold text-slate-950 leading-snug">
                                {comp.companyName}
                              </h4>
                              {comp.ticker && (
                                <span className="font-mono text-[10px] font-semibold text-indigo-700">
                                  {comp.ticker}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
                              {comp.role}
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {comp.summary}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                            {comp.periodLabel}
                          </span>
                          <span className="text-slate-500 truncate">{comp.sector}</span>
                        </div>

                        {canJump && (
                          <div className="flex items-center justify-end gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToEntity?.(
                                  comp.linkedCorporationId!,
                                  comp.linkedEntityId!
                                )
                              }
                              className="inline-flex items-center gap-0.5 font-semibold text-indigo-700 hover:text-indigo-950 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Inspect on Map</span>
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Person Timeline Filter, Search & Sort Control Bar */}
            <div className="m3-glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Filter career timeline events"
                className="m3-glass-pill-group flex flex-wrap items-center gap-1 p-1 rounded-full"
              >
                {PERSON_FILTER_OPTIONS.map((opt) => {
                  const isSelected = personFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`person-timeline-filter-${opt.id}`}
                      aria-pressed={isSelected}
                      onClick={() => setPersonFilter(opt.id)}
                      className={`px-3 py-1 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        isSelected
                          ? 'm3-glass-pill-active font-semibold'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
                <div className="relative flex-1 sm:w-52 sm:flex-initial min-w-[150px]">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    data-testid="people-timeline-search"
                    value={personSearchQuery}
                    onChange={(e) => setPersonSearchQuery(e.target.value)}
                    placeholder="Search company, role, year..."
                    aria-label="Search person career timeline"
                    className="m3-glass-input w-full pl-9 pr-3.5 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <button
                  type="button"
                  data-testid="person-timeline-sort-toggle"
                  onClick={() =>
                    setPersonSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                  }
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowDownUp className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                  <span>{personSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
                </button>
              </div>
            </div>

            {/* Chronological Career Involvement Timeline */}
            {visiblePersonEvents.length === 0 ? (
              <div className="m3-glass-card px-6 py-10 text-center">
                <p className="text-sm font-medium text-slate-900">
                  No career timeline milestones match this filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPersonFilter('all');
                    setPersonSearchQuery('');
                  }}
                  className="mt-3 m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset filters</span>
                </button>
              </div>
            ) : (
              <ol
                data-testid="person-timeline-list"
                aria-label={`${selectedPerson.fullName} career timeline`}
                className="relative space-y-5"
              >
                {visiblePersonEvents.map((ev, index) => {
                  const meta = PERSON_EVENT_KIND_META[ev.kind];
                  const isLast = index === visiblePersonEvents.length - 1;
                  const canJump = Boolean(
                    ev.linkedCorporationId && ev.linkedEntityId && onJumpToEntity
                  );
                  return (
                    <li
                      key={ev.id}
                      data-testid={`person-timeline-item-${ev.id}`}
                      className="relative grid grid-cols-[20px_1fr] sm:grid-cols-[108px_28px_1fr] gap-x-3 sm:gap-x-4 items-start"
                    >
                      <div className="hidden sm:block pt-4 text-right pr-1">
                        <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {ev.year}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {ev.displayDate}
                        </div>
                      </div>

                      <div className="relative flex flex-col items-center self-stretch">
                        {index > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute top-0 h-5 w-px bg-indigo-200"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className={`relative z-10 mt-[18px] w-3.5 h-3.5 border-2 shrink-0 ${
                            meta.isDiamond ? 'rotate-45 rounded-[3px]' : 'rounded-full'
                          } ${meta.markerClass}`}
                        />
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="w-px flex-1 bg-indigo-200 -mb-5"
                          />
                        )}
                      </div>

                      <article className="m3-glass-card p-5 space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="sm:hidden font-mono font-semibold text-slate-900 tabular-nums">
                              {ev.displayDate}
                            </span>
                            <span className={`font-semibold ${meta.textClass}`}>
                              {meta.label}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-semibold text-slate-900">
                              {ev.companyName}
                            </span>
                          </div>

                          {ev.dealValue && (
                            <span className="font-mono text-xs font-semibold text-slate-950 tabular-nums">
                              {ev.dealValue}
                            </span>
                          )}
                        </div>

                        <h4 className="font-display text-base font-semibold text-slate-950 leading-snug">
                          {ev.roleOrTitle}
                        </h4>

                        <p className="text-sm text-slate-600 leading-relaxed">{ev.summary}</p>

                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="text-slate-600 min-w-0 flex-1">
                            <span className="font-medium text-slate-800">Outcome:</span>{' '}
                            <span>{ev.outcome}</span>
                          </div>

                          {canJump && (
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToEntity?.(ev.linkedCorporationId!, ev.linkedEntityId!)
                              }
                              className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:text-indigo-950 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Inspect {ev.companyName}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* MODE 3: BRAND REBRAND TIMELINE (JAGUAR, KIA, PEPSI & GLOBAL PEERS) */}
        {/* ================================================================= */}
        {viewMode === 'rebrands' && (
          <BrandRebrandTimeline
            initialBrandId={requestedBrandId}
            onJumpToCorporation={(corpId) => {
              const targetCorp = (allCorporations ?? [corporation]).find(
                (c) => c.id === corpId
              );
              if (targetCorp && onJumpToEntity) {
                onJumpToEntity(targetCorp.id, targetCorp.rootEntityId);
              }
            }}
          />
        )}
      </div>

      {/* Accessible Modal: Log Deal / Acquisition / Merger / Sell-Off */}
      {isLogDealOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-deal-modal-title"
          data-testid="log-deal-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs"
        >
          <div className="m3-glass-modal w-full max-w-lg rounded-[26px] p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="log-deal-modal-title"
                  className="font-display text-lg font-bold text-slate-950"
                >
                  Log M&amp;A Deal or Sell-Off - {corporation.shortName}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Record an acquisition, merger, divestiture/sell-off, or joint venture on this corporation&apos;s timeline.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsLogDealOpen(false)}
                className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleLogDealSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="deal-kind-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Transaction Type
                  </label>
                  <select
                    id="deal-kind-select"
                    data-testid="log-deal-type-select"
                    value={dealKind}
                    onChange={(e) => setDealKind(e.target.value as DealFormKind)}
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  >
                    <option value="divestiture">Sell-Off / Divestiture</option>
                    <option value="acquisition">Acquisition</option>
                    <option value="merger">Strategic Merger</option>
                    <option value="joint-venture">Joint Venture</option>
                    <option value="milestone">Corporate Milestone</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="deal-date-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Date (YYYY-MM)
                  </label>
                  <input
                    id="deal-date-input"
                    data-testid="log-deal-date-input"
                    type="text"
                    value={dealDate}
                    onChange={(e) => setDealDate(e.target.value)}
                    placeholder="2025-03"
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="deal-title-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Headline *
                </label>
                <input
                  id="deal-title-input"
                  data-testid="log-deal-title-input"
                  type="text"
                  value={dealTitle}
                  onChange={(e) => setDealTitle(e.target.value)}
                  placeholder="e.g. Divests Non-Core Cloud Hardware Division"
                  className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="deal-counterparty-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Connected Company / Buyer *
                  </label>
                  <input
                    id="deal-counterparty-input"
                    data-testid="log-deal-counterparty-input"
                    type="text"
                    value={dealCounterparty}
                    onChange={(e) => setDealCounterparty(e.target.value)}
                    placeholder="e.g. Silver Lake Partners"
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="deal-value-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Deal Value (Optional)
                  </label>
                  <input
                    id="deal-value-input"
                    data-testid="log-deal-value-input"
                    type="text"
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    placeholder="e.g. $3.8B"
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="deal-summary-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Summary
                </label>
                <textarea
                  id="deal-summary-input"
                  data-testid="log-deal-summary-input"
                  rows={2}
                  value={dealSummary}
                  onChange={(e) => setDealSummary(e.target.value)}
                  placeholder="Brief rationale and deal structure..."
                  className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="deal-impact-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Strategic Impact (Optional)
                </label>
                <input
                  id="deal-impact-input"
                  type="text"
                  value={dealImpact}
                  onChange={(e) => setDealImpact(e.target.value)}
                  placeholder="e.g. Unlocks $3.8B liquidity and improves core margin profile."
                  className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                />
              </div>

              {dealFormError && (
                <p
                  role="alert"
                  data-testid="log-deal-form-error"
                  className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
                >
                  {dealFormError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLogDealOpen(false)}
                  className="m3-expressive-btn-tonal px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="log-deal-submit-btn"
                  className="m3-expressive-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Save to Timeline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
