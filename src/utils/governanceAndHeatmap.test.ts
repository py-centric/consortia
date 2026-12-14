import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { computeGovernanceMaturity } from './governanceMaturity.ts';
import { buildExecutiveGovernmentHeatmap } from './stakeholderGovHeatmap.ts';

test('buildExecutiveGovernmentHeatmap generates valid node-link ties for all 18 corporations and highlights selected executives', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 18);

  for (const corp of INITIAL_CORPORATIONS) {
    const rootEntity = corp.entities.find((e) => e.id === corp.rootEntityId)!;
    const heatmap = buildExecutiveGovernmentHeatmap(corp, rootEntity);

    assert.ok(
      heatmap.executives.length >= 2 && heatmap.executives.length <= 3,
      `Expected 2-3 executive nodes for ${corp.id}, got ${heatmap.executives.length}`
    );
    assert.equal(
      heatmap.governmentEntities.length,
      3,
      `Expected 3 government nodes for ${corp.id}`
    );
    assert.equal(
      heatmap.ties.length,
      heatmap.executives.length * heatmap.governmentEntities.length,
      `Expected complete bipartite tie fragment for ${corp.id}`
    );
    assert.ok(heatmap.peakTie !== null, `Expected peakTie for ${corp.id}`);

    for (const tie of heatmap.ties) {
      assert.ok(
        tie.strength >= 0 && tie.strength <= 100,
        `Tie strength out of bounds for ${corp.id}: ${tie.strength}`
      );
      assert.ok(tie.strokeWidth > 1 && tie.strokeWidth <= 6);
    }

    // Verify selecting a specific executive places them first and marks isSelected
    const firstExec = corp.entities.find((e) => e.type === 'executive');
    if (firstExec) {
      const execFocused = buildExecutiveGovernmentHeatmap(corp, firstExec);
      assert.equal(execFocused.executives[0].entityId, firstExec.id);
      assert.equal(execFocused.executives[0].isSelected, true);
    }
  }
});

test('computeGovernanceMaturity produces 6 bounded indicators and reflects King IV and dual-class governance distinctions', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const standardBank = INITIAL_CORPORATIONS.find((c) => c.id === 'standard-bank')!;
  const siemens = INITIAL_CORPORATIONS.find((c) => c.id === 'siemens')!;

  for (const corp of INITIAL_CORPORATIONS) {
    const profile = computeGovernanceMaturity(corp, INITIAL_CORPORATIONS);
    assert.equal(profile.axes.length, 6, `Expected 6 governance axes for ${corp.id}`);
    assert.ok(profile.overallScore >= 20 && profile.overallScore <= 98);
    assert.ok(profile.peerAverageOverall >= 20 && profile.peerAverageOverall <= 98);

    for (const axis of profile.axes) {
      assert.ok(axis.score >= 20 && axis.score <= 98);
      assert.ok(axis.peerAverage >= 20 && axis.peerAverage <= 98);
      assert.ok(axis.metricValue.length > 0);
    }
  }

  const alphGov = computeGovernanceMaturity(alphabet, INITIAL_CORPORATIONS);
  const sbkGov = computeGovernanceMaturity(standardBank, INITIAL_CORPORATIONS);
  const sieGov = computeGovernanceMaturity(siemens, INITIAL_CORPORATIONS);

  const alphRights = alphGov.axes.find((a) => a.key === 'shareholderRights')!.score;
  const sieRights = sieGov.axes.find((a) => a.key === 'shareholderRights')!.score;
  assert.ok(
    alphRights < sieRights,
    'Dual-class Alphabet should score lower on Shareholder Rights than one-share-one-vote Siemens'
  );
  assert.ok(
    sbkGov.frameworkLabel.includes('King IV'),
    'South African JSE companies should reference the King IV governance framework'
  );
  assert.equal(sbkGov.maturityTier, 'Leading');
});
