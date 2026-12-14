import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import type { Corporation } from '../types/corporate.ts';
import {
  calculateAggregatedJurisdictionRisk,
  calculateAllCorporationsRisk,
} from './aggregatedRisk.ts';

test('calculateAllCorporationsRisk satisfies normalized weight and weighted-sum invariants across all corporations', () => {
  const scores = calculateAllCorporationsRisk(INITIAL_CORPORATIONS);

  assert.equal(Object.keys(scores).length, INITIAL_CORPORATIONS.length);

  for (const corp of INITIAL_CORPORATIONS) {
    const result = scores[corp.id];
    assert.ok(result, `Missing aggregated risk record for ${corp.name}`);
    assert.ok(result.unitCount > 0, `${corp.name} should aggregate at least 1 subsidiary/JV`);
    assert.ok(result.aggregatedScore >= 0 && result.aggregatedScore <= 100);

    const weightSum = result.contributions.reduce((acc, c) => acc + c.weightPct, 0);
    assert.ok(
      Math.abs(weightSum - 100) <= 0.5,
      `${corp.name} normalized weights should sum to ~100% (got ${weightSum})`
    );

    const contribSum = result.contributions.reduce((acc, c) => acc + c.weightedContribution, 0);
    assert.ok(
      Math.abs(contribSum - result.aggregatedScore) <= 0.5,
      `${corp.name} weighted contributions (${contribSum}) should sum to aggregatedScore (${result.aggregatedScore})`
    );

    assert.ok(result.topRiskDriver);
    assert.equal(result.topRiskDriver.entityId, result.contributions[0].entityId);
  }
});

test('calculateAggregatedJurisdictionRisk produces accurate expected ratings across low, moderate, and high risk corporations', () => {
  const toyota = INITIAL_CORPORATIONS.find((c) => c.id === 'toyota')!;
  const toyotaRisk = calculateAggregatedJurisdictionRisk(toyota);
  assert.equal(toyotaRisk.aggregatedScore, 24);
  assert.equal(toyotaRisk.band, 'low');

  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus')!;
  const airbusRisk = calculateAggregatedJurisdictionRisk(airbus);
  // (82*100 + 82*50 + 82*37.5 + 52*100 + 52*100) / 387.5 = 66.5
  assert.equal(airbusRisk.aggregatedScore, 66.5);
  assert.equal(airbusRisk.band, 'moderate');
  assert.equal(airbusRisk.highRiskUnitCount, 3);

  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const stlaRisk = calculateAggregatedJurisdictionRisk(stellantis);
  // (89*51 + 54*100 + 52*100 + 52*100 + 52*100 + 52*45) / 496 = 56.2
  assert.equal(stlaRisk.aggregatedScore, 56.2);
  assert.equal(stlaRisk.highRiskUnitCount, 1);

  const samsung = INITIAL_CORPORATIONS.find((c) => c.id === 'samsung')!;
  const samsungRisk = calculateAggregatedJurisdictionRisk(samsung);
  assert.equal(samsungRisk.band, 'elevated');
  assert.ok(samsungRisk.aggregatedScore >= 70);
});

test('calculateAggregatedJurisdictionRisk dynamically updates when a high-risk subsidiary is added', () => {
  const toyota = INITIAL_CORPORATIONS.find((c) => c.id === 'toyota')!;
  const baseline = calculateAggregatedJurisdictionRisk(toyota);

  const mutatedToyota: Corporation = {
    ...toyota,
    entities: [
      ...toyota.entities,
      {
        id: 'toy-custom-offshore',
        name: 'Toyota Cayman Treasury Ltd.',
        type: 'subsidiary',
        roleOrSector: 'Offshore Treasury',
        jurisdiction: 'Grand Cayman, Cayman Islands',
        summary: 'Offshore financing vehicle.',
        ownershipPct: 100,
      },
    ],
    edges: [
      ...toyota.edges,
      {
        id: 'te-custom-offshore',
        source: toyota.rootEntityId,
        target: 'toy-custom-offshore',
        kind: 'owns',
        label: '100% Owned',
        ownershipPct: 100,
      },
    ],
  };

  const updated = calculateAggregatedJurisdictionRisk(mutatedToyota);
  assert.ok(
    updated.aggregatedScore > baseline.aggregatedScore + 10,
    `Expected Cayman Islands subsidiary to raise score significantly (${baseline.aggregatedScore} -> ${updated.aggregatedScore})`
  );
  assert.equal(updated.highRiskUnitCount, 1);
  assert.equal(updated.topRiskDriver?.entityId, 'toy-custom-offshore');
});

test('calculateAggregatedJurisdictionRisk falls back cleanly when a corporation has zero subsidiaries', () => {
  const soloCorp: Corporation = {
    ...INITIAL_CORPORATIONS[0],
    id: 'solo-test',
    entities: [INITIAL_CORPORATIONS[0].entities[0]],
    edges: [],
  };

  const result = calculateAggregatedJurisdictionRisk(soloCorp);
  assert.equal(result.unitCount, 0);
  assert.equal(result.contributions.length, 0);
  assert.equal(result.aggregatedScore, 58); // Delaware, United States root fallback
});
