import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import {
  applyBatchComplianceTags,
  clearBatchComplianceTags,
  getEntityComplianceTag,
  parseBatchComplianceTagStoreJson,
  removeBatchComplianceFrameworks,
  summarizeCorporationComplianceTags,
  type BatchComplianceTagStore,
} from './batchComplianceTagging';
import { buildDirectoryCsv } from './directoryExport';
import {
  buildFullNestedHierarchyReportData,
  buildNestedHierarchyReportFilename,
  createNestedHierarchyReportPdfDoc,
} from './nestedHierarchyReportPdf';
import { getEnrichedCorporationWithNestedStructure } from './nestedStructure';

test('batch compliance tagging categorizes multiple subsidiaries simultaneously and supports merge, replace, remove, and clear', () => {
  const rawStellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis');
  assert.ok(rawStellantis, 'Stellantis should exist');
  const stellantis = getEnrichedCorporationWithNestedStructure(rawStellantis);

  let store: BatchComplianceTagStore = {};
  const batchTargetIds = ['stla-psa', 'stla-peugeot', 'stla-citroen', 'stla-opel'];

  // 1. Apply initial batch frameworks across 4 European subsidiaries
  store = applyBatchComplianceTags(store, {
    corporationId: stellantis.id,
    entityIds: batchTargetIds,
    frameworkIds: ['eu-csrd-lksg', 'oecd-pillar-two'],
    riskCategory: 'elevated',
    mode: 'merge',
    nowIso: '2026-12-14T12:00:00.000Z',
  });

  for (const id of batchTargetIds) {
    const rec = getEntityComplianceTag(store, stellantis.id, id);
    assert.ok(rec, `Tag record should exist for ${id}`);
    // Canonical order places oecd-pillar-two before eu-csrd-lksg
    assert.deepEqual(rec.frameworkIds, ['oecd-pillar-two', 'eu-csrd-lksg']);
    assert.equal(rec.riskCategory, 'elevated');
  }

  // 2. Merge an additional framework onto a subset
  store = applyBatchComplianceTags(store, {
    corporationId: stellantis.id,
    entityIds: ['stla-peugeot', 'stla-opel'],
    frameworkIds: ['gdpr-eu-ai-act'],
    riskCategory: 'critical',
    mode: 'merge',
    nowIso: '2026-12-14T12:05:00.000Z',
  });

  const peugeotRec = getEntityComplianceTag(store, stellantis.id, 'stla-peugeot');
  assert.ok(peugeotRec);
  assert.deepEqual(peugeotRec.frameworkIds, [
    'oecd-pillar-two',
    'eu-csrd-lksg',
    'gdpr-eu-ai-act',
  ]);
  assert.equal(peugeotRec.riskCategory, 'critical');

  // 3. Summarize corporation tags
  const summary = summarizeCorporationComplianceTags(store, stellantis);
  assert.equal(summary.totalTaggedEntities, 4);
  assert.equal(summary.taggedSubsidiariesCount, 4);
  assert.equal(summary.countsByFramework['oecd-pillar-two'], 4);
  assert.equal(summary.countsByFramework['eu-csrd-lksg'], 4);
  assert.equal(summary.countsByFramework['gdpr-eu-ai-act'], 2);
  assert.equal(summary.countsByRiskCategory.critical, 2);
  assert.equal(summary.countsByRiskCategory.elevated, 2);

  // 4. Remove a single framework from batch
  store = removeBatchComplianceFrameworks(store, {
    corporationId: stellantis.id,
    entityIds: batchTargetIds,
    frameworkIds: ['oecd-pillar-two'],
  });
  assert.deepEqual(
    getEntityComplianceTag(store, stellantis.id, 'stla-citroen')?.frameworkIds,
    ['eu-csrd-lksg']
  );

  // 5. Serialize & parse JSON roundtrip safely
  const roundTripped = parseBatchComplianceTagStoreJson(JSON.stringify(store));
  assert.deepEqual(roundTripped, store);
  assert.deepEqual(parseBatchComplianceTagStoreJson('invalid-json{'), {});

  // 6. Clear batch tags
  store = clearBatchComplianceTags(store, stellantis.id, ['stla-psa', 'stla-citroen']);
  assert.equal(getEntityComplianceTag(store, stellantis.id, 'stla-psa'), undefined);
  assert.ok(getEntityComplianceTag(store, stellantis.id, 'stla-peugeot'));
});

test('buildDirectoryCsv includes batch-assigned compliance frameworks and risk posture columns', () => {
  const rawStellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const stellantis = getEnrichedCorporationWithNestedStructure(rawStellantis);

  const store = applyBatchComplianceTags(
    {},
    {
      corporationId: stellantis.id,
      entityIds: ['stla-peugeot'],
      frameworkIds: ['oecd-pillar-two', 'eu-csrd-lksg'],
      riskCategory: 'elevated',
    }
  );

  const rows = stellantis.entities.filter((e) => e.id === 'stla-peugeot');
  const csv = buildDirectoryCsv(stellantis, rows, store);
  assert.ok(csv.includes('OECD Pillar Two; EU CSRD / LkSG'));
  assert.ok(csv.includes('Enhanced Due Diligence'));
});

test('buildFullNestedHierarchyReportData and createNestedHierarchyReportPdfDoc generate valid multi-page PDF covering all nested tiers', () => {
  const rawStellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const stellantis = getEnrichedCorporationWithNestedStructure(rawStellantis);

  const store = applyBatchComplianceTags(
    {},
    {
      corporationId: stellantis.id,
      entityIds: ['stla-psa', 'stla-peugeot', 'stla-peugeot-elion'],
      frameworkIds: ['eu-csrd-lksg', 'fatf-aml-ubo'],
      riskCategory: 'elevated',
    }
  );

  const report = buildFullNestedHierarchyReportData(
    stellantis,
    store,
    undefined,
    new Date('2026-12-14T12:00:00Z')
  );

  // Verify deep 4-tier Stellantis nested structure is captured in pre-order tree
  assert.equal(report.maxHierarchyDepth, 4, 'Stellantis enriched tree reaches Tier 4');
  assert.equal(report.totalEntitiesCount, stellantis.entities.length);
  assert.equal(
    report.nestedTreeRows.length + report.governanceAndStakeholderRows.length,
    stellantis.entities.length,
    'Every entity in the corporation must appear in either the nested ownership tree or governance roster'
  );
  assert.equal(report.taggedEntitiesCount, 3);

  // Check pre-order ordering: PSA Europe -> Automobiles Peugeot -> Peugeot Sport -> E-Lion 800V Powertrain Lab
  const idxPsa = report.nestedTreeRows.findIndex((r) => r.entity.id === 'stla-psa');
  const idxPeugeot = report.nestedTreeRows.findIndex((r) => r.entity.id === 'stla-peugeot');
  const idxPeugeotSport = report.nestedTreeRows.findIndex(
    (r) => r.entity.id === 'stla-peugeot-sport'
  );
  const idxElion = report.nestedTreeRows.findIndex(
    (r) => r.entity.id === 'stla-peugeot-elion'
  );
  assert.ok(idxPsa > 0);
  assert.ok(idxPeugeot > idxPsa, 'Peugeot must follow its parent PSA Europe');
  assert.ok(idxPeugeotSport > idxPeugeot, 'Peugeot Sport must follow Peugeot');
  assert.ok(idxElion > idxPeugeotSport, 'E-Lion Lab must follow Peugeot Sport');
  assert.equal(report.nestedTreeRows[idxElion].depth, 4);

  // Check cumulative ownership calculation on Peugeot Motocycles (50% JV under 100% Peugeot under 100% PSA)
  const motocyclesRow = report.nestedTreeRows.find(
    (r) => r.entity.id === 'stla-peugeot-motocycles'
  );
  assert.ok(motocyclesRow);
  assert.equal(motocyclesRow.effectiveOwnershipPct, 50);

  // Verify filename & real multi-page PDF binary output
  const filename = buildNestedHierarchyReportFilename(stellantis);
  assert.equal(filename, 'stellantis-group-full-nested-hierarchy-report.pdf');

  const pdfDoc = createNestedHierarchyReportPdfDoc(report);
  assert.ok(pdfDoc.getNumberOfPages() >= 2, 'Full Stellantis nested report spans multiple pages');

  const pdfBytes = new Uint8Array(pdfDoc.output('arraybuffer'));
  const headerAscii = new TextDecoder('ascii').decode(pdfBytes.slice(0, 8));
  assert.ok(headerAscii.startsWith('%PDF-1.'), `Expected %PDF-1.x header, got ${headerAscii}`);
  assert.ok(pdfBytes.byteLength > 4000, 'Generated PDF should contain substantial vector content');
});
