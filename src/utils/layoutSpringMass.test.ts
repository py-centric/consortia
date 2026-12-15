import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { computeGraphLayout } from './graphLayout';
import {
  applyLayoutSwitchSpringMassImpulse,
  computeNodeSpringMass,
  LAYOUT_SWITCH_SPRING_CONFIG,
  reconcileNodeSprings,
  SELECTION_SPRING_CONFIG,
  stepNodeSpringSystem,
} from './springPhysics';

test('computeNodeSpringMass assigns heavier mass to parent holdings than executives', () => {
  const parentMass = computeNodeSpringMass({ type: 'parent' });
  const subMass = computeNodeSpringMass({ type: 'subsidiary', ownershipPct: 100 });
  const execMass = computeNodeSpringMass({ type: 'executive' });
  assert.ok(parentMass > subMass);
  assert.ok(subMass > execMass);
});

test('spring-mass layout switch reorganizes nodes organically and settles accurately on target layout', () => {
  const corp = INITIAL_CORPORATIONS[0];
  const constellation = computeGraphLayout(
    corp.entities,
    corp.edges,
    corp.rootEntityId,
    'constellation'
  );
  const hierarchy = computeGraphLayout(
    corp.entities,
    corp.edges,
    corp.rootEntityId,
    'hierarchy'
  );

  // Start settled in Constellation
  let springs = reconcileNodeSprings(new Map(), constellation, undefined, {
    immediate: true,
    allowExitTransitions: false,
  });

  // Switch to Hierarchy + apply spring-mass reorganization impulse
  springs = reconcileNodeSprings(springs, hierarchy, undefined, {
    immediate: false,
    allowExitTransitions: true,
  });
  springs = applyLayoutSwitchSpringMassImpulse(springs, corp.rootEntityId);

  // Verify non-root migrating nodes received curved tangential velocity
  const movedNode = Array.from(springs.values()).find(
    (s) =>
      s.entityId !== corp.rootEntityId &&
      Math.hypot(s.x.target - s.x.value, s.y.target - s.y.value) > 40
  );
  assert.ok(movedNode);
  assert.ok(Math.hypot(movedNode.x.velocity, movedNode.y.velocity) > 5);

  // Simulate coupled spring-mass steps until settled
  let settled = false;
  for (let i = 0; i < 360; i += 1) {
    const res = stepNodeSpringSystem(
      springs,
      1 / 60,
      LAYOUT_SWITCH_SPRING_CONFIG,
      SELECTION_SPRING_CONFIG,
      { enabled: true, edges: corp.edges }
    );
    springs = res.nextSprings;
    if (res.allSettled) {
      settled = true;
      break;
    }
  }

  assert.equal(settled, true);

  // Every node must land cleanly on its exact target Hierarchy coordinate
  for (const target of hierarchy) {
    const finalSpring = springs.get(target.entity.id)!;
    assert.ok(Math.abs(finalSpring.x.value - target.x) <= 0.5);
    assert.ok(Math.abs(finalSpring.y.value - target.y) <= 0.5);
  }
});
