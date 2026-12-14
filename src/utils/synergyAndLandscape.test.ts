import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { buildMarketLandscape } from './marketLandscape.ts';
import { extractHistoricalMaDeals, simulateMaSynergy } from './maSynergy.ts';

test('simulateMaSynergy computes bounded cost savings, revenue uplift, and quarterly curves for all tracked corporations', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 21, `Expected >= 21 corporations, got ${INITIAL_CORPORATIONS.length}`);

  for (const corp of INITIAL_CORPORATIONS) {
    const result = simulateMaSynergy(corp, {
      integrationDepthPct: 72,
      crossSellIntensityPct: 60,
      horizonMonths: 24,
    });

    assert.equal(result.corporationId, corp.id);
    assert.ok(result.integrationReadinessScore >= 30 && result.integrationReadinessScore <= 98);
    assert.ok(result.baselineRevenueCents > 0n);
    assert.ok(result.annualCostSavingsCents > 0n, `${corp.id} cost savings should be positive`);
    assert.ok(result.annualRevenueUpliftCents > 0n, `${corp.id} revenue uplift should be positive`);
    assert.ok(result.revenueGrowthPct > 0 && result.revenueGrowthPct < 15);
    assert.equal(result.horizonCurve.length, 8, `${corp.id} 24m horizon must have 8 quarters`);
    assert.equal(result.synergyDrivers.length, 5);

    const deals = extractHistoricalMaDeals(corp.id);
    assert.equal(result.historicalDeals.length, deals.length);
  }
});

test('simulateMaSynergy responds monotonically to integration depth, cross-sell intensity, and subsidiary target scope', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;

  const conservative = simulateMaSynergy(alphabet, {
    integrationDepthPct: 30,
    crossSellIntensityPct: 25,
    horizonMonths: 12,
  });

  const aggressive = simulateMaSynergy(alphabet, {
    integrationDepthPct: 92,
    crossSellIntensityPct: 90,
    horizonMonths: 36,
  });

  assert.equal(conservative.horizonCurve.length, 4);
  assert.equal(aggressive.horizonCurve.length, 12);
  assert.ok(aggressive.annualCostSavingsCents > conservative.annualCostSavingsCents);
  assert.ok(aggressive.annualRevenueUpliftCents > conservative.annualRevenueUpliftCents);
  assert.ok(aggressive.historicalDeals.length >= 2, 'Alphabet should reference YouTube/DeepMind deals');

  const focusedWaymo = simulateMaSynergy(alphabet, {
    integrationDepthPct: 72,
    crossSellIntensityPct: 60,
    horizonMonths: 24,
    targetSubsidiaryId: 'alph-waymo',
  });

  const portfolioScope = simulateMaSynergy(alphabet, {
    integrationDepthPct: 72,
    crossSellIntensityPct: 60,
    horizonMonths: 24,
    targetSubsidiaryId: 'portfolio',
  });

  assert.ok(focusedWaymo.totalAnnualSynergyCents < portfolioScope.totalAnnualSynergyCents);
  assert.ok(focusedWaymo.targetScopeLabel.includes('Waymo'));
});

test('buildMarketLandscape plots every tracked corporation with primary industry competitors and valid quadrant crosshairs', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const innovationLandscape = buildMarketLandscape(corp, 'innovation');
    const resilienceLandscape = buildMarketLandscape(corp, 'resilience');

    assert.ok(innovationLandscape.points.length >= 5, `${corp.id} needs >=5 landscape points`);
    assert.equal(innovationLandscape.subjectPoint.marketSharePct, corp.marketSharePct);
    assert.equal(innovationLandscape.subjectPoint.isSubject, true);
    assert.ok(innovationLandscape.xDomainMaxPct >= corp.marketSharePct);
    assert.ok(innovationLandscape.subjectShareRank >= 1);
    assert.ok(innovationLandscape.subjectYRank >= 1);
    assert.ok(innovationLandscape.nearestRival.id !== corp.id);

    const totalInQuadrants = Object.values(innovationLandscape.quadrantCounts).reduce(
      (s, c) => s + c,
      0
    );
    assert.equal(totalInQuadrants, innovationLandscape.points.length);

    assert.equal(resilienceLandscape.axisMetric, 'resilience');
    assert.equal(
      resilienceLandscape.subjectPoint.yValue,
      resilienceLandscape.subjectPoint.resilienceScore
    );
  }

  const alphDeals = extractHistoricalMaDeals('alphabet');
  assert.ok(alphDeals.some((d) => d.id === 'alph-ma-android'), 'Merged Android Inc. M&A deal should feed M&A Synergy');
  assert.ok(alphDeals.some((d) => d.id === 'alph-ma-htc-pixel'), 'Merged HTC Pixel team M&A deal should feed M&A Synergy');

  const openai = INITIAL_CORPORATIONS.find((c) => c.id === 'openai')!;
  const openaiLandscape = buildMarketLandscape(openai, 'innovation');
  assert.ok(openaiLandscape.points.some((p) => p.linkedCorporationId === 'alphabet'));
  const openaiSynergy = simulateMaSynergy(openai, {
    integrationDepthPct: 75,
    crossSellIntensityPct: 65,
    horizonMonths: 24,
  });
  assert.ok(openaiSynergy.historicalDeals.length >= 4);
});
