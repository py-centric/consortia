import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import {
  appendComplianceAuditEntry,
  AUDIT_GENESIS_HASH,
  buildEntityComplianceAuditChain,
  parseComplianceAuditLogStore,
  sha256Hex,
  verifyComplianceAuditChain,
} from './complianceAuditLog';

test('sha256Hex matches standard FIPS 180-4 test vectors', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('buildEntityComplianceAuditChain seeds valid verifiable SHA-256 chains across corporations', () => {
  const alphabet = INITIAL_CORPORATIONS[0];
  const root = alphabet.entities.find((e) => e.id === alphabet.rootEntityId)!;
  const chain = buildEntityComplianceAuditChain(root, alphabet);

  assert.ok(chain.length >= 4);
  assert.equal(chain[0].prevHash, AUDIT_GENESIS_HASH);
  const verification = verifyComplianceAuditChain(chain);
  assert.equal(verification.isValid, true);
  assert.equal(verification.verifiedCount, chain.length);
  assert.equal(verification.brokenIndex, null);
});

test('appendComplianceAuditEntry links prevHash and verifyComplianceAuditChain catches tampering', () => {
  const corp = INITIAL_CORPORATIONS[0];
  const entity = corp.entities[1];
  const base = buildEntityComplianceAuditChain(entity, corp);

  const extended = appendComplianceAuditEntry(base, {
    actor: 'Chief Compliance Officer',
    corporationId: corp.id,
    entityId: entity.id,
    entityName: entity.name,
    framework: 'ISO',
    actionType: 'CERTIFICATION_STATUS_CHANGE',
    summary: 'Updated ISO/IEC 27001:2022 status to Certified',
    previousValue: 'In Progress',
    newValue: 'Certified',
    timestampIso: '2026-06-15T10:00:00.000Z',
  });

  assert.equal(extended.length, base.length + 1);
  assert.equal(extended[extended.length - 1].prevHash, base[base.length - 1].entryHash);
  assert.equal(verifyComplianceAuditChain(extended).isValid, true);

  // Tamper with an earlier entry's summary and verify chain catches the mismatch
  const tampered = extended.map((entry, idx) =>
    idx === 1 ? { ...entry, summary: 'Altered regulatory attestation' } : entry
  );
  const tamperedResult = verifyComplianceAuditChain(tampered);
  assert.equal(tamperedResult.isValid, false);
  assert.equal(tamperedResult.brokenIndex, 1);

  // Round-trip storage parsing resilience
  const raw = JSON.stringify({ [`${corp.id}::${entity.id}`]: extended });
  const parsed = parseComplianceAuditLogStore(raw);
  assert.equal(parsed[`${corp.id}::${entity.id}`].length, extended.length);
  assert.deepEqual(parseComplianceAuditLogStore('not-json'), {});
});
