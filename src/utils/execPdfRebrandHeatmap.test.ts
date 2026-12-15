import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { BRAND_REBRAND_PROFILES } from '../data/brandRebrands';
import {
  resolveSocialHandlesForEntity,
  resolveSocialHandlesForPersonName,
} from '../data/socialHandles';
import {
  filterBrandRebrandProfiles,
  findBrandRebrandForCorporation,
  mergeBrandRebrandProfiles,
  parseCustomRebrandsStore,
} from './brandRebrands';
import {
  buildPersonCareerDossierData,
  buildPersonCareerDossierFromEntity,
  generatePersonCareerDossierPdfDocument,
} from './personCareerDossierPdf';
import {
  buildStakeholderMatrix,
  buildStakeholderMatrixHeatmapGrid,
  getStakeholderRiskColor,
} from './stakeholderMatrix';
import { getCuratedPeopleRoster } from './entityHistory';

test('Executive & Board PDF dossier generates valid PDF bytes with connected companies, timeline & social handles', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet, 'Alphabet corporation fixture should exist');
  const sundar = alphabet.entities.find(
    (e) => e.type === 'executive' && e.name.toLowerCase().includes('sundar')
  );
  assert.ok(sundar, 'Sundar Pichai executive entity should exist on Alphabet');

  const dossier = buildPersonCareerDossierFromEntity(
    sundar,
    alphabet,
    INITIAL_CORPORATIONS,
    new Date('2026-05-01T12:00:00Z')
  );

  assert.equal(dossier.filename, 'consortia-sundar-pichai-career-dossier.pdf');
  assert.ok(dossier.personHistory.connectedCompanies.length >= 2);
  assert.ok(dossier.personHistory.timelineEvents.length >= 2);
  assert.ok(
    dossier.socialHandles.some((h) => h.handle.toLowerCase() === '@sundarpichai'),
    'Sundar Pichai official social handle should be resolved'
  );

  const { doc, pageCount, filename } = generatePersonCareerDossierPdfDocument(dossier);
  assert.equal(filename, dossier.filename);
  assert.ok(pageCount >= 1);

  const pdfBytes = new Uint8Array(doc.output('arraybuffer'));
  const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
  assert.equal(header, '%PDF-', 'Generated dossier must be a valid PDF binary');
  assert.ok(pdfBytes.byteLength > 1500, 'PDF should contain substantive dossier content');
});

test('Curated leader PDF dossier works directly from TimelineView people profile (Elon Musk)', () => {
  const roster = getCuratedPeopleRoster();
  const elon = roster.find((p) => p.personId === 'person-elon-musk');
  assert.ok(elon, 'Elon Musk curated profile should exist');

  const dossier = buildPersonCareerDossierData({
    personHistory: elon,
    now: new Date('2026-05-01T12:00:00Z'),
  });

  assert.ok(
    dossier.socialHandles.some((h) => h.handle === '@elonmusk'),
    'Elon Musk X handle should be included in PDF dossier'
  );
  assert.ok(dossier.personHistory.connectedCompanies.length >= 4);
  const { doc, pageCount } = generatePersonCareerDossierPdfDocument(dossier);
  assert.ok(pageCount >= 1);
  const header = new TextDecoder().decode(
    new Uint8Array(doc.output('arraybuffer')).slice(0, 5)
  );
  assert.equal(header, '%PDF-');
});

test('Stakeholder Matrix computes bounded risk exposure, voting-risk composite & 6x6 heatmap grid', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet);

  const matrix = buildStakeholderMatrix(alphabet);
  assert.ok(matrix.entries.length >= 3, 'Alphabet should have executives/board in matrix');
  assert.ok(matrix.topRiskExposureStakeholder, 'Top risk exposure stakeholder should be identified');
  assert.ok(matrix.averageRiskExposure > 0 && matrix.averageRiskExposure <= 100);
  assert.equal(matrix.heatmapGrid.length, 36, 'Default 6x6 heatmap grid must have 36 cells');

  for (const entry of matrix.entries) {
    assert.ok(entry.riskExposureScore >= 8 && entry.riskExposureScore <= 98);
    assert.ok(entry.votingRiskComposite >= 8 && entry.votingRiskComposite <= 98);
    assert.ok(entry.riskFactors.length >= 1);
    assert.ok(getStakeholderRiskColor(entry.riskSeverity).startsWith('#'));
  }

  for (const cell of matrix.heatmapGrid) {
    assert.ok(cell.intensity > 0 && cell.intensity <= 1);
    assert.ok(cell.fillRgba.startsWith('rgba('));
  }

  // Higher-voting / higher-influence top-right corner should exhibit stronger heat than bottom-left
  const topRight = matrix.heatmapGrid.find((c) => c.row === 0 && c.col === 5);
  const bottomLeft = matrix.heatmapGrid.find((c) => c.row === 5 && c.col === 0);
  assert.ok(topRight && bottomLeft);
  assert.ok(
    topRight.intensity >= bottomLeft.intensity,
    'Top-right high voting/influence cell should not be cooler than bottom-left baseline'
  );

  // Explicit gridSize clamping
  assert.equal(buildStakeholderMatrixHeatmapGrid(matrix.entries, 5).length, 25);
});

test('Brand Rebrand Timeline covers Jaguar, Kia, Pepsi with social handles, filtering & custom persistence', () => {
  const ids = new Set(BRAND_REBRAND_PROFILES.map((b) => b.id));
  assert.ok(ids.has('rebrand-jaguar'), 'Jaguar rebrand profile must exist');
  assert.ok(ids.has('rebrand-kia'), 'Kia rebrand profile must exist');
  assert.ok(ids.has('rebrand-pepsi'), 'Pepsi rebrand profile must exist');

  const jaguar = BRAND_REBRAND_PROFILES.find((b) => b.id === 'rebrand-jaguar')!;
  assert.ok(jaguar.milestones.some((m) => m.year === 2024 && m.wordmarkSample === 'jaGUar'));
  assert.ok(jaguar.socialHandles.some((s) => s.handle === '@Jaguar'));

  const autoBrands = filterBrandRebrandProfiles(BRAND_REBRAND_PROFILES, 'Automotive', '');
  assert.ok(autoBrands.some((b) => b.id === 'rebrand-jaguar'));
  assert.ok(autoBrands.some((b) => b.id === 'rebrand-kia'));
  assert.ok(!autoBrands.some((b) => b.id === 'rebrand-pepsi'));

  const handleSearch = filterBrandRebrandProfiles(BRAND_REBRAND_PROFILES, 'ALL', '@pepsi');
  assert.equal(handleSearch.length, 1);
  assert.equal(handleSearch[0].id, 'rebrand-pepsi');

  // Linked corporation lookup
  assert.equal(findBrandRebrandForCorporation('bmw')?.id, 'rebrand-bmw');
  assert.equal(findBrandRebrandForCorporation('mtn-group')?.id, 'rebrand-mtn');

  // Custom rebrand persistence parsing & merging
  const parsed = parseCustomRebrandsStore(
    JSON.stringify({
      'rebrand-kia': [
        {
          id: 'custom-kia-2026',
          year: 2026,
          displayDate: '2026',
          eraTitle: 'EV Kinetic Refresh',
          scope: 'Logo & Wordmark Refresh',
          wordmarkSample: 'KIA EV',
          wordmarkStyle: 'geometric-sans',
          paletteBefore: ['#05141F', '#FFFFFF'],
          paletteAfter: ['#10B981', '#05141F'],
          agencyOrLead: 'Kia Global Design',
          summary: 'Test custom rebrand entry',
          strategicRationale: 'EV sub-brand clarity',
          marketReception: 'Positive',
          isCustom: true,
        },
      ],
    })
  );
  const merged = mergeBrandRebrandProfiles(parsed);
  const mergedKia = merged.find((b) => b.id === 'rebrand-kia')!;
  assert.equal(mergedKia.latestRebrandYear, 2026);
  assert.ok(mergedKia.milestones.some((m) => m.id === 'custom-kia-2026'));

  // Social handle resolution for corporations & people
  assert.ok(resolveSocialHandlesForEntity('Alphabet Inc.', 'alphabet', true).length >= 3);
  assert.ok(resolveSocialHandlesForPersonName('Satya Nadella').some((s) => s.handle === '@satyanadella'));
});
