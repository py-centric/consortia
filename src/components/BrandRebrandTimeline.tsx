import {
  ArrowRight,
  ArrowUpRight,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  BrandRebrandIndustry,
  BrandRebrandMilestone,
  BrandRebrandScope,
} from '../data/brandRebrands';
import {
  BRAND_REBRAND_INDUSTRIES,
  CUSTOM_REBRANDS_STORAGE_KEY,
  filterBrandRebrandProfiles,
  mergeBrandRebrandProfiles,
  parseCustomRebrandsStore,
  type CustomRebrandsStore,
} from '../utils/brandRebrands';
import { SocialHandlesBar } from './SocialHandlesBar';
import { Tooltip } from './Tooltip';

interface BrandRebrandTimelineProps {
  initialBrandId?: string;
  onJumpToCorporation?: (corpId: string) => void;
}

const SCOPE_OPTIONS: BrandRebrandScope[] = [
  'Total Identity Overhaul',
  'Logo & Wordmark Refresh',
  'Corporate Renaming',
  'Digital Flat Modernization',
  'Heritage Revival',
];

function getWordmarkPreviewClass(style: BrandRebrandMilestone['wordmarkStyle']): string {
  switch (style) {
    case 'serif':
      return 'font-serif tracking-[0.14em] font-semibold';
    case 'mixed-case-modern':
      return 'font-display tracking-[0.26em] font-light';
    case 'bold-condensed':
      return 'font-display tracking-[0.04em] font-black uppercase';
    case 'monogram':
      return 'font-mono tracking-[0.12em] font-extrabold';
    default:
      return 'font-display tracking-[0.14em] font-bold';
  }
}

export function BrandRebrandTimeline({
  initialBrandId,
  onJumpToCorporation,
}: BrandRebrandTimelineProps) {
  const [customStore, setCustomStore] = useState<CustomRebrandsStore>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return parseCustomRebrandsStore(
        window.localStorage.getItem(CUSTOM_REBRANDS_STORAGE_KEY)
      );
    } catch {
      return {};
    }
  });

  const [industry, setIndustry] = useState<'ALL' | BrandRebrandIndustry>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrandId, setSelectedBrandId] = useState<string>(
    initialBrandId || 'rebrand-jaguar'
  );

  // Inline Log Rebrand Form
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formYear, setFormYear] = useState('2025');
  const [formEraTitle, setFormEraTitle] = useState('');
  const [formWordmark, setFormWordmark] = useState('');
  const [formScope, setFormScope] = useState<BrandRebrandScope>('Logo & Wordmark Refresh');
  const [formAgency, setFormAgency] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formRationale, setFormRationale] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (initialBrandId) {
      setSelectedBrandId(initialBrandId);
      setIndustry('ALL');
      setSearchQuery('');
    }
  }, [initialBrandId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        CUSTOM_REBRANDS_STORAGE_KEY,
        JSON.stringify(customStore)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [customStore]);

  const allProfiles = useMemo(
    () => mergeBrandRebrandProfiles(customStore),
    [customStore]
  );

  const visibleProfiles = useMemo(
    () => filterBrandRebrandProfiles(allProfiles, industry, searchQuery),
    [allProfiles, industry, searchQuery]
  );

  const activeBrand = useMemo(
    () =>
      visibleProfiles.find((b) => b.id === selectedBrandId) ??
      allProfiles.find((b) => b.id === selectedBrandId) ??
      visibleProfiles[0] ??
      allProfiles[0],
    [allProfiles, selectedBrandId, visibleProfiles]
  );

  const totalMilestonesCount = useMemo(
    () => allProfiles.reduce((acc, p) => acc + p.milestones.length, 0),
    [allProfiles]
  );

  const handleLogRebrandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBrand) return;

    const cleanTitle = formEraTitle.trim();
    const cleanWordmark = formWordmark.trim();
    const parsedYear = Number(formYear.trim());

    if (!cleanTitle) {
      setFormError('Enter a rebrand era title.');
      return;
    }
    if (!cleanWordmark) {
      setFormError('Enter a wordmark or emblem text sample.');
      return;
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2035) {
      setFormError('Enter a valid 4-digit year between 1900 and 2035.');
      return;
    }

    const lastMilestone = activeBrand.milestones[activeBrand.milestones.length - 1];
    const newMilestone: BrandRebrandMilestone = {
      id: `custom-rebrand-${activeBrand.id}-${Date.now()}`,
      year: parsedYear,
      displayDate: String(parsedYear),
      eraTitle: cleanTitle,
      scope: formScope,
      wordmarkSample: cleanWordmark,
      wordmarkStyle: 'geometric-sans',
      paletteBefore: lastMilestone?.paletteAfter ?? ['#0F172A', '#94A3B8'],
      paletteAfter: ['#3730A3', '#0F172A'],
      agencyOrLead: formAgency.trim() || 'Internal Brand Studio',
      summary:
        formSummary.trim() ||
        `Updated ${activeBrand.brandName} visual identity to "${cleanWordmark}" under a ${formScope.toLowerCase()} initiative.`,
      strategicRationale:
        formRationale.trim() ||
        'Modernize brand architecture across digital surfaces, packaging, and global flagship channels.',
      marketReception: 'Analyst-logged brand milestone tracked in Consortia.',
      isCustom: true,
    };

    setCustomStore((prev) => ({
      ...prev,
      [activeBrand.id]: [...(prev[activeBrand.id] ?? []), newMilestone],
    }));

    setFormEraTitle('');
    setFormWordmark('');
    setFormAgency('');
    setFormSummary('');
    setFormRationale('');
    setFormError(null);
    setIsAddOpen(false);
  };

  const handleDeleteCustomMilestone = (brandId: string, milestoneId: string) => {
    setCustomStore((prev) => ({
      ...prev,
      [brandId]: (prev[brandId] ?? []).filter((m) => m.id !== milestoneId),
    }));
  };

  return (
    <div data-testid="brand-rebrand-timeline" className="space-y-5">
      {/* KPI Summary Strip */}
      <section
        aria-label="Brand rebrand index summary"
        className="m3-glass-card overflow-hidden"
      >
        <dl className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-slate-200/70 sm:divide-x">
          <div className="px-4 py-3.5">
            <dt className="text-xs text-slate-500">Tracked Brands</dt>
            <dd
              data-testid="rebrand-kpi-brands"
              className="mt-1 font-mono text-2xl font-semibold text-slate-950 tabular-nums"
            >
              {allProfiles.length}
            </dd>
            <div className="mt-0.5 text-xs text-slate-500">Jaguar, Kia, Pepsi &amp; global peers</div>
          </div>
          <div className="px-4 py-3.5">
            <dt className="text-xs text-slate-500">Identity Eras</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-indigo-700 tabular-nums">
              {totalMilestonesCount}
            </dd>
            <div className="mt-0.5 text-xs text-slate-500">Chronological redesigns</div>
          </div>
          <div className="px-4 py-3.5">
            <dt className="text-xs text-slate-500">Selected Brand</dt>
            <dd className="mt-1 font-display text-lg font-bold text-slate-950 truncate">
              {activeBrand.brandName}
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
              Latest: {activeBrand.latestRebrandYear}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <dt className="text-xs text-slate-500">Official Handles</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {activeBrand.socialHandles.length}
            </dd>
            <div className="mt-0.5 text-xs text-slate-500 truncate">
              {activeBrand.socialHandles[0]?.handle ?? '-'}
            </div>
          </div>
        </dl>
      </section>

      {/* Filter & Search Bar */}
      <div className="m3-glass-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter rebrands by industry"
          className="flex flex-wrap items-center gap-1"
        >
          {BRAND_REBRAND_INDUSTRIES.map((ind) => {
            const isActive = industry === ind;
            return (
              <button
                key={ind}
                type="button"
                data-testid={`rebrand-industry-${ind.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                aria-pressed={isActive}
                onClick={() => setIndustry(ind)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-indigo-700 text-white border-indigo-700'
                    : 'bg-white/80 text-slate-700 border-slate-200/80 hover:text-slate-950 hover:bg-white'
                }`}
              >
                {ind === 'ALL' ? 'All Sectors' : ind}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-56">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="rebrand-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Jaguar, Kia, @pepsi..."
            aria-label="Search brand rebrands and social handles"
            className="m3-glass-input w-full pl-8 pr-3 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Main Split: Brand Selector List + Rebrand Evolution Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5 items-start">
        {/* Left: Brand Roster */}
        <aside
          data-testid="rebrand-brand-list"
          aria-label="Brand rebrand directory"
          className="m3-glass-card p-2.5 space-y-1"
        >
          {visibleProfiles.length === 0 ? (
            <div className="p-4 text-center space-y-2">
              <p className="text-xs text-slate-600">No brands match your filter.</p>
              <button
                type="button"
                onClick={() => {
                  setIndustry('ALL');
                  setSearchQuery('');
                }}
                className="m3-expressive-btn-tonal inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          ) : (
            visibleProfiles.map((brand) => {
              const isSelected = activeBrand?.id === brand.id;
              const latest = brand.milestones[brand.milestones.length - 1];
              return (
                <button
                  key={brand.id}
                  type="button"
                  data-testid={`rebrand-brand-btn-${brand.id}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedBrandId(brand.id);
                    setIsAddOpen(false);
                    setFormError(null);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-all cursor-pointer flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'bg-indigo-700 text-white shadow-xs'
                      : 'hover:bg-white/85 text-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold truncate">{brand.brandName}</span>
                      <span
                        className={`font-mono text-[10px] tabular-nums shrink-0 ${
                          isSelected ? 'text-indigo-200' : 'text-slate-400'
                        }`}
                      >
                        {brand.latestRebrandYear}
                      </span>
                    </div>
                    <div
                      className={`text-[10.5px] truncate mt-0.5 ${
                        isSelected ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {brand.parentGroup} · {brand.socialHandles[0]?.handle ?? brand.industry}
                    </div>
                  </div>
                  {latest && (
                    <span
                      aria-hidden="true"
                      className="w-3.5 h-3.5 rounded-full border border-white/80 shrink-0 mt-0.5"
                      style={{
                        background: `linear-gradient(135deg, ${latest.paletteAfter[0]} 50%, ${latest.paletteAfter[1]} 50%)`,
                      }}
                    />
                  )}
                </button>
              );
            })
          )}
        </aside>

        {/* Right: Active Brand Rebrand Timeline & Visual Wordmark Evolution */}
        {activeBrand && (
          <div data-testid="rebrand-detail-panel" className="space-y-4 min-w-0">
            {/* Hero Header */}
            <section className="m3-glass-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-semibold text-indigo-700">{activeBrand.industry}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeBrand.parentGroup}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeBrand.headquarters}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Est. {activeBrand.foundedYear}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
                    {activeBrand.brandName} Brand Evolution
                  </h2>
                  <p className="text-xs font-semibold text-indigo-800">
                    Current Positioning: &ldquo;{activeBrand.taglineCurrent}&rdquo;
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed pt-0.5">
                    {activeBrand.overview}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Tooltip
                    content="Log a new rebrand milestone"
                    detail={`Record a custom identity refresh for ${activeBrand.brandName}`}
                    placement="bottom"
                  >
                    <button
                      type="button"
                      data-testid="open-log-rebrand-btn"
                      onClick={() => {
                        setFormError(null);
                        setIsAddOpen((prev) => !prev);
                      }}
                      className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Log Rebrand</span>
                    </button>
                  </Tooltip>

                  {activeBrand.linkedCorporationId && onJumpToCorporation && (
                    <button
                      type="button"
                      data-testid="rebrand-inspect-corp-btn"
                      onClick={() => onJumpToCorporation(activeBrand.linkedCorporationId!)}
                      className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <span>Inspect on Map</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Verified Social Media Handles */}
              <SocialHandlesBar
                handles={activeBrand.socialHandles}
                label={`${activeBrand.brandName} Verified Social Channels`}
                testId={`rebrand-social-handles-${activeBrand.id}`}
              />

              {/* Visual Identity Wordmark Evolution Strip */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Palette className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                  <span>Wordmark &amp; Palette Progression</span>
                </div>

                <div
                  data-testid="rebrand-evolution-strip"
                  className="flex flex-wrap items-center gap-2"
                >
                  {activeBrand.milestones.map((m, idx) => (
                    <div key={m.id} className="inline-flex items-center gap-2 max-w-full">
                      <div className="rounded-xl bg-white/95 border border-slate-200/90 px-3 py-2 flex items-center gap-2.5 shadow-2xs">
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 rounded-lg border border-slate-200 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${m.paletteAfter[0]} 52%, ${m.paletteAfter[1]} 52%)`,
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                            {m.displayDate}
                          </div>
                          <div
                            className={`text-sm text-slate-950 leading-tight ${getWordmarkPreviewClass(
                              m.wordmarkStyle
                            )}`}
                          >
                            {m.wordmarkSample}
                          </div>
                        </div>
                      </div>
                      {idx < activeBrand.milestones.length - 1 && (
                        <ArrowRight
                          className="w-3.5 h-3.5 text-slate-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Optional Inline Log Rebrand Form */}
            {isAddOpen && (
              <form
                data-testid="log-rebrand-form"
                onSubmit={handleLogRebrandSubmit}
                className="m3-glass-card p-4 space-y-3 border border-indigo-200/80"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                    <span>Log Custom Rebrand Milestone for {activeBrand.brandName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    aria-label="Close log rebrand form"
                    className="p-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-white/70 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {formError && (
                  <p
                    role="alert"
                    data-testid="log-rebrand-error"
                    className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5"
                  >
                    {formError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Year *
                    </label>
                    <input
                      type="text"
                      data-testid="log-rebrand-year"
                      value={formYear}
                      onChange={(e) => setFormYear(e.target.value)}
                      placeholder="2026"
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Wordmark / Symbol *
                    </label>
                    <input
                      type="text"
                      data-testid="log-rebrand-wordmark"
                      value={formWordmark}
                      onChange={(e) => setFormWordmark(e.target.value)}
                      placeholder="e.g. jaGUar EV"
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Rebrand Scope
                    </label>
                    <select
                      value={formScope}
                      onChange={(e) => setFormScope(e.target.value as BrandRebrandScope)}
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl bg-white/90"
                    >
                      {SCOPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Rebrand Era Title *
                    </label>
                    <input
                      type="text"
                      data-testid="log-rebrand-title"
                      value={formEraTitle}
                      onChange={(e) => setFormEraTitle(e.target.value)}
                      placeholder="e.g. Global Electric Identity Launch"
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Agency / Creative Lead
                    </label>
                    <input
                      type="text"
                      value={formAgency}
                      onChange={(e) => setFormAgency(e.target.value)}
                      placeholder="e.g. Pentagram / Internal Studio"
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Summary
                    </label>
                    <input
                      type="text"
                      value={formSummary}
                      onChange={(e) => setFormSummary(e.target.value)}
                      placeholder="What changed visually?"
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Strategic Rationale
                    </label>
                    <input
                      type="text"
                      value={formRationale}
                      onChange={(e) => setFormRationale(e.target.value)}
                      placeholder="Why did leadership rebrand?"
                      className="m3-glass-input w-full px-3 py-1.5 text-xs rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddOpen(false)}
                    className="m3-expressive-btn-tonal px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-testid="submit-log-rebrand-btn"
                    className="m3-expressive-btn-primary px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Save Rebrand Era
                  </button>
                </div>
              </form>
            )}

            {/* Chronological Brand Rebrand Milestones */}
            <ol
              data-testid="rebrand-milestones-list"
              aria-label={`${activeBrand.brandName} rebrand milestones`}
              className="relative space-y-4"
            >
              {[...activeBrand.milestones]
                .sort((a, b) => b.year - a.year)
                .map((m, idx, arr) => {
                  const isLast = idx === arr.length - 1;
                  return (
                    <li
                      key={m.id}
                      data-testid={`rebrand-milestone-${m.id}`}
                      className="relative grid grid-cols-[18px_1fr] sm:grid-cols-[88px_24px_1fr] gap-x-3 items-start"
                    >
                      <div className="hidden sm:block pt-4 text-right">
                        <div className="font-mono text-sm font-bold text-slate-950 tabular-nums">
                          {m.year}
                        </div>
                        <div className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                          {m.displayDate}
                        </div>
                      </div>

                      <div className="relative flex flex-col items-center self-stretch">
                        {idx > 0 && (
                          <span
                            aria-hidden="true"
                            className="absolute top-0 h-5 w-px bg-indigo-200"
                          />
                        )}
                        <span
                          aria-hidden="true"
                          className="relative z-10 mt-4 w-3 h-3 rounded-full border-2 border-white shadow-xs"
                          style={{ backgroundColor: m.paletteAfter[0] }}
                        />
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="flex-1 w-px bg-indigo-200/80 mt-1"
                          />
                        )}
                      </div>

                      <article className="m3-glass-card p-4 space-y-2.5 min-w-0">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="sm:hidden font-mono font-semibold text-slate-800 tabular-nums">
                                {m.displayDate}
                              </span>
                              <span className="font-semibold text-indigo-700">{m.scope}</span>
                              <span aria-hidden="true">·</span>
                              <span>Lead: {m.agencyOrLead}</span>
                            </div>
                            <h3 className="mt-0.5 font-display text-base font-bold text-slate-950 leading-snug">
                              {m.eraTitle}
                            </h3>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {/* Before -> After Color Palette Transition */}
                            <div
                              title="Identity color palette shift (before → after)"
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200/80 px-2 py-1"
                            >
                              <span className="inline-flex -space-x-1">
                                <span
                                  className="w-3 h-3 rounded-full border border-white"
                                  style={{ backgroundColor: m.paletteBefore[0] }}
                                />
                                <span
                                  className="w-3 h-3 rounded-full border border-white"
                                  style={{ backgroundColor: m.paletteBefore[1] }}
                                />
                              </span>
                              <ArrowRight className="w-2.5 h-2.5 text-slate-400" aria-hidden="true" />
                              <span className="inline-flex -space-x-1">
                                <span
                                  className="w-3 h-3 rounded-full border border-white"
                                  style={{ backgroundColor: m.paletteAfter[0] }}
                                />
                                <span
                                  className="w-3 h-3 rounded-full border border-white"
                                  style={{ backgroundColor: m.paletteAfter[1] }}
                                />
                              </span>
                            </div>

                            {m.isCustom && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomMilestone(activeBrand.id, m.id)}
                                aria-label={`Delete custom rebrand ${m.eraTitle}`}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                          {m.summary}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70 text-xs">
                          <div>
                            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                              Strategic Rationale
                            </div>
                            <p className="mt-0.5 text-slate-600 leading-relaxed">
                              {m.strategicRationale}
                            </p>
                          </div>
                          <div>
                            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                              Market &amp; Public Reception
                            </div>
                            <p className="mt-0.5 text-slate-600 leading-relaxed">
                              {m.marketReception}
                            </p>
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
