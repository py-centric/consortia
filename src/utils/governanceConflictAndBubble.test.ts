import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';
import { auditConflictsOfInterest } from './conflictOfInterestAuditor.ts';
import { buildPoliticalViewsProfile } from './politicalViewsMapping.ts';
import { buildSectorPerformanceTrend } from './sectorPerformanceTrend.ts';
import { buildStakeholderBubbleHeatmap } from './stakeholderBubbleHeatmap.ts';
import {
  DEFAULT_MERGER_OPTIONS,
  simulateStrategicMerger,
} from './strategicMergerSimulator.ts';

test('auditConflictsOfInterest surfaces shared competitor board and JV alerts across all corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const report = auditConflictsOfInterest(corp, INITIAL_CORPORATIONS);
    assert.equal(report.corporationId, corp.id);
    assert.ok(report.totalAlerts >= 1, `Expected >=1 conflict alert for ${corp.id}`);
    assert.equal(
      report.totalAlerts,
      report.criticalCount + report.elevatedCount + report.monitorCount
    );
    assert.ok(report.overallExposureScore >= 0 && report.overallExposureScore <= 100);

    // Alerts must be sorted by severity order (critical -> elevated -> monitor)
    const rank = { critical: 0, elevated: 1, monitor: 2 };
    for (let i = 1; i < report.alerts.length; i += 1) {
      assert.ok(
        rank[report.alerts[i - 1].severity] <= rank[report.alerts[i].severity]
      );
    }
  }

  // Alphabet and OpenAI must flag direct sector rival board/advisory overlap
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const alphReport = auditConflictsOfInterest(alphabet, INITIAL_CORPORATIONS);
  assert.ok(alphReport.criticalCount >= 1);
  assert.ok(alphReport.sharedBoardCount >= 1);
});

test('buildStakeholderBubbleHeatmap computes valid non-overlapping D3 circle coordinates and voting divergence', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const votingModel = buildStakeholderBubbleHeatmap(corp, 'voting', 560, 380);
    const econModel = buildStakeholderBubbleHeatmap(corp, 'economic', 560, 380);

    assert.ok(votingModel.bubbles.length >= 3);
    assert.ok(votingModel.top3ConcentrationPct > 0 && votingModel.top3ConcentrationPct <= 100);
    assert.ok(votingModel.herfindahlControlIndex > 0);
    assert.ok(votingModel.dominantHolder);

    for (const b of votingModel.bubbles) {
      assert.ok(Number.isFinite(b.x) && b.x > 0 && b.x < 560);
      assert.ok(Number.isFinite(b.y) && b.y > 0 && b.y < 380);
      assert.ok(Number.isFinite(b.r) && b.r > 5);
      assert.ok(b.votingInfluencePct >= 0 && b.votingInfluencePct <= 100);
      assert.ok(b.economicSharePct >= 0 && b.economicSharePct <= 100);
    }

    assert.equal(econModel.bubbles.length, votingModel.bubbles.length);
  }

  // Dual-class Alphabet must show substantially higher founder voting influence than economic equity
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const alphBubbles = buildStakeholderBubbleHeatmap(alphabet, 'voting');
  assert.ok(
    alphBubbles.dominantHolder.votingInfluencePct >
      alphBubbles.dominantHolder.economicSharePct + 15,
    'Expected Class B super-voting bloc to exceed economic share on Alphabet'
  );
});

test('buildPoliticalViewsProfile maps verified PAC splits where available and leaves non-PAC corporations unassigned', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const shoprite = INITIAL_CORPORATIONS.find((c) => c.id === 'shoprite')!;

  const alphPol = buildPoliticalViewsProfile(alphabet);
  assert.equal(alphPol.record.hasPartisanSplitData, true);
  assert.equal(
    (alphPol.record.democraticOrProgressivePct ?? 0) +
      (alphPol.record.republicanOrConservativePct ?? 0),
    100
  );
  assert.ok(alphPol.availableEntityCount >= 2);
  assert.ok(alphPol.unavailableEntityCount >= 1);

  const shopPol = buildPoliticalViewsProfile(shoprite);
  assert.equal(shopPol.record.hasPartisanSplitData, false);
  assert.equal(shopPol.record.spectrumScore, null);
  assert.equal(shopPol.record.orientationLabel, 'No Partisan PAC Data Available');

  for (const corp of INITIAL_CORPORATIONS) {
    const profile = buildPoliticalViewsProfile(corp);
    assert.equal(
      profile.entityRows.length,
      profile.availableEntityCount + profile.unavailableEntityCount
    );
    assert.ok(profile.record.policyPriorities.length >= 1);
  }
});

test('buildSectorPerformanceTrend and simulateStrategicMerger remain calibrated across sectors', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const openai = INITIAL_CORPORATIONS.find((c) => c.id === 'openai')!;
  const trend = buildSectorPerformanceTrend(alphabet, INITIAL_CORPORATIONS);

  assert.equal(trend.points.length, 12);
  assert.equal(trend.points[0].corpValuationIndex, 100);
  assert.equal(
    trend.currentCorpRisk,
    calculateAggregatedJurisdictionRisk(alphabet).aggregatedScore
  );

  const merger = simulateStrategicMerger(
    alphabet,
    openai,
    INITIAL_CORPORATIONS,
    DEFAULT_MERGER_OPTIONS
  );
  assert.equal(merger.isSameSector, true);
  assert.ok(merger.postMergerMarketSharePct > alphabet.marketSharePct);
  assert.equal(merger.governanceAxes.length, 6);
  assert.ok(merger.projectedStructure.totalConsolidatedEntities > 5);
  assert.ok(merger.combinedMarketCapCents > merger.acquirer.marketCapCents);
  assert.ok(merger.combinedRevenueCents > merger.acquirer.revenueCents);
});
