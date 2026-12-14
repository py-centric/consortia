import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import type { CorporateEntity } from '../types/corporate.ts';
import { computeEsgPerformance } from './esgPerformance.ts';
import {
  buildPortfolioComparison,
  parseMoneyToUsdCents,
} from './portfolioComparison.ts';
import {
  isRegulatoryUpdateLinkedToAlert,
  parseGroundedRegulatoryResponse,
} from './regulatoryCompliance.ts';
import {
  screenCorporationSanctions,
  screenEntityAgainstSanctions,
} from './sanctionsScreening.ts';

test('screenEntityAgainstSanctions flags OFAC/EU jurisdiction and alias matches while clearing clean entities', () => {
  const cleanEntity: CorporateEntity = {
    id: 'test-clean',
    name: 'Nordic Grid Technologies',
    type: 'subsidiary',
    roleOrSector: 'Renewable Transmission',
    jurisdiction: 'Munich, Germany',
    summary: 'Grid engineering unit operating in Germany.',
  };
  const cleanRes = screenEntityAgainstSanctions(cleanEntity);
  assert.equal(cleanRes.hasPotentialMatch, false);
  assert.equal(cleanRes.status, 'clear');

  const sanctionedEntity: CorporateEntity = {
    id: 'test-sanctioned',
    name: 'Rosneft Marine Logistics',
    type: 'partner',
    roleOrSector: 'Energy Shipping',
    jurisdiction: 'Moscow, Russia',
    summary: 'Cross-border crude logistics entity.',
  };
  const flaggedRes = screenEntityAgainstSanctions(sanctionedEntity);
  assert.equal(flaggedRes.hasPotentialMatch, true);
  assert.equal(flaggedRes.status, 'high-confidence-match');
  assert.ok(flaggedRes.authorities.includes('OFAC'));
  assert.ok(flaggedRes.highestConfidence >= 90);

  // Check built-in library screening detects known watchlist/export-control nexus entities
  const naspers = INITIAL_CORPORATIONS.find((c) => c.id === 'naspers')!;
  const naspersScreening = screenCorporationSanctions(naspers);
  assert.ok(naspersScreening.flaggedCount >= 1);
  assert.equal(naspersScreening.resultsByEntityId['npn-tencent'].hasPotentialMatch, true);
});

test('parseGroundedRegulatoryResponse parses JSON, attaches safe URLs, rejects unsafe URLs, and links to risk alerts', () => {
  const raw = `\`\`\`json
  [
    {
      "regulator": "OFAC",
      "jurisdiction": "United States",
      "title": "OFAC updates cross-border correspondent screening guidance",
      "summary": "New compliance expectations for subsidiary beneficial ownership checks.",
      "impactLevel": "high",
      "publishedLabel": "Nov 2026",
      "sourceName": "U.S. Treasury",
      "sourceUrl": "javascript:alert(1)"
    },
    {
      "regulator": "ESMA",
      "jurisdiction": "European Union",
      "title": "ESMA CSRD & governance reporting timetable",
      "summary": "Updated taxonomy validation rules for dual-listed EU issuers.",
      "impactLevel": "moderate",
      "publishedLabel": "Nov 2026",
      "sourceName": "ESMA"
    }
  ]
  \`\`\``;

  const chunks = [
    { web: { uri: 'https://home.treasury.gov/policy-issues/ofac', title: 'U.S. Treasury OFAC Updates' } },
    { web: { uri: 'https://www.esma.europa.eu/press-news', title: 'ESMA Press Releases' } },
  ];

  const parsed = parseGroundedRegulatoryResponse(raw, chunks, ['OFAC guidance'], 'Alphabet Inc.', 'GOOGL');
  assert.equal(parsed.updates.length, 2);
  assert.equal(parsed.updates[0].impactLevel, 'high');
  assert.equal(parsed.updates[0].sourceUrl, 'https://home.treasury.gov/policy-issues/ofac');
  assert.equal(parsed.updates[1].sourceUrl, 'https://www.esma.europa.eu/press-news');

  assert.equal(
    isRegulatoryUpdateLinkedToAlert(parsed.updates[0], 'Moscow, Russia', 'United States'),
    true
  );
});

test('buildPortfolioComparison parses global market caps into USD bigint cents and compares risk & subsidiary distribution', () => {
  assert.equal(parseMoneyToUsdCents('$2.14T'), 214_000_000_000_000n);
  assert.equal(parseMoneyToUsdCents('¥36.8T ($242B)'), 24_200_000_000_000n);
  assert.ok(parseMoneyToUsdCents('€334.2B') > 35_000_000_000_000n);

  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const mtn = INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group')!;
  const cmp = buildPortfolioComparison(alphabet, mtn);

  assert.equal(cmp.corpA.marketCapCents, 214_000_000_000_000n);
  assert.equal(cmp.corpB.marketCapCents, 1_020_000_000_000n);
  assert.ok(cmp.marketCapRatio !== null && cmp.marketCapRatio > 200);
  assert.equal(cmp.lowerRiskName, 'Alphabet');
  assert.equal(cmp.riskAndSubsidiaryChartData.length, 5);
  assert.equal(cmp.subsidiaryTierChartData.length, 6);
});

test('computeEsgPerformance generates bounded E, S, G scores and tiered progress levels for all 18 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const esg = computeEsgPerformance(corp, INITIAL_CORPORATIONS);
    assert.equal(esg.pillars.length, 3);
    assert.ok(esg.compositeScore >= 20 && esg.compositeScore <= 98);
    for (const pillar of esg.pillars) {
      assert.ok(pillar.score >= 20 && pillar.score <= 98);
      assert.ok(pillar.tierIndex >= 1 && pillar.tierIndex <= 4);
      assert.equal(pillar.subMetrics.length, 3);
    }
  }

  const sasol = INITIAL_CORPORATIONS.find((c) => c.id === 'sasol')!;
  const standardBank = INITIAL_CORPORATIONS.find((c) => c.id === 'standard-bank')!;
  const sasolEsg = computeEsgPerformance(sasol, INITIAL_CORPORATIONS);
  const sbkEsg = computeEsgPerformance(standardBank, INITIAL_CORPORATIONS);

  const sasolEnv = sasolEsg.pillars.find((p) => p.key === 'environmental')!;
  const sbkEnv = sbkEsg.pillars.find((p) => p.key === 'environmental')!;
  assert.equal(sasolEnv.tier, 'Watchlist');
  assert.equal(sbkEnv.tier, 'Leader');
});
