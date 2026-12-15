import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import {
  applySelectionHighlightImpulse,
  reconcileNodeSprings,
  SELECTION_SPRING_CONFIG,
  stepNodeSpringSystem,
} from './springPhysics';

test('applySelectionHighlightImpulse imparts spring overshoot pop and settles cleanly', () => {
  const corp = INITIAL_CORPORATIONS[0];
  const nodes = corp.entities.slice(0, 3).map((entity, idx) => ({
    entity,
    x: idx * 200,
    y: 100,
    width: 196,
    height: 76,
  }));

  let springs = reconcileNodeSprings(new Map(), nodes, undefined, {
    immediate: true,
    allowExitTransitions: false,
  });

  const selectedId = nodes[1].entity.id;
  const highlightedId = nodes[2].entity.id;
  const idleId = nodes[0].entity.id;

  springs = applySelectionHighlightImpulse(
    springs,
    selectedId,
    new Set([highlightedId]),
    idleId
  );

  // Selected node receives upward spring velocity kick & elevated target
  const selectedSpring = springs.get(selectedId)!;
  assert.equal(selectedSpring.scale.target, 1.055);
  assert.ok(selectedSpring.scale.velocity > 0.8);

  // Step through 60 frames (~1s) with SELECTION_SPRING_CONFIG
  let peakScale = 1.0;
  let settled = false;
  for (let i = 0; i < 90; i += 1) {
    const step = stepNodeSpringSystem(springs, 1 / 60, undefined, SELECTION_SPRING_CONFIG);
    springs = step.nextSprings;
    peakScale = Math.max(peakScale, springs.get(selectedId)!.scale.value);
    if (step.allSettled) {
      settled = true;
      break;
    }
  }

  assert.ok(peakScale > 1.055, 'Underdamped selection spring should gently overshoot target');
  assert.equal(settled, true, 'Selection spring system should settle within 1.5s');
  assert.ok(Math.abs(springs.get(selectedId)!.scale.value - 1.055) < 0.005);
  assert.ok(Math.abs(springs.get(highlightedId)!.scale.value - 1.022) < 0.005);
  assert.ok(Math.abs(springs.get(idleId)!.scale.value - 1.0) < 0.005);
});
