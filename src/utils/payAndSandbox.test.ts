import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  buildAnnualGovernanceBaseline,
  computePayPerformanceCorrelation,
  findPrimaryCeoName,
  parseExecutiveCompensationResponse,
} from './executivePayPerformance.ts';
import { CENTS_PER_MILLION } from './moneyMinorUnits.ts';
import {
  DEFAULT_SANDBOX_PARAMS,
  SANDBOX_PRESETS,
  simulateRegulatoryComplianceSandbox,
} from './regulatoryComplianceSandbox.ts';

test('computePayPerformanceCorrelation computes exact positive, inverse, and CAGR correlation metrics', () => {
  const alignedPoints = [
    {
      fiscalYear: 2021,
      ceoName: 'Alex Mercer',
      totalCompCents: 10n * CENTS_PER_MILLION,
      baseSalaryCents: 150_000_000n,
      cashBonusCents: 200_000_000n,
      equityIncentivesCents: 650_000_000n,
      governanceScore: 70,
      sayOnPaySupportPct: 92,
      filingRef: 'FY2021 DEF 14A',
      summaryNote: 'Aligned award',
    },
    {
      fiscalYear: 2022,
      ceoName: 'Alex Mercer',
      totalCompCents: 14n * CENTS_PER_MILLION,
      baseSalaryCents: 160_000_000n,
      cashBonusCents: 240_000_000n,
      equityIncentivesCents: 1_000_000_000n,
      governanceScore: 74,
      sayOnPaySupportPct: 94,
      filingRef: 'FY2022 DEF 14A',
      summaryNote: 'Aligned award',
    },
    {
      fiscalYear: 2023,
      ceoName: 'Alex Mercer',
      totalCompCents: 18n * CENTS_PER_MILLION,
      baseSalaryCents: 170_000_000n,
      cashBonusCents: 280_000_000n,
      equityIncentivesCents: 1_350_000_000n,
      governanceScore: 78,
      sayOnPaySupportPct: 96,
      filingRef: 'FY2023 DEF 14A',
      summaryNote: 'Aligned award',
    },
  ];

  const positive = computePayPerformanceCorrelation(alignedPoints);
  assert.equal(positive.pearsonR, 1);
  assert.equal(positive.rSquared, 1);
  assert.equal(positive.alignmentLabel, 'Strongly Aligned');
  assert.equal(positive.govScoreChange, 8);
  assert.equal(positive.avgSayOnPayPct, 94);
  assert.equal(positive.latestTotalCompCents, 18n * CENTS_PER_MILLION);
  assert.ok(positive.payCagrPct !== null && positive.payCagrPct > 30);

  const inversePoints = alignedPoints.map((pt, i) => ({
    ...pt,
    governanceScore: 80 - i * 5,
  }));
  const inverse = computePayPerformanceCorrelation(inversePoints);
  assert.equal(inverse.pearsonR, -1);
  assert.equal(inverse.alignmentLabel, 'Decoupled / Inverse');
});

test('parseExecutiveCompensationResponse parses fenced JSON, attaches verified URLs, and rejects unsafe URLs', () => {
  const raw = [
    '```json',
    JSON.stringify({
      ceoName: 'Sundar Pichai',
      currencyNote: 'USD minor units (cents) per SEC DEF 14A',
      executiveSummary: 'Triennial equity grants dominate CEO remuneration.',
      yearlyCompensation: [
        {
          fiscalYear: 2022,
          ceoName: 'Sundar Pichai',
          totalCompUsdM: 226.0,
          baseSalaryUsdM: 2.0,
          cashBonusUsdM: 0,
          equityIncentivesUsdM: 218.0,
          sayOnPaySupportPct: 86.4,
          filingRef: '2023 DEF 14A',
          summaryNote: 'Triennial PSU/GSU stock award cycle.',
        },
        {
          fiscalYear: 2023,
          ceoName: 'Sundar Pichai',
          totalCompUsdM: 8.8,
          baseSalaryUsdM: 2.0,
          cashBonusUsdM: 0,
          equityIncentivesUsdM: 0,
          sayOnPaySupportPct: 88.2,
          filingRef: '2024 DEF 14A',
          summaryNote: 'Off-cycle year with base salary and security costs.',
        },
        {
          fiscalYear: 2024,
          ceoName: 'Sundar Pichai',
          totalCompUsdM: 10.7,
          baseSalaryUsdM: 2.0,
          cashBonusUsdM: 0,
          equityIncentivesUsdM: 0,
          sayOnPaySupportPct: 89.0,
          filingRef: '2025 DEF 14A',
          summaryNote: 'Base salary plus security allowance.',
        },
      ],
    }),
    '```',
  ].join('\n');

  const govMap = new Map<number, number>([
    [2022, 71.2],
    [2023, 71.8],
    [2024, 72.3],
  ]);

  const parsed = parseExecutiveCompensationResponse(
    raw,
    [
      { web: { uri: 'https://www.sec.gov/Archives/edgar/data/1652044/def14a.htm', title: 'SEC EDGAR DEF 14A' } },
      { web: { uri: 'javascript:alert(1)', title: 'Malicious Link' } },
      { web: { uri: 'data:text/html,evil', title: 'Unsafe Data URL' } },
    ],
    ['Alphabet CEO compensation DEF 14A'],
    'Alphabet Inc.',
    'GOOGL',
    'Sundar Pichai',
    govMap
  );

  assert.equal(parsed.yearlyCompensation.length, 3);
  assert.equal(parsed.yearlyCompensation[0].fiscalYear, 2022);
  assert.equal(parsed.yearlyCompensation[0].governanceScore, 71.2);
  assert.equal(parsed.yearlyCompensation[2].totalCompCents, 1_070_000_000n);
  assert.equal(parsed.groundingSources.length, 1);
  assert.equal(parsed.groundingSources[0].title, 'SEC EDGAR DEF 14A');
  assert.equal(parsed.searchQueries[0], 'Alphabet CEO compensation DEF 14A');
});

test('buildAnnualGovernanceBaseline and findPrimaryCeoName cover all 22 tracked corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const ceo = findPrimaryCeoName(corp);
    assert.ok(ceo.length > 2, `Missing CEO name for ${corp.id}`);
    const baseline = buildAnnualGovernanceBaseline(corp, INITIAL_CORPORATIONS);
    assert.equal(baseline.length, 5);
    assert.equal(baseline[0].fiscalYear, 2021);
    assert.equal(baseline[4].fiscalYear, 2025);
    for (const pt of baseline) {
      assert.ok(pt.governanceScore >= 35 && pt.governanceScore <= 98);
    }
  }
});

test('simulateRegulatoryComplianceSandbox responds deterministically to tax & labor sliders with valid 12-quarter D3 forecast', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const base = simulateRegulatoryComplianceSandbox(
      corp,
      INITIAL_CORPORATIONS,
      DEFAULT_SANDBOX_PARAMS
    );
    assert.equal(base.isModified, false);
    assert.equal(base.governanceDelta, 0);
    assert.equal(base.riskDelta, 0);
    assert.equal(base.estimatedComplianceCostCents, 0n);
    assert.equal(base.forecastSeries.length, 12);

    for (const pt of base.forecastSeries) {
      assert.ok(pt.riskLowerBand <= pt.projectedRisk);
      assert.ok(pt.projectedRisk <= pt.riskUpperBand);
      assert.ok(pt.projectedGovernance >= 20 && pt.projectedGovernance <= 99);
    }
  }

  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet);

  const tightened = simulateRegulatoryComplianceSandbox(alphabet, INITIAL_CORPORATIONS, {
    regionFocus: 'global-weighted',
    corporateTaxShiftPct: 10,
    taxTransparencyStrictness: 90,
    laborWageMandateIndex: 28,
    laborProtectionStrictness: 85,
  });

  assert.equal(tightened.isModified, true);
  assert.ok(tightened.riskDelta > 5, 'Higher tax + labor mandates should elevate future risk outlook');
  assert.ok(
    tightened.governanceDelta > 2,
    'Stronger tax transparency & workforce protections should raise governance maturity score'
  );
  assert.ok(tightened.estimatedComplianceCostCents > 0n);
  assert.ok(
    tightened.forecastSeries[11].projectedRisk > tightened.forecastSeries[11].baselineRisk,
    'Q12 projected risk should exceed baseline risk under tightened regime'
  );

  // Verify all presets run cleanly
  for (const preset of SANDBOX_PRESETS) {
    const out = simulateRegulatoryComplianceSandbox(alphabet, INITIAL_CORPORATIONS, preset.params);
    assert.equal(out.forecastSeries.length, 12);
    assert.equal(out.policyDrivers.length, 4);
  }
});
