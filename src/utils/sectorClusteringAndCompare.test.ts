import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import type { CorporateEntity } from '../types/corporate.ts';
import {
  buildEntityQuickCompare,
  suggestQuickComparePeers,
} from './entityQuickCompare.ts';
import { computeGraphBounds, computeGraphLayout } from './graphLayout.ts';
import {
  classifyRoleOrSector,
  computeSectorClusterLayout,
} from './sectorClustering.ts';

function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

test('computeSectorClusterLayout produces collision-free clusters and nodes across all 22 corporations', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 20);

  for (const corp of INITIAL_CORPORATIONS) {
    const result = computeSectorClusterLayout(
      corp.entities,
      corp.edges,
      corp.rootEntityId
    );

    // Every entity appears exactly once
    assert.equal(
      result.nodes.length,
      corp.entities.length,
      `${corp.name}: expected all entities positioned`
    );
    const positionedIds = new Set(result.nodes.map((n) => n.entity.id));
    assert.equal(positionedIds.size, corp.entities.length);

    // Every cluster has >= 1 entity and total cluster entityIds match corp.entities
    const clusterEntityIds = result.clusters.flatMap((c) => c.entityIds);
    assert.equal(clusterEntityIds.length, corp.entities.length);
    assert.ok(result.clusters.length >= 3, `${corp.name}: should form multiple distinct sector silos`);

    // Zero overlap between any two cluster containers
    for (let i = 0; i < result.clusters.length; i++) {
      for (let j = i + 1; j < result.clusters.length; j++) {
        assert.equal(
          rectsOverlap(result.clusters[i], result.clusters[j]),
          false,
          `${corp.name}: clusters "${result.clusters[i].label}" and "${result.clusters[j].label}" overlapped`
        );
      }
    }

    // Zero overlap between any two nodes
    for (let i = 0; i < result.nodes.length; i++) {
      const a = result.nodes[i];
      const boxA = {
        x: a.x - a.width / 2,
        y: a.y - a.height / 2,
        width: a.width,
        height: a.height,
      };
      for (let j = i + 1; j < result.nodes.length; j++) {
        const b = result.nodes[j];
        const boxB = {
          x: b.x - b.width / 2,
          y: b.y - b.height / 2,
          width: b.width,
          height: b.height,
        };
        assert.equal(
          rectsOverlap(boxA, boxB),
          false,
          `${corp.name}: nodes "${a.entity.name}" and "${b.entity.name}" overlapped`
        );
      }
    }

    // computeGraphLayout delegates cleanly for 'sector-clusters'
    const delegated = computeGraphLayout(
      corp.entities,
      corp.edges,
      corp.rootEntityId,
      'sector-clusters'
    );
    assert.equal(delegated.length, corp.entities.length);

    // Bounds including clusters always encompass all cluster containers
    const bounds = computeGraphBounds(result.nodes, 40, result.clusters);
    for (const c of result.clusters) {
      assert.ok(bounds.minX <= c.x);
      assert.ok(bounds.minY <= c.y);
      assert.ok(bounds.maxX >= c.x + c.width);
      assert.ok(bounds.maxY >= c.y + c.height);
    }
  }
});

test('classifyRoleOrSector groups matching roleOrSector entities and preserves custom novel sectors', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const layout = computeSectorClusterLayout(
    alphabet.entities,
    alphabet.edges,
    alphabet.rootEntityId
  );

  // Vanguard and BlackRock both have roleOrSector 'Institutional Asset Manager' -> same cluster
  const vanguardCluster = layout.clusters.find((c) =>
    c.entityIds.includes('alph-vanguard')
  );
  const blackrockCluster = layout.clusters.find((c) =>
    c.entityIds.includes('alph-blackrock')
  );
  assert.ok(vanguardCluster && blackrockCluster);
  assert.equal(vanguardCluster.key, blackrockCluster.key);

  // Waymo (Autonomous Mobility) and Verily (Precision Health & Biotech) land in distinct accurate silos
  const waymoCluster = layout.clusters.find((c) => c.entityIds.includes('alph-waymo'));
  const verilyCluster = layout.clusters.find((c) => c.entityIds.includes('alph-verily'));
  assert.ok(waymoCluster && verilyCluster);
  assert.equal(waymoCluster.key, 'mobility-aerospace');
  assert.equal(verilyCluster.key, 'healthcare-biotech');
  assert.notEqual(waymoCluster.key, verilyCluster.key);

  // Novel custom roleOrSector creates its own cleanly labeled silo
  const customEntity: CorporateEntity = {
    id: 'custom-quantum',
    name: 'Quantum Optics Lab',
    type: 'subsidiary',
    roleOrSector: 'Quantum Photonics',
    jurisdiction: 'Zurich, Switzerland',
    summary: 'Custom photonic computing venture.',
    ownershipPct: 60,
    isCustom: true,
  };
  const customSilo = classifyRoleOrSector(customEntity);
  assert.equal(customSilo.label, 'Quantum Photonics');
  assert.equal(customSilo.key, 'custom-quantum-photonics');
});

test('buildEntityQuickCompare accurately compares risk scores, ownership %, jurisdictions, and graph distance', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const root = alphabet.entities.find((e) => e.id === 'alph-root')!;
  const deepmind = alphabet.entities.find((e) => e.id === 'alph-deepmind')!;
  const waymo = alphabet.entities.find((e) => e.id === 'alph-waymo')!;
  const pichai = alphabet.entities.find((e) => e.id === 'alph-pichai')!;

  // Compare Alphabet Inc. (Delaware -> 58, 100%) vs Google DeepMind (London UK -> 26, 100%)
  const cmpRootVsDeepMind = buildEntityQuickCompare(alphabet, root, deepmind);
  assert.equal(cmpRootVsDeepMind.primary.riskScore, 58);
  assert.equal(cmpRootVsDeepMind.compared.riskScore, 26);
  assert.equal(cmpRootVsDeepMind.riskDelta, 32);
  assert.equal(cmpRootVsDeepMind.sameJurisdiction, false);
  assert.equal(cmpRootVsDeepMind.jurisdictionComparisonLabel, 'Cross-Border Split');
  assert.equal(cmpRootVsDeepMind.primary.effectiveOwnershipPct, 100);
  assert.equal(cmpRootVsDeepMind.compared.effectiveOwnershipPct, 100);
  assert.equal(cmpRootVsDeepMind.ownershipDeltaPct, 0);
  assert.equal(cmpRootVsDeepMind.isDirectlyLinked, false);
  assert.equal(cmpRootVsDeepMind.shortestPathHops, 2);

  // Compare Alphabet Inc. vs Waymo LLC (direct 1-hop subsidiary)
  const cmpRootVsWaymo = buildEntityQuickCompare(alphabet, root, waymo);
  assert.equal(cmpRootVsWaymo.isDirectlyLinked, true);
  assert.equal(cmpRootVsWaymo.shortestPathHops, 1);

  // Compare Waymo LLC (California -> 54, 82%) vs Google DeepMind (London UK -> 26, 100%)
  const cmpWaymoVsDeepMind = buildEntityQuickCompare(alphabet, waymo, deepmind);
  assert.equal(cmpWaymoVsDeepMind.primary.riskScore, 54);
  assert.equal(cmpWaymoVsDeepMind.compared.riskScore, 26);
  assert.equal(cmpWaymoVsDeepMind.riskDelta, 28);
  assert.equal(cmpWaymoVsDeepMind.primary.effectiveOwnershipPct, 82);
  assert.equal(cmpWaymoVsDeepMind.compared.effectiveOwnershipPct, 100);
  assert.equal(cmpWaymoVsDeepMind.ownershipDeltaPct, -18);
  assert.equal(cmpWaymoVsDeepMind.isDirectlyLinked, false);
  assert.equal(cmpWaymoVsDeepMind.shortestPathHops, 3);

  // Compare Executive (non-equity) vs Subsidiary -> ownershipDeltaPct is null, ownershipDisplay is 'N/A'
  const cmpExecVsWaymo = buildEntityQuickCompare(alphabet, pichai, waymo);
  assert.equal(cmpExecVsWaymo.primary.ownershipDisplay, 'N/A');
  assert.equal(cmpExecVsWaymo.compared.ownershipDisplay, '82%');
  assert.equal(cmpExecVsWaymo.ownershipDeltaPct, null);

  // Quick-compare peer suggestions exclude the primary entity and return up to limit
  const suggestions = suggestQuickComparePeers(alphabet, root, 3);
  assert.equal(suggestions.length, 3);
  assert.ok(suggestions.every((s) => s.id !== root.id));
});
