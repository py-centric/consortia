import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { buildEntityReportData } from './entityReport.ts';
import {
  buildDossierReferenceCode,
  buildPrintReadyReportHtmlDocument,
  CIRCULATION_PRESETS,
} from './entityReportPdf.ts';
import { simulatePolicyImpact } from './impactSimulation.ts';
import {
  buildSubsidiaryJvGeoHeatmap,
  classifyRiskIntensityBand,
} from './subsidiaryGeoHeatmap.ts';

test('buildDossierReferenceCode and CIRCULATION_PRESETS generate structured metadata for professional PDF circulation', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet') ?? INITIAL_CORPORATIONS[0];
  const rootEntity =
    alphabet.entities.find((e) => e.id === alphabet.rootEntityId) ?? alphabet.entities[0];
  const report = buildEntityReportData(alphabet, rootEntity, undefined, new Date('2026-12-02T12:00:00Z'));

  const refCode = buildDossierReferenceCode(report);
  assert.match(refCode, /^CNS-[A-Z0-9]+-[A-Z0-9]+-2026$/);

  assert.equal(Object.keys(CIRCULATION_PRESETS).length, 3);
  assert.ok(CIRCULATION_PRESETS['executive-briefing'].stampText.includes('PROFESSIONAL CIRCULATION'));
  assert.ok(CIRCULATION_PRESETS['board-circulation'].stampText.includes('BOARD'));
  assert.ok(CIRCULATION_PRESETS['regulatory-due-diligence'].stampText.includes('REGULATORY'));
});

test('buildPrintReadyReportHtmlDocument produces standalone A4 print-ready HTML with exact color preservation', () => {
  const html = buildPrintReadyReportHtmlDocument({
    reportOuterHtml: '<article id="printable-entity-report"><h1>Alphabet Inc.</h1></article>',
    documentTitle: 'consortia-alphabet-dossier-2026-12-02.pdf',
    headStyleMarkup: '<style>.bg-slate-950 { background-color: #020617; }</style>',
  });

  assert.ok(html.includes('<title>consortia-alphabet-dossier-2026-12-02</title>'));
  assert.ok(html.includes('@page'));
  assert.ok(html.includes('size: A4 portrait;'));
  assert.ok(html.includes('print-color-adjust: exact !important;'));
  assert.ok(html.includes('<article id="printable-entity-report"><h1>Alphabet Inc.</h1></article>'));
  assert.ok(html.includes('.bg-slate-950 { background-color: #020617; }'));
});

test('classifyRiskIntensityBand maps continuous 0-100 risk scores into distinct heatmap bands', () => {
  assert.equal(classifyRiskIntensityBand(24).band, 'low');
  assert.equal(classifyRiskIntensityBand(55).band, 'moderate');
  assert.equal(classifyRiskIntensityBand(76).band, 'high');
  assert.equal(classifyRiskIntensityBand(88).band, 'critical');
});

test('buildSubsidiaryJvGeoHeatmap populates both subsidiaries and joint ventures with valid coordinates across all corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const model = buildSubsidiaryJvGeoHeatmap(corp, INITIAL_CORPORATIONS, {
      scope: 'active',
      unitFilter: 'all',
    });

    assert.ok(
      model.totals.subsidiaries >= 1,
      `Expected ${corp.id} to have at least 1 subsidiary in geo heatmap`
    );
    assert.ok(
      model.totals.jointVentures >= 1,
      `Expected ${corp.id} to have at least 1 joint venture in geo heatmap`
    );
    assert.equal(
      model.totals.allUnits,
      model.totals.subsidiaries + model.totals.jointVentures
    );
    assert.equal(model.hubs.length, model.totals.allUnits);
    assert.ok(model.countries.length >= 1);

    for (const hub of model.hubs) {
      assert.ok(hub.coordinates[0] >= -180 && hub.coordinates[0] <= 180);
      assert.ok(hub.coordinates[1] >= -90 && hub.coordinates[1] <= 90);
      assert.ok(hub.riskIntensity >= 0 && hub.riskIntensity <= 100);
      assert.ok(hub.isoNumeric.length === 3);
    }

    // Verify unit-type filtering isolates subsidiaries vs joint ventures cleanly
    const subOnly = buildSubsidiaryJvGeoHeatmap(corp, INITIAL_CORPORATIONS, {
      scope: 'active',
      unitFilter: 'subsidiary',
    });
    assert.equal(subOnly.hubs.length, model.totals.subsidiaries);
    assert.ok(subOnly.hubs.every((h) => h.unitKind === 'subsidiary'));

    const jvOnly = buildSubsidiaryJvGeoHeatmap(corp, INITIAL_CORPORATIONS, {
      scope: 'active',
      unitFilter: 'joint-venture',
    });
    assert.equal(jvOnly.hubs.length, model.totals.jointVentures);
    assert.ok(jvOnly.hubs.every((h) => h.unitKind === 'joint-venture'));
  }
});

test('buildSubsidiaryJvGeoHeatmap synchronizes with Impact Simulation policy adjustments and supports global scope', () => {
  const targetCorp =
    INITIAL_CORPORATIONS.find((c) => c.id === 'naspers') ?? INITIAL_CORPORATIONS[0];
  const baseGeo = buildSubsidiaryJvGeoHeatmap(targetCorp, INITIAL_CORPORATIONS, {
    scope: 'active',
    unitFilter: 'all',
  });

  const sim = simulatePolicyImpact(targetCorp, INITIAL_CORPORATIONS, [
    'divestHighRiskJurisdictions',
    'globalTaxAndComplianceDisclosure',
  ]);
  const simGeo = buildSubsidiaryJvGeoHeatmap(targetCorp, INITIAL_CORPORATIONS, {
    scope: 'active',
    unitFilter: 'all',
    simulatedRisk: sim.simulatedRisk,
  });

  assert.ok(
    simGeo.totals.weightedRiskIntensity <= baseGeo.totals.weightedRiskIntensity,
    `Expected simulated weighted risk (${simGeo.totals.weightedRiskIntensity}) <= baseline (${baseGeo.totals.weightedRiskIntensity})`
  );

  const globalGeo = buildSubsidiaryJvGeoHeatmap(targetCorp, INITIAL_CORPORATIONS, {
    scope: 'global',
    unitFilter: 'all',
  });
  assert.ok(globalGeo.hubs.length > baseGeo.hubs.length);
  assert.ok(globalGeo.countries.length >= 5);
});
