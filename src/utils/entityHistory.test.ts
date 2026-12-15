import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import {
  filterCompanyTimelineEvents,
  filterPersonTimelineEvents,
  getCuratedPeopleRoster,
  parseCustomCompanyEventsStore,
  resolveCompanyConnectionHistory,
  resolvePersonCareerProfile,
} from './entityHistory';

describe('Person Connected Companies & Career Timeline + Company M&A/Sell-Off History', () => {
  it('provides Elon Musk full connected companies (PayPal, Tesla, SpaceX, OpenAI, xAI, X Corp) and chronological timeline', () => {
    const roster = getCuratedPeopleRoster();
    const musk = roster.find((p) => /Elon Musk/i.test(p.fullName));
    assert.ok(musk, 'Expected Elon Musk in curated people roster');

    const companyNames = musk.connectedCompanies.map((c) => c.companyName);
    assert.ok(companyNames.some((n) => /PayPal/i.test(n)), 'Missing PayPal');
    assert.ok(companyNames.some((n) => /Tesla/i.test(n)), 'Missing Tesla');
    assert.ok(companyNames.some((n) => /SpaceX/i.test(n)), 'Missing SpaceX');
    assert.ok(companyNames.some((n) => /OpenAI/i.test(n)), 'Missing OpenAI');
    assert.ok(companyNames.some((n) => /xAI/i.test(n)), 'Missing xAI');
    assert.ok(companyNames.some((n) => /Zip2/i.test(n)), 'Missing Zip2');

    // Verify sell-off / exit filtering works on Elon Musk's timeline
    const sellOffs = filterPersonTimelineEvents(musk.timelineEvents, 'sell-off');
    assert.ok(sellOffs.length >= 2, 'Expected Zip2 & PayPal sell-offs + OpenAI departure');
    const founded = filterPersonTimelineEvents(musk.timelineEvents, 'founded');
    assert.ok(founded.length >= 4, 'Expected Zip2, SpaceX, OpenAI, Neuralink, xAI founded events');
  });

  it('resolves connected companies and career timeline for every executive and board director across all 22 corporations', () => {
    for (const corp of INITIAL_CORPORATIONS) {
      const people = corp.entities.filter(
        (e) => e.type === 'executive' || e.type === 'board'
      );
      assert.ok(people.length > 0, `Expected leaders in ${corp.id}`);
      for (const person of people) {
        const resolved = resolvePersonCareerProfile(person, corp, INITIAL_CORPORATIONS);
        assert.ok(
          resolved.connectedCompanies.length >= 1,
          `Expected connected companies for ${person.name} (${corp.id})`
        );
        assert.ok(
          resolved.timelineEvents.length >= 1,
          `Expected career timeline events for ${person.name} (${corp.id})`
        );
      }
    }
  });

  it('resolves connected companies plus acquisitions, mergers, and sell-offs for tracked corporations', () => {
    const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
    const alphRoot = alphabet.entities.find((e) => e.id === alphabet.rootEntityId)!;
    const alphHistory = resolveCompanyConnectionHistory(alphRoot, alphabet);

    assert.ok(alphHistory.connectedCompanies.length >= 5);
    assert.ok(alphHistory.stats.acquisitionsCount >= 2, 'Expected YouTube/DeepMind/Mandiant acquisitions');
    assert.ok(alphHistory.stats.sellOffsCount >= 1, 'Expected Motorola Mobility sell-off');

    const sellOffEvents = filterCompanyTimelineEvents(alphHistory.timelineEvents, 'sell-off');
    assert.ok(
      sellOffEvents.some((e) => /Motorola/i.test(e.title)),
      'Expected Motorola divestiture in sell-off filter'
    );

    const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
    const stlaRoot = stellantis.entities.find((e) => e.id === stellantis.rootEntityId)!;
    const stlaHistory = resolveCompanyConnectionHistory(stlaRoot, stellantis);
    assert.ok(stlaHistory.stats.mergersCount >= 1, 'Expected PSA-FCA merger in Stellantis history');
  });

  it('safely parses custom company timeline event storage', () => {
    assert.deepEqual(parseCustomCompanyEventsStore('not-json'), {});
    const valid = parseCustomCompanyEventsStore(
      JSON.stringify({
        alphabet: [
          {
            id: 'custom-1',
            date: '2026-05',
            displayDate: 'May 2026',
            year: 2026,
            category: 'divestiture',
            title: 'Carve-Out Test',
            summary: 'Test summary',
            strategicImpact: 'Test impact',
          },
        ],
      })
    );
    assert.equal(valid.alphabet.length, 1);
  });
});
