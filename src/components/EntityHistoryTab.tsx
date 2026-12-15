import {
  ArrowUpRight,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  Download,
  GitMerge,
  History,
  Palette,
  Scissors,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PersonCompanyStatus, PersonTimelineEventKind } from '../data/personCareerTimelines';
import { resolveSocialHandlesForEntity } from '../data/socialHandles';
import type { CorporateEntity, Corporation } from '../types/corporate';
import { findBrandRebrandForCorporation } from '../utils/brandRebrands';
import {
  CUSTOM_COMPANY_EVENTS_STORAGE_KEY,
  filterCompanyTimelineEvents,
  filterPersonTimelineEvents,
  parseCustomCompanyEventsStore,
  resolveCompanyConnectionHistory,
  resolvePersonCareerProfile,
  type CompanyConnectionStatus,
  type CompanyTimelineFilter,
  type PersonTimelineFilter,
} from '../utils/entityHistory';
import {
  buildPersonCareerDossierData,
  downloadPersonCareerDossierPdf,
} from '../utils/personCareerDossierPdf';
import { SocialHandlesBar } from './SocialHandlesBar';
import { Tooltip } from './Tooltip';

interface EntityHistoryTabProps {
  corporation: Corporation;
  allCorporations: Corporation[];
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
  onJumpToEntity?: (corpId: string, entityId: string) => void;
  onOpenFullTimeline?: (mode: 'company' | 'people' | 'rebrands', targetId?: string) => void;
}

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
  { label: string; dotClass: string; textClass: string }
> = {
  founded: {
    label: 'Founded',
    dotClass: 'bg-indigo-600 border-indigo-600 ring-2 ring-indigo-200',
    textClass: 'text-indigo-700',
  },
  leadership: {
    label: 'Leadership',
    dotClass: 'bg-blue-600 border-blue-600 ring-2 ring-blue-100',
    textClass: 'text-blue-700',
  },
  board: {
    label: 'Board',
    dotClass: 'bg-slate-700 border-slate-700',
    textClass: 'text-slate-700',
  },
  joined: {
    label: 'Joined',
    dotClass: 'bg-teal-600 border-teal-600',
    textClass: 'text-teal-700',
  },
  acquisition: {
    label: 'Acquisition',
    dotClass: 'bg-purple-700 border-purple-700 rotate-45 rounded-[2px]',
    textClass: 'text-purple-700',
  },
  merger: {
    label: 'Merger',
    dotClass: 'bg-fuchsia-700 border-fuchsia-700 rotate-45 rounded-[2px]',
    textClass: 'text-fuchsia-700',
  },
  'sell-off': {
    label: 'Sell-Off / Exit',
    dotClass: 'bg-rose-600 border-rose-600 rotate-45 rounded-[2px]',
    textClass: 'text-rose-700',
  },
  departed: {
    label: 'Departed',
    dotClass: 'bg-amber-600 border-amber-600',
    textClass: 'text-amber-700',
  },
};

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

export function EntityHistoryTab({
  corporation,
  allCorporations,
  selectedEntity,
  onSelectEntity,
  onJumpToEntity,
  onOpenFullTimeline,
}: EntityHistoryTabProps) {
  const isPerson =
    selectedEntity.type === 'executive' || selectedEntity.type === 'board';

  const [personFilter, setPersonFilter] = useState<PersonTimelineFilter>('all');
  const [companyFilter, setCompanyFilter] = useState<CompanyTimelineFilter>('all');
  const [companyConnectionFilter, setCompanyConnectionFilter] = useState<
    'all' | 'active' | 'deals' | 'sold-off'
  >('all');
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const entitySocialHandles = useMemo(
    () =>
      resolveSocialHandlesForEntity(
        selectedEntity.name,
        corporation.id,
        selectedEntity.id === corporation.rootEntityId
      ),
    [corporation.id, corporation.rootEntityId, selectedEntity.id, selectedEntity.name]
  );

  const matchedRebrand = useMemo(
    () => findBrandRebrandForCorporation(corporation.id),
    [corporation.id]
  );

  const customCorpEvents = useMemo(() => {
    if (typeof window === 'undefined') return [];
    try {
      const store = parseCustomCompanyEventsStore(
        window.localStorage.getItem(CUSTOM_COMPANY_EVENTS_STORAGE_KEY)
      );
      return store[corporation.id] ?? [];
    } catch {
      return [];
    }
  }, [corporation.id]);

  const personHistory = useMemo(
    () =>
      isPerson
        ? resolvePersonCareerProfile(selectedEntity, corporation, allCorporations)
        : null,
    [allCorporations, corporation, isPerson, selectedEntity]
  );

  const companyHistory = useMemo(
    () =>
      !isPerson
        ? resolveCompanyConnectionHistory(selectedEntity, corporation, customCorpEvents)
        : null,
    [corporation, customCorpEvents, isPerson, selectedEntity]
  );

  const visiblePersonEvents = useMemo(() => {
    if (!personHistory) return [];
    return filterPersonTimelineEvents(personHistory.timelineEvents, personFilter, '', 'desc');
  }, [personFilter, personHistory]);

  const visibleCompanyEvents = useMemo(() => {
    if (!companyHistory) return [];
    return filterCompanyTimelineEvents(companyHistory.timelineEvents, companyFilter, '', 'desc');
  }, [companyFilter, companyHistory]);

  const visibleConnectedCompanies = useMemo(() => {
    if (!companyHistory) return [];
    return companyHistory.connectedCompanies.filter((item) => {
      if (companyConnectionFilter === 'active') {
        return item.status === 'parent' || item.status === 'subsidiary' || item.status === 'partner';
      }
      if (companyConnectionFilter === 'deals') {
        return item.status === 'acquired' || item.status === 'merged';
      }
      if (companyConnectionFilter === 'sold-off') {
        return item.status === 'sold-off';
      }
      return true;
    });
  }, [companyConnectionFilter, companyHistory]);

  // ---------------------------------------------------------------------------
  // PERSON HISTORY & CONNECTED COMPANIES VIEW
  // ---------------------------------------------------------------------------
  if (isPerson && personHistory) {
    const handleExportPersonPdf = () => {
      const dossier = buildPersonCareerDossierData({
        personHistory,
        selectedEntity,
        corporation,
      });
      const result = downloadPersonCareerDossierPdf(dossier);
      setPdfFeedback(
        `Saved ${result.filename} (${result.pageCount}p · ${result.connectedCount} companies)`
      );
      window.setTimeout(() => setPdfFeedback(null), 4000);
    };

    return (
      <div data-testid="inspector-person-history" className="space-y-4">
        {/* Summary KPI Strip + Standalone PDF Dossier Export */}
        <section className="rounded-2xl bg-white/70 border border-white/90 p-3 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Briefcase className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <h3 className="text-xs font-bold text-slate-900 truncate">
                Career &amp; Involvement
              </h3>
            </div>
            <span className="font-mono text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200/70 px-2 py-0.5 rounded-full shrink-0 tabular-nums">
              {personHistory.stats.spanLabel}
            </span>
          </div>

          <dl className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 px-2.5 py-2">
              <dt className="text-[10px] text-slate-500">Companies</dt>
              <dd
                data-testid="inspector-person-connected-count"
                className="font-mono text-base font-bold text-slate-950 tabular-nums"
              >
                {personHistory.stats.connectedCount}
              </dd>
            </div>
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/60 px-2.5 py-2">
              <dt className="text-[10px] text-emerald-700">Active</dt>
              <dd className="font-mono text-base font-bold text-emerald-900 tabular-nums">
                {personHistory.stats.activeCount}
              </dd>
            </div>
            <div className="rounded-xl bg-rose-50/70 border border-rose-200/60 px-2.5 py-2">
              <dt className="text-[10px] text-rose-700">Exits / Past</dt>
              <dd className="font-mono text-base font-bold text-rose-900 tabular-nums">
                {personHistory.stats.exitsAndSellOffsCount}
              </dd>
            </div>
          </dl>

          <div className="pt-0.5 space-y-1.5">
            <Tooltip
              content="Export standalone executive PDF"
              detail="Downloads an A4 dossier with connected companies, timeline & social handles"
              placement="top"
            >
              <button
                type="button"
                data-testid="export-person-pdf-btn"
                onClick={handleExportPersonPdf}
                className="w-full m3-expressive-btn-primary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                {pdfFeedback ? (
                  <Check className="w-3.5 h-3.5 text-emerald-200" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {pdfFeedback ? 'Executive PDF Dossier Exported' : 'Export Career PDF Dossier'}
                </span>
              </button>
            </Tooltip>

            {pdfFeedback && (
              <p
                role="status"
                data-testid="export-person-pdf-feedback"
                className="text-[10.5px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-2.5 py-1.5 truncate"
              >
                {pdfFeedback}
              </p>
            )}
          </div>
        </section>

        {entitySocialHandles.length > 0 && (
          <SocialHandlesBar
            handles={entitySocialHandles}
            label={`${selectedEntity.name} Social Handles`}
            compact
            testId="inspector-person-social-handles"
          />
        )}

        {/* Connected Companies List */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span>Connected Companies ({personHistory.connectedCompanies.length})</span>
            </h4>
          </div>

          <ul
            data-testid="inspector-person-connected-list"
            className="space-y-2"
          >
            {personHistory.connectedCompanies.map((comp) => {
              const statusMeta = PERSON_COMPANY_STATUS_META[comp.status];
              const canJump = Boolean(comp.linkedCorporationId && comp.linkedEntityId && onJumpToEntity);
              return (
                <li
                  key={comp.id}
                  className="rounded-xl bg-white/75 border border-white/90 p-2.5 shadow-2xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-950 truncate">
                          {comp.companyName}
                        </span>
                        {comp.ticker && (
                          <span className="font-mono text-[10px] font-semibold text-indigo-700">
                            {comp.ticker}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-slate-700 leading-snug mt-0.5">
                        {comp.role}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed">{comp.summary}</p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100/90 text-[10px] text-slate-500">
                    <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                      {comp.periodLabel}
                    </span>
                    <span className="truncate text-slate-500">{comp.sector}</span>
                    {canJump && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToEntity?.(comp.linkedCorporationId!, comp.linkedEntityId!)
                        }
                        className="inline-flex items-center gap-0.5 font-semibold text-indigo-700 hover:text-indigo-950 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Chronological Involvement Timeline */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <span>Career Timeline ({visiblePersonEvents.length})</span>
            </h4>
          </div>

          <div
            role="group"
            aria-label="Filter career timeline events"
            className="flex flex-wrap gap-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'founded', label: 'Founded' },
                { id: 'leadership', label: 'Leadership' },
                { id: 'deals', label: 'Deals' },
                { id: 'sell-off', label: 'Exits' },
              ] as Array<{ id: PersonTimelineFilter; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`inspector-person-filter-${opt.id}`}
                onClick={() => setPersonFilter(opt.id)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border transition-colors cursor-pointer ${
                  personFilter === opt.id
                    ? 'bg-indigo-700 text-white border-indigo-700'
                    : 'bg-white/75 text-slate-600 border-slate-200/80 hover:text-slate-950'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {visiblePersonEvents.length === 0 ? (
            <div className="rounded-xl bg-white/60 border border-slate-200/70 p-3 text-center text-[11px] text-slate-500">
              No career milestones match this filter.
            </div>
          ) : (
            <ol
              data-testid="inspector-person-timeline-list"
              className="relative pl-4 space-y-2.5 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-indigo-200/90"
            >
              {visiblePersonEvents.map((ev) => {
                const kindMeta = PERSON_EVENT_KIND_META[ev.kind];
                return (
                  <li key={ev.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-4 top-2 w-2.5 h-2.5 rounded-full border ${kindMeta.dotClass}`}
                    />
                    <div className="rounded-xl bg-white/75 border border-white/90 p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className={`font-semibold ${kindMeta.textClass}`}>
                          {kindMeta.label} · {ev.companyName}
                        </span>
                        <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                          {ev.displayDate}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-950 leading-snug">
                        {ev.roleOrTitle}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{ev.summary}</p>
                      {ev.dealValue && (
                        <div className="text-[10px] font-mono font-semibold text-purple-800">
                          Deal Value: {ev.dealValue}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Deep-link to Full People & Leaders Timeline */}
        {onOpenFullTimeline && (
          <div className="pt-1 space-y-2">
            <button
              type="button"
              data-testid="inspector-open-people-timeline-btn"
              onClick={() =>
                onOpenFullTimeline(
                  'people',
                  personHistory.isCurated ? personHistory.personId : 'person-elon-musk'
                )
              }
              className="w-full m3-expressive-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Full People &amp; Leaders Timeline</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // COMPANY CONNECTED COMPANIES + M&A / MERGERS / SELL-OFFS VIEW
  // ---------------------------------------------------------------------------
  if (!companyHistory) return null;

  return (
    <div data-testid="inspector-company-history" className="space-y-4">
      {/* Summary KPI Strip */}
      <section className="rounded-2xl bg-white/70 border border-white/90 p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <History className="w-3.5 h-3.5 text-purple-700 shrink-0" aria-hidden="true" />
            <h3 className="text-xs font-bold text-slate-900 truncate">
              M&amp;A, Mergers &amp; Sell-Offs
            </h3>
          </div>
          <span className="font-mono text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-200/70 px-2 py-0.5 rounded-full shrink-0 tabular-nums">
            {companyHistory.stats.spanLabel}
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 px-2.5 py-2">
            <dt className="text-[10px] text-slate-500">Connected</dt>
            <dd
              data-testid="inspector-company-connected-count"
              className="font-mono text-base font-bold text-slate-950 tabular-nums"
            >
              {companyHistory.stats.connectedCount}
            </dd>
          </div>
          <div className="rounded-xl bg-purple-50/70 border border-purple-200/60 px-2.5 py-2">
            <dt className="text-[10px] text-purple-700">Acq / Merger</dt>
            <dd className="font-mono text-base font-bold text-purple-900 tabular-nums">
              {companyHistory.stats.acquisitionsCount}
            </dd>
          </div>
          <div className="rounded-xl bg-rose-50/70 border border-rose-200/60 px-2.5 py-2">
            <dt className="text-[10px] text-rose-700">Sell-Offs</dt>
            <dd
              data-testid="inspector-company-selloffs-count"
              className="font-mono text-base font-bold text-rose-900 tabular-nums"
            >
              {companyHistory.stats.sellOffsCount}
            </dd>
          </div>
        </dl>
      </section>

      {/* Connected Companies (Live Holdings + Historical Acquisitions, Mergers, Sell-Offs) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <GitMerge className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
            <span>Connected Companies ({visibleConnectedCompanies.length})</span>
          </h4>
        </div>

        <div
          role="group"
          aria-label="Filter connected companies"
          className="flex flex-wrap gap-1"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'deals', label: 'Acq / Merged' },
              { id: 'sold-off', label: 'Sold Off' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`inspector-company-conn-filter-${opt.id}`}
              onClick={() => setCompanyConnectionFilter(opt.id)}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border transition-colors cursor-pointer ${
                companyConnectionFilter === opt.id
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white/75 text-slate-600 border-slate-200/80 hover:text-slate-950'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {visibleConnectedCompanies.length === 0 ? (
          <div className="rounded-xl bg-white/60 border border-slate-200/70 p-3 text-center text-[11px] text-slate-500">
            No connected companies in this category.
          </div>
        ) : (
          <ul
            data-testid="inspector-company-connected-list"
            className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5"
          >
            {visibleConnectedCompanies.map((conn) => {
              const meta = COMPANY_STATUS_META[conn.status];
              return (
                <li
                  key={conn.id}
                  className="rounded-xl bg-white/75 border border-white/90 px-2.5 py-2 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-slate-950 truncate">
                        {conn.companyName}
                      </span>
                      {conn.year && (
                        <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                          {conn.year}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">
                      {conn.relationshipLabel}
                      {conn.dealValue ? ` · ${conn.dealValue}` : ''}
                      {typeof conn.ownershipPct === 'number' &&
                      !conn.relationshipLabel.includes('%')
                        ? ` · ${conn.ownershipPct}%`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    {conn.linkedEntityId && conn.linkedEntityId !== selectedEntity.id && (
                      <button
                        type="button"
                        onClick={() => onSelectEntity(conn.linkedEntityId!)}
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-purple-700 hover:text-purple-950 cursor-pointer"
                      >
                        <span>Focus</span>
                        <ArrowUpRight className="w-2.5 h-2.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Corporate M&A, Mergers & Sell-Offs Timeline */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-purple-700" aria-hidden="true" />
            <span>Deals &amp; Sell-Off Timeline ({visibleCompanyEvents.length})</span>
          </h4>
        </div>

        <div
          role="group"
          aria-label="Filter company timeline events"
          className="flex flex-wrap gap-1"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'acquisition', label: 'Acq / Mergers' },
              { id: 'sell-off', label: 'Sell-Offs' },
              { id: 'joint-venture', label: 'JVs' },
            ] as Array<{ id: CompanyTimelineFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-testid={`inspector-company-filter-${opt.id}`}
              onClick={() => setCompanyFilter(opt.id)}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border transition-colors cursor-pointer ${
                companyFilter === opt.id
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-white/75 text-slate-600 border-slate-200/80 hover:text-slate-950'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {visibleCompanyEvents.length === 0 ? (
          <div className="rounded-xl bg-white/60 border border-slate-200/70 p-3 text-center text-[11px] text-slate-500">
            No transactions recorded under this filter.
          </div>
        ) : (
          <ol
            data-testid="inspector-company-timeline-list"
            className="relative pl-4 space-y-2.5 before:content-[''] before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-purple-200/90"
          >
            {visibleCompanyEvents.map((ev) => {
              const isSellOff = ev.category === 'divestiture';
              const isAcq = ev.category === 'acquisition';
              const isMerger =
                ev.maDetails?.transactionType === 'Strategic Merger' ||
                /merger|merged/i.test(ev.title);
              return (
                <li key={ev.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-4 top-2 w-2.5 h-2.5 border ${
                      isSellOff
                        ? 'bg-rose-600 border-rose-600 rotate-45 rounded-[2px]'
                        : isAcq
                          ? 'bg-purple-700 border-purple-700 rotate-45 rounded-[2px]'
                          : ev.category === 'joint-venture'
                            ? 'bg-teal-600 border-teal-600 rotate-45 rounded-[2px]'
                            : 'bg-white border-slate-500 rounded-full'
                    }`}
                  />
                  <div className="rounded-xl bg-white/75 border border-white/90 p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span
                        className={`font-semibold inline-flex items-center gap-1 ${
                          isSellOff
                            ? 'text-rose-700'
                            : isAcq
                              ? 'text-purple-700'
                              : ev.category === 'joint-venture'
                                ? 'text-teal-700'
                                : 'text-slate-600'
                        }`}
                      >
                        {isSellOff && <Scissors className="w-2.5 h-2.5" aria-hidden="true" />}
                        {isSellOff
                          ? 'Sell-Off / Divestiture'
                          : isMerger
                            ? 'Strategic Merger'
                            : isAcq
                              ? 'Acquisition'
                              : ev.category === 'joint-venture'
                                ? 'Joint Venture'
                                : 'Milestone'}
                      </span>
                      <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                        {ev.displayDate}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-950 leading-snug">
                      {ev.title}
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{ev.summary}</p>
                    <div className="flex items-center justify-between gap-2 text-[10px] pt-0.5">
                      {ev.counterparty && (
                        <span className="text-slate-500 truncate">{ev.counterparty}</span>
                      )}
                      {ev.dealValue && (
                        <span className="font-mono font-semibold text-slate-900 shrink-0 tabular-nums">
                          {ev.dealValue}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Deep-Link CTAs */}
      {onOpenFullTimeline && (
        <div className="pt-1 grid grid-cols-1 gap-2">
          <button
            type="button"
            data-testid="inspector-open-company-timeline-btn"
            onClick={() => onOpenFullTimeline('company')}
            className="w-full m3-expressive-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Full M&amp;A &amp; Sell-Off Timeline</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="inspector-open-elon-people-shortcut-btn"
            onClick={() => onOpenFullTimeline('people', 'person-elon-musk')}
            className="w-full m3-expressive-btn-tonal inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-indigo-700" aria-hidden="true" />
            <span>Explore People Timelines (Elon Musk &amp; Leaders)</span>
          </button>

          <button
            type="button"
            data-testid="inspector-open-rebrands-btn"
            onClick={() => onOpenFullTimeline('rebrands', matchedRebrand?.id)}
            className="w-full m3-expressive-btn-tonal inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
          >
            <Palette className="w-3 h-3 text-purple-700" aria-hidden="true" />
            <span>
              {matchedRebrand
                ? `Explore ${matchedRebrand.brandName} & Global Rebrands`
                : 'Explore Brand Rebrand Timeline (Jaguar, Kia, Pepsi)'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
