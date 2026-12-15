import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import {
  buildEntityComplianceChecklist,
  computeComplianceChecklistMetrics,
  cycleCertificationStatus,
  parseComplianceChecklistStore,
  type ComplianceChecklistStore,
} from './complianceChecklist';

test('buildEntityComplianceChecklist seeds ISO, GDPR, and ESG items across all corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const root = corp.entities.find((e) => e.id === corp.rootEntityId) ?? corp.entities[0];
    const items = buildEntityComplianceChecklist(root, corp);
    assert.ok(items.length >= 10, `${corp.name} should have >=10 compliance checklist items`);
    assert.ok(items.some((i) => i.pillar === 'ISO'), `${corp.name} needs ISO items`);
    assert.ok(items.some((i) => i.pillar === 'GDPR'), `${corp.name} needs GDPR items`);
    assert.ok(items.some((i) => i.pillar === 'ESG'), `${corp.name} needs ESG items`);

    const metrics = computeComplianceChecklistMetrics(items);
    assert.ok(metrics.readinessPct >= 0 && metrics.readinessPct <= 100);
    assert.equal(
      metrics.certifiedCount + metrics.inProgressCount + metrics.actionRequiredCount,
      metrics.totalApplicable
    );
  }
});

test('compliance checklist overrides, status cycling, and storage parsing work deterministically', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const root = alphabet.entities.find((e) => e.id === alphabet.rootEntityId)!;
  const entityKey = `${alphabet.id}::${root.id}`;

  assert.equal(cycleCertificationStatus('certified'), 'in-progress');
  assert.equal(cycleCertificationStatus('in-progress'), 'action-required');
  assert.equal(cycleCertificationStatus('action-required'), 'certified');

  const store: ComplianceChecklistStore = {
    [entityKey]: {
      statusOverrides: { 'iso-27001': 'action-required' },
      customItems: [
        {
          id: 'custom-soc2',
          pillar: 'ISO',
          code: 'SOC 2 Type II',
          title: 'Cloud Trust Services Criteria',
          description: 'Annual independent attestation.',
          status: 'certified',
          auditorOrBody: 'Deloitte',
          renewalQuarter: 'Q4 2026',
          isCustom: true,
        },
      ],
    },
  };

  const parsed = parseComplianceChecklistStore(JSON.stringify(store));
  const items = buildEntityComplianceChecklist(root, alphabet, parsed);
  assert.equal(items[0].id, 'custom-soc2');
  assert.equal(items[0].status, 'certified');
  assert.equal(items.find((i) => i.id === 'iso-27001')?.status, 'action-required');

  // Resilient against malformed JSON
  assert.deepEqual(parseComplianceChecklistStore('{bad json'), {});
});
