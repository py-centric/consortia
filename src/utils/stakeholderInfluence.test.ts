import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { parseGroundedNewsResponse, sanitizeHttpUrl } from './newsTicker.ts';
import { computeStakeholderInfluence } from './stakeholderInfluence.ts';

test('computeStakeholderInfluence computes bounded 5-axis scores and 100% shares for all corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const profile = computeStakeholderInfluence(corp, INITIAL_CORPORATIONS);
    assert.equal(profile.axes.length, 5, `${corp.name} should have 5 stakeholder axes`);

    const totalShare = profile.axes.reduce((sum, a) => sum + a.estimatedSharePct, 0);
    assert.equal(totalShare, 100, `${corp.name} estimated shares must sum to 100%`);

    for (const axis of profile.axes) {
      assert.ok(
        axis.influenceScore >= 0 && axis.influenceScore <= 100,
        `${corp.name} ${axis.category} score out of range`
      );
      assert.ok(
        axis.peerAverageScore >= 0 && axis.peerAverageScore <= 100,
        `${corp.name} ${axis.category} peer average out of range`
      );
      assert.ok(axis.drivers.length >= 1, `${corp.name} ${axis.category} should list drivers`);
    }
  }
});

test('computeStakeholderInfluence differentiates sovereign, dual-class, and retail-heavy corporations', () => {
  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus')!;
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const berkshire = INITIAL_CORPORATIONS.find((c) => c.id === 'berkshire')!;

  const airbusProfile = computeStakeholderInfluence(airbus, INITIAL_CORPORATIONS);
  const alphabetProfile = computeStakeholderInfluence(alphabet, INITIAL_CORPORATIONS);
  const berkshireProfile = computeStakeholderInfluence(berkshire, INITIAL_CORPORATIONS);

  const airbusGov = airbusProfile.axes.find((a) => a.key === 'government')!;
  const alphabetGov = alphabetProfile.axes.find((a) => a.key === 'government')!;
  const alphabetMgmt = alphabetProfile.axes.find((a) => a.key === 'management')!;
  const berkshireRetail = berkshireProfile.axes.find((a) => a.key === 'retail')!;
  const airbusRetail = airbusProfile.axes.find((a) => a.key === 'retail')!;

  assert.ok(
    airbusGov.influenceScore > alphabetGov.influenceScore,
    `Airbus sovereign pact government score (${airbusGov.influenceScore}) should exceed Alphabet (${alphabetGov.influenceScore})`
  );
  assert.ok(
    alphabetMgmt.influenceScore >= 70,
    `Alphabet dual-class management influence should be >= 70 (got ${alphabetMgmt.influenceScore})`
  );
  assert.ok(
    berkshireRetail.influenceScore > airbusRetail.influenceScore,
    `Berkshire retail score (${berkshireRetail.influenceScore}) should exceed Airbus (${airbusRetail.influenceScore})`
  );
});

test('parseGroundedNewsResponse parses fenced JSON, attaches verified grounding URLs, and rejects unsafe URLs', () => {
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeHttpUrl('https://reuters.com/markets/test'), 'https://reuters.com/markets/test');

  const rawText = [
    '```json',
    JSON.stringify([
      {
        headline: 'Alphabet expands AI cloud capex following quarterly earnings beat',
        summary: 'Cloud revenue rose sharply while board approved continued data center investment.',
        category: 'financial',
        publishedLabel: 'Nov 2026',
        sourceName: 'Reuters',
      },
      {
        headline: 'Governance committee updates independent board oversight charter',
        summary: 'Alphabet revised AI safety and audit committee reporting mandates.',
        category: 'governance',
        publishedLabel: 'Oct 2026',
        sourceName: 'Financial Times',
        sourceUrl: 'javascript:evil()',
      },
    ]),
    '```',
  ].join('\n');

  const parsed = parseGroundedNewsResponse(
    rawText,
    [
      { web: { uri: 'https://www.reuters.com/technology/alphabet-cloud', title: 'Reuters: Alphabet Cloud Capex' } },
      { web: { uri: 'https://www.ft.com/content/alphabet-board-charter', title: 'Financial Times: Alphabet Board Charter' } },
    ],
    ['Alphabet Inc latest financial governance news'],
    'Alphabet Inc.',
    'GOOGL',
    new Date('2026-12-01T19:00:00Z')
  );

  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.sources.length, 2);
  assert.equal(parsed.items[0].category, 'financial');
  assert.equal(parsed.items[0].sourceUrl, 'https://www.reuters.com/technology/alphabet-cloud');
  assert.equal(parsed.items[1].category, 'governance');
  assert.equal(parsed.items[1].sourceUrl, 'https://www.ft.com/content/alphabet-board-charter');
});
