import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { buildExecutiveTurnoverSummary } from './executiveTurnover.ts';
import { buildSupplyChainFlow } from './supplyChainFlow.ts';

test('buildExecutiveTurnoverSummary computes 5-year C-suite and board churn series for all tracked corporations', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 21, `Expected >= 21 corporations, got ${INITIAL_CORPORATIONS.length}`);

  for (const corp of INITIAL_CORPORATIONS) {
    const summary = buildExecutiveTurnoverSummary(corp);
    assert.equal(summary.corporationId, corp.id);
    assert.equal(summary.years.length, 5, `${corp.id} must have 5 annual points`);
    assert.deepEqual(
      summary.years.map((y) => y.year),
      [2022, 2023, 2024, 2025, 2026]
    );
    assert.ok(summary.fiveYearAvgChurnPct >= 0 && summary.fiveYearAvgChurnPct <= 40);
    assert.ok(summary.totalTransitionsCount >= 4);
    assert.ok(summary.cSuiteAvgTenureYears >= 1);
    assert.ok(summary.boardAvgTenureYears >= 1);
    assert.equal(summary.notableTransitions.length, 5);

    for (const pt of summary.years) {
      assert.ok(pt.cSuiteChurnPct >= 0 && pt.cSuiteChurnPct <= 50);
      assert.ok(pt.boardChurnPct >= 0 && pt.boardChurnPct <= 50);
      assert.ok(pt.totalChurnPct >= 0 && pt.totalChurnPct <= 50);
      assert.equal(pt.totalChanges, pt.cSuiteChanges + pt.boardChanges);
      assert.ok(pt.keyTransitions.length >= 1);
    }
  }
});

test('buildExecutiveTurnoverSummary reflects high-turnover transition years accurately', () => {
  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const berkshire = INITIAL_CORPORATIONS.find((c) => c.id === 'berkshire')!;

  const stlaTurnover = buildExecutiveTurnoverSummary(stellantis);
  const brkTurnover = buildExecutiveTurnoverSummary(berkshire);

  assert.equal(stlaTurnover.peakYearLabel, '2024');
  assert.ok(stlaTurnover.fiveYearAvgChurnPct > brkTurnover.fiveYearAvgChurnPct);
  assert.equal(brkTurnover.stabilityBand, 'High Continuity');
});

test('buildSupplyChainFlow constructs strict DAG Sankey graphs with real subsidiary entities for all 18 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const valueFlow = buildSupplyChainFlow(corp, 'value');
    const materialFlow = buildSupplyChainFlow(corp, 'material');

    for (const model of [valueFlow, materialFlow]) {
      assert.ok(model.nodes.length >= 6, `${corp.id} needs >=6 Sankey nodes`);
      assert.ok(model.links.length >= 6, `${corp.id} needs >=6 Sankey links`);
      assert.ok(model.subsidiaryNodeCount >= 2, `${corp.id} needs >=2 mapped subsidiary nodes`);
      assert.ok(model.interSubsidiaryLinksCount >= 1, `${corp.id} needs inter-subsidiary flow`);
      assert.ok(model.totalThroughputValue > 0);
      assert.ok(model.topCorridors.length >= 3);

      // Verify strict DAG (source stage < target stage, valid bounds, positive flow values)
      const entityIds = new Set(corp.entities.map((e) => e.id));
      for (const node of model.nodes) {
        if (node.entityId) {
          assert.ok(
            entityIds.has(node.entityId),
            `${corp.id} Sankey node references unknown entity ${node.entityId}`
          );
        }
      }

      for (const link of model.links) {
        assert.ok(link.source >= 0 && link.source < model.nodes.length);
        assert.ok(link.target >= 0 && link.target < model.nodes.length);
        assert.ok(link.value > 0, `${corp.id} Sankey link must have positive value`);
        assert.ok(
          model.nodes[link.source].stage < model.nodes[link.target].stage,
          `${corp.id} Sankey link must flow strictly forward to preserve DAG`
        );
      }
    }
  }
});
