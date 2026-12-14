import type { CorporateTimelineEvent, TimelineEventCategory } from '../types/corporate.ts';

export type TimelineSortOrder = 'desc' | 'asc';

export type TimelineFilterCategory = 'all' | 'ma-all' | TimelineEventCategory;

export interface TimelineFilterOptions {
  category: TimelineFilterCategory;
  sortOrder: TimelineSortOrder;
  searchQuery: string;
}

export interface TimelineSummaryMetrics {
  total: number;
  acquisitions: number;
  divestitures: number;
  milestones: number;
  jointVentures: number;
  maTransactions: number;
  spanLabel: string;
}

export function isMaTimelineEvent(event: CorporateTimelineEvent): boolean {
  return (
    Boolean(event.maDetails) ||
    event.category === 'acquisition' ||
    event.category === 'divestiture' ||
    event.category === 'joint-venture'
  );
}

export function filterAndSortTimelineEvents(
  events: CorporateTimelineEvent[],
  options: TimelineFilterOptions
): CorporateTimelineEvent[] {
  const q = options.searchQuery.trim().toLowerCase();

  const filtered = events.filter((event) => {
    if (options.category === 'ma-all') {
      if (!isMaTimelineEvent(event)) return false;
    } else if (options.category !== 'all' && event.category !== options.category) {
      return false;
    }
    if (!q) return true;
    return (
      event.title.toLowerCase().includes(q) ||
      event.summary.toLowerCase().includes(q) ||
      event.strategicImpact.toLowerCase().includes(q) ||
      event.displayDate.toLowerCase().includes(q) ||
      String(event.year).includes(q) ||
      (event.counterparty?.toLowerCase().includes(q) ?? false) ||
      (event.dealValue?.toLowerCase().includes(q) ?? false) ||
      (event.maDetails?.transactionType.toLowerCase().includes(q) ?? false) ||
      (event.maDetails?.targetOrPartner.toLowerCase().includes(q) ?? false)
    );
  });

  return [...filtered].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
    return options.sortOrder === 'desc' ? -cmp : cmp;
  });
}

export function computeTimelineSummary(events: CorporateTimelineEvent[]): TimelineSummaryMetrics {
  let acquisitions = 0;
  let divestitures = 0;
  let milestones = 0;
  let jointVentures = 0;
  let maTransactions = 0;

  let minYear = Infinity;
  let maxYear = -Infinity;

  for (const event of events) {
    if (event.category === 'acquisition') acquisitions += 1;
    else if (event.category === 'divestiture') divestitures += 1;
    else if (event.category === 'milestone') milestones += 1;
    else if (event.category === 'joint-venture') jointVentures += 1;

    if (isMaTimelineEvent(event)) maTransactions += 1;

    if (event.year < minYear) minYear = event.year;
    if (event.year > maxYear) maxYear = event.year;
  }

  const spanLabel =
    events.length === 0
      ? ' - '
      : minYear === maxYear
        ? String(minYear)
        : `${minYear} - ${maxYear}`;

  return {
    total: events.length,
    acquisitions,
    divestitures,
    milestones,
    jointVentures,
    maTransactions,
    spanLabel,
  };
}
