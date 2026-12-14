import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { CORPORATION_PRODUCTS } from '../data/products.ts';
import {
  CORPORATION_TIMELINES,
  getUpcomingCorporateEvents,
} from '../data/timelines.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';
import { buildJurisdictionHeatmap } from './geospatialHeatmap.ts';
import { computeJurisdictionHeatMap } from './graphColoring.ts';
import { computeGlobalInterlocks } from './graphQueries.ts';
import { buildProjectedRiskTrend } from './projectedRiskTrend.ts';

test('South African corporate library includes 10 JSE groups with products, timelines, geospatial mapping, and PIC interlocks', () => {
  const saCorps = INITIAL_CORPORATIONS.filter((c) => c.country === 'South Africa');
  assert.equal(saCorps.length, 10, `Expected 10 South African corporations, got ${saCorps.length}`);

  const expectedIds = [
    'naspers',
    'standard-bank',
    'mtn-group',
    'sasol',
    'firstrand',
    'shoprite',
    'anglo-american-sa',
    'vodacom',
    'discovery',
    'bidvest',
  ];
  for (const id of expectedIds) {
    const corp = saCorps.find((c) => c.id === id);
    assert.ok(corp, `Expected South African corporation ${id}`);
    assert.ok(corp.ticker.endsWith('.JO'), `${corp.name} should carry a JSE .JO ticker`);
    assert.ok(CORPORATION_PRODUCTS[corp.id], `${corp.name} should define a products catalog`);
    assert.ok(
      (CORPORATION_TIMELINES[corp.id]?.length ?? 0) >= 5,
      `${corp.name} should have at least 5 historical timeline events`
    );
    assert.ok(
      getUpcomingCorporateEvents(corp.id).length >= 2,
      `${corp.name} should have upcoming 12-month timeline events`
    );
  }

  // Geospatial heatmap should map South Africa (ISO 710 / ZA) with substantial entity concentration
  const saHeatmap = buildJurisdictionHeatmap(saCorps);
  const zaEntry = saHeatmap.countries.find((c) => c.isoAlpha2 === 'ZA');
  assert.ok(zaEntry, 'Geospatial heatmap should resolve South Africa (ZA)');
  assert.equal(zaEntry.isoNumeric, '710');
  assert.ok(zaEntry.entityCount >= 60, `Expected >= 60 South African entities, got ${zaEntry.entityCount}`);

  // Cross-company PIC interlock should connect South African JSE blue-chips
  const interlocks = computeGlobalInterlocks(INITIAL_CORPORATIONS);
  const picGroup = interlocks.find((g) => g.key === 'pic-south-africa');
  assert.ok(picGroup, 'Expected Public Investment Corporation (PIC) interlock group');
  assert.ok(picGroup.appearances.length >= 9, `Expected PIC across >= 9 SA corps, got ${picGroup.appearances.length}`);
});

test('buildProjectedRiskTrend produces 12 bounded monthly points driven by baseline risk and upcoming timeline events for all corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const aggRisk = calculateAggregatedJurisdictionRisk(corp);
    const upcoming = getUpcomingCorporateEvents(corp.id);
    assert.ok(upcoming.length >= 2, `${corp.name} must have upcoming 12-month events`);

    // Verify all upcoming relatedEntityId references are valid
    for (const ev of upcoming) {
      if (ev.relatedEntityId) {
        assert.ok(
          corp.entities.some((e) => e.id === ev.relatedEntityId),
          `${corp.name} upcoming event ${ev.id} references unknown entity ${ev.relatedEntityId}`
        );
      }
    }

    const trend = buildProjectedRiskTrend(corp, aggRisk, upcoming);
    assert.equal(trend.points.length, 12, 'Projected risk trend should span 12 monthly points');
    assert.equal(trend.points[0].baselineScore, trend.currentScore);
    assert.ok(trend.catalysts.length >= 2, `${corp.name} should plot >= 2 timeline catalysts`);

    for (const pt of trend.points) {
      assert.ok(pt.projectedScore >= 0 && pt.projectedScore <= 100);
      assert.ok(pt.baselineScore >= 0 && pt.baselineScore <= 100);
      assert.ok(pt.stressScore >= 0 && pt.stressScore <= 100);
      assert.ok(pt.lowerBound <= pt.projectedScore && pt.projectedScore <= pt.upperBound);
    }
  }

  // Spot-check MTN Group: Nigeria tariff review (+5.2) pushes peak above baseline, while later divestiture relieves risk
  const mtn = INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group')!;
  const mtnRisk = calculateAggregatedJurisdictionRisk(mtn);
  const mtnTrend = buildProjectedRiskTrend(mtn, mtnRisk, getUpcomingCorporateEvents('mtn-group'));
  assert.ok(mtnTrend.peakScore > mtnTrend.currentScore, 'MTN upcoming regulatory catalyst should lift peak risk');
  assert.ok(mtnTrend.stressMonth12Score >= mtnTrend.month12Score, 'Stress case should be >= base forecast');
});

test('computeJurisdictionHeatMap computes valid continuous thermal intensity metrics for all nodes', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const heat = computeJurisdictionHeatMap(corp);
    assert.equal(heat.byEntityId.size, corp.entities.length);
    assert.ok(heat.averageHeat > 0 && heat.averageHeat <= 100);
    assert.ok(heat.peakHeat >= heat.averageHeat);
    assert.ok(heat.peakEntityName.length > 0);

    for (const nodeHeat of heat.byEntityId.values()) {
      assert.ok(nodeHeat.heatIntensity >= 0.15 && nodeHeat.heatIntensity <= 1);
      assert.ok(nodeHeat.haloRadius >= 80 && nodeHeat.haloRadius <= 160);
      assert.match(nodeHeat.haloCoreHex, /^#[0-9A-F]{6}$/i);
    }
  }

  // MTN Nigeria (85, critical) must have strictly greater heat intensity and halo radius than MTN SA (55, warm)
  const mtn = INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group')!;
  const mtnHeat = computeJurisdictionHeatMap(mtn);
  const nigeria = mtnHeat.byEntityId.get('mtn-nigeria')!;
  const sa = mtnHeat.byEntityId.get('mtn-sa')!;
  assert.equal(nigeria.heatBand, 'critical');
  assert.equal(sa.heatBand, 'warm');
  assert.ok(nigeria.riskScore > sa.riskScore);
  assert.ok(nigeria.haloRadius > sa.haloRadius);
});
