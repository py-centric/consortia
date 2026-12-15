import {
  AlertTriangle,
  ArrowDown,
  Building2,
  Check,
  Download,
  FileText,
  Printer,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Corporation, CorporateEntity } from '../types/corporate';
import type { AggregatedCorporationRisk } from '../utils/aggregatedRisk';
import {
  buildEntityReportData,
  buildEntityReportFilename,
} from '../utils/entityReport';
import {
  buildDossierReferenceCode,
  CIRCULATION_PRESETS,
  downloadEntityReportPdf,
  exportEntityReportViaPrintCss,
  type CirculationPresetKey,
} from '../utils/entityReportPdf';
import { screenCorporationSanctions } from '../utils/sanctionsScreening';

interface EntityReportModalProps {
  isOpen: boolean;
  corporation: Corporation;
  entity: CorporateEntity;
  aggregatedRisk?: AggregatedCorporationRisk;
  onClose: () => void;
}

const PRESET_ORDER: CirculationPresetKey[] = [
  'executive-briefing',
  'board-circulation',
  'regulatory-due-diligence',
];

export function EntityReportModal({
  isOpen,
  corporation,
  entity,
  aggregatedRisk,
  onClose,
}: EntityReportModalProps) {
  const [circulationPreset, setCirculationPreset] =
    useState<CirculationPresetKey>('executive-briefing');
  const [printExportFeedback, setPrintExportFeedback] = useState(false);
  const [downloadedFeedback, setDownloadedFeedback] = useState(false);
  const reportArticleRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setPrintExportFeedback(false);
    setDownloadedFeedback(false);
  }, [isOpen, entity.id, corporation.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const sanctionsSummary = useMemo(
    () => (isOpen ? screenCorporationSanctions(corporation) : null),
    [isOpen, corporation]
  );

  if (!isOpen) return null;

  const report = buildEntityReportData(corporation, entity, aggregatedRisk);
  const filename = buildEntityReportFilename(corporation, entity);
  const refCode = buildDossierReferenceCode(report);
  const preset = CIRCULATION_PRESETS[circulationPreset];
  const entitySanctions = sanctionsSummary?.resultsByEntityId[entity.id];

  const handleExportStyledPrintPdf = async () => {
    if (reportArticleRef.current) {
      await exportEntityReportViaPrintCss(reportArticleRef.current, filename);
    } else {
      window.print();
    }
    setPrintExportFeedback(true);
    window.setTimeout(() => setPrintExportFeedback(false), 3200);
  };

  const handleDownloadPdf = () => {
    downloadEntityReportPdf(report, filename, circulationPreset);
    setDownloadedFeedback(true);
    window.setTimeout(() => setDownloadedFeedback(false), 3200);
  };

  const riskScoreColor = report.riskProfile.isHighRisk
    ? 'text-red-700'
    : report.riskProfile.entityRiskTier === 'risk-moderate'
      ? 'text-amber-700'
      : 'text-emerald-700';

  const aggScoreColor =
    report.riskProfile.corporationAggregatedRisk.band === 'elevated'
      ? 'text-red-700'
      : report.riskProfile.corporationAggregatedRisk.band === 'moderate'
        ? 'text-amber-700'
        : 'text-emerald-700';

  const effStakeDisplay =
    report.hierarchy.ownershipPath.effectiveOwnershipPct !== null
      ? `${report.hierarchy.ownershipPath.effectiveOwnershipPct}%`
      : report.entity.ownershipPct !== undefined
        ? `${report.entity.ownershipPct}%`
        : 'Non-Equity';

  return (
    <div
      data-testid="entity-report-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entity-report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-md print:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Shell */}
      <div className="report-modal-shell relative z-10 w-full max-w-4xl max-h-[92vh] flex flex-col m3-glass-modal rounded-[28px] overflow-hidden">
        {/* Top Action & Circulation Toolbar (Hidden when printing) */}
        <div className="px-5 py-3.5 bg-white/70 backdrop-blur-md border-b border-slate-200/70 flex flex-col gap-3 shrink-0 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-indigo-50/90 border border-indigo-200/70 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4 text-indigo-700" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id="entity-report-modal-title"
                  className="font-display text-sm font-bold tracking-tight text-slate-950 truncate"
                >
                  Entity Dossier Report - {report.entity.name}
                </h2>
                <p className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                  {filename} · {refCode}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="print-report-btn"
                onClick={handleExportStyledPrintPdf}
                className="m3-expressive-btn-tonal inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap shrink-0 cursor-pointer"
              >
                {printExportFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-indigo-800" aria-hidden="true" />
                    <span>Print-CSS PDF Ready</span>
                  </>
                ) : (
                  <>
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export Print-Ready PDF</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="download-pdf-btn"
                onClick={handleDownloadPdf}
                className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-full whitespace-nowrap shrink-0 cursor-pointer"
              >
                {downloadedFeedback ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    <span>PDF Downloaded</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download PDF</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close report preview"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-500 hover:text-slate-950 hover:bg-white/80 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Circulation Format Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <span className="font-medium text-slate-700">Circulation Format:</span>
              <div
                role="group"
                aria-label="PDF circulation classification"
                className="m3-glass-pill-group p-0.5 inline-flex items-center gap-0.5"
              >
                {PRESET_ORDER.map((key) => {
                  const cfg = CIRCULATION_PRESETS[key];
                  const isActive = circulationPreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`report-preset-${key}`}
                      aria-pressed={isActive}
                      onClick={() => setCirculationPreset(key)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'm3-glass-pill-active'
                          : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              A4 Portrait · Print-CSS &amp; Direct PDF synced
            </span>
          </div>
        </div>

        {/* Scrollable A4 Paper Sheet Preview */}
        <div className="report-modal-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <article
            ref={reportArticleRef}
            id="printable-entity-report"
            data-testid="printable-entity-report"
            className="mx-auto max-w-3xl bg-white border border-slate-200 rounded-md shadow-xs overflow-hidden text-slate-900"
          >
            {/* Dark Architectural Report Header */}
            <header
              className="px-6 py-6 bg-slate-950 text-white border-b-4"
              style={{ borderBottomColor: preset.accentHex }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tracking-wider text-indigo-300">
                <span data-testid="report-circulation-stamp">{preset.stampText}</span>
                <span className="text-slate-400 tabular-nums">
                  Ref {refCode} · Generated {report.generatedDateLabel}
                </span>
              </div>

              <div className="mt-2 text-[11px] font-mono text-slate-400">
                CONSORTIA ENTITY DOSSIER · {report.corporation.name} ({report.corporation.ticker})
              </div>

              <div className="mt-2.5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                    {report.entity.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-300">
                    {report.entity.typeLabel} · {report.entity.roleOrSector} · {report.entity.jurisdiction}
                  </p>
                </div>
                {report.riskProfile.isHighRisk && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-300 whitespace-nowrap shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                    <span>High Jurisdiction Risk</span>
                  </span>
                )}
              </div>
            </header>

            <div className="p-6 space-y-6">
              {/* Executive Overview & KPI Strip */}
              <section className="space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  {report.entity.summary}
                </p>

                <dl className="print-avoid-break grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <dt className="text-[11px] text-slate-500">Effective Stake</dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-slate-950 tabular-nums">
                      {effStakeDisplay}
                    </dd>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <dt className="text-[11px] text-slate-500">Unit Risk Score</dt>
                    <dd className={`mt-1 font-mono text-base font-semibold tabular-nums ${riskScoreColor}`}>
                      {report.riskProfile.entityRiskScore}
                      <span className="text-xs font-normal text-slate-400"> / 100</span>
                    </dd>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <dt className="text-[11px] text-slate-500">Corp. Agg. Risk</dt>
                    <dd className={`mt-1 font-mono text-base font-semibold tabular-nums ${aggScoreColor}`}>
                      {report.riskProfile.corporationAggregatedRisk.aggregatedScore.toFixed(1)}
                      <span className="text-xs font-normal text-slate-400"> / 100</span>
                    </dd>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                    <dt className="text-[11px] text-slate-500">
                      {report.entity.revenue ? 'Annual Revenue' : 'Mapped Links'}
                    </dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-slate-950 tabular-nums">
                      {report.entity.revenue ?? `${report.hierarchy.totalConnections} links`}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Section 1: Ownership Hierarchy & Structural Chain */}
              <section
                data-testid="report-section-hierarchy"
                className="pt-5 border-t border-slate-200 space-y-3"
              >
                <div className="print-keep-with-next flex items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900 inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>1. Ownership Hierarchy &amp; Structural Position</span>
                  </h3>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {report.hierarchy.ownershipPath.isRoot
                      ? 'Global Parent (0 hops)'
                      : `${report.hierarchy.ownershipPath.hops} ${report.hierarchy.ownershipPath.hops === 1 ? 'hop' : 'hops'} from parent`}
                  </span>
                </div>

                {report.hierarchy.ownershipPath.hasPath && (
                  <ol className="space-y-1">
                    {report.hierarchy.ownershipPath.steps.map((step, idx) => {
                      const isTarget = idx === report.hierarchy.ownershipPath.steps.length - 1;
                      return (
                        <li key={step.entity.id} className="print-avoid-break">
                          {step.incomingEdge && (
                            <div className="flex items-center gap-2 pl-4 py-1 text-[11px] font-mono text-slate-600">
                              <ArrowDown className="w-3 h-3 text-blue-600" aria-hidden="true" />
                              <span>{step.incomingEdge.label}</span>
                            </div>
                          )}
                          <div
                            className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 text-xs ${
                              isTarget
                                ? 'bg-blue-50/50 border-blue-600 font-semibold text-blue-950'
                                : 'bg-slate-50/70 border-slate-200 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[10px] text-slate-400 mr-2 tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span>{step.entity.name}</span>
                              <span className="ml-2 text-[11px] font-normal text-slate-500">
                                {step.entity.jurisdiction}
                              </span>
                            </div>
                            {step.cumulativeOwnershipPct !== undefined && (
                              <span className="font-mono text-[11px] font-semibold tabular-nums shrink-0">
                                {step.cumulativeOwnershipPct}% eff.
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {report.hierarchy.childUnits.length > 0 && (
                  <div className="pt-2">
                    <div className="print-keep-with-next text-xs font-semibold text-slate-600 mb-2">
                      Direct Subsidiaries &amp; Downstream Joint Ventures ({report.hierarchy.childUnits.length})
                    </div>
                    <div className="overflow-x-auto border border-slate-200 rounded-md">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-2 px-3">Unit</th>
                            <th className="py-2 px-3">Jurisdiction</th>
                            <th className="py-2 px-3 text-right">Relationship</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {report.hierarchy.childUnits.map((child) => (
                            <tr key={child.entityId} className="print-avoid-break">
                              <td className="py-2 px-3 font-medium text-slate-900">
                                {child.name}
                                <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                                  ({child.typeLabel})
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-600">{child.jurisdiction}</td>
                              <td className="py-2 px-3 text-right font-mono text-slate-800 tabular-nums">
                                {child.relationshipLabel}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>

              {/* Section 2: Key Executives & Governance */}
              <section
                data-testid="report-section-executives"
                className="pt-5 border-t border-slate-200 space-y-3"
              >
                <h3 className="print-keep-with-next font-display text-xs font-bold uppercase tracking-wider text-slate-900 inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>2. Key Executives &amp; Board Governance</span>
                </h3>

                {report.leadership.directLeaders.length === 0 &&
                report.leadership.parentLeaders.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No executive officers or board directors mapped for this structure.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {report.leadership.directLeaders.length > 0 && (
                      <div>
                        <div className="print-keep-with-next text-xs font-semibold text-slate-600 mb-1.5">
                          Direct Entity Leadership ({report.leadership.directLeaders.length})
                        </div>
                        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md text-xs">
                          {report.leadership.directLeaders.map((leader) => (
                            <li
                              key={leader.entityId}
                              className="print-avoid-break px-3 py-2 flex flex-wrap items-baseline justify-between gap-2"
                            >
                              <div>
                                <span className="font-semibold text-slate-900">{leader.name}</span>
                                <span className="mx-1.5 text-slate-300">·</span>
                                <span className="text-slate-700">{leader.roleOrSector}</span>
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                                {leader.category} · {leader.jurisdiction}
                                {leader.sinceYear ? ` · Since ${leader.sinceYear}` : ''}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {report.leadership.parentLeaders.length > 0 && (
                      <div>
                        <div className="print-keep-with-next text-xs font-semibold text-slate-600 mb-1.5">
                          Parent Holding Executive &amp; Board Oversight ({report.leadership.parentLeaders.length})
                        </div>
                        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-md text-xs">
                          {report.leadership.parentLeaders.map((leader) => (
                            <li
                              key={leader.entityId}
                              className="print-avoid-break px-3 py-2 flex flex-wrap items-baseline justify-between gap-2"
                            >
                              <div>
                                <span className="font-semibold text-slate-900">{leader.name}</span>
                                <span className="mx-1.5 text-slate-300">·</span>
                                <span className="text-slate-700">{leader.roleOrSector}</span>
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                                {leader.category} · {leader.jurisdiction}
                                {leader.sinceYear ? ` · Since ${leader.sinceYear}` : ''}
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Section 3: Jurisdiction, Sanctions & Concentration Risk Profile */}
              <section
                data-testid="report-section-risk"
                className="pt-5 border-t border-slate-200 space-y-3"
              >
                <div className="print-keep-with-next flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900 inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>3. Jurisdiction &amp; Concentration Risk Profile</span>
                  </h3>
                  {entitySanctions && (
                    <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                      Sanctions Screening:{' '}
                      <span
                        className={
                          entitySanctions.hasPotentialMatch
                            ? 'text-amber-700 font-semibold'
                            : 'text-emerald-700 font-semibold'
                        }
                      >
                        {entitySanctions.hasPotentialMatch ? 'Review Flagged' : 'Clear'}
                      </span>{' '}
                      ({entitySanctions.screenedLists.join(' / ')})
                    </span>
                  )}
                </div>

                <div className="print-avoid-break grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div
                    className={`p-3.5 rounded-md border ${
                      report.riskProfile.isHighRisk
                        ? 'bg-red-50/60 border-red-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">Entity Jurisdiction Rating</span>
                      <span className={`font-mono font-semibold tabular-nums ${riskScoreColor}`}>
                        {report.riskProfile.entityRiskScore} / 100 ({report.riskProfile.entityRiskLabel})
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 leading-relaxed">
                      {report.riskProfile.entityRiskRationale}
                    </p>
                    {report.riskProfile.unitContribution && (
                      <div className="mt-2 pt-2 border-t border-slate-200/80 font-mono text-[11px] text-slate-700 tabular-nums">
                        Corporation Risk Impact: +{report.riskProfile.unitContribution.weightedContribution.toFixed(1)} pts ({report.riskProfile.unitContribution.weightPct.toFixed(1)}% weight)
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-md border bg-slate-50 border-slate-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700">Ownership Concentration</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {report.riskProfile.concentrationDetail}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 leading-relaxed">
                      {report.riskProfile.concentrationRationale}
                    </p>
                    <div className="mt-2 pt-2 border-t border-slate-200/80 font-mono text-[11px] text-slate-700 tabular-nums">
                      Group Aggregated Risk: {report.riskProfile.corporationAggregatedRisk.aggregatedScore.toFixed(1)} / 100 ({report.riskProfile.corporationAggregatedRisk.bandLabel})
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 4: Products & Operating Offerings (when mapped) */}
              {report.productDivisions.length > 0 && (
                <section className="pt-5 border-t border-slate-200 space-y-2.5">
                  <h3 className="print-keep-with-next font-display text-xs font-bold uppercase tracking-wider text-slate-900">
                    4. Products, Platforms &amp; Offerings
                  </h3>
                  <div className="space-y-2.5">
                    {report.productDivisions.map((div) => (
                      <div
                        key={div.id}
                        className="print-avoid-break p-3 rounded-md border border-slate-200 bg-slate-50/50 text-xs"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-slate-900">{div.divisionName}</span>
                          {div.segmentRevenue && (
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                              {div.segmentRevenue}
                            </span>
                          )}
                        </div>
                        <ul className="mt-1.5 space-y-1 text-slate-600">
                          {div.offerings.map((item) => (
                            <li key={item.id} className="flex items-baseline justify-between gap-3">
                              <span>
                                <strong className="font-medium text-slate-800">{item.name}:</strong>{' '}
                                {item.summary}
                              </span>
                              <span className="font-mono text-[10px] text-sky-800 shrink-0 tabular-nums">
                                {item.scaleMetric}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Circulation Footer */}
              <footer className="print-avoid-break pt-4 border-t border-slate-200 space-y-1 text-[11px] text-slate-500">
                <p className="text-[11px] text-slate-500">{preset.distributionNotice}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                  <span>
                    Consortia Corporate Intelligence · {report.corporation.name} · {refCode}
                  </span>
                  <span>
                    {report.corporation.exchange} · {report.corporation.headquarters}
                  </span>
                </div>
              </footer>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
