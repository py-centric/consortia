import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import type { Corporation } from '../types/corporate.ts';
import { buildGovernanceCalendar } from './governanceCalendar.ts';
import { computeTaxNexus, resolveTaxJurisdiction } from './taxNexus.ts';

test('resolveTaxJurisdiction classifies zero-tax havens, treaty conduits, moderate CIT, and high-tax jurisdictions', () => {
  const cayman = resolveTaxJurisdiction('George Town, Cayman Islands');
  assert.equal(cayman.tier, 'haven-conduit');
  assert.equal(cayman.subBand, 'offshore-haven');
  assert.equal(cayman.statutoryRatePct, 0);

  const nl = resolveTaxJurisdiction('Amsterdam, Netherlands');
  assert.equal(nl.tier, 'haven-conduit');
  assert.equal(nl.subBand, 'conduit-hub');

  const delaware = resolveTaxJurisdiction('Delaware, United States');
  assert.equal(delaware.tier, 'haven-conduit');
  assert.equal(delaware.subBand, 'conduit-hub');

  const uk = resolveTaxJurisdiction('London, United Kingdom');
  assert.equal(uk.tier, 'moderate-tax');
  assert.equal(uk.statutoryRatePct, 25);

  const za = resolveTaxJurisdiction('Sandton, South Africa');
  assert.equal(za.tier, 'high-tax');
  assert.equal(za.statutoryRatePct, 27);

  const de = resolveTaxJurisdiction('Munich, Germany');
  assert.equal(de.tier, 'high-tax');
  assert.equal(de.subBand, 'peak-cit');
});

test('computeTaxNexus aggregates subsidiary tax distribution accurately across all 18 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const nexus = computeTaxNexus([corp], false);
    const expectedCorporateUnits = corp.entities.filter(
      (e) => e.type === 'parent' || e.type === 'subsidiary'
    ).length;

    assert.equal(nexus.totalEntities, expectedCorporateUnits);
    assert.equal(
      nexus.havenConduitCount + nexus.moderateTaxCount + nexus.highTaxCount,
      nexus.totalEntities
    );
    assert.ok(nexus.jurisdictionCount >= 1);
    assert.ok(
      nexus.weightedAvgStatutoryRatePct >= 0 && nexus.weightedAvgStatutoryRatePct <= 40
    );
  }

  // Flag offshore zero-tax subsidiary additions under OECD Pillar Two (<15% CIT)
  const sampleCorp = INITIAL_CORPORATIONS[0];
  const withHavenSub: Corporation = {
    ...sampleCorp,
    entities: [
      ...sampleCorp.entities,
      {
        id: 'test-cayman-spv',
        name: 'Test Holdings Cayman Ltd.',
        type: 'subsidiary',
        roleOrSector: 'Offshore IP Holding',
        jurisdiction: 'Cayman Islands',
        summary: 'Synthetic offshore SPV for Pillar Two validation.',
      },
    ],
  };

  const updatedNexus = computeTaxNexus([withHavenSub], false);
  assert.ok(updatedNexus.pillarTwoFlaggedCount >= 1);
  assert.ok(updatedNexus.byKey.has('cayman'));
});

test('buildGovernanceCalendar produces chronological 12-month board, vote, and AGM schedule for all 18 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const cal = buildGovernanceCalendar(corp);
    assert.equal(cal.corporationId, corp.id);
    assert.equal(cal.events.length, 6);
    assert.ok(cal.countsByCategory['board-meeting'] >= 2);
    assert.ok(cal.countsByCategory['shareholder-vote'] >= 1);
    assert.ok(cal.countsByCategory.agm >= 1);
    assert.ok(cal.nextEvent !== null);

    for (let i = 1; i < cal.events.length; i += 1) {
      assert.ok(
        cal.events[i].date >= cal.events[i - 1].date,
        `${corp.id} calendar events must be sorted chronologically`
      );
      assert.ok(cal.events[i].date >= '2026-12-01');
      assert.ok(cal.events[i].agendaItems.length >= 2);
    }
  }
});
