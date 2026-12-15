import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { computeGraphLayout } from './graphLayout';
import {
  computeExpandedSubtreeFocusTransform,
  detectNewlyExpandedParentId,
} from './nestedAutoCenter';
import {
  buildNestedHierarchyIndex,
  filterGraphByNestedExpansion,
  getEnrichedCorporationWithNestedStructure,
} from './nestedStructure';

describe('Nested Card Auto-Centering Engine', () => {
  const stellantis = getEnrichedCorporationWithNestedStructure(
    INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!
  );
  const hierarchyIndex = buildNestedHierarchyIndex(
    stellantis.entities,
    stellantis.edges,
    stellantis.rootEntityId
  );

  it('detects single newly expanded nested parent card and ignores collapses or Expand-All', () => {
    const expandable = hierarchyIndex.expandableParentIds;
    assert.ok(expandable.length >= 2, 'Stellantis should have at least 2 expandable parent cards');

    const [firstParent, secondParent] = expandable;

    // Single card expanded
    assert.equal(
      detectNewlyExpandedParentId(new Set(), new Set([firstParent]), hierarchyIndex),
      firstParent
    );

    // Unchanged set returns null
    assert.equal(
      detectNewlyExpandedParentId(
        new Set([firstParent]),
        new Set([firstParent]),
        hierarchyIndex
      ),
      null
    );

    // Collapse returns null
    assert.equal(
      detectNewlyExpandedParentId(new Set([firstParent]), new Set(), hierarchyIndex),
      null
    );

    // Expanding multiple sibling branches at once (Expand All) returns null so full graph fits
    assert.equal(
      detectNewlyExpandedParentId(
        new Set(),
        new Set([firstParent, secondParent]),
        hierarchyIndex
      ),
      null
    );
  });

  it('detects deepest expanded node when an ancestor lineage chain opens together', () => {
    // Find any Tier 2 expandable parent (depth >= 2) if present across all corporations
    let foundChain = false;
    for (const rawCorp of INITIAL_CORPORATIONS) {
      const corp = getEnrichedCorporationWithNestedStructure(rawCorp);
      const idx = buildNestedHierarchyIndex(corp.entities, corp.edges, corp.rootEntityId);
      for (const parentId of idx.expandableParentIds) {
        const depth = idx.depthByEntityId.get(parentId) ?? 0;
        if (depth >= 2) {
          const lineage = idx.lineageByEntityId.get(parentId) ?? [];
          const tier1 = lineage[1];
          if (tier1 && tier1.id !== parentId) {
            const detected = detectNewlyExpandedParentId(
              new Set(),
              new Set([tier1.id, parentId]),
              idx
            );
            assert.equal(detected, parentId);
            foundChain = true;
            break;
          }
        }
      }
      if (foundChain) break;
    }
    assert.ok(foundChain, 'Expected at least one multi-tier expandable lineage chain');
  });

  it('centers the expanded PSA Group parent and its revealed brands inside the viewport', () => {
    const psaEntity = stellantis.entities.find((e) => /PSA/i.test(e.name));
    assert.ok(psaEntity, 'Expected PSA Group entity in Stellantis');

    const expandedSet = new Set([psaEntity.id]);
    const filtered = filterGraphByNestedExpansion(
      stellantis.entities,
      stellantis.edges,
      stellantis.rootEntityId,
      expandedSet
    );
    const nodes = computeGraphLayout(
      filtered.visibleEntities,
      filtered.visibleEdges,
      stellantis.rootEntityId,
      'constellation'
    );

    const viewport = { width: 900, height: 660 };
    const focus = computeExpandedSubtreeFocusTransform(
      psaEntity.id,
      nodes,
      hierarchyIndex,
      viewport
    );
    assert.ok(focus, 'Expected non-null focus transform for expanded PSA Group');
    assert.ok(
      focus.focusedNodeIds.length >= 4,
      `Expected PSA Group plus Peugeot/Citroen/etc., got ${focus.focusedNodeIds.length}`
    );
    assert.ok(focus.focusedNodeIds.includes(psaEntity.id));

    // Verify scale is comfortably readable within bounds
    assert.ok(focus.transform.scale >= 0.45 && focus.transform.scale <= 1.04);

    // Verify subtree midpoint projects exactly to viewport center (accounting for bottom chrome)
    const projectedCenterX =
      focus.subtreeCenter.x * focus.transform.scale + focus.transform.x;
    const projectedCenterY =
      focus.subtreeCenter.y * focus.transform.scale + focus.transform.y;
    assert.ok(Math.abs(projectedCenterX - viewport.width / 2) < 0.01);
    assert.ok(Math.abs(projectedCenterY - (viewport.height - 36) / 2) < 0.01);

    // Verify every focused subtree card fits cleanly inside the viewport bounds
    const nodeById = new Map(nodes.map((n) => [n.entity.id, n]));
    for (const id of focus.focusedNodeIds) {
      const node = nodeById.get(id)!;
      const screenLeft = (node.x - node.width / 2) * focus.transform.scale + focus.transform.x;
      const screenRight = (node.x + node.width / 2) * focus.transform.scale + focus.transform.x;
      const screenTop = (node.y - node.height / 2) * focus.transform.scale + focus.transform.y;
      const screenBottom =
        (node.y + node.height / 2) * focus.transform.scale + focus.transform.y;

      assert.ok(screenLeft >= 0, `Node ${id} clipped left: ${screenLeft}`);
      assert.ok(screenRight <= viewport.width, `Node ${id} clipped right: ${screenRight}`);
      assert.ok(screenTop >= 0, `Node ${id} clipped top: ${screenTop}`);
      assert.ok(screenBottom <= viewport.height, `Node ${id} clipped bottom: ${screenBottom}`);
    }
  });

  it('returns null gracefully for unknown entities or zero-sized viewports', () => {
    const nodes = computeGraphLayout(
      stellantis.entities,
      stellantis.edges,
      stellantis.rootEntityId,
      'constellation'
    );
    assert.equal(
      computeExpandedSubtreeFocusTransform('missing-id', nodes, hierarchyIndex, {
        width: 900,
        height: 600,
      }),
      null
    );
    assert.equal(
      computeExpandedSubtreeFocusTransform(stellantis.rootEntityId, nodes, hierarchyIndex, {
        width: 0,
        height: 600,
      }),
      null
    );
  });
});
