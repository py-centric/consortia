import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { buildEntityConnectivityModel } from './entityConnectivity.ts';
import { simulatePolicyImpact, type PolicyToggleKey } from './impactSimulation.ts';

import {
  buildEntityStakeholderSankey,
  formatCapitalUsdCents,
  parseFinancialToUsdCents,
} from './entityStakeholderSankey.ts';

test('simulatePolicyImpact returns exact baseline when no policies are active', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const result = simulatePolicyImpact(corp, INITIAL_CORPORATIONS, []);
    assert.equal(result.isSimulated, false);
    assert.equal(result.riskDelta, 0);
    assert.equal(result.governanceDelta, 0);
    assert.equal(result.simulatedRisk.aggregatedScore, result.baselineRisk.aggregatedScore);
    assert.equal(result.simulatedGovernance.overallScore, result.baselineGovernance.overallScore);
    assert.equal(result.policyOptions.length, 7);
    assert.equal(result.environmentalImpact.enabled, false);
    assert.equal(result.environmentalImpact.environmentalDelta, 0);
    assert.equal(result.environmentalImpact.projectedCarbonReductionPct, 0);
    assert.equal(result.simulatedGovernance.axes.length, 6);
  }
});

test('simulatePolicyImpact Sustainability & ESG Audit computes environmental impact score and adjusts Governance Maturity radar', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const sim = simulatePolicyImpact(corp, INITIAL_CORPORATIONS, ['sustainabilityEsgAudit']);
    assert.equal(sim.isSimulated, true);
    assert.equal(sim.environmentalImpact.enabled, true);
    assert.ok(
      sim.environmentalImpact.simulatedEnvironmentalScore >
        sim.environmentalImpact.baselineEnvironmentalScore,
      `Expected simulated environmental score lift for ${corp.id}`
    );
    assert.ok(sim.environmentalImpact.environmentalDelta >= 6);
    assert.ok(sim.environmentalImpact.simulatedEnvironmentalScore <= 98);
    assert.ok(
      sim.environmentalImpact.projectedCarbonReductionPct >= 18 &&
        sim.environmentalImpact.projectedCarbonReductionPct <= 48
    );
    assert.equal(sim.environmentalImpact.initiatives.length, 3);
    assert.ok(sim.governanceDelta > 0);
    assert.ok(sim.riskDelta < 0);

    // Radar should include the 7th Carbon & ESG Initiatives axis reflecting carbon-reduction initiatives
    assert.equal(sim.simulatedGovernance.axes.length, 7);
    const carbonAxis = sim.simulatedGovernance.axes.find(
      (a) => a.key === 'carbonReductionGovernance'
    );
    assert.ok(carbonAxis, `Expected carbonReductionGovernance radar axis for ${corp.id}`);
    assert.ok(carbonAxis.simulatedDelta >= 6);
    assert.ok(carbonAxis.score >= 20 && carbonAxis.score <= 98);
  }

  // Carbon-intensive issuer (Sasol) should show higher carbon-reduction headroom than already-leading Siemens
  const sasol = INITIAL_CORPORATIONS.find((c) => c.id === 'sasol');
  const siemens = INITIAL_CORPORATIONS.find((c) => c.id === 'siemens');
  assert.ok(sasol && siemens);
  const sasolSim = simulatePolicyImpact(sasol, INITIAL_CORPORATIONS, ['sustainabilityEsgAudit']);
  const siemensSim = simulatePolicyImpact(siemens, INITIAL_CORPORATIONS, ['sustainabilityEsgAudit']);
  assert.ok(
    sasolSim.environmentalImpact.projectedCarbonReductionPct >
      siemensSim.environmentalImpact.projectedCarbonReductionPct
  );
});

test('simulatePolicyImpact elevates Governance Maturity and lowers Aggregated Jurisdiction Risk when reforms are toggled', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  const mtn = INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group');
  assert.ok(alphabet && mtn);

  // Toggle Increase Board Diversity + Adopt One-Share-One-Vote on Alphabet
  const alphSim = simulatePolicyImpact(alphabet, INITIAL_CORPORATIONS, [
    'increaseBoardDiversity',
    'adoptOneShareOneVote',
  ]);
  assert.equal(alphSim.isSimulated, true);
  assert.ok(alphSim.governanceDelta > 5, `Expected strong governance lift, got ${alphSim.governanceDelta}`);

  const divAxis = alphSim.simulatedGovernance.axes.find((a) => a.key === 'boardDiversity');
  const rightsAxis = alphSim.simulatedGovernance.axes.find((a) => a.key === 'shareholderRights');
  assert.ok(divAxis && divAxis.simulatedDelta >= 6);
  assert.ok(rightsAxis && rightsAxis.simulatedDelta >= 20); // Dual-class 42 -> 76+

  // Toggle Divest High-Risk Jurisdictions on MTN Group (high frontier jurisdiction risk)
  const mtnSim = simulatePolicyImpact(mtn, INITIAL_CORPORATIONS, ['divestHighRiskJurisdictions']);
  assert.equal(mtnSim.isSimulated, true);
  assert.ok(
    mtnSim.simulatedRisk.aggregatedScore < mtnSim.baselineRisk.aggregatedScore,
    `Expected MTN simulated risk (${mtnSim.simulatedRisk.aggregatedScore}) < baseline (${mtnSim.baselineRisk.aggregatedScore})`
  );
  assert.ok(mtnSim.riskDelta < 0);

  // All 7 policies combined stay strictly within valid [12, 100] and [20, 98] bounds across all 22 corporations
  const allPolicies: PolicyToggleKey[] = [
    'sustainabilityEsgAudit',
    'increaseBoardDiversity',
    'divestHighRiskJurisdictions',
    'independentChairAndBoard',
    'adoptOneShareOneVote',
    'globalTaxAndComplianceDisclosure',
    'esgAndRiskClawbackPay',
  ];
  for (const corp of INITIAL_CORPORATIONS) {
    const fullSim = simulatePolicyImpact(corp, INITIAL_CORPORATIONS, allPolicies);
    assert.ok(fullSim.simulatedGovernance.overallScore >= fullSim.baselineGovernance.overallScore);
    assert.ok(fullSim.simulatedRisk.aggregatedScore <= fullSim.baselineRisk.aggregatedScore);
    for (const axis of fullSim.simulatedGovernance.axes) {
      assert.ok(axis.score >= 20 && axis.score <= 98);
    }
  }
});

test('buildEntityStakeholderSankey builds valid finite Sankey geometry across all corporations and metric lenses', () => {
  assert.equal(parseFinancialToUsdCents('$2.14T'), 214_000_000_000_000n);
  assert.equal(parseFinancialToUsdCents('$350.0B'), 35_000_000_000_000n);
  assert.equal(parseFinancialToUsdCents('$850M'), 85_000_000_000n);
  assert.equal(formatCapitalUsdCents(214_000_000_000_000n), '$2.14T');
  assert.equal(formatCapitalUsdCents(4_250_000_000_000n), '$42.5B');
  assert.equal(formatCapitalUsdCents(45_000_000_000n), '$450M');

  for (const corp of INITIAL_CORPORATIONS) {
    const rootEntity = corp.entities.find((e) => e.id === corp.rootEntityId);
    assert.ok(rootEntity, `Missing root entity for ${corp.id}`);

    for (const mode of ['ownership', 'capital'] as const) {
      const model = buildEntityStakeholderSankey(corp, rootEntity, mode);
      assert.ok(model.nodes.length >= 2, `Expected >= 2 Sankey nodes for ${corp.id}`);
      assert.ok(model.links.length >= 1, `Expected >= 1 Sankey link for ${corp.id}`);
      assert.equal(model.layoutColumns, 3, `Parent ${corp.id} should have incoming and outgoing columns`);

      for (const node of model.nodes) {
        assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y));
        assert.ok(node.width > 0 && node.height >= 10);
      }
      for (const link of model.links) {
        assert.ok(link.pathD.startsWith('M ') && link.pathD.endsWith('Z'));
        assert.ok(link.capitalCents > 0n);
      }
    }

    // Also test a subsidiary & an executive/partner entity for 2-column / 3-column handling
    const sub = corp.entities.find((e) => e.type === 'subsidiary');
    if (sub) {
      const subModel = buildEntityStakeholderSankey(corp, sub, 'ownership');
      assert.ok(subModel.links.length >= 1);
      assert.ok(subModel.layoutColumns === 2 || subModel.layoutColumns === 3);
    }
  }
});

test('buildEntityConnectivityModel builds valid symmetric D3 chord matrices and ribbons for all 22 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const model = buildEntityConnectivityModel(corp, INITIAL_CORPORATIONS, 'all');
    assert.ok(model.nodes.length >= 2, `Expected >= 2 chord nodes for ${corp.id}`);
    assert.equal(model.nodes[0].id, corp.id);
    assert.equal(model.matrix.length, model.nodes.length);

    // Verify matrix symmetry and zero diagonal
    for (let r = 0; r < model.matrix.length; r++) {
      assert.equal(model.matrix[r][r], 0);
      for (let c = 0; c < model.matrix.length; c++) {
        assert.equal(model.matrix[r][c], model.matrix[c][r]);
      }
    }

    assert.ok(model.chords.length >= 1, `Expected >= 1 D3 chord ribbon for ${corp.id}`);
    assert.ok(model.links.length >= 1, `Expected >= 1 connectivity link for ${corp.id}`);

    // Verify D3 chord group angles are finite numbers in [0, 2π + ε]
    for (const group of model.chords.groups) {
      assert.equal(Number.isFinite(group.startAngle), true);
      assert.equal(Number.isFinite(group.endAngle), true);
      assert.ok(group.endAngle >= group.startAngle);
    }
  }
});
