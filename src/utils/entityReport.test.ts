import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';
import { buildEntityReportData, buildEntityReportFilename } from './entityReport.ts';
import { findMatchingEntityIds } from './graphQueries.ts';

test('findMatchingEntityIds highlights matching subsidiaries, roles, jurisdictions, and affiliations', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;

  assert.deepEqual(findMatchingEntityIds(alphabet.entities, '   '), []);

  const deepmindMatches = findMatchingEntityIds(alphabet.entities, 'DeepMind');
  assert.ok(deepmindMatches.includes('alph-deepmind'));
  assert.ok(deepmindMatches.includes('alph-hassabis'));

  const waymoMatches = findMatchingEntityIds(alphabet.entities, 'autonomous');
  assert.ok(waymoMatches.includes('alph-waymo'));

  const ukMatches = findMatchingEntityIds(alphabet.entities, 'London');
  assert.ok(ukMatches.includes('alph-deepmind'));
});

test('buildEntityReportData compiles complete hierarchy, executives, risk profile, and offerings for a subsidiary', () => {
  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus')!;
  const defence = airbus.entities.find((e) => e.id === 'air-defence')!;
  const aggRisk = calculateAggregatedJurisdictionRisk(airbus);
  const report = buildEntityReportData(airbus, defence, aggRisk, new Date('2026-12-01T12:00:00Z'));

  assert.equal(report.entity.name, 'Airbus Defence & Space');
  assert.equal(report.hierarchy.ownershipPath.hops, 1);
  assert.equal(report.hierarchy.ownershipPath.effectiveOwnershipPct, 100);
  assert.ok(
    report.hierarchy.childUnits.some((u) => u.entityId === 'air-ariane') &&
      report.hierarchy.childUnits.some((u) => u.entityId === 'air-mbda'),
    'Child JVs ArianeGroup and MBDA should be listed in hierarchy'
  );

  // Parent holding executives & board should populate governance oversight section
  assert.ok(
    report.leadership.parentLeaders.some((l) => l.entityId === 'air-faury'),
    'Group CEO Guillaume Faury should appear under parent executive oversight'
  );
  assert.ok(
    report.leadership.parentLeaders.some((l) => l.entityId === 'air-obermann'),
    'Board Chair René Obermann should appear under parent governance oversight'
  );

  // Risk profile should reflect High Risk (82 / 100) + weighted impact on corporation aggregated risk
  assert.equal(report.riskProfile.isHighRisk, true);
  assert.equal(report.riskProfile.entityRiskScore, 82);
  assert.equal(report.riskProfile.corporationAggregatedRisk.aggregatedScore, 66.5);
  assert.ok(report.riskProfile.unitContribution);
  assert.ok(report.riskProfile.unitContribution.weightedContribution > 20);
});

test('buildEntityReportData includes direct leadership and product divisions for Google DeepMind', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const deepmind = alphabet.entities.find((e) => e.id === 'alph-deepmind')!;
  const report = buildEntityReportData(alphabet, deepmind);

  assert.equal(report.hierarchy.ownershipPath.hops, 2);
  assert.equal(report.hierarchy.ownershipPath.effectiveOwnershipPct, 100);
  assert.ok(
    report.leadership.directLeaders.some((l) => l.entityId === 'alph-hassabis'),
    'Demis Hassabis should appear as direct leader of Google DeepMind'
  );
  assert.ok(
    report.productDivisions.length >= 1,
    'Google DeepMind report should include its Frontier AI product division'
  );

  const filename = buildEntityReportFilename(alphabet, deepmind);
  assert.equal(filename, 'consortia-alphabet-google-deepmind-dossier.pdf');
});
