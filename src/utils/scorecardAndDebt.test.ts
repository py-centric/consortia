import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  COMPLIANCE_AGENCIES,
  computeComplianceScorecard,
  scoreToComplianceGrade,
} from './complianceScorecard.ts';
import {
  buildDebtSustainabilityProfile,
  formatDebtValue,
  parseCurrencyAmount,
} from './debtSustainability.ts';

test('computeComplianceScorecard aggregates IMF, OECD, FATF, and FSB ratings across all 18 corporations', () => {
  assert.equal(COMPLIANCE_AGENCIES.length, 4);

  for (const corp of INITIAL_CORPORATIONS) {
    const scorecard = computeComplianceScorecard(corp, 'operating');
    assert.ok(scorecard.jurisdictionCount >= 1, `${corp.id} should have >=1 operating jurisdiction`);
    assert.ok(
      scorecard.compositeScore >= 40 && scorecard.compositeScore <= 100,
      `${corp.id} compositeScore out of bounds: ${scorecard.compositeScore}`
    );
    assert.equal(scorecard.agencyAggregates.length, 4);

    for (const agency of scorecard.agencyAggregates) {
      assert.ok(
        agency.weightedScore >= 40 && agency.weightedScore <= 100,
        `${corp.id} ${agency.id} score out of bounds: ${agency.weightedScore}`
      );
      assert.ok(agency.grade.length >= 1);
    }

    const shareSum = scorecard.jurisdictions.reduce((s, j) => s + j.sharePct, 0);
    assert.ok(
      Math.abs(shareSum - 100) <= 1.0,
      `${corp.id} jurisdiction share sum ${shareSum} should be ~100%`
    );
  }
});

test('computeComplianceScorecard reflects higher AML/FATF monitoring exposure for African operating footprints vs US/EU footprints', () => {
  const mtn = INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group');
  const lvmh = INITIAL_CORPORATIONS.find((c) => c.id === 'lvmh');
  assert.ok(mtn && lvmh);

  const mtnCard = computeComplianceScorecard(mtn, 'operating');
  const lvmhCard = computeComplianceScorecard(lvmh, 'operating');

  assert.ok(
    lvmhCard.compositeScore > mtnCard.compositeScore,
    `Expected LVMH (${lvmhCard.compositeScore}) > MTN (${mtnCard.compositeScore}) compliance composite`
  );
  assert.ok(
    mtnCard.watchJurisdictionCount >= 1,
    'MTN operating footprint should surface FATF/enhanced monitoring jurisdictions'
  );
  assert.equal(scoreToComplianceGrade(92), 'A+');
  assert.equal(scoreToComplianceGrade(70), 'B-');
});

test('buildDebtSustainabilityProfile produces 5-year stacked maturity schedule and liquidity ratios for all 18 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const base = buildDebtSustainabilityProfile(corp, 'baseline');
    const stress = buildDebtSustainabilityProfile(corp, 'stress');

    assert.equal(base.years.length, 5);
    assert.deepEqual(
      base.years.map((y) => y.year),
      ['2027', '2028', '2029', '2030', '2031']
    );

    for (const pt of base.years) {
      const sumCents =
        pt.revolvingShortTermCents + pt.seniorBondsCents + pt.termLoansLeasesCents;
      assert.equal(
        sumCents,
        pt.totalMaturingCents,
        `${corp.id} ${pt.year} stacked tranches (${sumCents}) must equal totalMaturingCents (${pt.totalMaturingCents})`
      );
      assert.ok(pt.availableLiquidityCents > 0n);
      assert.ok(pt.liquidityRatio > 0);
      assert.ok(pt.currentRatio >= 0.75);
      assert.ok(pt.quickRatio <= pt.currentRatio);
    }

    assert.ok(
      stress.minLiquidityRatio < base.minLiquidityRatio,
      `${corp.id} stress scenario minLiquidityRatio (${stress.minLiquidityRatio}) must be tighter than baseline (${base.minLiquidityRatio})`
    );
  }

  const parsed = parseCurrencyAmount('R418.0B');
  assert.equal(parsed.currencyPrefix, 'R');
  assert.equal(parsed.amountCents, 41_800_000_000_000n);
  assert.equal(parsed.unitSuffix, 'B');
  assert.equal(formatDebtValue(1_234_000_000_000n, '$', 'B'), '$12.3B');
});
