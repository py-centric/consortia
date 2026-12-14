import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  buildEntityLogoPrompt,
  extractEntityMonogram,
  shouldGeneratePlaceholderLogo,
} from './entityLogoGenerator.ts';
import {
  matchAlertToCorporationEntity,
  mergeStreamedComplianceAlerts,
  parseGroundedComplianceAlertsResponse,
} from './complianceAlertsStream.ts';

test('buildEntityLogoPrompt embeds entity name and sector cleanly', () => {
  const prompt = buildEntityLogoPrompt({
    entityName: 'Google DeepMind',
    roleOrSector: 'Frontier AI Research Lab',
    corporationSector: 'Technology & AI Infrastructure',
    entityType: 'subsidiary',
  });

  assert.ok(prompt.includes('Google DeepMind'));
  assert.ok(prompt.includes('Frontier AI Research Lab'));
  assert.ok(prompt.includes('Technology & AI Infrastructure'));
});

test('extractEntityMonogram and shouldGeneratePlaceholderLogo handle branded vs unbranded entities', () => {
  assert.equal(extractEntityMonogram('Alphabet Inc.'), 'AL');
  assert.equal(extractEntityMonogram('Google DeepMind'), 'GD');
  assert.equal(shouldGeneratePlaceholderLogo({ brandImageUrl: undefined }), true);
  assert.equal(shouldGeneratePlaceholderLogo({ brandImageUrl: '' }), true);
  assert.equal(
    shouldGeneratePlaceholderLogo({ brandImageUrl: 'https://example.com/logo.png' }),
    false
  );
  assert.equal(
    shouldGeneratePlaceholderLogo({ brandImageUrl: undefined }, 'data:image/png;base64,abc'),
    false
  );
});

test('parseGroundedComplianceAlertsResponse normalizes regulatory filings and links grounding URLs', () => {
  const raw = JSON.stringify([
    {
      filingCode: 'Form 8-K',
      authority: 'SEC EDGAR',
      jurisdiction: 'United States',
      severity: 'critical',
      title: 'Alphabet files Form 8-K disclosing DOJ Remedies Ruling Appeal Notice',
      summary: 'Current report detailing procedural timeline following antitrust remedies order.',
      complianceImplication: 'Requires Board Audit & Compliance Committee disclosure review.',
      filedAtLabel: 'Dec 2, 2026',
      sourceName: 'SEC EDGAR',
    },
    {
      filingCode: 'DMA Notice',
      authority: 'European Commission',
      jurisdiction: 'European Union',
      severity: 'material',
      title: 'EC Digital Markets Act interoperability compliance update submitted',
      summary: 'Annual gatekeeper compliance report covering Search and Android APIs.',
      complianceImplication: 'Coordinate EU DMA compliance sign-off.',
      filedAtLabel: 'Nov 28, 2026',
      sourceName: 'European Commission',
    },
  ]);

  const chunks = [
    {
      web: {
        uri: 'https://www.sec.gov/edgar/browse/?CIK=0001652044',
        title: 'SEC EDGAR Filing Directory - Alphabet Inc.',
      },
    },
    {
      web: {
        uri: 'https://digital-markets-act.ec.europa.eu/reports',
        title: 'European Commission DMA Compliance Reports',
      },
    },
  ];

  const parsed = parseGroundedComplianceAlertsResponse(
    raw,
    chunks,
    ['Alphabet Inc. SEC 8-K 10-K recent filings'],
    'Alphabet Inc.',
    'GOOGL',
    new Date('2026-12-02T16:00:00Z')
  );

  assert.equal(parsed.alerts.length, 2);
  assert.equal(parsed.alerts[0].filingCode, 'Form 8-K');
  assert.equal(parsed.alerts[0].severity, 'critical');
  assert.equal(parsed.alerts[0].sourceUrl, 'https://www.sec.gov/edgar/browse/?CIK=0001652044');
  assert.equal(parsed.alerts[1].sourceUrl, 'https://digital-markets-act.ec.europa.eu/reports');
  assert.equal(parsed.sources.length, 2);
});

test('mergeStreamedComplianceAlerts deduplicates and prepends newly discovered filings', () => {
  const t1 = new Date('2026-12-02T16:00:00Z');
  const t2 = new Date('2026-12-02T16:01:00Z');

  const initial = parseGroundedComplianceAlertsResponse(
    JSON.stringify([
      {
        filingCode: 'Form 10-Q',
        authority: 'SEC EDGAR',
        jurisdiction: 'United States',
        title: 'Q3 Quarterly Report Filed',
        summary: 'Quarterly financial statements.',
      },
    ]),
    undefined,
    undefined,
    'Alphabet Inc.',
    'GOOGL',
    t1
  ).alerts;

  const secondPoll = parseGroundedComplianceAlertsResponse(
    JSON.stringify([
      {
        filingCode: 'Form 8-K',
        authority: 'SEC EDGAR',
        jurisdiction: 'United States',
        title: 'Material Board Governance Amendment Disclosed',
        summary: 'New charter amendment filing.',
      },
      {
        filingCode: 'Form 10-Q',
        authority: 'SEC EDGAR',
        jurisdiction: 'United States',
        title: 'Q3 Quarterly Report Filed',
        summary: 'Quarterly financial statements.',
      },
    ]),
    undefined,
    undefined,
    'Alphabet Inc.',
    'GOOGL',
    t2
  ).alerts;

  const merged = mergeStreamedComplianceAlerts(initial, secondPoll);
  assert.equal(merged.newCount, 1);
  assert.equal(merged.mergedAlerts.length, 2);
  assert.equal(merged.mergedAlerts[0].filingCode, 'Form 8-K');
  assert.equal(merged.mergedAlerts[1].detectedAt, t1.toISOString());
});

test('matchAlertToCorporationEntity maps filing jurisdiction and entity mentions accurately', () => {
  const alphabet = INITIAL_CORPORATIONS[0];
  const matchedUk = matchAlertToCorporationEntity(
    {
      title: 'Google DeepMind UK AI Governance Assurance Filing',
      summary: 'Submitted to UK regulators.',
      jurisdiction: 'United Kingdom',
    },
    alphabet
  );
  assert.equal(matchedUk.entityId, 'alph-deepmind');

  const fallbackRoot = matchAlertToCorporationEntity(
    {
      title: 'Global Annual Proxy Statement',
      summary: 'Board election disclosures.',
      jurisdiction: 'Antarctica',
    },
    alphabet
  );
  assert.equal(fallbackRoot.entityId, alphabet.rootEntityId);
});
