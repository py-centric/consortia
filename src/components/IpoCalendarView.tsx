import {
  ArrowUpDown,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Plus,
  Search,
  Star,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  INITIAL_IPO_CALENDAR_ENTRIES,
  type IpoCalendarEntry,
  type IpoPreEsgGrade,
  type IpoRegion,
  type IpoStatus,
} from '../data/ipoCalendar';
import type { Corporation } from '../types/corporate';
import { triggerCsvDownload } from '../utils/directoryExport';
import {
  buildIpoCalendarCsv,
  buildIpoMonthCalendarGrid,
  computeIpoCalendarMetrics,
  filterIpoEntries,
  formatDisplayDateFromIso,
  formatMonthTitle,
  formatUsdBillions,
  IPO_CUSTOM_ENTRIES_STORAGE_KEY,
  IPO_WATCHLIST_STORAGE_KEY,
  parseCustomIpoEntries,
  parseWatchedIpoIds,
  sortIpoEntries,
  summarizeIpoMonths,
  type IpoSortField,
} from '../utils/ipoCalendar';

interface IpoCalendarViewProps {
  corporations: Corporation[];
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const STATUS_META: Record<
  IpoStatus,
  { label: string; shortLabel: string; textClass: string; chipClass: string }
> = {
  upcoming: {
    label: 'Upcoming Roadshow',
    shortLabel: 'Upcoming',
    textClass: 'text-indigo-800',
    chipClass: 'bg-indigo-50/95 border-indigo-300/80 text-indigo-900',
  },
  filed: {
    label: 'Filed S-1 / F-1',
    shortLabel: 'Filed',
    textClass: 'text-amber-800',
    chipClass: 'bg-amber-50/95 border-amber-300/80 text-amber-900',
  },
  priced: {
    label: 'Priced / Trading',
    shortLabel: 'Priced',
    textClass: 'text-emerald-800',
    chipClass: 'bg-emerald-50/95 border-emerald-300/80 text-emerald-900',
  },
  rumored: {
    label: 'Pipeline Watch',
    shortLabel: 'Watch',
    textClass: 'text-slate-700',
    chipClass: 'bg-slate-100/95 border-slate-300/80 text-slate-800',
  },
};

function esgStyleForGrade(grade: IpoPreEsgGrade): string {
  if (grade === 'AAA' || grade === 'AA') {
    return 'bg-emerald-50 border-emerald-300 text-emerald-800';
  }
  if (grade === 'A') {
    return 'bg-teal-50 border-teal-300 text-teal-800';
  }
  if (grade === 'BBB') {
    return 'bg-amber-50 border-amber-300 text-amber-800';
  }
  return 'bg-rose-50 border-rose-300 text-rose-800';
}

export function IpoCalendarView({
  corporations,
  onJumpToEntity,
}: IpoCalendarViewProps) {
  const [customEntries, setCustomEntries] = useState<IpoCalendarEntry[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return parseCustomIpoEntries(
        window.localStorage.getItem(IPO_CUSTOM_ENTRIES_STORAGE_KEY)
      );
    } catch {
      return [];
    }
  });

  const [watchedIds, setWatchedIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return ['ipo-paypay-softbank', 'ipo-stripe-global'];
    try {
      const raw = window.localStorage.getItem(IPO_WATCHLIST_STORAGE_KEY);
      if (raw === null) return ['ipo-paypay-softbank', 'ipo-stripe-global'];
      return parseWatchedIpoIds(raw);
    } catch {
      return ['ipo-paypay-softbank', 'ipo-stripe-global'];
    }
  });

  const [viewMode, setViewMode] = useState<'calendar' | 'table'>('calendar');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | IpoStatus>('all');
  const [exchangeFilter, setExchangeFilter] = useState<string>('all');
  const [watchlistOnly, setWatchlistOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<IpoSortField>('date');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Default calendar view anchored to December 2026 (current local month)
  const [calendarMonth, setCalendarMonth] = useState<{ year: number; monthIndex: number }>({
    year: 2026,
    monthIndex: 11,
  });

  const [selectedIpoId, setSelectedIpoId] = useState<string>(
    INITIAL_IPO_CALENDAR_ENTRIES[0].id
  );
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  // Add IPO modal form state
  const [newCompany, setNewCompany] = useState('');
  const [newTicker, setNewTicker] = useState('');
  const [newExchange, setNewExchange] = useState('NASDAQ');
  const [newRegion, setNewRegion] = useState<IpoRegion>('North America');
  const [newSector, setNewSector] = useState('AI & Semiconductors');
  const [newDate, setNewDate] = useState('2027-01-19');
  const [newStatus, setNewStatus] = useState<IpoStatus>('upcoming');
  const [newPriceRange, setNewPriceRange] = useState('$25 - $29');
  const [newRaiseB, setNewRaiseB] = useState('1.8');
  const [newValB, setNewValB] = useState('18.5');
  const [newEsg, setNewEsg] = useState<IpoPreEsgGrade>('A');
  const [newSummary, setNewSummary] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(IPO_WATCHLIST_STORAGE_KEY, JSON.stringify(watchedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [watchedIds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        IPO_CUSTOM_ENTRIES_STORAGE_KEY,
        JSON.stringify(customEntries)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customEntries]);

  const allEntries = useMemo(
    () => [...customEntries, ...INITIAL_IPO_CALENDAR_ENTRIES],
    [customEntries]
  );

  const watchedSet = useMemo(() => new Set(watchedIds), [watchedIds]);

  const exchanges = useMemo(() => {
    const set = new Set(allEntries.map((e) => e.exchange));
    return Array.from(set).sort();
  }, [allEntries]);

  const filteredEntries = useMemo(() => {
    const filtered = filterIpoEntries(allEntries, {
      query,
      status: statusFilter,
      exchange: exchangeFilter,
      region: 'all',
      watchlistOnly,
      watchedIds: watchedSet,
    });
    return sortIpoEntries(filtered, sortBy, sortAsc);
  }, [allEntries, exchangeFilter, query, sortAsc, sortBy, statusFilter, watchlistOnly, watchedSet]);

  const metrics = useMemo(
    () => computeIpoCalendarMetrics(filteredEntries, watchedSet),
    [filteredEntries, watchedSet]
  );

  const monthSummaries = useMemo(
    () => summarizeIpoMonths(filteredEntries),
    [filteredEntries]
  );

  const calendarCells = useMemo(
    () =>
      buildIpoMonthCalendarGrid(
        calendarMonth.year,
        calendarMonth.monthIndex,
        filteredEntries
      ),
    [calendarMonth.monthIndex, calendarMonth.year, filteredEntries]
  );

  const currentMonthKey = `${calendarMonth.year}-${String(
    calendarMonth.monthIndex + 1
  ).padStart(2, '0')}`;

  const currentMonthEntries = useMemo(
    () =>
      filteredEntries.filter((e) => e.expectedDate.startsWith(currentMonthKey)),
    [currentMonthKey, filteredEntries]
  );

  const selectedIpo = useMemo(() => {
    const found = filteredEntries.find((e) => e.id === selectedIpoId);
    if (found) return found;
    return filteredEntries[0] ?? null;
  }, [filteredEntries, selectedIpoId]);

  const toggleWatch = (ipoId: string) => {
    setWatchedIds((prev) =>
      prev.includes(ipoId) ? prev.filter((id) => id !== ipoId) : [...prev, ipoId]
    );
  };

  const shiftMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.monthIndex + delta, 1));
      return {
        year: next.getUTCFullYear(),
        monthIndex: next.getUTCMonth(),
      };
    });
  };

  const handleSort = (field: IpoSortField) => {
    if (sortBy === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(field);
      setSortAsc(field === 'date');
    }
  };

  const handleExportCsv = () => {
    if (filteredEntries.length === 0) return;
    const csv = buildIpoCalendarCsv(filteredEntries);
    triggerCsvDownload(csv, 'consortia-ipo-calendar.csv');
    setCsvFeedback(`Exported ${filteredEntries.length} IPOs`);
    window.setTimeout(() => setCsvFeedback(null), 3200);
  };

  const handleAddCustomIpo = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCompany = newCompany.trim();
    const trimmedTicker = newTicker.trim().toUpperCase();
    const raiseNum = Number(newRaiseB);
    const valNum = Number(newValB);

    if (!trimmedCompany) {
      setFormError('Company name is required.');
      return;
    }
    if (!trimmedTicker || trimmedTicker.length > 8) {
      setFormError('Proposed ticker is required (1-8 characters).');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      setFormError('Select a valid expected offering date.');
      return;
    }
    if (!Number.isFinite(raiseNum) || raiseNum <= 0) {
      setFormError('Target capital raise ($B) must be a positive number.');
      return;
    }
    if (!Number.isFinite(valNum) || valNum <= 0) {
      setFormError('Implied valuation ($B) must be a positive number.');
      return;
    }

    const entry: IpoCalendarEntry = {
      id: `ipo-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      companyName: trimmedCompany,
      proposedTicker: trimmedTicker,
      exchange: newExchange,
      region: newRegion,
      sector: newSector.trim() || 'Technology',
      expectedDate: newDate,
      displayDate: formatDisplayDateFromIso(newDate),
      status: newStatus,
      priceRange: newPriceRange.trim() || 'TBD',
      targetRaiseUsdB: raiseNum,
      targetRaiseLabel: formatUsdBillions(raiseNum),
      impliedValuationUsdB: valNum,
      impliedValuationLabel: formatUsdBillions(valNum),
      leadUnderwriters: ['Goldman Sachs', 'Morgan Stanley'],
      institutionalAnchors: ['BlackRock', 'Vanguard'],
      esgPreRating: newEsg,
      riskLevel: newEsg === 'BB' ? 'Elevated' : 'Moderate',
      lockupDays: 180,
      summary:
        newSummary.trim() ||
        `${trimmedCompany} (${trimmedTicker}) custom-tracked ${newExchange} public offering.`,
      keyCatalysts: ['Analyst-tracked offering added to Consortia IPO pipeline'],
      riskFactors: ['Subject to market pricing conditions and regulatory review'],
      isCustom: true,
    };

    setCustomEntries((prev) => [entry, ...prev]);
    setSelectedIpoId(entry.id);
    const [y, m] = newDate.split('-').map(Number);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setCalendarMonth({ year: y, monthIndex: m - 1 });
    }
    setFormError(null);
    setNewCompany('');
    setNewTicker('');
    setNewSummary('');
    setIsAddModalOpen(false);
  };

  const handleDeleteCustomIpo = (id: string) => {
    setCustomEntries((prev) => prev.filter((item) => item.id !== id));
    setWatchedIds((prev) => prev.filter((wid) => wid !== id));
  };

  return (
    <div
      data-testid="ipo-calendar-view"
      className="flex-1 flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden p-2.5 lg:p-3.5 gap-2.5 lg:gap-3 bg-transparent"
    >
      {/* Top Header + KPI Summary Strip */}
      <section className="m3-glass-card px-4 sm:px-5 py-2.5 sm:py-3 shrink-0 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-950">
              Global IPO Calendar &amp; Spin-Off Pipeline
            </h1>
            <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-1.5">
              <span>Upcoming listings, S-1 filings, priced debuts &amp; corporate carve-outs</span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-indigo-800 font-semibold">
                {metrics.totalCount} tracked offerings
              </span>
              {csvFeedback && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-emerald-700">{csvFeedback}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="ipo-open-add-modal-btn"
              onClick={() => {
                setFormError(null);
                setIsAddModalOpen(true);
              }}
              className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log IPO</span>
            </button>

            <button
              type="button"
              data-testid="ipo-export-csv-btn"
              disabled={filteredEntries.length === 0}
              onClick={handleExportCsv}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-40"
            >
              {csvFeedback ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>CSV Saved</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export CSV</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4-Column Tabular KPI Strip separated by clean dividers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2.5 border-t border-slate-200/65">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Pipeline Volume</div>
            <div
              data-testid="ipo-kpi-count"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-slate-950 tabular-nums"
            >
              {metrics.totalCount}
              <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                {metrics.upcomingCount} upcoming · {metrics.filedCount} filed
              </span>
            </div>
          </div>

          <div className="lg:border-l lg:border-slate-200/65 lg:pl-3">
            <div className="text-[11px] font-medium text-slate-500">Aggregate Target Raise</div>
            <div
              data-testid="ipo-kpi-raise"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-indigo-900 tabular-nums"
            >
              {formatUsdBillions(metrics.totalTargetRaiseUsdB)}
            </div>
          </div>

          <div className="lg:border-l lg:border-slate-200/65 lg:pl-3">
            <div className="text-[11px] font-medium text-slate-500">Combined Implied Valuation</div>
            <div
              data-testid="ipo-kpi-valuation"
              className="mt-0.5 font-mono text-base sm:text-lg font-bold text-slate-950 tabular-nums"
            >
              {formatUsdBillions(metrics.totalImpliedValuationUsdB)}
            </div>
          </div>

          <div className="lg:border-l lg:border-slate-200/65 lg:pl-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium text-slate-500">My IPO Watchlist</div>
              <div
                data-testid="ipo-kpi-watchlist"
                className="mt-0.5 font-mono text-base sm:text-lg font-bold text-amber-700 tabular-nums"
              >
                {watchedIds.length}
                <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                  saved
                </span>
              </div>
            </div>
            <button
              type="button"
              data-testid="ipo-watchlist-only-btn"
              aria-pressed={watchlistOnly}
              onClick={() => setWatchlistOnly((prev) => !prev)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer border ${
                watchlistOnly
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white/80 text-slate-700 border-slate-200 hover:bg-white'
              }`}
            >
              {watchlistOnly ? 'Showing Saved' : 'Filter Saved'}
            </button>
          </div>
        </div>

        {/* Search, Status Segmented Control, Exchange Dropdown & View Switcher */}
        <div className="pt-2 border-t border-slate-200/65 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] max-w-[260px]">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="ipo-search-input" className="sr-only">
                Search IPO calendar offerings
              </label>
              <input
                id="ipo-search-input"
                data-testid="ipo-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ticker, company, bank..."
                className="m3-glass-input w-full pl-9 pr-3 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div
              role="group"
              aria-label="Filter IPOs by filing status"
              className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 overflow-x-auto max-w-full"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'filed', label: 'Filed S-1' },
                  { id: 'priced', label: 'Priced' },
                  { id: 'rumored', label: 'Watch' },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`ipo-status-filter-${tab.id}`}
                    aria-pressed={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'm3-glass-pill-active'
                        : 'text-slate-600 hover:text-slate-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <label htmlFor="ipo-exchange-filter" className="sr-only">
                Filter by stock exchange
              </label>
              <select
                id="ipo-exchange-filter"
                data-testid="ipo-exchange-filter"
                value={exchangeFilter}
                onChange={(e) => setExchangeFilter(e.target.value)}
                className="m3-glass-input px-3 py-1.5 text-xs font-medium rounded-full text-slate-800 cursor-pointer"
              >
                <option value="all">All Exchanges</option>
                {exchanges.map((ex) => (
                  <option key={ex} value={ex}>
                    {ex}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            role="group"
            aria-label="IPO Calendar view mode"
            className="m3-glass-pill-group inline-flex items-center gap-0.5 p-0.5 shrink-0"
          >
            <button
              type="button"
              data-testid="ipo-view-calendar-btn"
              aria-pressed={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'calendar'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              data-testid="ipo-view-table-btn"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'm3-glass-pill-active'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pipeline Table</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Workspace: Calendar Grid / Pipeline Table + Deal Dossier */}
      <div className="flex flex-col lg:flex-row gap-3 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        {/* Left/Center Interactive Calendar or Pipeline Table */}
        <section className="m3-glass-card shrink-0 lg:shrink lg:flex-1 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden">
          {filteredEntries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No IPO offerings match your active filters.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Clear your search query, status, or exchange filters to restore the global calendar.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                  setExchangeFilter('all');
                  setWatchlistOnly(false);
                }}
                className="mt-4 m3-expressive-btn-tonal px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Reset Calendar Filters
              </button>
            </div>
          ) : viewMode === 'calendar' ? (
            <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden">
              {/* Calendar Month Controls + Quick Month Jump Pills */}
              <div className="px-3.5 py-2 border-b border-slate-200/65 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="ipo-prev-month-btn"
                    onClick={() => shiftMonth(-1)}
                    aria-label="Previous month"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-full bg-white/80 border border-slate-200/80 text-slate-700 hover:bg-white hover:text-slate-950 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <h2
                    data-testid="ipo-calendar-month-title"
                    className="font-display text-sm sm:text-base font-bold text-slate-950 min-w-[132px] text-center"
                  >
                    {formatMonthTitle(calendarMonth.year, calendarMonth.monthIndex)}
                  </h2>
                  <button
                    type="button"
                    data-testid="ipo-next-month-btn"
                    onClick={() => shiftMonth(1)}
                    aria-label="Next month"
                    className="w-7 h-7 inline-flex items-center justify-center rounded-full bg-white/80 border border-slate-200/80 text-slate-700 hover:bg-white hover:text-slate-950 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick Jump Buttons for Active Months */}
                <div
                  role="group"
                  aria-label="Jump to months with scheduled IPOs"
                  className="flex flex-wrap items-center gap-1"
                >
                  {monthSummaries.map((ms) => {
                    const isCurrent = ms.monthKey === currentMonthKey;
                    return (
                      <button
                        key={ms.monthKey}
                        type="button"
                        data-testid={`ipo-month-jump-${ms.monthKey}`}
                        aria-pressed={isCurrent}
                        onClick={() =>
                          setCalendarMonth({ year: ms.year, monthIndex: ms.monthIndex })
                        }
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                          isCurrent
                            ? 'bg-indigo-700 text-white shadow-xs'
                            : 'bg-white/75 border border-slate-200/80 text-slate-700 hover:bg-white'
                        }`}
                      >
                        <span>{ms.label}</span>
                        <span
                          className={`ml-1 font-mono text-[10px] tabular-nums ${
                            isCurrent ? 'text-indigo-100' : 'text-slate-500'
                          }`}
                        >
                          ({ms.count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Calendar Grid (7 Columns) */}
              <div className="lg:flex-1 overflow-x-auto lg:overflow-auto p-2.5">
                <div className="grid grid-cols-7 gap-1 mb-1 min-w-[520px]">
                  {WEEKDAYS.map((day) => (
                    <div
                      key={day}
                      className="text-center text-[11px] font-semibold text-slate-500 py-0.5"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                <div
                  data-testid="ipo-calendar-grid"
                  className="grid grid-cols-7 gap-1 min-w-[520px]"
                >
                  {calendarCells.map((cell) => {
                    const hasEvents = cell.entries.length > 0;
                    return (
                      <div
                        key={cell.isoDate}
                        data-calendar-date={cell.isoDate}
                        className={`min-h-[64px] xl:min-h-[68px] rounded-xl p-1 border transition-colors flex flex-col gap-0.5 ${
                          cell.inCurrentMonth
                            ? hasEvents
                              ? 'bg-white/90 border-indigo-200/85'
                              : 'bg-white/55 border-white/80'
                            : 'bg-slate-100/35 border-transparent opacity-55'
                        }`}
                      >
                        <div className="flex items-center justify-between px-0.5">
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              hasEvents && cell.inCurrentMonth
                                ? 'font-bold text-indigo-900'
                                : 'font-medium text-slate-500'
                            }`}
                          >
                            {cell.dayNumber}
                          </span>
                          {hasEvents && (
                            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                              {cell.entries.length}
                            </span>
                          )}
                        </div>

                        <div className="space-y-0.5 flex-1">
                          {cell.entries.map((entry) => {
                            const isSelected = selectedIpo?.id === entry.id;
                            const statusStyle = STATUS_META[entry.status];
                            return (
                              <button
                                key={entry.id}
                                type="button"
                                data-testid={`ipo-calendar-event-${entry.id}`}
                                onClick={() => setSelectedIpoId(entry.id)}
                                aria-pressed={isSelected}
                                className={`w-full text-left px-1.5 py-0.5 rounded-lg border text-[10px] leading-tight transition-all cursor-pointer ${
                                  isSelected
                                    ? 'bg-indigo-700 border-indigo-700 text-white shadow-xs'
                                    : `${statusStyle.chipClass} hover:brightness-95`
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono font-bold truncate">
                                    {entry.proposedTicker}
                                  </span>
                                  <span className="font-mono text-[9px] tabular-nums opacity-85 shrink-0">
                                    {entry.targetRaiseLabel}
                                  </span>
                                </div>
                                <div className="truncate font-medium opacity-90">
                                  {entry.companyName}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pinned Month Offerings Summary Footer (always visible, never clipped) */}
              <div
                data-testid="ipo-calendar-footer"
                className="px-3.5 py-2 border-t border-slate-200/60 bg-white/45 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0"
              >
                <span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {currentMonthEntries.length}
                  </span>{' '}
                  {currentMonthEntries.length === 1 ? 'offering' : 'offerings'} scheduled in{' '}
                  {formatMonthTitle(calendarMonth.year, calendarMonth.monthIndex)}
                </span>
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <span className="text-indigo-800 font-semibold">Upcoming</span>
                  <span className="text-amber-800 font-semibold">Filed S-1</span>
                  <span className="text-emerald-800 font-semibold">Priced</span>
                  <span className="text-slate-600 font-semibold">Pipeline Watch</span>
                </div>
              </div>
            </div>
          ) : (
            /* High-Density Sortable Pipeline Table View */
            <div className="lg:flex-1 overflow-x-auto lg:overflow-auto">
              <table
                data-testid="ipo-pipeline-table"
                className="w-full text-left border-collapse min-w-[720px]"
              >
                <thead className="bg-white/85 backdrop-blur-xl sticky top-0 z-10 border-b border-slate-200/75 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="py-3 pl-4 pr-2 w-10">
                      <span className="sr-only">Watchlist</span>
                    </th>
                    <th className="py-3 px-3">Company / Ticker</th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Expected Date</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 px-3">Exchange</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('raise')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Target Raise</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('valuation')}
                        className="inline-flex items-center gap-1 hover:text-slate-950 cursor-pointer whitespace-nowrap"
                      >
                        <span>Valuation</span>
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="py-3 pl-3 pr-4 text-right">ESG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 text-xs">
                  {filteredEntries.map((entry) => {
                    const isSelected = selectedIpo?.id === entry.id;
                    const isWatched = watchedSet.has(entry.id);
                    const statusMeta = STATUS_META[entry.status];
                    return (
                      <tr
                        key={entry.id}
                        data-testid={`ipo-table-row-${entry.id}`}
                        onClick={() => setSelectedIpoId(entry.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-indigo-50/80' : 'hover:bg-white/65'
                        }`}
                      >
                        <td
                          className="py-2.5 pl-4 pr-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            data-testid={`ipo-star-btn-${entry.id}`}
                            aria-label={
                              isWatched
                                ? `Remove ${entry.companyName} from IPO watchlist`
                                : `Add ${entry.companyName} to IPO watchlist`
                            }
                            aria-pressed={isWatched}
                            onClick={() => toggleWatch(entry.id)}
                            className={`p-1 rounded-full transition-colors cursor-pointer ${
                              isWatched
                                ? 'text-amber-500 hover:text-amber-600'
                                : 'text-slate-300 hover:text-amber-500'
                            }`}
                          >
                            <Star
                              className="w-4 h-4"
                              fill={isWatched ? 'currentColor' : 'none'}
                              aria-hidden="true"
                            />
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-baseline gap-2">
                            <span className="font-semibold text-slate-950">
                              {entry.companyName}
                            </span>
                            <span className="font-mono font-bold text-indigo-700">
                              {entry.proposedTicker}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {entry.sector} · {entry.priceRange}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {entry.displayDate}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {entry.exchange}
                        </td>
                        <td
                          className={`py-2.5 px-3 font-semibold whitespace-nowrap ${statusMeta.textClass}`}
                        >
                          {statusMeta.shortLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {entry.targetRaiseLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {entry.impliedValuationLabel}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md border font-mono text-[11px] font-bold ${esgStyleForGrade(
                              entry.esgPreRating
                            )}`}
                          >
                            {entry.esgPreRating}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Pane: Selected IPO Deal Dossier */}
        <aside
          data-testid="ipo-deal-dossier"
          aria-label="Selected IPO offering dossier"
          className="w-full lg:w-[360px] xl:w-[390px] shrink-0 m3-glass-card p-5 flex flex-col lg:overflow-y-auto"
        >
          {selectedIpo ? (
            <div className="space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200/70">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500 font-mono">
                    <span className="font-bold text-indigo-700">
                      {selectedIpo.exchange}:{selectedIpo.proposedTicker}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={STATUS_META[selectedIpo.status].textClass}>
                      {STATUS_META[selectedIpo.status].label}
                    </span>
                  </div>
                  <h2
                    data-testid="ipo-dossier-title"
                    className="mt-1 font-display text-lg font-bold text-slate-950 leading-snug"
                  >
                    {selectedIpo.companyName}
                  </h2>
                  <div className="mt-0.5 text-xs text-slate-600">
                    {selectedIpo.sector} · {selectedIpo.region}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-testid="ipo-dossier-watch-btn"
                    aria-pressed={watchedSet.has(selectedIpo.id)}
                    onClick={() => toggleWatch(selectedIpo.id)}
                    aria-label={
                      watchedSet.has(selectedIpo.id)
                        ? `Remove ${selectedIpo.companyName} from watchlist`
                        : `Add ${selectedIpo.companyName} to watchlist`
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      watchedSet.has(selectedIpo.id)
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-white/80 border-slate-200 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Star
                      className="w-3.5 h-3.5"
                      fill={watchedSet.has(selectedIpo.id) ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    <span>{watchedSet.has(selectedIpo.id) ? 'Watching' : 'Watch'}</span>
                  </button>

                  {selectedIpo.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomIpo(selectedIpo.id)}
                      aria-label={`Delete custom IPO ${selectedIpo.companyName}`}
                      className="p-1.5 rounded-full text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Offering Terms Grid */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs pb-3.5 border-b border-slate-200/70">
                <div>
                  <div className="text-[11px] text-slate-500">Expected Offering Date</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-950 tabular-nums">
                    {selectedIpo.displayDate}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Indicative Price Range</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-950 tabular-nums">
                    {selectedIpo.priceRange}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Target Capital Raise</div>
                  <div className="mt-0.5 font-mono font-bold text-indigo-800 tabular-nums">
                    {selectedIpo.targetRaiseLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Implied Valuation</div>
                  <div className="mt-0.5 font-mono font-bold text-slate-950 tabular-nums">
                    {selectedIpo.impliedValuationLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Pre-IPO ESG Rating</div>
                  <div className="mt-1">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md border font-mono text-[11px] font-bold ${esgStyleForGrade(
                        selectedIpo.esgPreRating
                      )}`}
                    >
                      ESG {selectedIpo.esgPreRating}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Offering Risk &amp; Lock-Up</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-800 tabular-nums">
                    {selectedIpo.riskLevel} · {selectedIpo.lockupDays}d
                  </div>
                </div>
              </div>

              {/* Cross-Link to Tracked Corporation on Structure Map */}
              {selectedIpo.linkedCorporationId && (
                <div className="pb-3.5 border-b border-slate-200/70">
                  <div className="text-[11px] text-slate-500">
                    Consortia Corporate Structure Link
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {selectedIpo.linkedAffiliationLabel ?? 'Linked Corporate Affiliate'}
                    </span>
                    <button
                      type="button"
                      data-testid="ipo-jump-to-map-btn"
                      onClick={() => {
                        const corp = corporations.find(
                          (c) => c.id === selectedIpo.linkedCorporationId
                        );
                        onJumpToEntity(
                          selectedIpo.linkedCorporationId!,
                          selectedIpo.linkedEntityId ?? corp?.rootEntityId ?? ''
                        );
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <span>Inspect on Map</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Executive Brief */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-slate-900">Offering Brief</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{selectedIpo.summary}</p>
              </div>

              {/* Syndicate & Institutional Anchors */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200/65 text-xs">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    Lead Bookrunners &amp; Underwriters
                  </div>
                  <div className="mt-0.5 text-slate-800 font-medium">
                    {selectedIpo.leadUnderwriters.join(' · ')}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    Institutional Anchor Interest
                  </div>
                  <div className="mt-0.5 text-emerald-900 font-medium">
                    {selectedIpo.institutionalAnchors.join(' · ')}
                  </div>
                </div>
              </div>

              {/* Catalysts & Risk Factors */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200/65 text-xs">
                <div>
                  <h3 className="text-[11px] font-bold text-emerald-800">Key Catalysts</h3>
                  <ul className="mt-1 space-y-1 text-slate-700 list-disc pl-4">
                    {selectedIpo.keyCatalysts.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-[11px] font-bold text-rose-800">Primary Risk Factors</h3>
                  <ul className="mt-1 space-y-1 text-slate-700 list-disc pl-4">
                    {selectedIpo.riskFactors.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              Select an IPO entry to inspect offering details.
            </div>
          )}
        </aside>
      </div>

      {/* Log Custom IPO Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-ipo-modal-title"
          data-testid="add-ipo-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4"
        >
          <div className="m3-glass-modal w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/70">
              <h2
                id="add-ipo-modal-title"
                className="font-display text-lg font-bold text-slate-950"
              >
                Log Tracked IPO Offering
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close Log IPO dialog"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddCustomIpo} className="mt-4 space-y-3 text-xs">
              {formError && (
                <div
                  data-testid="add-ipo-error-msg"
                  role="alert"
                  className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ipo-form-company"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Company Name
                  </label>
                  <input
                    id="ipo-form-company"
                    data-testid="ipo-form-company"
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="e.g. Mistral AI"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ipo-form-ticker"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Proposed Ticker
                  </label>
                  <input
                    id="ipo-form-ticker"
                    data-testid="ipo-form-ticker"
                    type="text"
                    value={newTicker}
                    onChange={(e) => setNewTicker(e.target.value)}
                    placeholder="e.g. MSTR"
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono uppercase text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="ipo-form-date"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Expected Date
                  </label>
                  <input
                    id="ipo-form-date"
                    data-testid="ipo-form-date"
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ipo-form-exchange"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Exchange
                  </label>
                  <select
                    id="ipo-form-exchange"
                    value={newExchange}
                    onChange={(e) => setNewExchange(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  >
                    <option value="NASDAQ">NASDAQ</option>
                    <option value="NYSE">NYSE</option>
                    <option value="LSE">LSE</option>
                    <option value="JSE">JSE</option>
                    <option value="Euronext">Euronext</option>
                    <option value="HKEX">HKEX</option>
                    <option value="TSE">TSE</option>
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label
                    htmlFor="ipo-form-status"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="ipo-form-status"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as IpoStatus)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  >
                    <option value="upcoming">Upcoming</option>
                    <option value="filed">Filed S-1</option>
                    <option value="priced">Priced</option>
                    <option value="rumored">Pipeline Watch</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="ipo-form-raise"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Target Raise ($B)
                  </label>
                  <input
                    id="ipo-form-raise"
                    data-testid="ipo-form-raise"
                    type="number"
                    step="0.05"
                    min="0.05"
                    value={newRaiseB}
                    onChange={(e) => setNewRaiseB(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ipo-form-valuation"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Valuation ($B)
                  </label>
                  <input
                    id="ipo-form-valuation"
                    data-testid="ipo-form-valuation"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={newValB}
                    onChange={(e) => setNewValB(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label
                    htmlFor="ipo-form-esg"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Pre-IPO ESG
                  </label>
                  <select
                    id="ipo-form-esg"
                    value={newEsg}
                    onChange={(e) => setNewEsg(e.target.value as IpoPreEsgGrade)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  >
                    <option value="AAA">AAA</option>
                    <option value="AA">AA</option>
                    <option value="A">A</option>
                    <option value="BBB">BBB</option>
                    <option value="BB">BB</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ipo-form-price-range"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Indicative Price Range
                  </label>
                  <input
                    id="ipo-form-price-range"
                    type="text"
                    value={newPriceRange}
                    onChange={(e) => setNewPriceRange(e.target.value)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ipo-form-region"
                    className="block font-semibold text-slate-700 mb-1"
                  >
                    Region
                  </label>
                  <select
                    id="ipo-form-region"
                    value={newRegion}
                    onChange={(e) => setNewRegion(e.target.value as IpoRegion)}
                    className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                  >
                    <option value="North America">North America</option>
                    <option value="Europe">Europe</option>
                    <option value="Asia-Pacific">Asia-Pacific</option>
                    <option value="Africa">Africa</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ipo-form-sector"
                  className="block font-semibold text-slate-700 mb-1"
                >
                  Sector
                </label>
                <input
                  id="ipo-form-sector"
                  type="text"
                  value={newSector}
                  onChange={(e) => setNewSector(e.target.value)}
                  className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="ipo-form-summary"
                  className="block font-semibold text-slate-700 mb-1"
                >
                  Offering Summary
                </label>
                <textarea
                  id="ipo-form-summary"
                  rows={2}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Key thesis, use of proceeds, and parent affiliation..."
                  className="m3-glass-input w-full px-3 py-2 rounded-xl text-slate-900"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 hover:bg-white/80 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="ipo-form-submit-btn"
                  className="m3-expressive-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Add to Calendar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
