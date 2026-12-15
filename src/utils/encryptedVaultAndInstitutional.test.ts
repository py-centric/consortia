import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import {
  createSecureMemoRecord,
  decryptMemoVault,
  encryptMemoVault,
  evaluatePassphraseStrength,
  filterMemosForInspector,
  parseEncryptedVaultEnvelopeJson,
  parseTagString,
} from './encryptedMemoVault';
import {
  buildGraphInstitutionalFundMap,
  getInstitutionalOwnershipProfile,
  matchInstitutionalFundEntity,
} from './institutionalOwnership';

test('AES-256-GCM encrypted memo vault round-trips memos and never leaks plaintext into ciphertext', async () => {
  const memo = createSecureMemoRecord({
    corporationId: 'alphabet',
    subjectEntityId: 'alph-pichai',
    subjectName: 'Sundar Pichai',
    subjectType: 'executive',
    title: 'Q3 Board Succession Alignment',
    body: 'Confidential intelligence on AI capex committee voting alignment and executive retention.',
    category: 'executive-intel',
    classification: 'board-sensitive',
    confidenceLevel: 'corroborated',
    tags: ['AI Capex', 'Board Vote'],
    nowIso: '2026-12-14T12:00:00.000Z',
  });

  const envelope = await encryptMemoVault([memo], 'UltraSecret2026!', {
    iterations: 10_000,
    nowIso: '2026-12-14T12:00:00.000Z',
  });

  assert.equal(envelope.algorithm, 'AES-GCM');
  assert.equal(envelope.keyLengthBits, 256);
  assert.equal(envelope.kdf, 'PBKDF2-SHA256');
  assert.equal(envelope.memoCount, 1);

  const serialized = JSON.stringify(envelope);
  assert.equal(serialized.includes('Sundar Pichai'), false);
  assert.equal(serialized.includes('Q3 Board Succession Alignment'), false);
  assert.equal(serialized.includes('Confidential intelligence'), false);

  const parsedEnvelope = parseEncryptedVaultEnvelopeJson(serialized);
  assert.ok(parsedEnvelope);

  const decrypted = await decryptMemoVault(parsedEnvelope, 'UltraSecret2026!');
  assert.equal(decrypted.length, 1);
  assert.equal(decrypted[0].title, 'Q3 Board Succession Alignment');
  assert.equal(decrypted[0].subjectEntityId, 'alph-pichai');
  assert.deepEqual(decrypted[0].tags, ['AI Capex', 'Board Vote']);
});

test('encrypted memo vault rejects wrong passphrase and tampered ciphertext', async () => {
  const memo = createSecureMemoRecord({
    corporationId: 'berkshire',
    subjectEntityId: 'brk-abel',
    subjectName: 'Greg Abel',
    subjectType: 'executive',
    title: 'Capital Allocation Mandate',
    body: 'Private briefing on post-transition liquidity posture.',
    category: 'board-dynamics',
    classification: 'restricted',
    confidenceLevel: 'verified',
    tags: ['Capital'],
  });

  const envelope = await encryptMemoVault([memo], 'CorrectHorse99!', {
    iterations: 10_000,
  });

  await assert.rejects(
    () => decryptMemoVault(envelope, 'WrongPassphrase!'),
    /decryption failed/i
  );

  // Tamper with one character in the ciphertext
  const flippedChar = envelope.ciphertextB64[0] === 'A' ? 'B' : 'A';
  const tampered = {
    ...envelope,
    ciphertextB64: flippedChar + envelope.ciphertextB64.slice(1),
  };

  await assert.rejects(
    () => decryptMemoVault(tampered, 'CorrectHorse99!'),
    /decryption failed/i
  );
});

test('passphrase strength evaluator, tag parser, and memo filtering behave deterministically', () => {
  assert.equal(evaluatePassphraseStrength('1234').isValid, false);
  assert.equal(evaluatePassphraseStrength('simple').isValid, true);
  assert.equal(evaluatePassphraseStrength('Consortia#2026Vault').score, 4);

  assert.deepEqual(
    parseTagString('#Proxy, board-vote, proxy,  AI Capex ,'),
    ['Proxy', 'board-vote', 'AI Capex']
  );

  const m1 = createSecureMemoRecord({
    corporationId: 'alphabet',
    subjectEntityId: 'alph-pichai',
    subjectName: 'Sundar Pichai',
    subjectType: 'executive',
    title: 'CEO Note',
    body: 'Body 1',
    category: 'executive-intel',
    classification: 'confidential',
    confidenceLevel: 'verified',
    tags: ['CEO'],
    nowIso: '2026-12-14T10:00:00.000Z',
  });
  const m2 = createSecureMemoRecord({
    corporationId: 'alphabet',
    subjectEntityId: 'alph-page',
    subjectName: 'Larry Page',
    subjectType: 'board',
    title: 'Voting Control Note',
    body: 'Class B voting alignment',
    category: 'voting-alignment',
    classification: 'board-sensitive',
    confidenceLevel: 'corroborated',
    tags: ['Class B'],
    nowIso: '2026-12-14T11:00:00.000Z',
  });

  const entityOnly = filterMemosForInspector([m1, m2], {
    corporationId: 'alphabet',
    selectedEntityId: 'alph-pichai',
    scope: 'entity',
  });
  assert.equal(entityOnly.length, 1);
  assert.equal(entityOnly[0].id, m1.id);

  const allLeadership = filterMemosForInspector([m1, m2], {
    corporationId: 'alphabet',
    selectedEntityId: 'alph-pichai',
    scope: 'leadership',
  });
  assert.equal(allLeadership.length, 2);
  // Sorted newest first
  assert.equal(allLeadership[0].id, m2.id);
});

test('institutional ownership highlights BlackRock, Vanguard, Berkshire Hathaway, and top ETF constituents', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  const berkshire = INITIAL_CORPORATIONS.find((c) => c.id === 'berkshire');
  assert.ok(alphabet);
  assert.ok(berkshire);

  const alphProfile = getInstitutionalOwnershipProfile(alphabet);
  assert.equal(alphProfile.isPubliclyListed, true);
  assert.ok(alphProfile.fundStakes.some((s) => s.fundKey === 'vanguard' && s.isFlagshipFund));
  assert.ok(alphProfile.fundStakes.some((s) => s.fundKey === 'blackrock' && s.isFlagshipFund));
  assert.ok(alphProfile.etfConstituents.some((e) => e.ticker === 'VOO'));
  assert.ok(alphProfile.etfConstituents.some((e) => e.ticker === 'SPY'));
  assert.ok(alphProfile.etfConstituents.some((e) => e.ticker === 'QQQ'));

  // Graph node detector matches BlackRock and Vanguard on Alphabet
  const graphFundMap = buildGraphInstitutionalFundMap(alphabet);
  assert.ok(graphFundMap.has('alph-vanguard'));
  assert.ok(graphFundMap.has('alph-blackrock'));
  assert.equal(graphFundMap.get('alph-vanguard')?.isFlagshipFund, true);

  // Berkshire Hathaway highlights XLF #1 weight and Vanguard/BlackRock/Berkshire stakes
  const brkProfile = getInstitutionalOwnershipProfile(berkshire);
  assert.ok(brkProfile.fundStakes.some((s) => s.fundKey === 'berkshire' && s.isFlagshipFund));
  assert.ok(brkProfile.fundStakes.some((s) => s.fundKey === 'vanguard' && s.isFlagshipFund));
  assert.ok(brkProfile.fundStakes.some((s) => s.fundKey === 'blackrock' && s.isFlagshipFund));
  assert.ok(brkProfile.etfConstituents.some((e) => e.ticker === 'XLF' && e.weightPct > 10));

  // Subsidiary look-through exposure computes effective parent stake
  const waymo = alphabet.entities.find((e) => e.id === 'alph-waymo');
  assert.ok(waymo);
  const waymoProfile = getInstitutionalOwnershipProfile(alphabet, waymo);
  assert.ok(waymoProfile.lookThroughContext);
  assert.equal(waymoProfile.lookThroughContext.effectiveParentStakePct, 82);

  // Custom added Berkshire Hathaway partner entity is detected as flagship fund
  const customMatch = matchInstitutionalFundEntity({
    id: 'custom-brk',
    name: 'Berkshire Hathaway Inc.',
    type: 'partner',
    roleOrSector: 'Institutional Value Holding',
    jurisdiction: 'United States',
    summary: 'Strategic equity position',
    ownershipPct: 9.4,
  });
  assert.ok(customMatch);
  assert.equal(customMatch.fundKey, 'berkshire');
  assert.equal(customMatch.isFlagshipFund, true);

  // Operating subsidiary named Berkshire Hathaway Energy must NOT be tagged as an investment fund
  const bheSubsidiary = berkshire.entities.find((e) => /energy/i.test(e.name));
  assert.ok(bheSubsidiary);
  assert.equal(matchInstitutionalFundEntity(bheSubsidiary, berkshire.edges), null);
});
