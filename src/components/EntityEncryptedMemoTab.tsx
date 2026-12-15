import {
  AlertCircle,
  Check,
  Code2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  createSecureMemoRecord,
  decryptMemoVault,
  ENCRYPTED_VAULT_STORAGE_KEY,
  encryptMemoVault,
  evaluatePassphraseStrength,
  filterMemosForInspector,
  MEMO_CATEGORY_META,
  MEMO_CLASSIFICATION_META,
  MEMO_CONFIDENCE_META,
  parseEncryptedVaultEnvelopeJson,
  parseTagString,
  type EncryptedVaultEnvelope,
  type MemoCategory,
  type MemoClassification,
  type MemoConfidenceLevel,
  type SecureAnnotationMemo,
} from '../utils/encryptedMemoVault';
import { ENTITY_VISUALS } from '../utils/entityStyles';

interface EntityEncryptedMemoTabProps {
  corporation: Corporation;
  selectedEntity: CorporateEntity;
  onSelectEntity: (entityId: string) => void;
  onMemoCountChange?: (count: number) => void;
  sessionPassphrase?: string | null;
  onSessionPassphraseChange?: (passphrase: string | null) => void;
  sessionMemos?: SecureAnnotationMemo[];
  onSessionMemosChange?: (memos: SecureAnnotationMemo[]) => void;
}

function formatShortTimestamp(iso: string): string {
  try {
    const dt = new Date(iso);
    return dt.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso.slice(0, 16);
  }
}

export function EntityEncryptedMemoTab({
  corporation,
  selectedEntity,
  onSelectEntity,
  onMemoCountChange,
  sessionPassphrase,
  onSessionPassphraseChange,
  sessionMemos,
  onSessionMemosChange,
}: EntityEncryptedMemoTabProps) {
  const [envelope, setEnvelope] = useState<EncryptedVaultEnvelope | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return parseEncryptedVaultEnvelopeJson(
        window.localStorage.getItem(ENCRYPTED_VAULT_STORAGE_KEY)
      );
    } catch {
      return null;
    }
  });

  // Passphrase and plaintext memos exist strictly in volatile React memory while unlocked
  const [internalPassphrase, setInternalPassphrase] = useState<string | null>(null);
  const [internalMemos, setInternalMemos] = useState<SecureAnnotationMemo[]>([]);

  const activePassphrase =
    sessionPassphrase !== undefined ? sessionPassphrase : internalPassphrase;
  const setActivePassphrase = onSessionPassphraseChange ?? setInternalPassphrase;
  const decryptedMemos = sessionMemos !== undefined ? sessionMemos : internalMemos;
  const setDecryptedMemos = onSessionMemosChange ?? setInternalMemos;

  // Lock / setup form state
  const [passphraseInput, setPassphraseInput] = useState('');
  const [confirmPassphraseInput, setConfirmPassphraseInput] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);
  const [showCiphertextInspector, setShowCiphertextInspector] = useState(false);

  // Filter & scope state when unlocked
  const [scope, setScope] = useState<'entity' | 'leadership' | 'corporation'>('leadership');
  const [categoryFilter, setCategoryFilter] = useState<'all' | MemoCategory>('all');
  const [memoSearch, setMemoSearch] = useState('');

  // Compose / edit form state
  const [isComposing, setIsComposing] = useState(false);
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [draftSubjectId, setDraftSubjectId] = useState<string>(selectedEntity.id);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftCategory, setDraftCategory] = useState<MemoCategory>('executive-intel');
  const [draftClassification, setDraftClassification] =
    useState<MemoClassification>('board-sensitive');
  const [draftConfidence, setDraftConfidence] =
    useState<MemoConfidenceLevel>('corroborated');
  const [draftTagsRaw, setDraftTagsRaw] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const isUnlocked = activePassphrase !== null;

  const leadershipEntities = useMemo(
    () =>
      corporation.entities.filter(
        (e) => e.type === 'executive' || e.type === 'board'
      ),
    [corporation.entities]
  );

  // Default compose target to selected executive/board member, or first leader when inspecting parent/subsidiary
  const defaultSubjectEntity = useMemo(() => {
    if (selectedEntity.type === 'executive' || selectedEntity.type === 'board') {
      return selectedEntity;
    }
    return leadershipEntities[0] ?? selectedEntity;
  }, [leadershipEntities, selectedEntity]);

  useEffect(() => {
    if (!editingMemoId) {
      setDraftSubjectId(defaultSubjectEntity.id);
    }
  }, [defaultSubjectEntity.id, editingMemoId]);

  useEffect(() => {
    onMemoCountChange?.(envelope?.memoCount ?? decryptedMemos.length);
  }, [decryptedMemos.length, envelope?.memoCount, onMemoCountChange]);

  const passphraseStrength = useMemo(
    () => evaluatePassphraseStrength(passphraseInput),
    [passphraseInput]
  );

  const persistEnvelope = useCallback((nextEnvelope: EncryptedVaultEnvelope) => {
    setEnvelope(nextEnvelope);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          ENCRYPTED_VAULT_STORAGE_KEY,
          JSON.stringify(nextEnvelope)
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const handleInitializeVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError(null);
    setVaultNotice(null);

    if (!passphraseStrength.isValid) {
      setVaultError(passphraseStrength.hint);
      return;
    }
    if (passphraseInput !== confirmPassphraseInput) {
      setVaultError('Passphrases do not match. Confirm the exact same passphrase.');
      return;
    }

    setVaultBusy(true);
    try {
      const nextEnv = await encryptMemoVault([], passphraseInput);
      persistEnvelope(nextEnv);
      setActivePassphrase(passphraseInput);
      setDecryptedMemos([]);
      setPassphraseInput('');
      setConfirmPassphraseInput('');
      setIsComposing(true);
      setVaultNotice('AES-256-GCM encrypted vault initialized locally.');
    } catch (err) {
      setVaultError(
        err instanceof Error ? err.message : 'Unable to initialize encrypted vault.'
      );
    } finally {
      setVaultBusy(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envelope) return;
    setVaultError(null);
    setVaultNotice(null);

    if (!passphraseInput.trim()) {
      setVaultError('Enter your vault passphrase to decrypt memos.');
      return;
    }

    setVaultBusy(true);
    try {
      const memos = await decryptMemoVault(envelope, passphraseInput);
      setDecryptedMemos(memos);
      setActivePassphrase(passphraseInput);
      setPassphraseInput('');
      setVaultNotice(`Decrypted ${memos.length} ${memos.length === 1 ? 'memo' : 'memos'} in memory.`);
    } catch (err) {
      setVaultError(
        err instanceof Error ? err.message : 'Incorrect passphrase - decryption failed.'
      );
    } finally {
      setVaultBusy(false);
    }
  };

  const handleLockVault = () => {
    setActivePassphrase(null);
    setDecryptedMemos([]);
    setIsComposing(false);
    setEditingMemoId(null);
    setDraftTitle('');
    setDraftBody('');
    setDraftTagsRaw('');
    setVaultNotice('Vault locked. Plaintext cleared from memory.');
    setVaultError(null);
  };

  const handleResetVault = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(ENCRYPTED_VAULT_STORAGE_KEY);
    }
    setEnvelope(null);
    setActivePassphrase(null);
    setDecryptedMemos([]);
    setPassphraseInput('');
    setConfirmPassphraseInput('');
    setVaultError(null);
    setVaultNotice('Encrypted vault erased from local storage.');
  };

  const handleExportEncryptedBackup = () => {
    if (!envelope) return;
    const blob = new Blob([JSON.stringify(envelope, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `consortia-encrypted-vault-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setVaultNotice('Encrypted ciphertext backup downloaded.');
  };

  const handleSaveMemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePassphrase) return;
    setFormError(null);
    setVaultNotice(null);

    if (!draftTitle.trim()) {
      setFormError('Add a concise headline for this private memo.');
      return;
    }
    if (!draftBody.trim()) {
      setFormError('Enter your private intelligence or annotation notes.');
      return;
    }

    const subjectEntity =
      corporation.entities.find((ent) => ent.id === draftSubjectId) ??
      defaultSubjectEntity;
    const tags = parseTagString(draftTagsRaw);
    const nowIso = new Date().toISOString();

    let nextMemos: SecureAnnotationMemo[];
    if (editingMemoId) {
      nextMemos = decryptedMemos.map((memo) =>
        memo.id === editingMemoId
          ? {
              ...memo,
              subjectEntityId: subjectEntity.id,
              subjectName: subjectEntity.name,
              subjectType: subjectEntity.type,
              title: draftTitle.trim(),
              body: draftBody.trim(),
              category: draftCategory,
              classification: draftClassification,
              confidenceLevel: draftConfidence,
              tags,
              updatedAt: nowIso,
            }
          : memo
      );
    } else {
      const record = createSecureMemoRecord({
        corporationId: corporation.id,
        subjectEntityId: subjectEntity.id,
        subjectName: subjectEntity.name,
        subjectType: subjectEntity.type,
        title: draftTitle,
        body: draftBody,
        category: draftCategory,
        classification: draftClassification,
        confidenceLevel: draftConfidence,
        tags,
        nowIso,
      });
      nextMemos = [record, ...decryptedMemos];
    }

    setVaultBusy(true);
    try {
      const nextEnv = await encryptMemoVault(nextMemos, activePassphrase, { nowIso });
      persistEnvelope(nextEnv);
      setDecryptedMemos(nextMemos);
      setIsComposing(false);
      setEditingMemoId(null);
      setDraftTitle('');
      setDraftBody('');
      setDraftTagsRaw('');
      setVaultNotice(
        editingMemoId
          ? 'Memo re-encrypted with fresh 96-bit IV.'
          : 'Memo encrypted (AES-256-GCM) and saved locally.'
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to encrypt and save memo.'
      );
    } finally {
      setVaultBusy(false);
    }
  };

  const handleStartEditMemo = (memo: SecureAnnotationMemo) => {
    setEditingMemoId(memo.id);
    setDraftSubjectId(memo.subjectEntityId);
    setDraftTitle(memo.title);
    setDraftBody(memo.body);
    setDraftCategory(memo.category);
    setDraftClassification(memo.classification);
    setDraftConfidence(memo.confidenceLevel);
    setDraftTagsRaw(memo.tags.join(', '));
    setFormError(null);
    setIsComposing(true);
  };

  const handleDeleteMemo = async (memoId: string) => {
    if (!activePassphrase) return;
    const nextMemos = decryptedMemos.filter((m) => m.id !== memoId);
    setVaultBusy(true);
    try {
      const nextEnv = await encryptMemoVault(nextMemos, activePassphrase);
      persistEnvelope(nextEnv);
      setDecryptedMemos(nextMemos);
      if (editingMemoId === memoId) {
        setEditingMemoId(null);
        setIsComposing(false);
      }
      setVaultNotice('Memo permanently removed and vault re-encrypted.');
    } finally {
      setVaultBusy(false);
    }
  };

  const visibleMemos = useMemo(
    () =>
      filterMemosForInspector(decryptedMemos, {
        corporationId: corporation.id,
        selectedEntityId: selectedEntity.id,
        scope,
        categoryFilter,
        searchQuery: memoSearch,
      }),
    [categoryFilter, corporation.id, decryptedMemos, memoSearch, scope, selectedEntity.id]
  );

  const corpMemoCount = useMemo(
    () => decryptedMemos.filter((m) => m.corporationId === corporation.id).length,
    [corporation.id, decryptedMemos]
  );

  const entityMemoCount = useMemo(
    () =>
      decryptedMemos.filter(
        (m) => m.corporationId === corporation.id && m.subjectEntityId === selectedEntity.id
      ).length,
    [corporation.id, decryptedMemos, selectedEntity.id]
  );

  return (
    <section
      data-testid="encrypted-memo-vault-tab"
      aria-label="Private encrypted intelligence notepad"
      className="space-y-4"
    >
      {/* Vault Security Header */}
      <div className="m3-glass-card p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
              {isUnlocked ? (
                <Unlock className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              )}
              <span>Private Encrypted Intel Vault</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">
              Client-side AES-256-GCM notepad for confidential executive &amp; board notes.
            </p>
          </div>

          <span
            data-testid="vault-lock-state-label"
            className={`font-mono text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap shrink-0 ${
              isUnlocked ? 'text-emerald-700' : 'text-indigo-700'
            }`}
          >
            {isUnlocked ? 'Unlocked' : envelope ? 'Locked' : 'Unset'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-slate-500 tabular-nums">
          <span>AES-256-GCM</span>
          <span aria-hidden="true">·</span>
          <span>PBKDF2-SHA256</span>
          <span aria-hidden="true">·</span>
          <span>Zero Plaintext on Disk</span>
        </div>

        {isUnlocked && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
            <button
              type="button"
              data-testid="vault-new-memo-btn"
              onClick={() => {
                setEditingMemoId(null);
                setDraftSubjectId(defaultSubjectEntity.id);
                setDraftTitle('');
                setDraftBody('');
                setDraftTagsRaw('');
                setFormError(null);
                setIsComposing((prev) => !prev);
              }}
              className="m3-expressive-btn-primary inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>{isComposing && !editingMemoId ? 'Close Composer' : 'New Memo'}</span>
            </button>

            <button
              type="button"
              data-testid="vault-lock-btn"
              onClick={handleLockVault}
              className="m3-expressive-btn-tonal inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Lock Vault</span>
            </button>

            {envelope && (
              <>
                <button
                  type="button"
                  data-testid="vault-toggle-ciphertext-btn"
                  aria-expanded={showCiphertextInspector}
                  onClick={() => setShowCiphertextInspector((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-indigo-900 hover:bg-white/80 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Code2 className="w-3 h-3" aria-hidden="true" />
                  <span>Ciphertext</span>
                </button>

                <button
                  type="button"
                  data-testid="vault-export-backup-btn"
                  onClick={handleExportEncryptedBackup}
                  aria-label="Download encrypted vault backup JSON"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-indigo-900 hover:bg-white/80 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3 h-3" aria-hidden="true" />
                  <span>Backup</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Transient Status / Error Feedback */}
      {vaultNotice && (
        <div
          data-testid="vault-status-notice"
          role="status"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/90 border border-emerald-200/80 text-[11px] text-emerald-900"
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
            <span className="leading-snug">{vaultNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setVaultNotice(null)}
            aria-label="Dismiss vault status message"
            className="text-emerald-700 hover:text-emerald-950 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {vaultError && (
        <div
          data-testid="vault-error-alert"
          role="alert"
          className="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-50/95 border border-rose-200/90 text-[11px] text-rose-900"
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-snug">{vaultError}</span>
        </div>
      )}

      {/* Optional Ciphertext Envelope Inspector */}
      {showCiphertextInspector && envelope && (
        <div
          data-testid="vault-ciphertext-preview"
          className="rounded-2xl bg-slate-950 text-slate-100 p-3 space-y-1.5 text-[10px] font-mono"
        >
          <div className="flex items-center justify-between text-slate-400">
            <span>Stored Ciphertext Envelope</span>
            <span className="tabular-nums">{envelope.ciphertextB64.length} chars</span>
          </div>
          <div className="text-emerald-300 truncate">
            IV (96-bit): {envelope.ivB64}
          </div>
          <div className="text-indigo-300 truncate">
            Salt (128-bit): {envelope.saltB64}
          </div>
          <div className="text-slate-300 break-all line-clamp-3">
            CT: {envelope.ciphertextB64}
          </div>
        </div>
      )}

      {/* STATE 1: INITIALIZE NEW VAULT */}
      {!envelope && !isUnlocked && (
        <form
          data-testid="vault-init-form"
          onSubmit={handleInitializeVault}
          className="bg-white/75 border border-white/90 rounded-2xl p-3.5 space-y-3 shadow-xs"
        >
          <div>
            <h3 className="text-xs font-semibold text-slate-950 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-indigo-700 shrink-0" aria-hidden="true" />
              <span>Set Vault Passphrase</span>
            </h3>
            <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
              Create a passphrase to encrypt private intelligence on executives and board members locally in your browser.
            </p>
          </div>

          <div className="space-y-2">
            <div>
              <label
                htmlFor="vault-setup-passphrase"
                className="block text-[11px] font-medium text-slate-700 mb-1"
              >
                Master Passphrase
              </label>
              <div className="relative">
                <input
                  id="vault-setup-passphrase"
                  data-testid="vault-setup-passphrase-input"
                  type={showPassphrase ? 'text' : 'password'}
                  value={passphraseInput}
                  onChange={(e) => setPassphraseInput(e.target.value)}
                  placeholder="Minimum 6 characters…"
                  autoComplete="new-password"
                  className="m3-glass-input w-full pl-3 pr-9 py-2 text-xs rounded-xl text-slate-900 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase((prev) => !prev)}
                  aria-label={showPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassphrase ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passphraseInput.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full transition-colors ${
                          passphraseStrength.score >= step
                            ? passphraseStrength.score >= 3
                              ? 'bg-emerald-600'
                              : passphraseStrength.score === 2
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>Strength: {passphraseStrength.label}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="vault-confirm-passphrase"
                className="block text-[11px] font-medium text-slate-700 mb-1"
              >
                Confirm Passphrase
              </label>
              <input
                id="vault-confirm-passphrase"
                data-testid="vault-confirm-passphrase-input"
                type={showPassphrase ? 'text' : 'password'}
                value={confirmPassphraseInput}
                onChange={(e) => setConfirmPassphraseInput(e.target.value)}
                placeholder="Re-enter passphrase…"
                autoComplete="new-password"
                className="m3-glass-input w-full px-3 py-2 text-xs rounded-xl text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          <button
            type="submit"
            data-testid="vault-initialize-btn"
            disabled={vaultBusy}
            className="m3-expressive-btn-primary w-full py-2 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{vaultBusy ? 'Deriving AES-256 Key…' : 'Initialize Encrypted Vault'}</span>
          </button>
        </form>
      )}

      {/* STATE 2: LOCKED EXISTING VAULT */}
      {envelope && !isUnlocked && (
        <form
          data-testid="vault-unlock-form"
          onSubmit={handleUnlockVault}
          className="bg-white/75 border border-white/90 rounded-2xl p-3.5 space-y-3 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-950">Vault Locked</h3>
              <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {envelope.memoCount} encrypted {envelope.memoCount === 1 ? 'memo' : 'memos'} · Updated{' '}
                {formatShortTimestamp(envelope.updatedAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCiphertextInspector((prev) => !prev)}
              className="text-[11px] font-medium text-indigo-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              {showCiphertextInspector ? 'Hide CT' : 'Inspect CT'}
            </button>
          </div>

          <div>
            <label
              htmlFor="vault-unlock-passphrase"
              className="block text-[11px] font-medium text-slate-700 mb-1"
            >
              Enter Vault Passphrase
            </label>
            <div className="relative">
              <input
                id="vault-unlock-passphrase"
                data-testid="vault-unlock-passphrase-input"
                type={showPassphrase ? 'text' : 'password'}
                value={passphraseInput}
                onChange={(e) => setPassphraseInput(e.target.value)}
                placeholder="Passphrase to decrypt…"
                autoComplete="current-password"
                className="m3-glass-input w-full pl-3 pr-9 py-2 text-xs rounded-xl text-slate-900 placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowPassphrase((prev) => !prev)}
                aria-label={showPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassphrase ? (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="submit"
              data-testid="vault-unlock-btn"
              disabled={vaultBusy}
              className="m3-expressive-btn-primary flex-1 py-2 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{vaultBusy ? 'Decrypting…' : 'Unlock Vault'}</span>
            </button>

            <button
              type="button"
              data-testid="vault-reset-btn"
              onClick={handleResetVault}
              title="Erase encrypted ciphertext and create a fresh vault"
              className="px-2.5 py-2 text-[11px] font-medium text-slate-500 hover:text-rose-700 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              Reset
            </button>
          </div>
        </form>
      )}

      {/* STATE 3: UNLOCKED VAULT COMPOSER & ANNOTATIONS */}
      {isUnlocked && (
        <>
          {/* Compose / Edit Encrypted Annotation Form */}
          {isComposing && (
            <form
              data-testid="vault-memo-composer"
              onSubmit={handleSaveMemo}
              className="bg-white/85 border border-indigo-200/80 rounded-2xl p-3.5 space-y-2.5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-indigo-950">
                  {editingMemoId ? 'Edit Encrypted Annotation' : 'New Confidential Intelligence Memo'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsComposing(false);
                    setEditingMemoId(null);
                    setFormError(null);
                  }}
                  aria-label="Close memo composer"
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div>
                <label
                  htmlFor="memo-subject-select"
                  className="block text-[11px] font-medium text-slate-700 mb-1"
                >
                  Subject (Executive, Board Member, or Entity)
                </label>
                <select
                  id="memo-subject-select"
                  data-testid="vault-memo-subject-select"
                  value={draftSubjectId}
                  onChange={(e) => setDraftSubjectId(e.target.value)}
                  className="m3-glass-input w-full px-2.5 py-1.5 text-xs rounded-lg text-slate-900"
                >
                  {leadershipEntities.length > 0 && (
                    <optgroup label="Executives & Board Members">
                      {leadershipEntities.map((leader) => (
                        <option key={leader.id} value={leader.id}>
                          {leader.name} ({ENTITY_VISUALS[leader.type].shortLabel} · {leader.roleOrSector})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Corporate Entities">
                    {corporation.entities
                      .filter((ent) => ent.type !== 'executive' && ent.type !== 'board')
                      .map((ent) => (
                        <option key={ent.id} value={ent.id}>
                          {ent.name} ({ENTITY_VISUALS[ent.type].shortLabel})
                        </option>
                      ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label
                  htmlFor="memo-title-input"
                  className="block text-[11px] font-medium text-slate-700 mb-1"
                >
                  Memo Headline
                </label>
                <input
                  id="memo-title-input"
                  data-testid="vault-memo-title-input"
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="e.g. Board committee proxy alignment ahead of AGM"
                  className="m3-glass-input w-full px-2.5 py-1.5 text-xs rounded-lg text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="memo-category-select"
                    className="block text-[11px] font-medium text-slate-700 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="memo-category-select"
                    data-testid="vault-memo-category-select"
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as MemoCategory)}
                    className="m3-glass-input w-full px-2 py-1.5 text-xs rounded-lg text-slate-900"
                  >
                    {(Object.keys(MEMO_CATEGORY_META) as MemoCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {MEMO_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="memo-classification-select"
                    className="block text-[11px] font-medium text-slate-700 mb-1"
                  >
                    Classification
                  </label>
                  <select
                    id="memo-classification-select"
                    data-testid="vault-memo-classification-select"
                    value={draftClassification}
                    onChange={(e) =>
                      setDraftClassification(e.target.value as MemoClassification)
                    }
                    className="m3-glass-input w-full px-2 py-1.5 text-xs rounded-lg text-slate-900"
                  >
                    {(Object.keys(MEMO_CLASSIFICATION_META) as MemoClassification[]).map(
                      (cls) => (
                        <option key={cls} value={cls}>
                          {MEMO_CLASSIFICATION_META[cls].label}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="memo-body-textarea"
                  className="block text-[11px] font-medium text-slate-700 mb-1"
                >
                  Encrypted Intelligence &amp; Annotation Body
                </label>
                <textarea
                  id="memo-body-textarea"
                  data-testid="vault-memo-body-input"
                  rows={4}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Record private sourcing notes, voting posture, succession signals, or conflict observations…"
                  className="m3-glass-input w-full px-2.5 py-2 text-xs rounded-lg text-slate-900 placeholder:text-slate-400 leading-relaxed resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="memo-confidence-select"
                    className="block text-[11px] font-medium text-slate-700 mb-1"
                  >
                    Confidence
                  </label>
                  <select
                    id="memo-confidence-select"
                    value={draftConfidence}
                    onChange={(e) =>
                      setDraftConfidence(e.target.value as MemoConfidenceLevel)
                    }
                    className="m3-glass-input w-full px-2 py-1.5 text-xs rounded-lg text-slate-900"
                  >
                    <option value="verified">Verified</option>
                    <option value="corroborated">Corroborated</option>
                    <option value="unverified">Unverified Lead</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="memo-tags-input"
                    className="block text-[11px] font-medium text-slate-700 mb-1"
                  >
                    Tags (comma-separated)
                  </label>
                  <input
                    id="memo-tags-input"
                    data-testid="vault-memo-tags-input"
                    type="text"
                    value={draftTagsRaw}
                    onChange={(e) => setDraftTagsRaw(e.target.value)}
                    placeholder="Proxy, Succession, M&A"
                    className="m3-glass-input w-full px-2 py-1.5 text-xs rounded-lg text-slate-900 placeholder:text-slate-400"
                  />
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsComposing(false);
                    setEditingMemoId(null);
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="vault-save-memo-btn"
                  disabled={vaultBusy}
                  className="m3-expressive-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editingMemoId ? 'Re-Encrypt Update' : 'Encrypt & Save Memo'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Scope Switcher & Search */}
          <div className="space-y-2">
            <div
              role="group"
              aria-label="Filter memos by scope"
              className="m3-glass-pill-group grid grid-cols-3 p-0.5 text-[11px]"
            >
              <button
                type="button"
                data-testid="vault-scope-entity"
                onClick={() => setScope('entity')}
                aria-pressed={scope === 'entity'}
                className={`py-1 px-1.5 rounded-full font-semibold transition-all whitespace-nowrap truncate cursor-pointer ${
                  scope === 'entity'
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Selected ({entityMemoCount})
              </button>
              <button
                type="button"
                data-testid="vault-scope-leadership"
                onClick={() => setScope('leadership')}
                aria-pressed={scope === 'leadership'}
                className={`py-1 px-1.5 rounded-full font-semibold transition-all whitespace-nowrap truncate cursor-pointer ${
                  scope === 'leadership'
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Execs &amp; Board
              </button>
              <button
                type="button"
                data-testid="vault-scope-corp"
                onClick={() => setScope('corporation')}
                aria-pressed={scope === 'corporation'}
                className={`py-1 px-1.5 rounded-full font-semibold transition-all whitespace-nowrap truncate cursor-pointer ${
                  scope === 'corporation'
                    ? 'm3-glass-pill-active'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                All ({corpMemoCount})
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={memoSearch}
                  onChange={(e) => setMemoSearch(e.target.value)}
                  placeholder="Search decrypted notes…"
                  aria-label="Search decrypted memos"
                  className="m3-glass-input w-full pl-7 pr-2.5 py-1.5 text-xs rounded-full text-slate-900 placeholder:text-slate-400"
                />
              </div>

              <select
                aria-label="Filter memos by category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'all' | MemoCategory)
                }
                className="m3-glass-input px-2 py-1.5 text-[11px] rounded-full text-slate-700 shrink-0"
              >
                <option value="all">All types</option>
                {(Object.keys(MEMO_CATEGORY_META) as MemoCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {MEMO_CATEGORY_META[cat].shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Decrypted Memos List */}
          {visibleMemos.length === 0 ? (
            <div
              data-testid="vault-empty-state"
              className="rounded-2xl border border-dashed border-slate-300/80 bg-white/45 px-4 py-5 text-center space-y-2"
            >
              <p className="text-xs font-semibold text-slate-800">
                No encrypted annotations in this view
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Log private executive briefings, board voting dynamics, or sourcing intel for{' '}
                <strong className="text-slate-700">{corporation.shortName}</strong>.
              </p>
              {!isComposing && (
                <button
                  type="button"
                  onClick={() => setIsComposing(true)}
                  className="m3-expressive-btn-tonal inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Write First Memo</span>
                </button>
              )}
            </div>
          ) : (
            <ul data-testid="vault-memo-list" className="space-y-2.5">
              {visibleMemos.map((memo) => {
                const classMeta = MEMO_CLASSIFICATION_META[memo.classification];
                const confMeta = MEMO_CONFIDENCE_META[memo.confidenceLevel];
                const catMeta = MEMO_CATEGORY_META[memo.category];
                return (
                  <li
                    key={memo.id}
                    data-testid={`vault-memo-card-${memo.id}`}
                    className="bg-white/80 border border-white/95 rounded-2xl p-3 space-y-2 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px]">
                          <span
                            className={`font-semibold px-1.5 py-0.5 rounded-md border ${classMeta.toneClass}`}
                          >
                            {classMeta.label}
                          </span>
                          <span className="text-slate-500">{catMeta.shortLabel}</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className={`font-medium ${confMeta.textClass}`}>
                            {confMeta.label}
                          </span>
                        </div>
                        <h4 className="mt-1 text-xs font-bold text-slate-950 leading-snug">
                          {memo.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditMemo(memo)}
                          aria-label={`Edit memo ${memo.title}`}
                          className="p-1 rounded-md text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMemo(memo.id)}
                          aria-label={`Delete memo ${memo.title}`}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {memo.body}
                    </p>

                    <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                      <button
                        type="button"
                        onClick={() => onSelectEntity(memo.subjectEntityId)}
                        className="inline-flex items-center gap-1 font-medium text-indigo-800 hover:underline truncate cursor-pointer"
                      >
                        <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{memo.subjectName}</span>
                      </button>

                      <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                        {formatShortTimestamp(memo.updatedAt)}
                      </span>
                    </div>

                    {memo.tags.length > 0 && (
                      <div className="text-[10px] text-slate-500 truncate">
                        {memo.tags.join(' · ')}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
