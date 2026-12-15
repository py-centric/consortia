import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { INITIAL_IPO_CALENDAR_ENTRIES } from '../data/ipoCalendar';
import {
  computeCorporationEntityEsgMap,
  scoreToEntityEsgGrade,
  summarizeEntityEsgDistribution,
} from './entityEsgRating';
import {
  buildIpoCalendarCsv,
  buildIpoMonthCalendarGrid,
  computeIpoCalendarMetrics,
  filterIpoEntries,
  parseCustomIpoEntries,
  parseWatchedIpoIds,
  sortIpoEntries,
  summarizeIpoMonths,
} from './ipoCalendar';
import { getEnrichedCorporationWithNestedStructure } from './nestedStructure';
import { computeGraphRiskHeatmap } from './riskHeatmap';
import {
  clampRiskRange,
  DEFAULT_RISK_SCORE_RANGE,
  filterGraphByRiskScoreRange,
  findRiskMatchingEntityIds,
  HIGH_RISK_ISOLATION_THRESHOLD,
  isRiskRangeActive,
  summarizeRiskRangeStats,
} from './riskRangeFilter';

test('riskRangeFilter isolates high-risk entities accurately and preserves full graph at 0-100', () => {
  const mtn = getEnrichedCorporationWithNestedStructure(
    INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group')!
  );
  const heatmap = computeGraphRiskHeatmap(mtn);

  // Default 0-100 range is inactive and keeps all entities
  assert.equal(isRiskRangeActive(DEFAULT_RISK_SCORE_RANGE), false);
  const unfiltered = filterGraphByRiskScoreRange(
    mtn.entities,
    mtn.edges,
    heatmap,
    DEFAULT_RISK_SCORE_RANGE
  );
  assert.equal(unfiltered.isFiltered, false);
  assert.equal(unfiltered.entities.length, mtn.entities.length);

  // Inverted bounds clamp & swap safely
  assert.deepEqual(clampRiskRange(80, 30), { min: 30, max: 80 });
  assert.deepEqual(clampRiskRange(-15, 140), { min: 0, max: 100 });

  // High-risk isolation strictly retains only entities at or above the recommended high-risk threshold
  const stats = summarizeRiskRangeStats(mtn, heatmap);
  const highRiskRange = { min: stats.recommendedHighRiskThreshold, max: 100 };
  assert.equal(isRiskRangeActive(highRiskRange), true);
  const isolated = filterGraphByRiskScoreRange(
    mtn.entities,
    mtn.edges,
    heatmap,
    highRiskRange
  );
  assert.equal(isolated.isFiltered, true);
  assert.ok(isolated.entities.length > 0, 'MTN should have high-risk entities in range');
  assert.ok(
    isolated.entities.length < mtn.entities.length,
    'High-risk filter must exclude lower-risk entities'
  );
  for (const entity of isolated.entities) {
    const score = heatmap.byEntityId.get(entity.id)?.exposureScore ?? 0;
    assert.ok(
      score >= stats.recommendedHighRiskThreshold,
      `${entity.name} exposure ${score} should be >= ${stats.recommendedHighRiskThreshold}`
    );
  }
  for (const edge of isolated.edges) {
    assert.ok(isolated.matchingEntityIds.has(edge.source));
    assert.ok(isolated.matchingEntityIds.has(edge.target));
  }

  // Verify fixed HIGH_RISK_ISOLATION_THRESHOLD (36) isolates elevated/critical subset on Airbus
  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus')!;
  const airbusHeat = computeGraphRiskHeatmap(airbus);
  const airbusHigh = filterGraphByRiskScoreRange(
    airbus.entities,
    airbus.edges,
    airbusHeat,
    { min: HIGH_RISK_ISOLATION_THRESHOLD, max: 100 }
  );
  assert.ok(airbusHigh.entities.length > 0 && airbusHigh.entities.length < airbus.entities.length);

  // Impossible threshold 99-100 returns clean empty result
  const empty = filterGraphByRiskScoreRange(mtn.entities, mtn.edges, heatmap, {
    min: 99,
    max: 100,
  });
  assert.equal(empty.entities.length, 0);
  assert.equal(empty.edges.length, 0);

  // Risk stats and matching IDs helper remain consistent
  const matchingIds = findRiskMatchingEntityIds(mtn, heatmap, highRiskRange);
  assert.equal(matchingIds.length, stats.recommendedHighRiskCount);
});

test('computeCorporationEntityEsgMap assigns valid ESG ratings to all subsidiaries and joint ventures', () => {
  for (const baseCorp of INITIAL_CORPORATIONS) {
    const corp = getEnrichedCorporationWithNestedStructure(baseCorp);
    const esgMap = computeCorporationEntityEsgMap(corp);

    const eligibleEntities = corp.entities.filter(
      (e) => e.type === 'subsidiary' || e.type === 'partner'
    );
    const nonEligibleEntities = corp.entities.filter(
      (e) => e.type !== 'subsidiary' && e.type !== 'partner'
    );

    assert.equal(
      esgMap.size,
      eligibleEntities.length,
      `${corp.name} should compute ESG ratings for every subsidiary & joint venture/partner`
    );

    for (const entity of eligibleEntities) {
      const rating = esgMap.get(entity.id);
      assert.ok(rating, `Missing ESG rating for ${entity.name}`);
      assert.ok(rating.score >= 18 && rating.score <= 98);
      assert.ok(rating.eScore >= 18 && rating.eScore <= 98);
      assert.ok(rating.sScore >= 18 && rating.sScore <= 98);
      assert.ok(rating.gScore >= 18 && rating.gScore <= 98);
      assert.equal(rating.grade, scoreToEntityEsgGrade(rating.score));
      assert.ok(rating.primaryDriver.length > 0);
    }

    for (const entity of nonEligibleEntities) {
      assert.equal(esgMap.has(entity.id), false);
    }

    const summary = summarizeEntityEsgDistribution(esgMap);
    assert.equal(summary.totalRated, eligibleEntities.length);
  }
});

test('IPO calendar filters, sorts, builds calendar grids, computes metrics, and exports CSV cleanly', () => {
  assert.ok(INITIAL_IPO_CALENDAR_ENTRIES.length >= 12);

  const watched = new Set(['ipo-paypay-softbank', 'ipo-stripe-global']);
  const metrics = computeIpoCalendarMetrics(INITIAL_IPO_CALENDAR_ENTRIES, watched);
  assert.equal(metrics.totalCount, INITIAL_IPO_CALENDAR_ENTRIES.length);
  assert.equal(metrics.watchedCount, 2);
  assert.ok(metrics.totalTargetRaiseUsdB > 30);
  assert.ok(metrics.totalImpliedValuationUsdB > 400);

  // Filter by status & search
  const jseDeals = filterIpoEntries(INITIAL_IPO_CALENDAR_ENTRIES, {
    query: '',
    status: 'all',
    exchange: 'JSE',
    region: 'all',
    watchlistOnly: false,
    watchedIds: watched,
  });
  assert.ok(jseDeals.length >= 2, 'Should include JSE offerings');
  assert.ok(jseDeals.every((e) => e.exchange === 'JSE'));

  const watchlistDeals = filterIpoEntries(INITIAL_IPO_CALENDAR_ENTRIES, {
    query: '',
    status: 'all',
    exchange: 'all',
    region: 'all',
    watchlistOnly: true,
    watchedIds: watched,
  });
  assert.equal(watchlistDeals.length, 2);

  // Sort by valuation descending (ascending=true for valuation puts largest first)
  const byValuation = sortIpoEntries(INITIAL_IPO_CALENDAR_ENTRIES, 'valuation', true);
  assert.ok(byValuation[0].impliedValuationUsdB >= byValuation[1].impliedValuationUsdB);

  // Month grid for December 2026 (monthIndex 11) maps Dec 18 PayPay & Dec 10 Medline
  const decCells = buildIpoMonthCalendarGrid(2026, 11, INITIAL_IPO_CALENDAR_ENTRIES);
  assert.ok(decCells.length === 35 || decCells.length === 42);
  const dec18 = decCells.find((c) => c.isoDate === '2026-12-18');
  assert.ok(dec18);
  assert.ok(dec18.entries.some((e) => e.proposedTicker === 'PPAY'));

  const monthSummaries = summarizeIpoMonths(INITIAL_IPO_CALENDAR_ENTRIES);
  assert.ok(monthSummaries.some((m) => m.monthKey === '2026-12' && m.count >= 4));

  // CSV export includes BOM, headers, and all rows
  const csv = buildIpoCalendarCsv(jseDeals);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Proposed Ticker'));
  assert.ok(csv.includes('OPT'));

  // Storage parsers handle malformed JSON safely
  assert.deepEqual(parseWatchedIpoIds('not-json'), []);
  assert.deepEqual(parseWatchedIpoIds('["a","b",123]'), ['a', 'b']);
  assert.deepEqual(parseCustomIpoEntries('bad'), []);
});
