import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import type { CorporateEdge, CorporateEntity, Corporation } from '../types/corporate.ts';
import {
  AGGREGATED_RISK_HIGH_THRESHOLD,
  calculateAggregatedJurisdictionRisk,
} from './aggregatedRisk.ts';
import { buildBoardInterlockMatrix } from './interlockMatrix.ts';
import {
  applyRelationshipModification,
  evaluateRiskThresholdAlert,
} from './riskNotifications.ts';

test('all tracked global and South African corporations include valid marketSharePct and marketShareSegment', () => {
  assert.ok(INITIAL_CORPORATIONS.length >= 18, `Expected >= 18 corporations, got ${INITIAL_CORPORATIONS.length}`);
  for (const corp of INITIAL_CORPORATIONS) {
    assert.ok(
      typeof corp.marketSharePct === 'number' &&
        corp.marketSharePct > 0 &&
        corp.marketSharePct <= 100,
      `Expected valid marketSharePct for ${corp.name}, got ${corp.marketSharePct}`
    );
    assert.ok(
      corp.marketShareSegment.trim().length > 2,
      `Expected non-empty marketShareSegment for ${corp.name}`
    );
    if (corp.isPublic && corp.publicMarketData) {
      assert.equal(corp.publicMarketData.marketSharePct, corp.marketSharePct);
      assert.equal(corp.publicMarketData.marketShareSegment, corp.marketShareSegment);
    }
  }
});

test('evaluateRiskThresholdAlert triggers when newly added high-risk subsidiary breaches threshold', () => {
  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus');
  assert.ok(airbus, 'Airbus fixture should exist');

  const before = calculateAggregatedJurisdictionRisk(airbus);
  assert.ok(
    before.aggregatedScore < AGGREGATED_RISK_HIGH_THRESHOLD,
    `Expected Airbus baseline (${before.aggregatedScore}) below ${AGGREGATED_RISK_HIGH_THRESHOLD}`
  );

  const offshoreSub: CorporateEntity = {
    id: 'test-cayman-sub',
    name: 'Airbus Cayman SPV',
    type: 'subsidiary',
    roleOrSector: 'Offshore Leasing Vehicle',
    jurisdiction: 'Cayman Islands',
    summary: 'High-risk offshore leasing subsidiary.',
    ownershipPct: 100,
    isCustom: true,
  };
  const offshoreEdge: CorporateEdge = {
    id: 'test-cayman-edge',
    source: airbus.rootEntityId,
    target: offshoreSub.id,
    kind: 'owns',
    label: '100% Subsidiary',
    ownershipPct: 100,
  };
  const updatedAirbus: Corporation = {
    ...airbus,
    entities: [...airbus.entities, offshoreSub],
    edges: [...airbus.edges, offshoreEdge],
  };

  const alert = evaluateRiskThresholdAlert(
    airbus,
    updatedAirbus,
    'entity-added',
    'Airbus Cayman SPV (Cayman Islands)'
  );

  assert.ok(alert, 'Expected risk threshold breach alert to trigger');
  assert.equal(alert.corporationId, 'airbus');
  assert.equal(alert.triggerAction, 'entity-added');
  assert.ok(alert.newScore >= AGGREGATED_RISK_HIGH_THRESHOLD);
  assert.ok(alert.delta > 0);
});

test('evaluateRiskThresholdAlert stays silent when score remains below threshold', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet);

  const lowRiskSub: CorporateEntity = {
    id: 'test-sweden-sub',
    name: 'Nordic Cloud AB',
    type: 'subsidiary',
    roleOrSector: 'Data Centers',
    jurisdiction: 'Sweden',
    summary: 'Low-risk European cloud subsidiary.',
    ownershipPct: 100,
    isCustom: true,
  };
  const updatedAlphabet: Corporation = {
    ...alphabet,
    entities: [...alphabet.entities, lowRiskSub],
  };

  const alert = evaluateRiskThresholdAlert(
    alphabet,
    updatedAlphabet,
    'entity-added',
    'Nordic Cloud AB'
  );
  assert.equal(alert, null);
});

test('applyRelationshipModification updates edge and entity stake and triggers alert when threshold breached', () => {
  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus');
  assert.ok(airbus);

  // Add a 10% Cayman subsidiary first (keeps score below 70), then boost its relationship stake to 100%
  const seedSub: CorporateEntity = {
    id: 'test-mod-sub',
    name: 'Aero Offshore Holdings',
    type: 'subsidiary',
    roleOrSector: 'Financing SPV',
    jurisdiction: 'Cayman Islands',
    summary: 'Minority offshore SPV.',
    ownershipPct: 10,
    isCustom: true,
  };
  const seedEdge: CorporateEdge = {
    id: 'edge-test-mod',
    source: airbus.rootEntityId,
    target: seedSub.id,
    kind: 'owns',
    label: '10% Subsidiary',
    ownershipPct: 10,
  };
  const baseCorp: Corporation = {
    ...airbus,
    entities: [...airbus.entities, seedSub],
    edges: [...airbus.edges, seedEdge],
  };

  const beforeScore = calculateAggregatedJurisdictionRisk(baseCorp).aggregatedScore;
  assert.ok(beforeScore < AGGREGATED_RISK_HIGH_THRESHOLD, `Expected ${beforeScore} < 70`);

  const modResult = applyRelationshipModification(baseCorp, {
    edgeId: seedEdge.id,
    kind: 'owns',
    ownershipPct: 100,
  });
  assert.ok(modResult);

  const updatedEntity = modResult.updatedCorporation.entities.find((e) => e.id === seedSub.id);
  const updatedEdge = modResult.updatedCorporation.edges.find((e) => e.id === seedEdge.id);
  assert.equal(updatedEntity?.ownershipPct, 100);
  assert.equal(updatedEdge?.ownershipPct, 100);

  const alert = evaluateRiskThresholdAlert(
    baseCorp,
    modResult.updatedCorporation,
    'relationship-modified',
    modResult.summaryLabel
  );
  assert.ok(alert, 'Modifying relationship stake to 100% should breach high-risk threshold');
  assert.equal(alert.triggerAction, 'relationship-modified');
  assert.ok(alert.newScore >= AGGREGATED_RISK_HIGH_THRESHOLD);
});

test('buildBoardInterlockMatrix computes bounded scores for all corporations and highlights direct interlocks', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const matrix = buildBoardInterlockMatrix(corp, INITIAL_CORPORATIONS, 'active');
    assert.ok(matrix.rows.length > 0, `Expected board rows for ${corp.name}`);
    assert.ok(matrix.columns.length >= 4, `Expected interlock columns for ${corp.name}`);

    for (const row of matrix.rows) {
      for (const col of matrix.columns) {
        const cell = matrix.cells[`${row.rowId}|${col.key}`];
        assert.ok(cell, `Missing matrix cell for ${row.entityName} x ${col.label}`);
        assert.ok(
          cell.strength >= 0 && cell.strength <= 100,
          `Out-of-bounds cell strength ${cell.strength}`
        );
        assert.ok(cell.rationale.length > 10);
      }
    }
  }

  // Verify Stellantis Henri de Castries has a direct match in european-bluechip-governance
  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis');
  assert.ok(stellantis);
  const stlaMatrix = buildBoardInterlockMatrix(stellantis, INITIAL_CORPORATIONS, 'active');
  const castriesRow = stlaMatrix.rows.find((r) => r.entityId === 'stla-castries');
  assert.ok(castriesRow, 'Expected Henri de Castries row in Stellantis matrix');
  const directCell =
    stlaMatrix.cells[`${castriesRow.rowId}|european-bluechip-governance`];
  assert.ok(directCell?.directMatch, 'Expected directMatch for Castries in EU Blue-Chip');
  assert.ok(
    directCell.strength >= 80,
    `Expected direct interlock strength >= 80, got ${directCell.strength}`
  );

  // Verify global scope returns cross-corporation rows
  const globalMatrix = buildBoardInterlockMatrix(stellantis, INITIAL_CORPORATIONS, 'global');
  assert.ok(globalMatrix.rows.length > stlaMatrix.rows.length);
  const uniqueCorps = new Set(globalMatrix.rows.map((r) => r.corporationId));
  assert.ok(uniqueCorps.size >= 3, 'Global matrix should span multiple corporations');
});
