import { ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Corporation } from '../types/corporate';
import {
  buildGovernanceCalendar,
  type GovernanceEventCategory,
} from '../utils/governanceCalendar';

interface GovernanceCalendarProps {
  corporation: Corporation;
  onInspectEntityOnMap: (entityId: string) => void;
}

type CalendarFilter = 'all' | GovernanceEventCategory;

const CATEGORY_COLORS: Record<
  GovernanceEventCategory,
  { dotHex: string; textClass: string; activeRingClass: string }
> = {
  'board-meeting': {
    dotHex: '#304FD6',
    textClass: 'text-[#304FD6]',
    activeRingClass: 'border-indigo-500/45 bg-white/95 shadow-sm',
  },
  'shareholder-vote': {
    dotHex: '#0F766E',
    textClass: 'text-[#0F766E]',
    activeRingClass: 'border-teal-600/45 bg-white/95 shadow-sm',
  },
  agm: {
    dotHex: '#D97706',
    textClass: 'text-amber-700',
    activeRingClass: 'border-amber-600/45 bg-white/95 shadow-sm',
  },
};

export function GovernanceCalendar({
  corporation,
  onInspectEntityOnMap,
}: GovernanceCalendarProps) {
  const [filter, setFilter] = useState<CalendarFilter>('all');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  const model = useMemo(() => buildGovernanceCalendar(corporation), [corporation]);

  const visibleEvents = useMemo(() => {
    if (filter === 'all') return model.events;
    return model.events.filter((e) => e.category === filter);
  }, [model.events, filter]);

  useEffect(() => {
    setFilter('all');
    setSelectedEventId(model.events[0]?.id ?? null);
  }, [corporation.id, model.events]);

  useEffect(() => {
    if (visibleEvents.length > 0 && !visibleEvents.some((e) => e.id === selectedEventId)) {
      setSelectedEventId(visibleEvents[0].id);
    }
  }, [visibleEvents, selectedEventId]);

  const selectedEvent =
    visibleEvents.find((e) => e.id === selectedEventId) ?? visibleEvents[0] ?? null;

  const scrollTimeline = (direction: 'left' | 'right') => {
    if (!railRef.current) return;
    const offset = direction === 'left' ? -320 : 320;
    railRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <section
      data-testid="governance-calendar"
      aria-labelledby="governance-calendar-heading"
      className="m3-glass-card p-6 flex flex-col"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <span>12-Month Outlook</span>
            <span aria-hidden="true">·</span>
            <span>{corporation.exchange}</span>
            <span aria-hidden="true">·</span>
            <span>FY End {model.fiscalYearEnd}</span>
          </div>
          <h2
            id="governance-calendar-heading"
            className="mt-1 font-display text-base font-semibold text-slate-950"
          >
            Governance Calendar
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upcoming board meetings, shareholder voting windows, and annual general meetings
          </p>
        </div>

        {/* Category Segmented Filter */}
        <div
          role="group"
          aria-label="Filter governance calendar events"
          className="m3-glass-pill-group p-1 inline-flex flex-wrap items-center gap-0.5 text-xs"
        >
          <button
            type="button"
            data-testid="calendar-filter-all"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              filter === 'all'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({model.events.length})
          </button>
          <button
            type="button"
            data-testid="calendar-filter-board"
            aria-pressed={filter === 'board-meeting'}
            onClick={() => setFilter('board-meeting')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              filter === 'board-meeting'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Board ({model.countsByCategory['board-meeting']})
          </button>
          <button
            type="button"
            data-testid="calendar-filter-vote"
            aria-pressed={filter === 'shareholder-vote'}
            onClick={() => setFilter('shareholder-vote')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              filter === 'shareholder-vote'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Votes ({model.countsByCategory['shareholder-vote']})
          </button>
          <button
            type="button"
            data-testid="calendar-filter-agm"
            aria-pressed={filter === 'agm'}
            onClick={() => setFilter('agm')}
            className={`px-3 py-1 rounded-full font-medium transition-all ${
              filter === 'agm'
                ? 'm3-glass-pill-active'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AGMs ({model.countsByCategory.agm})
          </button>
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <dl className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200/70">
        <div>
          <dt className="text-xs text-slate-500">Next Milestone</dt>
          <dd
            data-testid="calendar-next-event"
            className="mt-1 font-mono text-xl font-semibold text-indigo-700 tabular-nums"
          >
            {model.nextEvent ? `In ${model.nextEvent.daysFromReference}d` : '-'}
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
            {model.nextEvent?.displayDate ?? 'No upcoming events'}
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Board Sessions</dt>
          <dd
            data-testid="calendar-board-count"
            className="mt-1 font-mono text-xl font-semibold text-slate-950 tabular-nums"
          >
            {model.countsByCategory['board-meeting']}{' '}
            <span className="text-sm font-normal text-slate-500">scheduled</span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Audit, strategy &amp; risk reviews
          </div>
        </div>

        <div>
          <dt className="text-xs text-slate-500">Votes &amp; AGMs</dt>
          <dd
            data-testid="calendar-vote-count"
            className="mt-1 font-mono text-xl font-semibold text-teal-800 tabular-nums"
          >
            {model.countsByCategory['shareholder-vote'] + model.countsByCategory.agm}{' '}
            <span className="text-sm font-normal text-slate-500">events</span>
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {model.countsByCategory['shareholder-vote']} ballots · {model.countsByCategory.agm} AGM
          </div>
        </div>

        <div className="min-w-0">
          <dt className="text-xs text-slate-500">Presiding Board Lead</dt>
          <dd
            data-testid="calendar-presiding-lead"
            className="mt-1 font-display text-sm font-semibold text-slate-950 truncate pt-1"
          >
            {model.primaryOfficerName}
          </dd>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {model.primaryOfficerEntityId ? (
              <button
                type="button"
                onClick={() => onInspectEntityOnMap(model.primaryOfficerEntityId!)}
                className="inline-flex items-center gap-0.5 font-semibold text-indigo-700 hover:text-indigo-900"
              >
                <span>Inspect chair / lead</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </button>
            ) : (
              'Governance presiding lead'
            )}
          </div>
        </div>
      </dl>

      {/* Legend & Horizontal Scroll Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#304FD6] inline-block" aria-hidden="true" />
            <span className="font-medium text-slate-800">Board Meeting</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E] inline-block" aria-hidden="true" />
            <span className="font-medium text-slate-800">Shareholder Vote</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] inline-block" aria-hidden="true" />
            <span className="font-medium text-slate-800">Annual General Meeting</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            Anchor: {model.referenceDateLabel}
          </span>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollTimeline('left')}
              aria-label="Scroll governance timeline left"
              className="w-7 h-7 rounded-full border border-slate-200/80 bg-white/70 hover:bg-white inline-flex items-center justify-center text-slate-600 hover:text-slate-950 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollTimeline('right')}
              aria-label="Scroll governance timeline right"
              className="w-7 h-7 rounded-full border border-slate-200/80 bg-white/70 hover:bg-white inline-flex items-center justify-center text-slate-600 hover:text-slate-950 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Scrollable Timeline Rail */}
      <div
        ref={railRef}
        data-testid="governance-horizontal-timeline"
        className="mt-4 overflow-x-auto pb-2"
      >
        <div className="relative inline-flex min-w-full gap-3.5 pt-2">
          {/* Continuous Horizontal Spine Line */}
          <div
            className="pointer-events-none absolute left-0 right-0 top-[29px] h-0.5 bg-slate-300/75"
            aria-hidden="true"
          />

          {visibleEvents.map((ev) => {
            const palette = CATEGORY_COLORS[ev.category];
            const isSelected = selectedEvent?.id === ev.id;

            return (
              <div
                key={ev.id}
                className="relative w-[244px] shrink-0 flex flex-col items-start"
              >
                {/* Top Date Marker */}
                <div className="font-mono text-[11px] text-slate-600 tabular-nums mb-1.5">
                  <span className="font-semibold text-slate-900">{ev.monthLabel}</span>
                  <span aria-hidden="true"> · </span>
                  <span>+{ev.daysFromReference}d</span>
                </div>

                {/* Node Marker Seated Directly on Horizontal Spine */}
                <div className="relative z-10 flex items-center justify-center h-3.5 mb-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border-2 border-white shadow-xs inline-block"
                    style={{ backgroundColor: palette.dotHex }}
                    aria-hidden="true"
                  />
                </div>

                {/* Clickable Milestone Card */}
                <button
                  type="button"
                  data-testid={`calendar-event-${ev.id}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-all flex-1 flex flex-col justify-between ${
                    isSelected
                      ? palette.activeRingClass
                      : 'border-slate-200/70 bg-white/45 hover:bg-white/80'
                  }`}
                >
                  <div>
                    <div className={`font-mono text-[11px] font-semibold ${palette.textClass}`}>
                      {ev.categoryLabel}
                    </div>
                    <h3 className="mt-1 font-display text-xs font-semibold text-slate-950 leading-snug line-clamp-2">
                      {ev.title}
                    </h3>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 text-[11px] text-slate-500 space-y-0.5">
                    <div className="font-mono text-slate-700 tabular-nums">{ev.displayDate}</div>
                    <div className="truncate">{ev.locationOrFormat}</div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Event Agenda & Quorum Strip */}
      {selectedEvent && (
        <div
          data-testid="calendar-event-detail"
          className="mt-4 pt-4 border-t border-slate-200/70 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs"
        >
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              <span className={`font-semibold ${CATEGORY_COLORS[selectedEvent.category].textClass}`}>
                {selectedEvent.categoryLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-800 font-semibold">{selectedEvent.displayDate}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedEvent.locationOrFormat}</span>
            </div>

            <h3 className="font-display text-sm font-semibold text-slate-950">
              {selectedEvent.title}
            </h3>
            <p className="text-slate-600 leading-relaxed">{selectedEvent.summary}</p>

            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
              <span>
                <strong className="font-semibold text-slate-800">Quorum:</strong>{' '}
                {selectedEvent.quorumOrThreshold}
              </span>
              <span>
                <strong className="font-semibold text-slate-800">Presiding:</strong>{' '}
                {selectedEvent.presidingOfficer}
              </span>
              {selectedEvent.presidingEntityId && (
                <button
                  type="button"
                  onClick={() => onInspectEntityOnMap(selectedEvent.presidingEntityId!)}
                  className="inline-flex items-center gap-0.5 font-semibold text-indigo-700 hover:text-indigo-900"
                >
                  <span>Inspect officer</span>
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-slate-200/70 lg:pl-5">
            <div className="font-display text-xs font-semibold text-slate-900 mb-2">
              Scheduled Resolutions &amp; Agenda
            </div>
            <ol className="space-y-1.5 text-slate-700">
              {selectedEvent.agendaItems.map((item, idx) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0 mt-0.5">
                    0{idx + 1}
                  </span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
