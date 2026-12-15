import type { IpoCalendarEntry, IpoRegion, IpoStatus } from '../data/ipoCalendar';
import { escapeCsvCell } from './directoryExport';

export const IPO_WATCHLIST_STORAGE_KEY = 'consortia:ipo-watchlist:v1';
export const IPO_CUSTOM_ENTRIES_STORAGE_KEY = 'consortia:ipo-custom-entries:v1';

export type IpoSortField = 'date' | 'valuation' | 'raise';

export interface IpoFilterOptions {
  query: string;
  status: 'all' | IpoStatus;
  exchange: string;
  region: 'all' | IpoRegion;
  watchlistOnly: boolean;
  watchedIds: ReadonlySet<string>;
}

export interface IpoCalendarMetrics {
  totalCount: number;
  upcomingCount: number;
  filedCount: number;
  pricedCount: number;
  rumoredCount: number;
  totalTargetRaiseUsdB: number;
  totalImpliedValuationUsdB: number;
  watchedCount: number;
}

export interface IpoCalendarDayCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  entries: IpoCalendarEntry[];
}

export interface IpoMonthSummary {
  monthKey: string; // YYYY-MM
  year: number;
  monthIndex: number; // 0-11
  label: string; // e.g., "Dec 2026"
  count: number;
  totalRaiseUsdB: number;
}

const MONTH_SHORT_NAMES = [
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

const MONTH_LONG_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMonthTitle(year: number, monthIndex: number): string {
  return `${MONTH_LONG_NAMES[monthIndex] ?? 'Month'} ${year}`;
}

export function formatMonthShort(year: number, monthIndex: number): string {
  return `${MONTH_SHORT_NAMES[monthIndex] ?? 'Mon'} ${year}`;
}

export function formatDisplayDateFromIso(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const [y, m, d] = parts;
  const mon = MONTH_SHORT_NAMES[m - 1] ?? 'Jan';
  return `${mon} ${d}, ${y}`;
}

export function filterIpoEntries(
  entries: IpoCalendarEntry[],
  options: IpoFilterOptions
): IpoCalendarEntry[] {
  const q = options.query.trim().toLowerCase();

  return entries.filter((entry) => {
    if (options.status !== 'all' && entry.status !== options.status) return false;
    if (options.exchange !== 'all' && entry.exchange !== options.exchange) return false;
    if (options.region !== 'all' && entry.region !== options.region) return false;
    if (options.watchlistOnly && !options.watchedIds.has(entry.id)) return false;

    if (q) {
      const hay = [
        entry.companyName,
        entry.proposedTicker,
        entry.exchange,
        entry.sector,
        entry.region,
        entry.status,
        entry.summary,
        entry.linkedAffiliationLabel ?? '',
        ...entry.leadUnderwriters,
        ...entry.institutionalAnchors,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function sortIpoEntries(
  entries: IpoCalendarEntry[],
  sortBy: IpoSortField,
  ascending = true
): IpoCalendarEntry[] {
  const copy = [...entries];
  copy.sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'date') {
      cmp = a.expectedDate.localeCompare(b.expectedDate);
    } else if (sortBy === 'valuation') {
      cmp = b.impliedValuationUsdB - a.impliedValuationUsdB;
    } else if (sortBy === 'raise') {
      cmp = b.targetRaiseUsdB - a.targetRaiseUsdB;
    }
    if (cmp === 0) {
      cmp = a.companyName.localeCompare(b.companyName);
    }
    return ascending ? cmp : -cmp;
  });
  return copy;
}

export function computeIpoCalendarMetrics(
  entries: IpoCalendarEntry[],
  watchedIds: ReadonlySet<string>
): IpoCalendarMetrics {
  let upcomingCount = 0;
  let filedCount = 0;
  let pricedCount = 0;
  let rumoredCount = 0;
  let totalTargetRaiseUsdB = 0;
  let totalImpliedValuationUsdB = 0;
  let watchedCount = 0;

  for (const entry of entries) {
    if (entry.status === 'upcoming') upcomingCount += 1;
    else if (entry.status === 'filed') filedCount += 1;
    else if (entry.status === 'priced') pricedCount += 1;
    else rumoredCount += 1;

    totalTargetRaiseUsdB += entry.targetRaiseUsdB;
    totalImpliedValuationUsdB += entry.impliedValuationUsdB;
    if (watchedIds.has(entry.id)) watchedCount += 1;
  }

  return {
    totalCount: entries.length,
    upcomingCount,
    filedCount,
    pricedCount,
    rumoredCount,
    totalTargetRaiseUsdB: Math.round(totalTargetRaiseUsdB * 100) / 100,
    totalImpliedValuationUsdB: Math.round(totalImpliedValuationUsdB * 10) / 10,
    watchedCount,
  };
}

/**
 * Builds a deterministic 35- or 42-cell Sunday-first month calendar grid with
 * matching IPO entries attached to each ISO date cell.
 */
export function buildIpoMonthCalendarGrid(
  year: number,
  monthIndex: number,
  entries: IpoCalendarEntry[]
): IpoCalendarDayCell[] {
  const entriesByDate = new Map<string, IpoCalendarEntry[]>();
  for (const entry of entries) {
    const list = entriesByDate.get(entry.expectedDate) ?? [];
    list.push(entry);
    entriesByDate.set(entry.expectedDate, list);
  }

  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startDayOfWeek = firstOfMonth.getUTCDay(); // 0 = Sun
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  const totalCells = startDayOfWeek + daysInMonth > 35 ? 42 : 35;
  const cells: IpoCalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(Date.UTC(year, monthIndex, 1 - startDayOfWeek + i));
    const y = cellDate.getUTCFullYear();
    const m = cellDate.getUTCMonth();
    const d = cellDate.getUTCDate();
    const isoDate = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    cells.push({
      isoDate,
      dayNumber: d,
      inCurrentMonth: y === year && m === monthIndex,
      entries: entriesByDate.get(isoDate) ?? [],
    });
  }

  return cells;
}

export function summarizeIpoMonths(entries: IpoCalendarEntry[]): IpoMonthSummary[] {
  const map = new Map<string, IpoMonthSummary>();
  for (const entry of entries) {
    const parts = entry.expectedDate.split('-').map(Number);
    if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) continue;
    const year = parts[0];
    const monthIndex = parts[1] - 1;
    const monthKey = `${year}-${String(parts[1]).padStart(2, '0')}`;
    const existing = map.get(monthKey);
    if (existing) {
      existing.count += 1;
      existing.totalRaiseUsdB =
        Math.round((existing.totalRaiseUsdB + entry.targetRaiseUsdB) * 100) / 100;
    } else {
      map.set(monthKey, {
        monthKey,
        year,
        monthIndex,
        label: formatMonthShort(year, monthIndex),
        count: 1,
        totalRaiseUsdB: Math.round(entry.targetRaiseUsdB * 100) / 100,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

export function buildIpoCalendarCsv(entries: IpoCalendarEntry[]): string {
  const headers = [
    'Company',
    'Proposed Ticker',
    'Exchange',
    'Region',
    'Sector',
    'Expected Date',
    'Status',
    'Price Range',
    'Target Raise ($B)',
    'Implied Valuation ($B)',
    'Pre-IPO ESG Grade',
    'Risk Level',
    'Lead Underwriters',
    'Institutional Anchors',
    'Summary',
  ];

  const lines = [headers.map((h) => escapeCsvCell(h)).join(',')];
  for (const e of entries) {
    const row = [
      e.companyName,
      e.proposedTicker,
      e.exchange,
      e.region,
      e.sector,
      e.expectedDate,
      e.status,
      e.priceRange,
      e.targetRaiseUsdB,
      e.impliedValuationUsdB,
      e.esgPreRating,
      e.riskLevel,
      e.leadUnderwriters.join(' · '),
      e.institutionalAnchors.join(' · '),
      e.summary,
    ];
    lines.push(row.map((c) => escapeCsvCell(c)).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function parseWatchedIpoIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

export function parseCustomIpoEntries(raw: string | null): IpoCalendarEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is IpoCalendarEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as IpoCalendarEntry).id === 'string' &&
        typeof (item as IpoCalendarEntry).companyName === 'string' &&
        typeof (item as IpoCalendarEntry).expectedDate === 'string'
    );
  } catch {
    return [];
  }
}

export function formatUsdBillions(amountUsdB: number): string {
  if (amountUsdB >= 1) {
    return `$${amountUsdB.toFixed(amountUsdB >= 10 ? 1 : 2).replace(/\.00$/, '.0')}B`;
  }
  return `$${Math.round(amountUsdB * 1000)}M`;
}
