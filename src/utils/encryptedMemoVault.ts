import type { EntityType } from '../types/corporate';

export type MemoClassification =
  | 'confidential'
  | 'restricted'
  | 'board-sensitive'
  | 'source-protected';

export type MemoCategory =
  | 'executive-intel'
  | 'board-dynamics'
  | 'voting-alignment'
  | 'risk-signal'
  | 'meeting-note';

export type MemoConfidenceLevel = 'verified' | 'corroborated' | 'unverified';

export interface SecureAnnotationMemo {
  id: string;
  corporationId: string;
  subjectEntityId: string;
  subjectName: string;
  subjectType: EntityType;
  title: string;
  body: string;
  category: MemoCategory;
  classification: MemoClassification;
  confidenceLevel: MemoConfidenceLevel;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedVaultPayload {
  memos: SecureAnnotationMemo[];
  schemaVersion: 1;
}

export interface EncryptedVaultEnvelope {
  version: 1;
  algorithm: 'AES-GCM';
  keyLengthBits: 256;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  memoCount: number;
  updatedAt: string;
}

export interface PassphraseStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  isValid: boolean;
  hint: string;
}

export const ENCRYPTED_VAULT_STORAGE_KEY = 'consortia:encrypted-intel-vault:v1';
export const DEFAULT_PBKDF2_ITERATIONS = 120_000;
export const MIN_PASSPHRASE_LENGTH = 6;

export const MEMO_CATEGORY_META: Record<
  MemoCategory,
  { label: string; shortLabel: string }
> = {
  'executive-intel': { label: 'Executive Intelligence', shortLabel: 'Exec Intel' },
  'board-dynamics': { label: 'Board Dynamics', shortLabel: 'Board' },
  'voting-alignment': { label: 'Voting & Proxy Alignment', shortLabel: 'Voting' },
  'risk-signal': { label: 'Governance Risk Signal', shortLabel: 'Risk Signal' },
  'meeting-note': { label: 'Private Briefing Note', shortLabel: 'Briefing' },
};

export const MEMO_CLASSIFICATION_META: Record<
  MemoClassification,
  { label: string; toneClass: string }
> = {
  confidential: {
    label: 'Confidential',
    toneClass: 'text-indigo-800 bg-indigo-50/90 border-indigo-200/80',
  },
  restricted: {
    label: 'Restricted',
    toneClass: 'text-amber-900 bg-amber-50/90 border-amber-200/80',
  },
  'board-sensitive': {
    label: 'Board Sensitive',
    toneClass: 'text-rose-900 bg-rose-50/90 border-rose-200/80',
  },
  'source-protected': {
    label: 'Source Protected',
    toneClass: 'text-violet-900 bg-violet-50/90 border-violet-200/80',
  },
};

export const MEMO_CONFIDENCE_META: Record<
  MemoConfidenceLevel,
  { label: string; textClass: string }
> = {
  verified: { label: 'Verified', textClass: 'text-emerald-700' },
  corroborated: { label: 'Corroborated', textClass: 'text-indigo-700' },
  unverified: { label: 'Unverified Lead', textClass: 'text-amber-700' },
};

function getWebCrypto(): Crypto {
  if (typeof globalThis === 'undefined' || !globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto API (AES-GCM) is unavailable in this environment.');
  }
  return globalThis.crypto;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function evaluatePassphraseStrength(passphrase: string): PassphraseStrengthResult {
  const len = passphrase.length;
  if (len < MIN_PASSPHRASE_LENGTH) {
    return {
      score: 0,
      label: 'Too short',
      isValid: false,
      hint: `Enter at least ${MIN_PASSPHRASE_LENGTH} characters to derive an AES-256 key.`,
    };
  }

  let points = 1;
  if (len >= 10) points += 1;
  if (/[A-Z]/.test(passphrase) && /[a-z]/.test(passphrase)) points += 1;
  if (/\d/.test(passphrase) && /[^A-Za-z0-9]/.test(passphrase)) points += 1;
  else if (len >= 14) points += 1;

  const clamped = Math.min(4, Math.max(1, points)) as 1 | 2 | 3 | 4;
  if (clamped === 1) {
    return {
      score: 1,
      label: 'Weak',
      isValid: true,
      hint: 'Add uppercase letters, digits, or symbols for stronger PBKDF2 entropy.',
    };
  }
  if (clamped === 2) {
    return {
      score: 2,
      label: 'Fair',
      isValid: true,
      hint: 'Good baseline. Consider 10+ characters with mixed case and numbers.',
    };
  }
  if (clamped === 3) {
    return {
      score: 3,
      label: 'Strong',
      isValid: true,
      hint: 'Strong passphrase for local AES-256-GCM vault encryption.',
    };
  }
  return {
    score: 4,
    label: 'Very strong',
    isValid: true,
    hint: 'High-entropy passphrase derived with PBKDF2-SHA256.',
  };
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const cryptoObj = getWebCrypto();
  const encoder = new TextEncoder();
  const rawKey = await cryptoObj.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  // Copy into a clean ArrayBuffer-backed Uint8Array for strict BufferSource typing
  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);

  return cryptoObj.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations,
      hash: 'SHA-256',
    },
    rawKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts all memos into an authenticated AES-256-GCM envelope using PBKDF2-SHA256.
 * Every save generates a fresh cryptographic salt and 96-bit initialization vector.
 */
export async function encryptMemoVault(
  memos: SecureAnnotationMemo[],
  passphrase: string,
  options?: { iterations?: number; nowIso?: string }
): Promise<EncryptedVaultEnvelope> {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`);
  }

  const cryptoObj = getWebCrypto();
  const iterations = options?.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
  const salt = cryptoObj.getRandomValues(new Uint8Array(16));
  const iv = cryptoObj.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, iterations);

  const payload: EncryptedVaultPayload = {
    schemaVersion: 1,
    memos,
  };

  const plaintextBytes = new TextEncoder().encode(JSON.stringify(payload));
  const encryptedBuf = await cryptoObj.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintextBytes
  );

  return {
    version: 1,
    algorithm: 'AES-GCM',
    keyLengthBits: 256,
    kdf: 'PBKDF2-SHA256',
    iterations,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(encryptedBuf)),
    memoCount: memos.length,
    updatedAt: options?.nowIso ?? new Date().toISOString(),
  };
}

/**
 * Decrypts and authenticates an AES-256-GCM encrypted vault envelope.
 * Throws a clean error when the passphrase is wrong or ciphertext was tampered with.
 */
export async function decryptMemoVault(
  envelope: EncryptedVaultEnvelope,
  passphrase: string
): Promise<SecureAnnotationMemo[]> {
  if (!passphrase) {
    throw new Error('Enter your vault passphrase to decrypt memos.');
  }

  const cryptoObj = getWebCrypto();
  const salt = base64ToBytes(envelope.saltB64);
  const iv = base64ToBytes(envelope.ivB64);
  const ciphertext = base64ToBytes(envelope.ciphertextB64);

  const ivCopy = new Uint8Array(iv.byteLength);
  ivCopy.set(iv);
  const ctCopy = new Uint8Array(ciphertext.byteLength);
  ctCopy.set(ciphertext);

  const key = await deriveAesKey(passphrase, salt, envelope.iterations);

  let decryptedBuf: ArrayBuffer;
  try {
    decryptedBuf = await cryptoObj.subtle.decrypt(
      { name: 'AES-GCM', iv: ivCopy },
      key,
      ctCopy
    );
  } catch {
    throw new Error('Incorrect passphrase or corrupted ciphertext - decryption failed.');
  }

  const decodedText = new TextDecoder().decode(decryptedBuf);
  const parsed = JSON.parse(decodedText) as Partial<EncryptedVaultPayload>;
  if (!parsed || !Array.isArray(parsed.memos)) {
    throw new Error('Decrypted vault payload is malformed.');
  }
  return parsed.memos;
}

export function parseEncryptedVaultEnvelopeJson(
  raw: string | null
): EncryptedVaultEnvelope | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<EncryptedVaultEnvelope>;
    if (
      parsed &&
      parsed.version === 1 &&
      parsed.algorithm === 'AES-GCM' &&
      parsed.kdf === 'PBKDF2-SHA256' &&
      typeof parsed.iterations === 'number' &&
      parsed.iterations >= 1000 &&
      typeof parsed.saltB64 === 'string' &&
      typeof parsed.ivB64 === 'string' &&
      typeof parsed.ciphertextB64 === 'string' &&
      typeof parsed.memoCount === 'number' &&
      typeof parsed.updatedAt === 'string'
    ) {
      return {
        version: 1,
        algorithm: 'AES-GCM',
        keyLengthBits: 256,
        kdf: 'PBKDF2-SHA256',
        iterations: parsed.iterations,
        saltB64: parsed.saltB64,
        ivB64: parsed.ivB64,
        ciphertextB64: parsed.ciphertextB64,
        memoCount: parsed.memoCount,
        updatedAt: parsed.updatedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function parseTagString(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(',')) {
    const clean = part.trim().replace(/^#/, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(clean);
    }
  }
  return tags.slice(0, 6);
}

export function filterMemosForInspector(
  memos: SecureAnnotationMemo[],
  options: {
    corporationId: string;
    selectedEntityId: string;
    scope: 'entity' | 'leadership' | 'corporation';
    categoryFilter?: 'all' | MemoCategory;
    searchQuery?: string;
  }
): SecureAnnotationMemo[] {
  const q = (options.searchQuery ?? '').trim().toLowerCase();
  return memos
    .filter((memo) => {
      if (memo.corporationId !== options.corporationId) return false;
      if (options.scope === 'entity' && memo.subjectEntityId !== options.selectedEntityId) {
        return false;
      }
      if (
        options.scope === 'leadership' &&
        memo.subjectType !== 'executive' &&
        memo.subjectType !== 'board'
      ) {
        return false;
      }
      if (
        options.categoryFilter &&
        options.categoryFilter !== 'all' &&
        memo.category !== options.categoryFilter
      ) {
        return false;
      }
      if (q) {
        const hay = [
          memo.title,
          memo.body,
          memo.subjectName,
          ...memo.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createSecureMemoRecord(input: {
  corporationId: string;
  subjectEntityId: string;
  subjectName: string;
  subjectType: EntityType;
  title: string;
  body: string;
  category: MemoCategory;
  classification: MemoClassification;
  confidenceLevel: MemoConfidenceLevel;
  tags: string[];
  nowIso?: string;
}): SecureAnnotationMemo {
  const now = input.nowIso ?? new Date().toISOString();
  const id = `memo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    corporationId: input.corporationId,
    subjectEntityId: input.subjectEntityId,
    subjectName: input.subjectName,
    subjectType: input.subjectType,
    title: input.title.trim(),
    body: input.body.trim(),
    category: input.category,
    classification: input.classification,
    confidenceLevel: input.confidenceLevel,
    tags: input.tags,
    createdAt: now,
    updatedAt: now,
  };
}
