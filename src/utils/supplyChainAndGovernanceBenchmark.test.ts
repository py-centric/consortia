import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  buildSupplyChainFlow,
  classifySupplyChainMedium,
  filterSupplyChainByMedium,
} from './supplyChainFlow.ts';
import {
  buildGovernanceBenchmarkMatrix,
  MAX_BENCHMARK_CORPS,
  MIN_BENCHMARK_CORPS,
  pickDefaultBenchmarkCorporationIds,
} from './governanceBenchmark.ts';

test('buildSupplyChainFlow provides valid DAG, regional trade partners, and goods/services counts across all corporations', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 20);

  for (const corp of INITIAL_CORPORATIONS) {
    const model = buildSupplyChainFlow(corp, 'value');
    assert.ok(model.nodes.length >= 4, `${corp.id} should have at least 4 nodes`);
    assert.ok(model.links.length >= 3, `${corp.id} should have at least 3 links`);
    assert.equal(
      model.goodsCorridorCount + model.servicesCorridorCount,
      model.corridorCount,
      `${corp.id} goods + services counts must equal total corridor count`
    );
    assert.ok(
      model.regionalTradePartners.length >= 2,
      `${corp.id} should map upstream and downstream regional trade partners`
    );

    const hasUpstream = model.regionalTradePartners.some((p) => p.direction === 'upstream');
    const hasDownstream = model.regionalTradePartners.some((p) => p.direction === 'downstream');
    assert.ok(hasUpstream && hasDownstream, `${corp.id} should include both upstream and downstream regional partners`);

    for (const link of model.links) {
      assert.ok(
        model.nodes[link.source].stage < model.nodes[link.target].stage,
        `${corp.id} links must satisfy strict DAG ordering`
      );
      assert.ok(link.value > 0, `${corp.id} link values must be positive`);
      assert.ok(
        link.flowMedium === 'goods' || link.flowMedium === 'services',
        `${corp.id} flowMedium must be goods or services`
      );
    }
  }
});

test('filterSupplyChainByMedium cleanly re-indexes nodes and preserves valid DAG links', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet);

  const full = buildSupplyChainFlow(alphabet, 'value');
  assert.ok(full.goodsCorridorCount > 0, 'Alphabet should have hardware/goods corridors');
  assert.ok(full.servicesCorridorCount > 0, 'Alphabet should have cloud/ad services corridors');

  const goodsOnly = filterSupplyChainByMedium(full, 'goods');
  assert.equal(goodsOnly.corridorCount, full.goodsCorridorCount);
  assert.ok(goodsOnly.links.every((l) => l.flowMedium === 'goods'));
  for (const link of goodsOnly.links) {
    assert.ok(link.source >= 0 && link.source < goodsOnly.nodes.length);
    assert.ok(link.target >= 0 && link.target < goodsOnly.nodes.length);
    assert.ok(goodsOnly.nodes[link.source].stage < goodsOnly.nodes[link.target].stage);
  }

  const servicesOnly = filterSupplyChainByMedium(full, 'services');
  assert.equal(servicesOnly.corridorCount, full.servicesCorridorCount);
  assert.ok(servicesOnly.links.every((l) => l.flowMedium === 'services'));
  for (const link of servicesOnly.links) {
    assert.ok(link.source >= 0 && link.source < servicesOnly.nodes.length);
    assert.ok(link.target >= 0 && link.target < servicesOnly.nodes.length);
    assert.ok(servicesOnly.nodes[link.source].stage < servicesOnly.nodes[link.target].stage);
  }
});

test('classifySupplyChainMedium distinguishes physical goods from digital/financial services', () => {
  assert.equal(
    classifySupplyChainMedium('EUV Lithography & Wafers', 'Silicon semiconductor hardware shipped to fabs'),
    'goods'
  );
  assert.equal(
    classifySupplyChainMedium('Cloud & Search Ads', 'Enterprise SaaS subscription and digital advertising'),
    'services'
  );
});

test('buildGovernanceBenchmarkMatrix generates accurate multi-corporation rows, bounds, leaders, and peer averages', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet);

  const defaultIds = pickDefaultBenchmarkCorporationIds(alphabet, INITIAL_CORPORATIONS);
  assert.equal(defaultIds.length, 4);
  assert.equal(defaultIds[0], 'alphabet');

  // Verify min and max bounds enforcement
  const minEnforced = buildGovernanceBenchmarkMatrix(['alphabet'], INITIAL_CORPORATIONS, 'alphabet');
  assert.equal(minEnforced.columns.length, MIN_BENCHMARK_CORPS);

  const manyIds = INITIAL_CORPORATIONS.slice(0, 10).map((c) => c.id);
  const maxEnforced = buildGovernanceBenchmarkMatrix(manyIds, INITIAL_CORPORATIONS, 'alphabet');
  assert.equal(maxEnforced.columns.length, MAX_BENCHMARK_CORPS);

  // Verify full matrix metrics across 5 diverse corporations
  const sampleIds = ['alphabet', 'siemens', 'standard-bank', 'toyota', 'bidvest'];
  const matrix = buildGovernanceBenchmarkMatrix(sampleIds, INITIAL_CORPORATIONS, 'alphabet');
  assert.equal(matrix.columns.length, 5);
  assert.ok(matrix.rows.some((r) => r.group === 'governance'));
  assert.ok(matrix.rows.some((r) => r.group === 'board-composition'));
  assert.ok(matrix.rows.some((r) => r.group === 'executive-diversity'));

  // Check overall governance score row leader accuracy
  const govRow = matrix.rows.find((r) => r.id === 'overall-governance-score');
  assert.ok(govRow);
  const maxGov = Math.max(...govRow.values.map((v) => v.rawNumber ?? 0));
  for (const cell of govRow.values) {
    assert.equal(cell.isLeader, cell.rawNumber === maxGov);
  }

  // Check board women % peer average calculation
  const womenRow = matrix.rows.find((r) => r.id === 'board-women-pct');
  assert.ok(womenRow);
  const expectedAvg =
    womenRow.values.reduce((s, v) => s + (v.rawNumber ?? 0), 0) / womenRow.values.length;
  assert.equal(matrix.peerAvgBoardWomenPct, Math.round(expectedAvg * 10) / 10);
  assert.equal(womenRow.peerAverageDisplay, `${expectedAvg.toFixed(1)}%`);

  // Verify all 22 corporations produce valid benchmark columns
  for (const corp of INITIAL_CORPORATIONS) {
    const pair = buildGovernanceBenchmarkMatrix([corp.id, 'siemens'], INITIAL_CORPORATIONS, corp.id);
    const col = pair.columns.find((c) => c.corporationId === corp.id);
    assert.ok(col, `Missing benchmark column for ${corp.id}`);
    assert.ok(col.overallGovernanceScore > 0 && col.overallGovernanceScore <= 100);
    assert.ok(col.boardSize >= 6);
    assert.ok(col.boardWomenPct > 0 && col.boardWomenPct <= 100);
    assert.ok(col.execDiversityIndex > 0 && col.execDiversityIndex <= 100);
  }
});
