import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  buildDirectoryCsv,
  buildDirectoryCsvFilename,
  DIRECTORY_CSV_HEADERS,
  escapeCsvCell,
} from './directoryExport.ts';
import {
  CORPORATION_LEVERAGE_DATA,
  computeDebtToEquityProfile,
  describeGaugeArc,
  GAUGE_MAX_DE_RATIO,
  ratioToGaugeAngle,
} from './financialLeverage.ts';

test('escapeCsvCell handles commas, quotes, newlines, and spreadsheet formula injection safely', () => {
  assert.equal(escapeCsvCell('Google LLC'), 'Google LLC');
  assert.equal(escapeCsvCell('Search, Cloud & AI'), '"Search, Cloud & AI"');
  assert.equal(escapeCsvCell('Said "Hello"'), '"Said ""Hello"""');
  assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(escapeCsvCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(escapeCsvCell('-12.5'), '-12.5');
  assert.equal(escapeCsvCell(null), '');
});

test('buildDirectoryCsv exports exact visible rows with headers, UTF-8 BOM, and risk scores', () => {
  const mtn = INITIAL_CORPORATIONS.find((c) => c.id === 'mtn-group');
  assert.ok(mtn, 'MTN Group should exist in INITIAL_CORPORATIONS');

  const subsidiariesOnly = mtn.entities.filter((e) => e.type === 'subsidiary');
  const csv = buildDirectoryCsv(mtn, subsidiariesOnly);

  assert.ok(csv.startsWith('\uFEFF'), 'CSV should include UTF-8 BOM for Excel compatibility');
  const lines = csv.slice(1).trim().split('\r\n');
  assert.equal(
    lines.length,
    subsidiariesOnly.length + 1,
    'CSV should contain header row plus exactly visible filtered rows'
  );

  // Verify header columns
  assert.equal(lines[0], DIRECTORY_CSV_HEADERS.join(','));
  // Verify Nigeria subsidiary appears with its high jurisdiction risk score (85)
  const nigeriaRow = lines.find((l) => l.includes('MTN Nigeria'));
  assert.ok(nigeriaRow, 'MTN Nigeria row should be present in subsidiaries CSV');
  assert.ok(nigeriaRow.includes(',85,'), 'MTN Nigeria row should include risk score 85');

  const filename = buildDirectoryCsvFilename(mtn, 'subsidiary', 'nigeria');
  assert.equal(filename, 'mtn-group-subsidiaries-filtered-directory.csv');
});

test('computeDebtToEquityProfile covers all 18 tracked corporations with valid gauge geometry and stress mode', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 18);

  for (const corp of INITIAL_CORPORATIONS) {
    assert.ok(
      CORPORATION_LEVERAGE_DATA[corp.id],
      `Missing leverage record for corporation ${corp.id}`
    );

    const reported = computeDebtToEquityProfile(corp, 'reported');
    const shocked = computeDebtToEquityProfile(corp, 'rate-shock');

    assert.ok(reported.activeRatio >= 0);
    assert.ok(reported.needleAngleDeg >= 0 && reported.needleAngleDeg <= 180);
    assert.ok(reported.sectorAngleDeg >= 0 && reported.sectorAngleDeg <= 180);
    assert.equal(
      Math.round((reported.debtSharePct + reported.equitySharePct) * 10) / 10,
      100,
      `Capital structure shares must sum to 100% for ${corp.id}`
    );

    // Rate shock scenario must increase leverage ratio and reduce interest coverage
    assert.ok(
      shocked.activeRatio > reported.activeRatio,
      `Rate shock should elevate D/E ratio for ${corp.id}`
    );
    assert.ok(
      shocked.activeInterestCoverage <= reported.activeInterestCoverage,
      `Rate shock should compress interest coverage for ${corp.id}`
    );
  }

  // Spot check gauge angle boundary clamping & SVG path output
  assert.equal(ratioToGaugeAngle(0, GAUGE_MAX_DE_RATIO), 0);
  assert.equal(ratioToGaugeAngle(GAUGE_MAX_DE_RATIO / 2, GAUGE_MAX_DE_RATIO), 90);
  assert.equal(ratioToGaugeAngle(GAUGE_MAX_DE_RATIO * 2, GAUGE_MAX_DE_RATIO), 180);
  const arc = describeGaugeArc(180, 170, 120, 0, 180);
  assert.ok(arc.startsWith('M 60 170 A 120 120'));
});
