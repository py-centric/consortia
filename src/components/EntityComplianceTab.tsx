import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  MinusCircle,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CONFLICT_ACCOUNTABILITY_RECORDS } from '../data/conflictAccountability';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  buildEntityComplianceChecklist,
  COMPLIANCE_CHECKLIST_STORAGE_KEY,
  computeComplianceChecklistMetrics,
  cycleCertificationStatus,
  parseComplianceChecklistStore,
  type CertificationStatus,
  type ComplianceChecklistItem,
  type ComplianceChecklistStore,
  type CompliancePillar,
} from '../utils/complianceChecklist';
import { getConflictRecordsForEntity } from '../utils/conflictAccountability';
import { Tooltip } from './Tooltip';

export interface ComplianceTabAuditEventInput {
  framework: CompliancePillar;
  actionType:
    | 'CERTIFICATION_STATUS_CHANGE'
    | 'CERTIFICATION_ADDED'
    | 'CERTIFICATION_REMOVED';
  actor: string;
  summary: string;
  previousValue?: string;
  newValue: string;
}

interface EntityComplianceTabProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  auditEntryCount?: number;
  onOpenAuditDrawer?: () => void;
  onAuditEvent?: (event: ComplianceTabAuditEventInput) => void;
  onOpenConflictWatch?: () => void;
}

const PILLAR_BADGE: Record<CompliancePillar, string> = {
  ISO: 'bg-blue-50 text-blue-800 border-blue-200/80',
  GDPR: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
  ESG: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
};

const STATUS_META: Record<
  CertificationStatus,
  { label: string; chipClass: string; Icon: typeof CheckCircle2 }
> = {
  certified: {
    label: 'Certified',
    chipClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/90 hover:bg-emerald-100',
    Icon: CheckCircle2,
  },
  'in-progress': {
    label: 'In Progress',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200/90 hover:bg-amber-100',
    Icon: Clock,
  },
  'action-required': {
    label: 'Action Req.',
    chipClass: 'bg-rose-50 text-rose-800 border-rose-200/90 hover:bg-rose-100',
    Icon: AlertTriangle,
  },
  'not-applicable': {
    label: 'N/A',
    chipClass: 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/80',
    Icon: MinusCircle,
  },
};

export function EntityComplianceTab({
  corporation,
  selectedEntity,
  auditEntryCount = 0,
  onOpenAuditDrawer,
  onAuditEvent,
  onOpenConflictWatch,
}: EntityComplianceTabProps) {
  const [store, setStore] = useState<ComplianceChecklistStore>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return parseComplianceChecklistStore(
        window.localStorage.getItem(COMPLIANCE_CHECKLIST_STORAGE_KEY)
      );
    } catch {
      return {};
    }
  });

  const [activePillar, setActivePillar] = useState<'ALL' | CompliancePillar>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPillar, setNewPillar] = useState<CompliancePillar>('ISO');
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newRenewal, setNewRenewal] = useState('Q4 2026');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        COMPLIANCE_CHECKLIST_STORAGE_KEY,
        JSON.stringify(store)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [store]);

  const entityKey = `${corporation.id}::${selectedEntity.id}`;

  const checklist = useMemo(
    () => buildEntityComplianceChecklist(selectedEntity, corporation, store),
    [corporation, selectedEntity, store]
  );

  const metrics = useMemo(
    () => computeComplianceChecklistMetrics(checklist),
    [checklist]
  );

  const visibleItems = useMemo(
    () =>
      activePillar === 'ALL'
        ? checklist
        : checklist.filter((item) => item.pillar === activePillar),
    [activePillar, checklist]
  );

  const linkedConflictRecords = useMemo(
    () =>
      getConflictRecordsForEntity(
        corporation.id,
        selectedEntity.id,
        CONFLICT_ACCOUNTABILITY_RECORDS
      ),
    [corporation.id, selectedEntity.id]
  );

  const handleToggleItemStatus = (item: ComplianceChecklistItem) => {
    const nextStatus = cycleCertificationStatus(item.status);
    setStore((prev) => {
      const existing = prev[entityKey] ?? { statusOverrides: {}, customItems: [] };
      return {
        ...prev,
        [entityKey]: {
          ...existing,
          statusOverrides: {
            ...existing.statusOverrides,
            [item.id]: nextStatus,
          },
        },
      };
    });
    onAuditEvent?.({
      framework: item.pillar,
      actionType: 'CERTIFICATION_STATUS_CHANGE',
      actor: 'Compliance Officer',
      summary: `${item.code} (${item.title}) status updated`,
      previousValue: STATUS_META[item.status].label,
      newValue: STATUS_META[nextStatus].label,
    });
  };

  const handleAddCustomCertification = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newCode.trim();
    const cleanTitle = newTitle.trim();
    if (!cleanCode) {
      setFormError('Enter a standard or certification code (e.g. ISO 42001).');
      return;
    }
    if (!cleanTitle) {
      setFormError('Enter a brief certification title.');
      return;
    }

    const customItem: ComplianceChecklistItem = {
      id: `custom-cert-${Date.now()}`,
      pillar: newPillar,
      code: cleanCode,
      title: cleanTitle,
      description: `Custom ${newPillar} compliance tracking item logged for ${selectedEntity.name}.`,
      status: 'in-progress',
      auditorOrBody: 'Internal Compliance Office',
      renewalQuarter: newRenewal.trim() || 'Q4 2026',
      isCustom: true,
    };

    setStore((prev) => {
      const existing = prev[entityKey] ?? { statusOverrides: {}, customItems: [] };
      return {
        ...prev,
        [entityKey]: {
          ...existing,
          customItems: [customItem, ...existing.customItems],
        },
      };
    });

    onAuditEvent?.({
      framework: newPillar,
      actionType: 'CERTIFICATION_ADDED',
      actor: 'Compliance Officer',
      summary: `Added custom ${newPillar} control ${cleanCode} - ${cleanTitle}`,
      newValue: `In Progress · Renewal ${customItem.renewalQuarter}`,
    });

    setNewCode('');
    setNewTitle('');
    setFormError(null);
    setShowAddForm(false);
  };

  const handleDeleteCustomItem = (item: ComplianceChecklistItem) => {
    setStore((prev) => {
      const existing = prev[entityKey];
      if (!existing) return prev;
      const nextOverrides = { ...existing.statusOverrides };
      delete nextOverrides[item.id];
      return {
        ...prev,
        [entityKey]: {
          statusOverrides: nextOverrides,
          customItems: existing.customItems.filter((ci) => ci.id !== item.id),
        },
      };
    });
    onAuditEvent?.({
      framework: item.pillar,
      actionType: 'CERTIFICATION_REMOVED',
      actor: 'Compliance Officer',
      summary: `Removed custom control ${item.code} (${item.title})`,
      previousValue: STATUS_META[item.status].label,
      newValue: 'Archived / Removed',
    });
  };

  return (
    <div data-testid="inspector-compliance-tab" className="space-y-4">
      {/* Compliance Readiness & Pillar Summary Card */}
      <section className="rounded-2xl bg-white/75 border border-white/90 p-3.5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <h3 className="text-xs font-bold text-slate-900 whitespace-nowrap">
              ISO · GDPR · ESG Audit
            </h3>
          </div>
          <span
            data-testid="compliance-readiness-pct"
            className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full tabular-nums shrink-0"
          >
            {metrics.readinessPct}% Ready
          </span>
        </div>

        {/* Readiness Progress Bar */}
        <div className="space-y-1">
          <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-500 transition-all duration-300"
              style={{ width: `${metrics.readinessPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 tabular-nums">
            <span data-testid="compliance-certified-count">
              {metrics.certifiedCount}/{metrics.totalApplicable} certified
            </span>
            <span>
              {metrics.inProgressCount} in progress · {metrics.actionRequiredCount} action req.
            </span>
          </div>
        </div>

        {/* Pillar Score Cards */}
        <div className="grid grid-cols-3 gap-2">
          {(['ISO', 'GDPR', 'ESG'] as CompliancePillar[]).map((pillar) => {
            const stat = metrics.byPillar[pillar];
            const isSelected = activePillar === pillar;
            return (
              <button
                key={pillar}
                type="button"
                data-testid={`compliance-pillar-filter-${pillar}`}
                aria-pressed={isSelected}
                onClick={() =>
                  setActivePillar((prev) => (prev === pillar ? 'ALL' : pillar))
                }
                className={`rounded-xl px-2.5 py-2 text-left border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                    : 'bg-slate-50/90 text-slate-900 border-slate-200/80 hover:bg-white'
                }`}
              >
                <div
                  className={`text-[10px] font-bold tracking-wide ${
                    isSelected ? 'text-indigo-100' : 'text-slate-500'
                  }`}
                >
                  {pillar}
                </div>
                <div className="font-mono text-sm font-bold tabular-nums mt-0.5">
                  {stat.certified}/{stat.applicable}
                </div>
              </button>
            );
          })}
        </div>

        {onOpenAuditDrawer && (
          <Tooltip
            content="Open SHA-256 Compliance Audit Log"
            detail="Inspect immutable regulatory change history, cryptographic hashes, and record attestations"
            placement="top"
          >
            <button
              type="button"
              data-testid="compliance-open-audit-drawer-btn"
              onClick={onOpenAuditDrawer}
              className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50/85 hover:bg-indigo-100/85 border border-indigo-200/80 text-indigo-950 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                <History className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
                <span>Verifiable Audit Log</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-indigo-700 tabular-nums">
                <span>{auditEntryCount} records</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </span>
            </button>
          </Tooltip>
        )}
      </section>

      {/* Checklist Header + Filter + Add Custom Button */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="compliance-pillar-filter-ALL"
              onClick={() => setActivePillar('ALL')}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border cursor-pointer transition-colors ${
                activePillar === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white/75 text-slate-600 border-slate-200/80 hover:text-slate-950'
              }`}
            >
              All ({checklist.length})
            </button>
            <span className="text-[10px] text-slate-500">Click status to cycle</span>
          </div>

          <button
            type="button"
            data-testid="open-add-cert-btn"
            onClick={() => {
              setFormError(null);
              setShowAddForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200/80 hover:bg-indigo-100 transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            <span>Add Cert</span>
          </button>
        </div>

        {/* Inline Add Custom Certification Form */}
        {showAddForm && (
          <form
            data-testid="add-cert-form"
            onSubmit={handleAddCustomCertification}
            className="rounded-2xl bg-white/85 border border-indigo-200/80 p-3 space-y-2.5 shadow-xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="cert-pillar-select"
                  className="block text-[10px] font-semibold text-slate-700 mb-0.5"
                >
                  Framework
                </label>
                <select
                  id="cert-pillar-select"
                  data-testid="add-cert-pillar-select"
                  value={newPillar}
                  onChange={(e) => setNewPillar(e.target.value as CompliancePillar)}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900"
                >
                  <option value="ISO">ISO Standard</option>
                  <option value="GDPR">GDPR / Privacy</option>
                  <option value="ESG">ESG / Sustainability</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="cert-renewal-input"
                  className="block text-[10px] font-semibold text-slate-700 mb-0.5"
                >
                  Renewal Target
                </label>
                <input
                  id="cert-renewal-input"
                  type="text"
                  value={newRenewal}
                  onChange={(e) => setNewRenewal(e.target.value)}
                  placeholder="Q4 2026"
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 font-mono"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="cert-code-input"
                className="block text-[10px] font-semibold text-slate-700 mb-0.5"
              >
                Standard Code *
              </label>
              <input
                id="cert-code-input"
                data-testid="add-cert-code-input"
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="e.g. ISO/IEC 42001 (AI Management)"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="cert-title-input"
                className="block text-[10px] font-semibold text-slate-700 mb-0.5"
              >
                Checklist Title *
              </label>
              <input
                id="cert-title-input"
                data-testid="add-cert-title-input"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. AI Governance & Model Risk Audit"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900"
              />
            </div>

            {formError && (
              <p
                role="alert"
                data-testid="add-cert-form-error"
                className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5"
              >
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="add-cert-submit-btn"
                className="m3-expressive-btn-primary px-3 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Save Item
              </button>
            </div>
          </form>
        )}

        {/* Checklist Items */}
        <ul data-testid="compliance-checklist-list" className="space-y-2">
          {visibleItems.map((item) => {
            const statusMeta = STATUS_META[item.status];
            const StatusIcon = statusMeta.Icon;
            return (
              <li
                key={item.id}
                data-testid={`compliance-item-${item.id}`}
                className="rounded-xl bg-white/80 border border-white/95 p-2.5 shadow-2xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded border ${PILLAR_BADGE[item.pillar]}`}
                      >
                        {item.pillar}
                      </span>
                      <span className="font-mono text-[10.5px] font-semibold text-slate-800">
                        {item.code}
                      </span>
                    </div>
                    <h4 className="text-xs font-semibold text-slate-950 leading-snug mt-0.5">
                      {item.title}
                    </h4>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`compliance-toggle-${item.id}`}
                      onClick={() => handleToggleItemStatus(item)}
                      title="Click to cycle certification status"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${statusMeta.chipClass}`}
                    >
                      <StatusIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{statusMeta.label}</span>
                    </button>
                    {item.isCustom && (
                      <button
                        type="button"
                        aria-label={`Delete custom certification ${item.code}`}
                        onClick={() => handleDeleteCustomItem(item)}
                        className="p-1 text-slate-400 hover:text-rose-700 rounded-full cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {item.description}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[10px] text-slate-500">
                  <span className="truncate">{item.auditorOrBody}</span>
                  <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                    Renewal: {item.renewalQuarter}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Active Conflict & International Humanitarian Law (IHL) Accountability Section */}
      <section
        data-testid="inspector-conflict-watch-section"
        className="rounded-2xl bg-rose-50/55 border border-rose-200/75 p-3.5 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Scale className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
            <h3 className="text-xs font-bold text-slate-950 leading-snug">
              Active Conflict &amp; IHL Accountability Links
            </h3>
          </div>
          <span className="font-mono text-[10px] font-semibold text-rose-800 bg-white/80 border border-rose-200/80 px-2 py-0.5 rounded-full shrink-0">
            UNGP / IHL
          </span>
        </div>

        {linkedConflictRecords.length > 0 ? (
          <div className="space-y-2">
            {linkedConflictRecords.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl bg-white/85 border border-rose-200/70 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-semibold text-rose-800">
                    {rec.oversightStatus}
                  </span>
                  <span className="font-mono text-slate-500">{rec.conflictTheater}</span>
                </div>
                <div className="text-xs font-bold text-slate-950 leading-snug">
                  {rec.contractOrActivity}
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-3">
                  {rec.reportedConcerns}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {rec.references.slice(0, 2).map((ref) => (
                    <a
                      key={ref.url}
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 hover:text-indigo-950 bg-indigo-50/80 border border-indigo-200/70 px-2 py-0.5 rounded-full"
                    >
                      <span>{ref.publisher}</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-700 leading-relaxed">
            No direct active-conflict IHL docket linked to {selectedEntity.name}. Browse the global corporate watch covering cloud compute, military AI, and defense contracts (Microsoft, Palantir, Alphabet, AWS, Airbus).
          </p>
        )}

        {onOpenConflictWatch && (
          <button
            type="button"
            data-testid="inspector-open-conflict-watch-btn"
            onClick={onOpenConflictWatch}
            className="w-full m3-expressive-btn-primary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Conflict &amp; War Crimes Watch</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </section>
    </div>
  );
}
