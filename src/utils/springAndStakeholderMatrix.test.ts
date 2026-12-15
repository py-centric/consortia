import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { computeGraphLayout } from './graphLayout';
import {
  buildNestedHierarchyIndex,
  filterGraphByNestedExpansion,
  getEnrichedCorporationWithNestedStructure,
} from './nestedStructure';
import {
  HIERARCHY_SPRING_CONFIG,
  reconcileNodeSprings,
  stepNodeSpringSystem,
  stepSpring1D,
} from './springPhysics';
import {
  buildStakeholderMatrix,
  classifyStakeholderQuadrant,
} from './stakeholderMatrix';

const stellantis = getEnrichedCorporationWithNestedStructure(
  INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!
);
const alphabet = getEnrichedCorporationWithNestedStructure(
  INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!
);

test('stepSpring1D converges cleanly to target with smooth damped harmonic response', () => {
  let state = { value: 0, velocity: 0, target: 100 };
  let settled = false;
  let maxVal = 0;

  for (let frame = 0; frame < 180; frame += 1) {
    const res = stepSpring1D(state, 1 / 60, HIERARCHY_SPRING_CONFIG);
    state = res.next;
    maxVal = Math.max(maxVal, state.value);
    if (res.settled) {
      settled = true;
      break;
    }
  }

  assert.equal(settled, true, 'Spring must settle within 3 seconds at 60fps');
  assert.equal(state.value, 100);
  assert.equal(state.velocity, 0);
  assert.ok(maxVal >= 100, 'Underdamped expressive spring should reach/gently overshoot target');
});

test('reconcileNodeSprings spawns newly expanded nested subsidiaries at parent anchor and collapses them back smoothly', () => {
  const hierarchyIndex = buildNestedHierarchyIndex(
    stellantis.entities,
    stellantis.edges,
    stellantis.rootEntityId
  );

  // State 1: Collapsed (Tier 1 only)
  const collapsed = filterGraphByNestedExpansion(
    stellantis.entities,
    stellantis.edges,
    stellantis.rootEntityId,
    new Set()
  );
  const collapsedNodes = computeGraphLayout(
    collapsed.visibleEntities,
    collapsed.visibleEdges,
    stellantis.rootEntityId,
    'constellation'
  );
  const initialSprings = reconcileNodeSprings(new Map(), collapsedNodes, hierarchyIndex, {
    immediate: true,
  });
  const psaBefore = initialSprings.get('stla-psa')!;
  assert.ok(psaBefore, 'PSA Europe should exist in initial collapsed springs');

  // State 2: Expand PSA Europe (spawns Peugeot, Citroen, DS, Opel, Vauxhall)
  const expanded = filterGraphByNestedExpansion(
    stellantis.entities,
    stellantis.edges,
    stellantis.rootEntityId,
    new Set(['stla-psa'])
  );
  const expandedNodes = computeGraphLayout(
    expanded.visibleEntities,
    expanded.visibleEdges,
    stellantis.rootEntityId,
    'constellation'
  );
  const afterExpand = reconcileNodeSprings(initialSprings, expandedNodes, hierarchyIndex);
  const peugeotSpawn = afterExpand.get('stla-peugeot')!;
  assert.ok(peugeotSpawn, 'Automobiles Peugeot should spawn on PSA Europe expand');
  assert.equal(peugeotSpawn.status, 'active');
  assert.equal(peugeotSpawn.x.value, psaBefore.x.value);
  assert.equal(peugeotSpawn.y.value, psaBefore.y.value);
  assert.equal(peugeotSpawn.opacity.value, 0);
  assert.equal(peugeotSpawn.opacity.target, 1);

  // Step physics until settled
  let current = afterExpand;
  let allSettled = false;
  for (let frame = 0; frame < 200; frame += 1) {
    const stepped = stepNodeSpringSystem(current, 1 / 60);
    current = stepped.nextSprings;
    if (stepped.allSettled) {
      allSettled = true;
      break;
    }
  }
  assert.equal(allSettled, true);
  const peugeotSettled = current.get('stla-peugeot')!;
  const peugeotTarget = expandedNodes.find((n) => n.entity.id === 'stla-peugeot')!;
  assert.equal(peugeotSettled.x.value, peugeotTarget.x);
  assert.equal(peugeotSettled.opacity.value, 1);

  // State 3: Collapse PSA Europe - Peugeot enters 'exiting' state targeting PSA anchor and prunes once faded
  const afterCollapse = reconcileNodeSprings(current, collapsedNodes, hierarchyIndex);
  const peugeotExiting = afterCollapse.get('stla-peugeot')!;
  assert.ok(peugeotExiting, 'Collapsed child should remain briefly in exiting animation state');
  assert.equal(peugeotExiting.status, 'exiting');
  assert.equal(peugeotExiting.opacity.target, 0);

  let collapseState = afterCollapse;
  for (let frame = 0; frame < 200; frame += 1) {
    const stepped = stepNodeSpringSystem(collapseState, 1 / 60);
    collapseState = stepped.nextSprings;
    if (stepped.allSettled) break;
  }
  assert.equal(
    collapseState.has('stla-peugeot'),
    false,
    'Exiting collapsed child should unmount cleanly once settled'
  );
});

test('buildStakeholderMatrix categorizes executives and board directors by Influence and Voting Power quadrants', () => {
  const matrix = buildStakeholderMatrix(alphabet, {
    selectedEntityId: 'alph-root',
  });

  // Alphabet has 4 executives + 3 board directors = 7 stakeholders
  assert.equal(matrix.entries.length, 7);

  const larryPage = matrix.entries.find((e) => e.entityId === 'alph-page')!;
  const sundarPichai = matrix.entries.find((e) => e.entityId === 'alph-pichai')!;
  const nealMohan = matrix.entries.find((e) => e.entityId === 'alph-mohan')!;
  const robinWashington = matrix.entries.find((e) => e.entityId === 'alph-washington')!;

  assert.ok(larryPage && sundarPichai && nealMohan && robinWashington);

  // Larry Page has 26.2% Class B controlling voting shares -> high voting power
  assert.ok(larryPage.votingPowerScore >= 80);
  assert.equal(larryPage.disclosedVotingPct, 26.2);
  assert.ok(
    larryPage.quadrant === 'power-broker' || larryPage.quadrant === 'voting-anchor'
  );

  // Sundar Pichai is Group CEO on Board of Directors -> top strategic influence
  assert.ok(sundarPichai.influenceScore >= 90);
  assert.equal(sundarPichai.quadrant, 'power-broker');

  // Division CEO without controlling voting shares -> Operational Driver
  assert.equal(nealMohan.quadrant, 'operational-driver');
  assert.ok(nealMohan.influenceScore >= 70);
  assert.ok(nealMohan.votingPowerScore < 55);

  // Quadrant classifier responds accurately to custom thresholds
  assert.equal(classifyStakeholderQuadrant(80, 80, 60, 60), 'power-broker');
  assert.equal(classifyStakeholderQuadrant(80, 40, 60, 60), 'operational-driver');
  assert.equal(classifyStakeholderQuadrant(40, 80, 60, 60), 'voting-anchor');
  assert.equal(classifyStakeholderQuadrant(40, 40, 60, 60), 'advisory-oversight');
});
