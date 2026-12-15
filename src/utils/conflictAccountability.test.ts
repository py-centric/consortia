import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFLICT_ACCOUNTABILITY_RECORDS } from '../data/conflictAccountability';
import {
  filterConflictAccountabilityRecords,
  getConflictRecordsForEntity,
  isSafeExternalHttpsUrl,
  parseCustomConflictRecords,
} from './conflictAccountability';

test('CONFLICT_ACCOUNTABILITY_RECORDS includes Microsoft, Palantir, Alphabet, and verified HTTPS references', () => {
  const msft = CONFLICT_ACCOUNTABILITY_RECORDS.find((r) =>
    r.companyName.toLowerCase().includes('microsoft')
  );
  const pltr = CONFLICT_ACCOUNTABILITY_RECORDS.find((r) =>
    r.companyName.toLowerCase().includes('palantir')
  );
  assert.ok(msft, 'Microsoft cloud compute record should be present');
  assert.ok(pltr, 'Palantir military AI record should be present');

  for (const rec of CONFLICT_ACCOUNTABILITY_RECORDS) {
    assert.ok(rec.reportedConcerns.length > 40, `${rec.id} must have attributed reported concerns`);
    assert.ok(rec.companyResponse.length > 40, `${rec.id} must include official company response`);
    assert.ok(rec.references.length >= 2, `${rec.id} must have >=2 external references`);
    for (const ref of rec.references) {
      assert.equal(
        isSafeExternalHttpsUrl(ref.url),
        true,
        `${rec.id} reference URL must be safe HTTPS: ${ref.url}`
      );
    }
  }
});

test('filterConflictAccountabilityRecords and getConflictRecordsForEntity resolve accurately', () => {
  const palantirMatches = filterConflictAccountabilityRecords(
    CONFLICT_ACCOUNTABILITY_RECORDS,
    { query: 'palantir' }
  );
  assert.equal(palantirMatches.length, 1);
  assert.equal(palantirMatches[0].sectorCategory, 'Military AI & Intelligence');

  const cloudCompute = filterConflictAccountabilityRecords(
    CONFLICT_ACCOUNTABILITY_RECORDS,
    { sector: 'Cloud & AI Compute' }
  );
  assert.ok(cloudCompute.length >= 3);

  const alphabetLinked = getConflictRecordsForEntity('alphabet', 'alpha-root');
  assert.ok(alphabetLinked.length >= 1);
  assert.ok(alphabetLinked[0].companyName.includes('Alphabet'));
});

test('parseCustomConflictRecords filters out unsafe non-HTTPS URLs', () => {
  assert.equal(isSafeExternalHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalHttpsUrl('http://insecure.example.com'), false);
  assert.equal(isSafeExternalHttpsUrl('https://www.ohchr.org/en/business'), true);

  const raw = JSON.stringify([
    {
      id: 'custom-1',
      companyName: 'Example Defense Corp',
      sectorCategory: 'Defense & Aerospace',
      conflictTheater: 'Regional Conflict',
      contractOrActivity: 'Surveillance Hardware',
      timeframe: '2025',
      oversightStatus: 'UN / NGO Investigation',
      reportedConcerns: 'Attributed NGO inquiry.',
      companyResponse: 'Company states compliance with export controls.',
      references: [
        { label: 'Bad', publisher: 'X', url: 'javascript:alert(1)' },
        { label: 'UN', publisher: 'OHCHR', url: 'https://www.ohchr.org/en/business' },
      ],
    },
  ]);

  const parsed = parseCustomConflictRecords(raw);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].references.length, 1);
  assert.equal(parsed[0].references[0].url, 'https://www.ohchr.org/en/business');
});
