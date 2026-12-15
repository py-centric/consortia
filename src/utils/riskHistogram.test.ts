import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { computeGraphRiskHeatmap } from './riskHeatmap';
import {
  computeRiskHistogramBuckets,
  describeRiskRangeLabel,
  RISK_TIER_BANDS,
} from './riskRangeFilter';

test('computeRiskHistogramBuckets accounts for every entity in the corporation', () => {
  const corp = INITIAL_CORPORATIONS[0];
  const heatmap = computeGraphRiskHeatmap(corp);
  const buckets = computeRiskHistogramBuckets(corp, heatmap, 10);

  assert.equal(buckets.length, 10);
  const totalCount = buckets.reduce((sum, b) => sum + b.count, 0);
  assert.equal(totalCount, corp.entities.length);
  assert.equal(buckets[0].min, 0);
  assert.equal(buckets[buckets.length - 1].max, 100);
});

test('describeRiskRangeLabel returns human-readable tier names for presets and custom bands', () => {
  assert.equal(describeRiskRangeLabel({ min: 0, max: 100 }).tierName, 'All Levels');
  assert.equal(describeRiskRangeLabel({ min: 0, max: 20 }).tierName, 'Low');
  assert.equal(describeRiskRangeLabel({ min: 21, max: 35 }).tierName, 'Moderate');
  assert.equal(describeRiskRangeLabel({ min: 36, max: 55 }).tierName, 'Elevated');
  assert.equal(describeRiskRangeLabel({ min: 56, max: 100 }).tierName, 'Critical');
  assert.equal(describeRiskRangeLabel({ min: 40, max: 100 }).tierName, 'Elevated-Critical');
  assert.equal(RISK_TIER_BANDS.length, 5);
});
