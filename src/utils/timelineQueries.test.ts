import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { CORPORATION_TIMELINES } from '../data/timelines.ts';
import {
  computeTimelineSummary,
  filterAndSortTimelineEvents,
} from './timelineQueries.ts';

test('all tracked corporations have chronological timeline events with valid entity references', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const events = CORPORATION_TIMELINES[corp.id];
    assert.ok(Array.isArray(events) && events.length >= 5, `${corp.name} should have at least 5 timeline events`);

    for (const ev of events) {
      assert.match(ev.date, /^\d{4}-\d{2}(-\d{2})?$/, `${ev.id} must use ISO YYYY-MM date`);
      assert.equal(Number(ev.date.slice(0, 4)), ev.year, `${ev.id} year must match date prefix`);
      if (ev.relatedEntityId) {
        assert.ok(
          corp.entities.some((e) => e.id === ev.relatedEntityId),
          `${corp.name} timeline event ${ev.id} references unknown entity ${ev.relatedEntityId}`
        );
      }
    }
  }
});

test('filterAndSortTimelineEvents sorts deterministically in desc and asc chronological order', () => {
  const alphabetEvents = CORPORATION_TIMELINES.alphabet;

  const desc = filterAndSortTimelineEvents(alphabetEvents, {
    category: 'all',
    sortOrder: 'desc',
    searchQuery: '',
  });
  assert.equal(desc.length, alphabetEvents.length);
  for (let i = 1; i < desc.length; i++) {
    assert.ok(desc[i - 1].date >= desc[i].date, 'Descending sort must order newest dates first');
  }

  const asc = filterAndSortTimelineEvents(alphabetEvents, {
    category: 'all',
    sortOrder: 'asc',
    searchQuery: '',
  });
  for (let i = 1; i < asc.length; i++) {
    assert.ok(asc[i - 1].date <= asc[i].date, 'Ascending sort must order oldest dates first');
  }
  assert.equal(asc[0].id, desc[desc.length - 1].id);
});

test('filterAndSortTimelineEvents filters accurately by category and search query', () => {
  const stlaEvents = CORPORATION_TIMELINES.stellantis;

  const divestitures = filterAndSortTimelineEvents(stlaEvents, {
    category: 'divestiture',
    sortOrder: 'desc',
    searchQuery: '',
  });
  assert.ok(divestitures.length >= 2);
  assert.ok(divestitures.every((e) => e.category === 'divestiture'));

  const searchHits = filterAndSortTimelineEvents(stlaEvents, {
    category: 'all',
    sortOrder: 'desc',
    searchQuery: 'Leapmotor',
  });
  assert.equal(searchHits.length, 1);
  assert.equal(searchHits[0].relatedEntityId, 'stla-leapmotor');

  const noHits = filterAndSortTimelineEvents(stlaEvents, {
    category: 'acquisition',
    sortOrder: 'desc',
    searchQuery: 'nonexistent-deal-xyz',
  });
  assert.equal(noHits.length, 0);
});

test('computeTimelineSummary accurately tallies categories and year spans', () => {
  const alphabetSummary = computeTimelineSummary(CORPORATION_TIMELINES.alphabet);
  assert.equal(alphabetSummary.total, CORPORATION_TIMELINES.alphabet.length);
  assert.equal(
    alphabetSummary.acquisitions +
      alphabetSummary.divestitures +
      alphabetSummary.milestones +
      alphabetSummary.jointVentures,
    alphabetSummary.total
  );
  assert.equal(alphabetSummary.spanLabel, '2004 - 2024');

  const emptySummary = computeTimelineSummary([]);
  assert.equal(emptySummary.total, 0);
  assert.equal(emptySummary.spanLabel, ' - ');
});
