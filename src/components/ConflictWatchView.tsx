import {
  ArrowUpRight,
  Building2,
  ExternalLink,
  FileWarning,
  Globe,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  CONFLICT_ACCOUNTABILITY_RECORDS,
  CONFLICT_WATCH_STORAGE_KEY,
  type ConflictAccountabilityRecord,
  type ConflictOversightStatus,
  type ConflictSectorCategory,
} from '../data/conflictAccountability';
import type { Corporation } from '../types/corporate';
import {
  filterConflictAccountabilityRecords,
  isSafeExternalHttpsUrl,
  parseCustomConflictRecords,
} from '../utils/conflictAccountability';

interface ConflictWatchViewProps {
  corporations: Corporation[];
  onJumpToEntity: (corporationId: string, entityId: string) => void;
}

const SECTOR_OPTIONS: Array<ConflictSectorCategory | 'all'> = [
  'all',
  'Cloud & AI Compute',
  'Military AI & Intelligence',
  'Defense & Aerospace',
  'Infrastructure & Energy',
];

const STATUS_BADGE: Record<ConflictOversightStatus, string> = {
  'UN / NGO Investigation': 'bg-rose-50 text-rose-800 border-rose-200/90',
  'Public Defense Contract': 'bg-amber-50 text-amber-800 border-amber-200/90',
  'Active Litigation / ICJ Context': 'bg-purple-50 text-purple-800 border-purple-200/90',
  'Investor Divestment Review': 'bg-indigo-50 text-indigo-800 border-indigo-200/90',
};

export function ConflictWatchView({
  corporations,
  onJumpToEntity,
}: ConflictWatchViewProps) {
  const [sectorFilter, setSectorFilter] = useState<ConflictSectorCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [customRecords, setCustomRecords] = useState<ConflictAccountabilityRecord[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      return parseCustomConflictRecords(
        window.localStorage.getItem(CONFLICT_WATCH_STORAGE_KEY)
      );
    } catch {
      return [];
    }
  });

  // Add Accountability Record modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [sectorCategory, setSectorCategory] =
    useState<ConflictSectorCategory>('Cloud & AI Compute');
  const [oversightStatus, setOversightStatus] =
    useState<ConflictOversightStatus>('UN / NGO Investigation');
  const [conflictTheater, setConflictTheater] = useState('');
  const [contractOrActivity, setContractOrActivity] = useState('');
  const [reportedConcerns, setReportedConcerns] = useState('');
  const [companyResponse, setCompanyResponse] = useState('');
  const [refLabel, setRefLabel] = useState('');
  const [refUrl, setRefUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CONFLICT_WATCH_STORAGE_KEY,
        JSON.stringify(customRecords)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customRecords]);

  const allRecords = useMemo(
    () => [...customRecords, ...CONFLICT_ACCOUNTABILITY_RECORDS],
    [customRecords]
  );

  const visibleRecords = useMemo(
    () =>
      filterConflictAccountabilityRecords(allRecords, {
        sector: sectorFilter,
        query: searchQuery,
      }),
    [allRecords, searchQuery, sectorFilter]
  );

  const corpLookup = useMemo(
    () => new Map(corporations.map((c) => [c.id, c])),
    [corporations]
  );

  const metrics = useMemo(() => {
    const cloudAi = allRecords.filter(
      (r) =>
        r.sectorCategory === 'Cloud & AI Compute' ||
        r.sectorCategory === 'Military AI & Intelligence'
    ).length;
    const defense = allRecords.filter(
      (r) => r.sectorCategory === 'Defense & Aerospace'
    ).length;
    const totalSources = allRecords.reduce((acc, r) => acc + r.references.length, 0);
    return {
      total: allRecords.length,
      cloudAi,
      defense,
      totalSources,
    };
  }, [allRecords]);

  const handleSubmitRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setFormError('Please enter the company name.');
      return;
    }
    if (!contractOrActivity.trim()) {
      setFormError('Please describe the contract, technology, or military service.');
      return;
    }
    if (!reportedConcerns.trim()) {
      setFormError('Please summarize the source-attributed report or inquiry.');
      return;
    }
    if (!refUrl.trim() || !isSafeExternalHttpsUrl(refUrl)) {
      setFormError('Please provide a valid external HTTPS reference URL (https://...).');
      return;
    }

    const newRec: ConflictAccountabilityRecord = {
      id: `custom-conflict-${Date.now()}`,
      companyName: companyName.trim(),
      sectorCategory,
      conflictTheater: conflictTheater.trim() || 'Active Conflict Context',
      contractOrActivity: contractOrActivity.trim(),
      timeframe: '2025-Present',
      oversightStatus,
      reportedConcerns: reportedConcerns.trim(),
      companyResponse:
        companyResponse.trim() ||
        'No public corporate response logged yet; verify official company filings or BHRRC portal.',
      references: [
        {
          label: refLabel.trim() || 'Primary External Source',
          publisher: new URL(refUrl.trim()).hostname.replace(/^www\./, ''),
          url: refUrl.trim(),
        },
      ],
      isCustom: true,
    };

    setCustomRecords((prev) => [newRec, ...prev]);
    setCompanyName('');
    setConflictTheater('');
    setContractOrActivity('');
    setReportedConcerns('');
    setCompanyResponse('');
    setRefLabel('');
    setRefUrl('');
    setFormError(null);
    setIsModalOpen(false);
  };

  const handleDeleteCustomRecord = (id: string) => {
    setCustomRecords((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div
      data-testid="conflict-watch-view"
      className="flex-1 overflow-y-auto bg-transparent"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/75">
          <div className="min-w-0 max-w-3xl space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-semibold text-rose-700">
                UNGP &amp; International Humanitarian Law (IHL) Watch
              </span>
              <span aria-hidden="true">·</span>
              <span>Source-Attributed Public Records</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Active Conflict &amp; War Crimes Accountability Links
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Independent accountability tracker linking corporate cloud compute, military AI, defense, and infrastructure contracts to UN OHCHR briefings, ICJ dockets, NGO investigations, and official corporate responses.
            </p>
          </div>

          <button
            type="button"
            data-testid="open-log-conflict-btn"
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Log Accountability Link</span>
          </button>
        </div>

        {/* Neutral Attribution Methodology Notice */}
        <div className="m3-glass-card px-4 py-3 flex items-start gap-3 text-xs text-slate-700 border border-amber-200/70">
          <Scale className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="text-slate-950">Source-Attributed Due Diligence Notice:</strong>{' '}
            Inclusion reflects documented public UN, ICJ, NGO, investor, or journalistic inquiries under the UN Guiding Principles on Business and Human Rights (UNGPs), presented alongside each company&apos;s stated position and primary external links.
          </p>
        </div>

        {/* 4-Column Metrics Strip */}
        <section
          aria-label="Conflict accountability watch metrics"
          className="m3-glass-card overflow-hidden"
        >
          <dl className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-slate-200/70 sm:divide-x">
            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Tracked Dossiers</dt>
              <dd
                data-testid="conflict-kpi-total"
                className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
              >
                {metrics.total}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500">Active IHL &amp; UNGP reviews</div>
            </div>
            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Cloud &amp; Military AI</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
                {metrics.cloudAi}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500">Compute &amp; targeting platforms</div>
            </div>
            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Defense &amp; Aerospace</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-purple-700 tabular-nums">
                {metrics.defense}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500">Export &amp; munitions supply</div>
            </div>
            <div className="px-5 py-4">
              <dt className="text-xs text-slate-500">Verified Source Links</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold text-indigo-700 tabular-nums">
                {metrics.totalSources}
              </dd>
              <div className="mt-0.5 text-xs text-slate-500">UN OHCHR, ICJ, BHRRC, NGOs</div>
            </div>
          </dl>
        </section>

        {/* Sector Filter Pills & Search */}
        <div className="m3-glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter conflict accountability records by sector"
            className="m3-glass-pill-group flex flex-wrap items-center gap-1 p-1 rounded-full"
          >
            {SECTOR_OPTIONS.map((opt) => {
              const isSelected = sectorFilter === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  data-testid={`conflict-sector-filter-${opt === 'all' ? 'all' : opt.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  aria-pressed={isSelected}
                  onClick={() => setSectorFilter(opt)}
                  className={`px-3 py-1 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'm3-glass-pill-active font-semibold'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {opt === 'all' ? 'All Sectors' : opt}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 sm:w-64 sm:flex-initial min-w-[180px]">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="conflict-watch-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Microsoft, Palantir, Nimbus..."
              aria-label="Search conflict accountability records"
              className="m3-glass-input w-full pl-9 pr-3.5 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Accountability Dossier Cards */}
        {visibleRecords.length === 0 ? (
          <div className="m3-glass-card px-6 py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              No accountability records match the current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSectorFilter('all');
                setSearchQuery('');
              }}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          </div>
        ) : (
          <div
            data-testid="conflict-records-grid"
            className="grid grid-cols-1 gap-4"
          >
            {visibleRecords.map((rec) => {
              const linkedCorp = rec.linkedCorporationId
                ? corpLookup.get(rec.linkedCorporationId)
                : undefined;
              return (
                <article
                  key={rec.id}
                  data-testid={`conflict-record-card-${rec.id}`}
                  className="m3-glass-card p-5 sm:p-6 space-y-4"
                >
                  {/* Top Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 bg-white/80 border border-slate-200/80 px-2.5 py-0.5 rounded-full">
                          <Building2 className="w-3 h-3 text-indigo-700" aria-hidden="true" />
                          <span>{rec.sectorCategory}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600">
                          <Globe className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          <span>{rec.conflictTheater}</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          · {rec.timeframe}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-2 flex-wrap">
                        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950">
                          {rec.companyName}
                        </h2>
                        {rec.ticker && (
                          <span className="font-mono text-xs font-semibold text-indigo-700">
                            {rec.ticker}
                          </span>
                        )}
                      </div>

                      <p className="text-sm font-semibold text-slate-800">
                        {rec.contractOrActivity}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${STATUS_BADGE[rec.oversightStatus]}`}
                      >
                        <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{rec.oversightStatus}</span>
                      </span>

                      {linkedCorp && (
                        <button
                          type="button"
                          onClick={() =>
                            onJumpToEntity(linkedCorp.id, linkedCorp.rootEntityId)
                          }
                          className="m3-expressive-btn-tonal inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <span>Inspect on Map</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}

                      {rec.isCustom && (
                        <button
                          type="button"
                          aria-label={`Remove custom record ${rec.companyName}`}
                          onClick={() => handleDeleteCustomRecord(rec.id)}
                          className="p-1.5 rounded-full text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Balanced 2-Column Reported Concerns vs. Corporate Statement */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-rose-50/55 border border-rose-200/70 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-900 uppercase tracking-wide">
                        <FileWarning className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Reported Findings &amp; Legal / NGO Scrutiny</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {rec.reportedConcerns}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-white/80 border border-slate-200/80 p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 uppercase tracking-wide">
                        <Scale className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                        <span>Official Corporate Statement &amp; Policy</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {rec.companyResponse}
                      </p>
                    </div>
                  </div>

                  {/* Direct External Reference Links */}
                  <div className="pt-3 border-t border-slate-200/70 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-600 mr-1">
                      Primary External Links:
                    </span>
                    {rec.references.map((ref) => (
                      <a
                        key={ref.url}
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold text-indigo-800 bg-white/85 border border-indigo-200/80 hover:bg-indigo-50 hover:border-indigo-300 transition-colors"
                      >
                        <span>{ref.label}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Accessible Modal: Log Accountability Link */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-conflict-modal-title"
          data-testid="log-conflict-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs"
        >
          <div className="m3-glass-modal w-full max-w-lg rounded-[26px] p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="log-conflict-modal-title"
                  className="font-display text-lg font-bold text-slate-950"
                >
                  Log Conflict &amp; IHL Accountability Link
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Add a source-attributed external reference (UN, ICJ, NGO, or investigative report) with corporate context.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-white/70 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitRecord} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="conflict-company-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Company Name *
                  </label>
                  <input
                    id="conflict-company-input"
                    data-testid="log-conflict-company-input"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Oracle Corporation"
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="conflict-theater-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Conflict Context
                  </label>
                  <input
                    id="conflict-theater-input"
                    type="text"
                    value={conflictTheater}
                    onChange={(e) => setConflictTheater(e.target.value)}
                    placeholder="e.g. Gaza / Regional Theater"
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="conflict-sector-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Sector
                  </label>
                  <select
                    id="conflict-sector-select"
                    value={sectorCategory}
                    onChange={(e) =>
                      setSectorCategory(e.target.value as ConflictSectorCategory)
                    }
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  >
                    <option value="Cloud & AI Compute">Cloud &amp; AI Compute</option>
                    <option value="Military AI & Intelligence">
                      Military AI &amp; Intelligence
                    </option>
                    <option value="Defense & Aerospace">Defense &amp; Aerospace</option>
                    <option value="Infrastructure & Energy">
                      Infrastructure &amp; Energy
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="conflict-status-select"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Oversight Status
                  </label>
                  <select
                    id="conflict-status-select"
                    value={oversightStatus}
                    onChange={(e) =>
                      setOversightStatus(e.target.value as ConflictOversightStatus)
                    }
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  >
                    <option value="UN / NGO Investigation">UN / NGO Investigation</option>
                    <option value="Public Defense Contract">
                      Public Defense Contract
                    </option>
                    <option value="Active Litigation / ICJ Context">
                      Active Litigation / ICJ Context
                    </option>
                    <option value="Investor Divestment Review">
                      Investor Divestment Review
                    </option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="conflict-activity-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Contract / Service / Hardware *
                </label>
                <input
                  id="conflict-activity-input"
                  data-testid="log-conflict-activity-input"
                  type="text"
                  value={contractOrActivity}
                  onChange={(e) => setContractOrActivity(e.target.value)}
                  placeholder="e.g. Cloud compute & sovereign database hosting"
                  className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="conflict-concerns-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Source-Attributed Findings *
                </label>
                <textarea
                  id="conflict-concerns-input"
                  data-testid="log-conflict-concerns-input"
                  rows={2}
                  value={reportedConcerns}
                  onChange={(e) => setReportedConcerns(e.target.value)}
                  placeholder="Attribute findings to named UN, NGO, legal, or investigative sources..."
                  className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="conflict-response-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Company Statement / Response (Optional)
                </label>
                <input
                  id="conflict-response-input"
                  type="text"
                  value={companyResponse}
                  onChange={(e) => setCompanyResponse(e.target.value)}
                  placeholder="Official company response or policy reference..."
                  className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="conflict-ref-label-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Reference Label
                  </label>
                  <input
                    id="conflict-ref-label-input"
                    type="text"
                    value={refLabel}
                    onChange={(e) => setRefLabel(e.target.value)}
                    placeholder="e.g. UN OHCHR Briefing"
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="conflict-ref-url-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    External HTTPS URL *
                  </label>
                  <input
                    id="conflict-ref-url-input"
                    data-testid="log-conflict-url-input"
                    type="url"
                    value={refUrl}
                    onChange={(e) => setRefUrl(e.target.value)}
                    placeholder="https://www.ohchr.org/..."
                    className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 font-mono"
                  />
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  data-testid="log-conflict-form-error"
                  className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
                >
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="m3-expressive-btn-tonal px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="log-conflict-submit-btn"
                  className="m3-expressive-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
