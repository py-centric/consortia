import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import type { Corporation } from '../types/corporate';
import { applyBatchComplianceTags } from './batchComplianceTagging';
import {
  calculateEquityDilution,
  estimateDefaultPreMoneyValuationBn,
  isDilutionEligibleEntity,
} from './equityDilution';
import {
  detectCircularOwnershipLoops,
  detectStakeOverflows,
  validateCorporationEquityOwnership,
  validateEntityEquityContext,
} from './equityValidation';
import {
  buildGraphExportFilename,
  buildStandaloneGraphSvg,
} from './graphDiagramExport';
import { computeGraphLayout } from './graphLayout';
import {
  buildNestedHierarchyIndex,
  getEnrichedCorporationWithNestedStructure,
} from './nestedStructure';
import {
  classifyExposureSeverity,
  computeGraphRiskHeatmap,
} from './riskHeatmap';

const stellantis = getEnrichedCorporationWithNestedStructure(
  INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!
);
const alphabet = getEnrichedCorporationWithNestedStructure(
  INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!
);

test('computeGraphRiskHeatmap classifies subsidiaries by compliance score and reflects batch compliance tags', () => {
  const baseline = computeGraphRiskHeatmap(stellantis, {});
  assert.ok(baseline.subsidiaryCount >= 20);
  assert.ok(baseline.averageSubsidiaryCompliance > 0 && baseline.averageSubsidiaryCompliance <= 100);
  assert.ok(baseline.highestExposureSubsidiary !== null);

  const peugeotBefore = baseline.byEntityId.get('stla-peugeot');
  assert.ok(peugeotBefore, 'Expected stla-peugeot in Stellantis heatmap');

  // Tag Peugeot under Critical Audit and verify severity shifts to critical
  const taggedStore = applyBatchComplianceTags({}, {
    corporationId: stellantis.id,
    entityIds: ['stla-peugeot'],
    frameworkIds: ['eu-csrd-lksg', 'ofac-eu-sanctions'],
    riskCategory: 'critical',
  });
  const afterTag = computeGraphRiskHeatmap(stellantis, taggedStore);
  const peugeotAfter = afterTag.byEntityId.get('stla-peugeot')!;

  assert.equal(peugeotAfter.severity, 'critical');
  assert.ok(peugeotAfter.complianceScore <= 38);
  assert.equal(peugeotAfter.taggedFrameworkCount, 2);
  assert.equal(classifyExposureSeverity(peugeotAfter.complianceScore), 'critical');
  assert.ok(peugeotAfter.complianceScore < peugeotBefore.complianceScore);
});

test('buildStandaloneGraphSvg exports filtered network graph with heatmap colors and valid XML structure', () => {
  const filteredEntities = alphabet.entities.filter(
    (e) => e.id === alphabet.rootEntityId || e.type === 'subsidiary'
  );
  const visibleIds = new Set(filteredEntities.map((e) => e.id));
  const filteredEdges = alphabet.edges.filter(
    (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
  );
  const nodes = computeGraphLayout(
    filteredEntities,
    filteredEdges,
    alphabet.rootEntityId,
    'hierarchy'
  );
  const heatmap = computeGraphRiskHeatmap(alphabet, {});
  const hierarchyIndex = buildNestedHierarchyIndex(
    alphabet.entities,
    alphabet.edges,
    alphabet.rootEntityId
  );

  const svgResult = buildStandaloneGraphSvg({
    corporation: alphabet,
    nodes,
    edges: filteredEdges,
    layoutMode: 'hierarchy',
    filterLabel: 'Subsidiaries',
    selectedEntityId: 'alph-google',
    hierarchyIndex,
    expandedNodeIds: new Set(['alph-google']),
    riskHeatmapEnabled: true,
    riskHeatmap: heatmap,
  });

  assert.ok(svgResult.svgMarkup.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svgResult.svgMarkup.endsWith('</svg>'));
  assert.equal(svgResult.nodeCount, filteredEntities.length);
  assert.equal(svgResult.edgeCount, filteredEdges.length);
  assert.ok(svgResult.width >= 960);
  assert.ok(svgResult.height >= 600);
  assert.ok(svgResult.svgMarkup.includes('Alphabet Inc.'));
  assert.ok(svgResult.svgMarkup.includes('Google LLC'));
  assert.ok(svgResult.svgMarkup.includes('COMPLIANCE HEATMAP:'));
  assert.ok(svgResult.svgMarkup.includes('Risk Heatmap Active'));
  assert.equal(
    buildGraphExportFilename(alphabet, 'Subsidiaries', 'png'),
    'alphabet-subsidiaries-network-graph.png'
  );
  assert.equal(
    buildGraphExportFilename(stellantis, 'All Entities', 'svg'),
    'stellantis-group-all-entities-network-graph.svg'
  );
});

test('equityValidation detects circular ownership loops and >100% total stake overflows in real time', () => {
  const syntheticCorp: Corporation = {
    ...alphabet,
    id: 'test-corp',
    rootEntityId: 'root',
    entities: [
      { id: 'root', name: 'Apex Holdings', type: 'parent', roleOrSector: 'Holding', jurisdiction: 'United States', summary: 'Parent' },
      { id: 'sub-a', name: 'Alpha Sub', type: 'subsidiary', roleOrSector: 'Cloud', jurisdiction: 'United States', summary: 'Sub A', ownershipPct: 80 },
      { id: 'sub-b', name: 'Beta Sub', type: 'subsidiary', roleOrSector: 'AI', jurisdiction: 'Germany', summary: 'Sub B', ownershipPct: 60 },
      { id: 'partner-x', name: 'External Partner', type: 'partner', roleOrSector: 'PE Fund', jurisdiction: 'United Kingdom', summary: 'Partner', ownershipPct: 45 },
    ],
    edges: [
      { id: 'e1', source: 'root', target: 'sub-a', kind: 'owns', label: '80% Owned', ownershipPct: 80 },
      { id: 'e2', source: 'sub-a', target: 'sub-b', kind: 'owns', label: '60% Owned', ownershipPct: 60 },
      // Causes >100% overflow on sub-a (80 + 45 = 125%)
      { id: 'e3', source: 'partner-x', target: 'sub-a', kind: 'stakeholder', label: '45% Stake', ownershipPct: 45 },
      // Causes circular loop: sub-a -> sub-b -> sub-a
      { id: 'e4', source: 'sub-b', target: 'sub-a', kind: 'owns', label: '15% Cross-Holding', ownershipPct: 15 },
    ],
  };

  const loops = detectCircularOwnershipLoops(syntheticCorp.entities, syntheticCorp.edges);
  assert.equal(loops.length, 1);
  assert.deepEqual(loops[0].nodeIds, ['sub-a', 'sub-b']);
  assert.ok(loops[0].formattedPath.includes('Alpha Sub (60%)'));
  assert.ok(loops[0].formattedPath.includes('Beta Sub (15%)'));

  const { overflows } = detectStakeOverflows(syntheticCorp.entities, syntheticCorp.edges);
  assert.equal(overflows.length, 1);
  assert.equal(overflows[0].entityId, 'sub-a');
  assert.equal(overflows[0].totalStakePct, 140); // 80 + 45 + 15
  assert.equal(overflows[0].overflowPct, 40);

  const report = validateCorporationEquityOwnership(syntheticCorp);
  assert.equal(report.isValid, false);
  assert.equal(report.totalIssues, 2);

  // Verify live draft validation catches a newly drafted circular link on a clean corporation
  const cleanContext = validateEntityEquityContext(alphabet, 'alph-google');
  assert.equal(cleanContext.report.isValid, true);
  assert.equal(cleanContext.isEntityAffected, false);

  const draftLoopContext = validateEntityEquityContext(alphabet, 'alph-google', {
    mode: 'add',
    source: 'alph-youtube',
    target: 'alph-google',
    kind: 'owns',
    ownershipPct: 25,
    label: '25% Reverse Stake',
  });
  assert.equal(draftLoopContext.report.isValid, false);
  assert.equal(draftLoopContext.entityCircularLoops.length, 1);
  assert.equal(draftLoopContext.entityStakeOverflow?.totalStakePct, 125);
  assert.equal(draftLoopContext.isEntityAffected, true);
});

test('calculateEquityDilution computes exact multi-tier effective ownership, dilution bps, and 100% cap-table conservation', () => {
  const peugeot = stellantis.entities.find((e) => e.id === 'stla-peugeot')!;
  assert.ok(peugeot);
  assert.equal(isDilutionEligibleEntity(peugeot), true);

  const parentEntity = stellantis.entities.find((e) => e.id === stellantis.rootEntityId)!;
  assert.equal(isDilutionEligibleEntity(parentEntity), false);

  // Tier 1: PSA Europe (override to 80%), Tier 2: Automobiles Peugeot (override to 75%)
  // Pre-dilution effective stake = 80% * 75% = 60.0%
  // Apply 20% new issuance with 0% parent pro-rata participation:
  // Post-dilution direct stake = 75% * (1 - 0.20) = 60.0%
  // Post-dilution multi-tier effective stake = 80% * 60% = 48.0% (-12.0 pp / -1200 bps)
  const calc = calculateEquityDilution(stellantis, peugeot, {
    newIssuancePct: 20,
    parentProRataParticipationPct: 0,
    preMoneyValuationBn: 10,
    tierStakeOverrides: {
      'stla-psa': 80,
      'stla-peugeot': 75,
    },
  });

  assert.equal(calc.isEligible, true);
  assert.equal(calc.tierCount, 2);
  assert.equal(calc.preDilutionDirectStakePct, 75);
  assert.equal(calc.postDilutionDirectStakePct, 60);
  assert.equal(calc.preDilutionEffectivePct, 60);
  assert.equal(calc.postDilutionEffectivePct, 48);
  assert.equal(calc.effectiveDeltaPct, -12);
  assert.equal(calc.effectiveDeltaBps, -1200);
  assert.equal(calc.preControlPosture.key, 'majority');
  assert.equal(calc.postControlPosture.key, 'blocking-minority');
  assert.equal(calc.controlThresholdCrossed, true);

  // Cap-table conservation: parent post (60%) + existing minority (25% * 0.8 = 20%) + new investor (20%) = 100%
  assert.equal(
    Math.round(
      (calc.postDilutionDirectStakePct +
        calc.existingMinorityPostStakePct +
        calc.newInvestorPostStakePct) *
        10
    ) / 10,
    100
  );

  // Post-money valuation = 10 / 0.8 = 12.5B; new capital = 2.5B
  assert.equal(calc.postMoneyValuationBn, 12.5);
  assert.equal(calc.newCapitalRaisedBn, 2.5);
  assert.equal(calc.parentCapitalContributionBn, 0);

  // Verify 100% pro-rata participation produces zero dilution
  const fullProRata = calculateEquityDilution(stellantis, peugeot, {
    newIssuancePct: 20,
    parentProRataParticipationPct: 100,
    preMoneyValuationBn: 10,
    tierStakeOverrides: {
      'stla-psa': 80,
      'stla-peugeot': 75,
    },
  });
  assert.equal(fullProRata.postDilutionDirectStakePct, 75);
  assert.equal(fullProRata.postDilutionEffectivePct, 60);
  assert.equal(fullProRata.effectiveDeltaBps, 0);
  assert.ok(fullProRata.parentCapitalContributionBn > 0);
  assert.ok(estimateDefaultPreMoneyValuationBn(peugeot) > 0);
});
