import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { computeGraphLayout } from './graphLayout.ts';
import {
  buildNestedHierarchyIndex,
  filterGraphByNestedExpansion,
  getEnrichedCorporationWithNestedStructure,
} from './nestedStructure.ts';

test('Stellantis PSA Europe expands into Peugeot, Citroën, Opel, DS and multi-tier nested descendants', () => {
  const baseStellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis');
  assert.ok(baseStellantis, 'Stellantis should exist');

  const enriched = getEnrichedCorporationWithNestedStructure(baseStellantis);
  const index = buildNestedHierarchyIndex(
    enriched.entities,
    enriched.edges,
    enriched.rootEntityId
  );

  // PSA Europe is Depth 1 under stla-root
  assert.equal(index.depthByEntityId.get('stla-psa'), 1);

  // Direct children of PSA Europe (Depth 2) include Peugeot, Citroën, Opel, DS, ACC
  const psaChildren = index.childrenByEntityId.get('stla-psa') ?? [];
  const psaChildIds = psaChildren.map((e) => e.id);
  assert.ok(psaChildIds.includes('stla-peugeot'), 'PSA should include Peugeot');
  assert.ok(psaChildIds.includes('stla-citroen'), 'PSA should include Citroën');
  assert.ok(psaChildIds.includes('stla-opel'), 'PSA should include Opel');
  assert.ok(psaChildIds.includes('stla-ds'), 'PSA should include DS Automobiles');
  assert.ok(psaChildIds.includes('stla-acc'), 'PSA should include ACC Battery JV');

  // Peugeot (Depth 2) expands to Peugeot Sport, Peugeot Motocycles, Peugeot Design Lab (Depth 3)
  assert.equal(index.depthByEntityId.get('stla-peugeot'), 2);
  const peugeotChildren = index.childrenByEntityId.get('stla-peugeot') ?? [];
  const peugeotChildIds = peugeotChildren.map((e) => e.id);
  assert.ok(peugeotChildIds.includes('stla-peugeot-sport'));
  assert.ok(peugeotChildIds.includes('stla-peugeot-motocycles'));
  assert.equal(index.depthByEntityId.get('stla-peugeot-sport'), 3);

  // Peugeot Sport (Depth 3) expands to E-Lion 800V Powertrain Lab (Depth 4)
  const sportChildren = index.childrenByEntityId.get('stla-peugeot-sport') ?? [];
  assert.ok(sportChildren.some((e) => e.id === 'stla-peugeot-elion'));
  assert.equal(index.depthByEntityId.get('stla-peugeot-elion'), 4);
  assert.ok(index.maxDepth >= 4);
});

test('filterGraphByNestedExpansion progressively reveals Depth 2, Depth 3, and Depth 4 nodes as parents expand', () => {
  const baseStellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const enriched = getEnrichedCorporationWithNestedStructure(baseStellantis);

  // 1. All nested collapsed: only Depth 0 & Depth 1 visible
  const collapsed = filterGraphByNestedExpansion(
    enriched.entities,
    enriched.edges,
    enriched.rootEntityId,
    new Set()
  );
  const collapsedIds = new Set(collapsed.visibleEntities.map((e) => e.id));
  assert.ok(collapsedIds.has('stla-psa'));
  assert.equal(collapsedIds.has('stla-peugeot'), false);
  assert.equal(collapsedIds.has('stla-citroen'), false);
  assert.equal(collapsedIds.has('stla-peugeot-sport'), false);

  // 2. Expand PSA Europe (Depth 1 -> reveals Depth 2: Peugeot, Citroën, Opel, DS, ACC)
  const psaExpanded = filterGraphByNestedExpansion(
    enriched.entities,
    enriched.edges,
    enriched.rootEntityId,
    new Set(['stla-psa'])
  );
  const psaExpIds = new Set(psaExpanded.visibleEntities.map((e) => e.id));
  assert.ok(psaExpIds.has('stla-peugeot'));
  assert.ok(psaExpIds.has('stla-citroen'));
  assert.ok(psaExpIds.has('stla-opel'));
  assert.ok(psaExpIds.has('stla-ds'));
  // Depth 3 under Peugeot is still collapsed until Peugeot is expanded
  assert.equal(psaExpIds.has('stla-peugeot-sport'), false);

  // 3. Expand Automobiles Peugeot (Depth 2 -> reveals Depth 3: Peugeot Sport, Peugeot Motocycles)
  const peugeotExpanded = filterGraphByNestedExpansion(
    enriched.entities,
    enriched.edges,
    enriched.rootEntityId,
    new Set(['stla-psa', 'stla-peugeot'])
  );
  const peugeotExpIds = new Set(peugeotExpanded.visibleEntities.map((e) => e.id));
  assert.ok(peugeotExpIds.has('stla-peugeot-sport'));
  assert.ok(peugeotExpIds.has('stla-peugeot-motocycles'));
  assert.equal(peugeotExpIds.has('stla-peugeot-elion'), false);

  // 4. Expand Peugeot Sport (Depth 3 -> reveals Depth 4: E-Lion 800V Powertrain Lab)
  const tier4Expanded = filterGraphByNestedExpansion(
    enriched.entities,
    enriched.edges,
    enriched.rootEntityId,
    new Set(['stla-psa', 'stla-peugeot', 'stla-peugeot-sport'])
  );
  const tier4Ids = new Set(tier4Expanded.visibleEntities.map((e) => e.id));
  assert.ok(tier4Ids.has('stla-peugeot-elion'));
});

test('forceRevealEntityIds automatically expands ancestor chain to reveal deeply nested search or selection targets', () => {
  const baseStellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const enriched = getEnrichedCorporationWithNestedStructure(baseStellantis);

  const revealed = filterGraphByNestedExpansion(
    enriched.entities,
    enriched.edges,
    enriched.rootEntityId,
    new Set(),
    new Set(['stla-peugeot-elion'])
  );

  const visibleIds = new Set(revealed.visibleEntities.map((e) => e.id));
  assert.ok(visibleIds.has('stla-psa'));
  assert.ok(visibleIds.has('stla-peugeot'));
  assert.ok(visibleIds.has('stla-peugeot-sport'));
  assert.ok(visibleIds.has('stla-peugeot-elion'));
});

test('computeGraphLayout positions fully expanded multi-tier nested trees without bounding-box collisions', () => {
  for (const corpId of ['stellantis', 'alphabet', 'lvmh'] as const) {
    const baseCorp = INITIAL_CORPORATIONS.find((c) => c.id === corpId)!;
    const enriched = getEnrichedCorporationWithNestedStructure(baseCorp);

    for (const mode of ['constellation', 'hierarchy'] as const) {
      const nodes = computeGraphLayout(
        enriched.entities,
        enriched.edges,
        enriched.rootEntityId,
        mode
      );
      assert.equal(nodes.length, enriched.entities.length);

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 4;
          const overlapY = Math.abs(a.y - b.y) < (a.height + b.height) / 2 - 4;
          assert.equal(
            overlapX && overlapY,
            false,
            `Overlap in expanded ${corpId} (${mode}) between ${a.entity.name} and ${b.entity.name}`
          );
        }
      }
    }
  }
});
