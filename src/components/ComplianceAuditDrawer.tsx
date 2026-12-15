import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileCheck2,
  Fingerprint,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  formatAuditTimestamp,
  formatShortHash,
  verifyComplianceAuditChain,
  type AuditFramework,
  type ComplianceAuditEntry,
} from '../utils/complianceAuditLog';

interface ComplianceAuditDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  entries: ComplianceAuditEntry[];
  onRecordAttestation: (input: {
    framework: AuditFramework;
    actor: string;
    summary: string;
    newValue: string;
  }) => void;
}

const FRAMEWORK_FILTERS: Array<'ALL' | AuditFramework> = [
  'ALL',
  'ISO',
  'GDPR',
  'ESG',
  'Sanctions',
  'Governance',
];

const FRAMEWORK_TONE: Record<AuditFramework, string> = {
  ISO: 'text-blue-800 bg-blue-50 border-blue-200/80',
  GDPR: 'text-indigo-800 bg-indigo-50 border-indigo-200/80',
  ESG: 'text-emerald-800 bg-emerald-50 border-emerald-200/80',
  Sanctions: 'text-amber-800 bg-amber-50 border-amber-200/80',
  Governance: 'text-purple-800 bg-purple-50 border-purple-200/80',
};

const ACTION_LABELS: Record<ComplianceAuditEntry['actionType'], string> = {
  CERTIFICATION_STATUS_CHANGE: 'Status Update',
  CERTIFICATION_ADDED: 'Cert Added',
  CERTIFICATION_REMOVED: 'Cert Removed',
  REGULATORY_ATTESTATION: 'Attestation',
  BASELINE_VERIFICATION: 'Baseline Check',
};

export function ComplianceAuditDrawer({
  isOpen,
  onClose,
  corporation,
  selectedEntity,
  entries,
  onRecordAttestation,
}: ComplianceAuditDrawerProps) {
  const [frameworkFilter, setFrameworkFilter] = useState<'ALL' | AuditFramework>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [verificationPulse, setVerificationPulse] = useState<string | null>(null);
  const [showLogForm, setShowLogForm] = useState(false);

  // Manual attestation form state
  const [attFramework, setAttFramework] = useState<AuditFramework>('ISO');
  const [attActor, setAttActor] = useState('Chief Compliance Officer');
  const [attSummary, setAttSummary] = useState('');
  const [attOutcome, setAttOutcome] = useState('Verified & Signed');
  const [attError, setAttError] = useState<string | null>(null);

  const verification = useMemo(
    () => verifyComplianceAuditChain(entries),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...entries]
      .reverse()
      .filter((entry) => {
        if (frameworkFilter !== 'ALL' && entry.framework !== frameworkFilter) {
          return false;
        }
        if (!q) return true;
        return (
          entry.summary.toLowerCase().includes(q) ||
          entry.actor.toLowerCase().includes(q) ||
          entry.framework.toLowerCase().includes(q) ||
          entry.newValue.toLowerCase().includes(q) ||
          entry.entryHash.toLowerCase().includes(q)
        );
      });
  }, [entries, frameworkFilter, searchQuery]);

  if (!isOpen) return null;

  const handleReverify = () => {
    const res = verifyComplianceAuditChain(entries);
    const nowLabel = new Date().toISOString().slice(11, 19) + ' UTC';
    setVerificationPulse(
      res.isValid
        ? `SHA-256 chain re-verified (${res.verifiedCount}/${res.totalEntries} intact) at ${nowLabel}`
        : `Integrity alert: ${res.brokenReason}`
    );
  };

  const handleExportProof = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      corporation: { id: corporation.id, name: corporation.name, ticker: corporation.ticker },
      entity: { id: selectedEntity.id, name: selectedEntity.name, jurisdiction: selectedEntity.jurisdiction },
      integrity: verification,
      ledger: entries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `consortia-audit-proof-${selectedEntity.id}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSubmitAttestation = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSummary = attSummary.trim();
    const cleanOutcome = attOutcome.trim();
    if (!cleanSummary) {
      setAttError('Describe the regulatory change or filing being attested.');
      return;
    }
    if (!cleanOutcome) {
      setAttError('Enter a resulting status or filing reference.');
      return;
    }

    onRecordAttestation({
      framework: attFramework,
      actor: attActor.trim() || 'Compliance Officer',
      summary: cleanSummary,
      newValue: cleanOutcome,
    });

    setAttSummary('');
    setAttOutcome('Verified & Signed');
    setAttError(null);
    setShowLogForm(false);
    setVerificationPulse('New SHA-256 hash-chained attestation appended.');
  };

  return (
    <div
      data-testid="compliance-audit-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={`Verifiable compliance audit log for ${selectedEntity.name}`}
      className="absolute inset-0 z-30 flex flex-col bg-white/95 backdrop-blur-2xl rounded-[inherit] overflow-hidden animate-[fadeIn_160ms_ease-out]"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200/80 bg-white/80 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Fingerprint className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-slate-950 truncate">
              Compliance Audit Log
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 truncate">
            {selectedEntity.name} · Immutable SHA-256 Ledger
          </p>
        </div>

        <button
          type="button"
          data-testid="close-audit-drawer-btn"
          onClick={onClose}
          aria-label="Close compliance audit log drawer"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-500 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Cryptographic Chain Integrity Banner */}
      <div className="px-4 py-3 border-b border-slate-200/75 bg-slate-50/80 space-y-2 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {verification.isValid ? (
              <ShieldCheck
                className="w-4 h-4 text-emerald-700 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ShieldAlert
                className="w-4 h-4 text-rose-700 shrink-0"
                aria-hidden="true"
              />
            )}
            <div
              data-testid="audit-chain-status"
              className={`text-xs font-bold leading-snug ${
                verification.isValid ? 'text-emerald-800' : 'text-rose-800'
              }`}
            >
              {verification.isValid
                ? `Chain Verified · ${verification.verifiedCount} records`
                : `Chain Integrity Error`}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="audit-reverify-btn"
              onClick={handleReverify}
              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded-full bg-white text-slate-700 border border-slate-200 hover:text-indigo-900 hover:border-indigo-300 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Verify</span>
            </button>
            <button
              type="button"
              data-testid="audit-export-json-btn"
              onClick={handleExportProof}
              aria-label="Export JSON audit proof"
              className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded-full bg-white text-slate-700 border border-slate-200 hover:text-indigo-900 hover:border-indigo-300 transition-colors cursor-pointer"
            >
              <Download className="w-3 h-3" aria-hidden="true" />
              <span>Proof</span>
            </button>
          </div>
        </div>

        <div className="font-mono text-[10px] text-slate-600 tabular-nums flex items-center justify-between gap-2">
          <span className="text-slate-500">Head SHA-256</span>
          <span className="font-semibold text-slate-800">{formatShortHash(verification.headHash)}</span>
        </div>

        {verificationPulse && (
          <div
            data-testid="audit-verification-pulse"
            className="text-[10.5px] font-medium text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{verificationPulse}</span>
          </div>
        )}
      </div>

      {/* Controls: Search, Framework Filter & Record Attestation */}
      <div className="px-4 py-2.5 border-b border-slate-200/70 bg-white space-y-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="audit-log-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter logs, actors, or SHA-256..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200/90 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            data-testid="open-record-attestation-btn"
            onClick={() => {
              setAttError(null);
              setShowLogForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Attest</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Filter audit records by compliance framework"
          className="flex items-center gap-1 overflow-x-auto pb-0.5"
        >
          {FRAMEWORK_FILTERS.map((fw) => {
            const active = frameworkFilter === fw;
            return (
              <button
                key={fw}
                type="button"
                data-testid={`audit-filter-${fw}`}
                aria-pressed={active}
                onClick={() => setFrameworkFilter(fw)}
                className={`px-2 py-0.5 text-[10px] font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {fw === 'ALL' ? `All (${entries.length})` : fw}
              </button>
            );
          })}
        </div>

        {/* Inline Signed Attestation Form */}
        {showLogForm && (
          <form
            data-testid="record-attestation-form"
            onSubmit={handleSubmitAttestation}
            className="rounded-xl bg-slate-50 border border-indigo-200/80 p-3 space-y-2"
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="audit-att-framework"
                  className="block text-[10px] font-semibold text-slate-700 mb-0.5"
                >
                  Framework
                </label>
                <select
                  id="audit-att-framework"
                  data-testid="att-framework-select"
                  value={attFramework}
                  onChange={(e) => setAttFramework(e.target.value as AuditFramework)}
                  className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-900"
                >
                  <option value="ISO">ISO</option>
                  <option value="GDPR">GDPR</option>
                  <option value="ESG">ESG</option>
                  <option value="Sanctions">Sanctions</option>
                  <option value="Governance">Governance</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="audit-att-actor"
                  className="block text-[10px] font-semibold text-slate-700 mb-0.5"
                >
                  Signatory / Role
                </label>
                <input
                  id="audit-att-actor"
                  data-testid="att-actor-input"
                  type="text"
                  value={attActor}
                  onChange={(e) => setAttActor(e.target.value)}
                  className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md text-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="audit-att-summary"
                className="block text-[10px] font-semibold text-slate-700 mb-0.5"
              >
                Regulatory Event / Filing Summary *
              </label>
              <input
                id="audit-att-summary"
                data-testid="att-summary-input"
                type="text"
                value={attSummary}
                onChange={(e) => setAttSummary(e.target.value)}
                placeholder="e.g. DPIA approved for EU AI Act high-risk workflow"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="audit-att-outcome"
                className="block text-[10px] font-semibold text-slate-700 mb-0.5"
              >
                Recorded Disposition *
              </label>
              <input
                id="audit-att-outcome"
                data-testid="att-outcome-input"
                type="text"
                value={attOutcome}
                onChange={(e) => setAttOutcome(e.target.value)}
                placeholder="e.g. Verified & Signed"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900"
              />
            </div>

            {attError && (
              <p
                role="alert"
                data-testid="att-form-error"
                className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2 py-1"
              >
                {attError}
              </p>
            )}

            <div className="flex items-center justify-end gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setShowLogForm(false)}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="att-submit-btn"
                className="px-3 py-1 text-[11px] font-semibold rounded-md bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
              >
                Append &amp; Hash
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Scrollable Immutable Ledger Entries */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {filteredEntries.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <FileCheck2 className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">
              No audit entries match the current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setFrameworkFilter('ALL');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
            >
              Reset audit filters
            </button>
          </div>
        ) : (
          <ol data-testid="audit-log-entries-list" className="space-y-2.5">
            {filteredEntries.map((entry) => {
              const isExpanded = expandedEntryId === entry.id;
              return (
                <li
                  key={entry.id}
                  data-testid={`audit-entry-${entry.sequence}`}
                  className="rounded-xl bg-white border border-slate-200/85 p-3 shadow-2xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-bold text-slate-400 tabular-nums">
                        #{entry.sequence}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border font-semibold ${FRAMEWORK_TONE[entry.framework]}`}
                      >
                        {entry.framework}
                      </span>
                      <span className="text-slate-500 font-medium truncate">
                        {ACTION_LABELS[entry.actionType]}
                      </span>
                    </div>
                    <time
                      dateTime={entry.timestampIso}
                      className="font-mono text-[9.5px] text-slate-500 tabular-nums shrink-0"
                    >
                      {formatAuditTimestamp(entry.timestampIso)}
                    </time>
                  </div>

                  <p className="text-xs font-medium text-slate-900 leading-snug">
                    {entry.summary}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-600">
                    <span>{entry.actor}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-800">
                      {entry.previousValue
                        ? `${entry.previousValue} → ${entry.newValue}`
                        : entry.newValue}
                    </span>
                  </div>

                  <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] text-emerald-700 tabular-nums truncate">
                      SHA-256: {formatShortHash(entry.entryHash)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedEntryId((prev) =>
                          prev === entry.id ? null : entry.id
                        )
                      }
                      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer shrink-0"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{isExpanded ? 'Hide Proof' : 'Proof'}</span>
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="rounded-lg bg-slate-900 text-slate-100 p-2.5 font-mono text-[9.5px] space-y-1 break-all">
                      <div>
                        <span className="text-slate-400">entryHash: </span>
                        <span className="text-emerald-300">{entry.entryHash}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">prevHash:  </span>
                        <span className="text-indigo-300">{entry.prevHash}</span>
                      </div>
                      <div>
                        <span className="text-slate-400">timestamp: </span>
                        <span>{entry.timestampIso}</span>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
