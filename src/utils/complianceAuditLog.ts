import type { CorporateEntity, Corporation } from '../types/corporate';

export type AuditFramework = 'ISO' | 'GDPR' | 'ESG' | 'Governance' | 'Sanctions';

export type AuditActionType =
  | 'CERTIFICATION_STATUS_CHANGE'
  | 'CERTIFICATION_ADDED'
  | 'CERTIFICATION_REMOVED'
  | 'REGULATORY_ATTESTATION'
  | 'BASELINE_VERIFICATION';

export interface ComplianceAuditEntry {
  id: string;
  sequence: number;
  timestampIso: string;
  actor: string;
  corporationId: string;
  entityId: string;
  entityName: string;
  framework: AuditFramework;
  actionType: AuditActionType;
  summary: string;
  previousValue?: string;
  newValue: string;
  prevHash: string;
  entryHash: string;
}

export type ComplianceAuditLogStore = Record<string, ComplianceAuditEntry[]>;

export const COMPLIANCE_AUDIT_LOG_STORAGE_KEY =
  'consortia:compliance-audit-log-v1';

export const AUDIT_GENESIS_HASH =
  '0000000000000000000000000000000000000000000000000000000000000000';

// Pure synchronous SHA-256 (FIPS 180-4) so browser & Node unit tests share identical cryptographic hashes
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

export function canonicalizeAuditPayload(
  entry: Omit<ComplianceAuditEntry, 'entryHash'>
): string {
  return JSON.stringify({
    id: entry.id,
    sequence: entry.sequence,
    timestampIso: entry.timestampIso,
    actor: entry.actor,
    corporationId: entry.corporationId,
    entityId: entry.entityId,
    entityName: entry.entityName,
    framework: entry.framework,
    actionType: entry.actionType,
    summary: entry.summary,
    previousValue: entry.previousValue ?? null,
    newValue: entry.newValue,
    prevHash: entry.prevHash,
  });
}

export function computeAuditEntryHash(
  entry: Omit<ComplianceAuditEntry, 'entryHash'>
): string {
  return sha256Hex(canonicalizeAuditPayload(entry));
}

export interface AppendAuditEntryInput {
  actor: string;
  corporationId: string;
  entityId: string;
  entityName: string;
  framework: AuditFramework;
  actionType: AuditActionType;
  summary: string;
  previousValue?: string;
  newValue: string;
  timestampIso?: string;
  id?: string;
}

export function appendComplianceAuditEntry(
  chain: ComplianceAuditEntry[],
  input: AppendAuditEntryInput
): ComplianceAuditEntry[] {
  const previous = chain[chain.length - 1];
  const sequence = previous ? previous.sequence + 1 : 1;
  const prevHash = previous ? previous.entryHash : AUDIT_GENESIS_HASH;
  const timestampIso = input.timestampIso ?? new Date().toISOString();
  const id =
    input.id ?? `audit-${input.entityId}-${sequence}-${timestampIso.slice(0, 19)}`;

  const unsigned: Omit<ComplianceAuditEntry, 'entryHash'> = {
    id,
    sequence,
    timestampIso,
    actor: input.actor.trim() || 'Compliance Officer',
    corporationId: input.corporationId,
    entityId: input.entityId,
    entityName: input.entityName,
    framework: input.framework,
    actionType: input.actionType,
    summary: input.summary.trim(),
    previousValue: input.previousValue,
    newValue: input.newValue.trim(),
    prevHash,
  };

  const entryHash = computeAuditEntryHash(unsigned);
  return [...chain, { ...unsigned, entryHash }];
}

export interface AuditChainVerificationResult {
  isValid: boolean;
  totalEntries: number;
  verifiedCount: number;
  brokenIndex: number | null;
  brokenReason: string | null;
  headHash: string;
}

export function verifyComplianceAuditChain(
  entries: ComplianceAuditEntry[]
): AuditChainVerificationResult {
  if (entries.length === 0) {
    return {
      isValid: true,
      totalEntries: 0,
      verifiedCount: 0,
      brokenIndex: null,
      brokenReason: null,
      headHash: AUDIT_GENESIS_HASH,
    };
  }

  let expectedPrevHash = AUDIT_GENESIS_HASH;
  let verifiedCount = 0;

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry.sequence !== i + 1) {
      return {
        isValid: false,
        totalEntries: entries.length,
        verifiedCount,
        brokenIndex: i,
        brokenReason: `Sequence discontinuity at record #${i + 1} (found #${entry.sequence}).`,
        headHash: entries[entries.length - 1].entryHash,
      };
    }

    if (entry.prevHash !== expectedPrevHash) {
      return {
        isValid: false,
        totalEntries: entries.length,
        verifiedCount,
        brokenIndex: i,
        brokenReason: `Broken prevHash link at record #${entry.sequence}.`,
        headHash: entries[entries.length - 1].entryHash,
      };
    }

    const { entryHash, ...unsigned } = entry;
    const recomputed = computeAuditEntryHash(unsigned);
    if (recomputed !== entryHash) {
      return {
        isValid: false,
        totalEntries: entries.length,
        verifiedCount,
        brokenIndex: i,
        brokenReason: `SHA-256 digest mismatch at record #${entry.sequence}.`,
        headHash: entries[entries.length - 1].entryHash,
      };
    }

    expectedPrevHash = entryHash;
    verifiedCount += 1;
  }

  return {
    isValid: true,
    totalEntries: entries.length,
    verifiedCount,
    brokenIndex: null,
    brokenReason: null,
    headHash: expectedPrevHash,
  };
}

/**
 * Deterministically seeds a verifiable baseline regulatory audit chain for any entity,
 * then appends any persisted user-triggered events while maintaining strict hash continuity.
 */
export function buildEntityComplianceAuditChain(
  entity: CorporateEntity,
  corporation: Corporation,
  store: ComplianceAuditLogStore = {}
): ComplianceAuditEntry[] {
  const key = `${corporation.id}::${entity.id}`;
  const persisted = store[key];
  if (persisted && persisted.length > 0) {
    return persisted;
  }

  let chain: ComplianceAuditEntry[] = [];

  chain = appendComplianceAuditEntry(chain, {
    id: `seed-${entity.id}-1`,
    timestampIso: '2025-11-18T09:15:00.000Z',
    actor: 'Automated Sanctions & Registry Engine',
    corporationId: corporation.id,
    entityId: entity.id,
    entityName: entity.name,
    framework: 'Sanctions',
    actionType: 'BASELINE_VERIFICATION',
    summary: `Initial OFAC / EU / UNSC / UK OFSI screening logged for ${entity.jurisdiction} legal domicile.`,
    previousValue: 'Unscreened',
    newValue: 'Clear · Verified',
  });

  chain = appendComplianceAuditEntry(chain, {
    id: `seed-${entity.id}-2`,
    timestampIso: '2026-01-12T14:30:00.000Z',
    actor: 'BSI / DNV External Assessor',
    corporationId: corporation.id,
    entityId: entity.id,
    entityName: entity.name,
    framework: 'ISO',
    actionType: 'REGULATORY_ATTESTATION',
    summary: `ISO/IEC 27001:2022 surveillance audit controls registered under ${corporation.shortName} group scope.`,
    previousValue: 'Annual Review Due',
    newValue: 'Controls Attested',
  });

  chain = appendComplianceAuditEntry(chain, {
    id: `seed-${entity.id}-3`,
    timestampIso: '2026-02-24T11:05:00.000Z',
    actor: 'Group Data Protection Officer',
    corporationId: corporation.id,
    entityId: entity.id,
    entityName: entity.name,
    framework: 'GDPR',
    actionType: 'REGULATORY_ATTESTATION',
    summary:
      'GDPR Art. 30 Records of Processing Activities (RoPA) and cross-border transfer SCC review archived.',
    previousValue: 'Q4 2025 Revision',
    newValue: 'Q1 2026 Signed',
  });

  chain = appendComplianceAuditEntry(chain, {
    id: `seed-${entity.id}-4`,
    timestampIso: '2026-04-03T16:40:00.000Z',
    actor: 'ESG Assurance Committee',
    corporationId: corporation.id,
    entityId: entity.id,
    entityName: entity.name,
    framework: 'ESG',
    actionType: 'REGULATORY_ATTESTATION',
    summary:
      'EU CSRD double-materiality & UNGP human-rights supply-chain due diligence packet sealed.',
    previousValue: 'Draft Disclosure',
    newValue: 'Limited Assurance Filed',
  });

  return chain;
}

export function parseComplianceAuditLogStore(
  raw: string | null | undefined
): ComplianceAuditLogStore {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: ComplianceAuditLogStore = {};
    for (const [key, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      const validEntries = list.filter(
        (item): item is ComplianceAuditEntry =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as ComplianceAuditEntry).id === 'string' &&
          typeof (item as ComplianceAuditEntry).sequence === 'number' &&
          typeof (item as ComplianceAuditEntry).timestampIso === 'string' &&
          typeof (item as ComplianceAuditEntry).entryHash === 'string' &&
          typeof (item as ComplianceAuditEntry).prevHash === 'string' &&
          typeof (item as ComplianceAuditEntry).summary === 'string'
      );
      if (validEntries.length > 0) {
        clean[key] = validEntries;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function formatShortHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

export function formatAuditTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}
