import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  normalizeNewsCategory,
  parseGroundedNewsResponse,
} from './newsTicker.ts';
import {
  CANONICAL_SECTORS,
  countPinnedMatches,
  isCorporationPinnedOrInPinnedSector,
  parsePinnedWatchlistJson,
  resolveCanonicalSector,
  sortCorporationsWithPins,
  togglePinnedCorporation,
  togglePinnedSector,
  type PinnedWatchlistState,
} from './pinnedWatchlist.ts';
import {
  extractVoiceQueryAndIntent,
  resolveVoiceSearchCommand,
} from './voiceCommandMatcher.ts';

test('voiceCommandMatcher strips spoken command prefixes and detects intent hints', () => {
  const switchCmd = extractVoiceQueryAndIntent('Please switch to SoftBank Group.');
  assert.equal(switchCmd.intentHint, 'corporation');
  assert.equal(switchCmd.cleanedQuery.toLowerCase(), 'softbank');

  const entityCmd = extractVoiceQueryAndIntent('Find entity Waymo!');
  assert.equal(entityCmd.intentHint, 'entity');
  assert.equal(entityCmd.cleanedQuery, 'Waymo');
});

test('resolveVoiceSearchCommand resolves corporation switching by name and ticker', () => {
  const softbankRes = resolveVoiceSearchCommand(
    'Switch to SoftBank',
    INITIAL_CORPORATIONS,
    'alphabet'
  );
  assert.ok(softbankRes.primaryAction);
  assert.equal(softbankRes.primaryAction.kind, 'switch-corporation');
  assert.equal(softbankRes.primaryAction.corporation.id, 'softbank');
  assert.ok(softbankRes.primaryAction.confidence >= 80);

  const tickerRes = resolveVoiceSearchCommand(
    'BRK.A',
    INITIAL_CORPORATIONS,
    'alphabet'
  );
  assert.ok(tickerRes.primaryAction);
  assert.equal(tickerRes.primaryAction.kind, 'switch-corporation');
  assert.equal(tickerRes.primaryAction.corporation.id, 'berkshire');
});

test('resolveVoiceSearchCommand resolves specific subsidiaries and executives across corporations', () => {
  const waymoRes = resolveVoiceSearchCommand(
    'Find Waymo',
    INITIAL_CORPORATIONS,
    'softbank'
  );
  assert.ok(waymoRes.primaryAction);
  assert.equal(waymoRes.primaryAction.kind, 'jump-to-entity');
  assert.equal(waymoRes.primaryAction.corporation.id, 'alphabet');
  assert.ok(waymoRes.primaryAction.entity.name.includes('Waymo'));

  const execRes = resolveVoiceSearchCommand(
    'Who is Sundar Pichai',
    INITIAL_CORPORATIONS,
    'toyota'
  );
  assert.ok(execRes.primaryAction);
  assert.equal(execRes.primaryAction.kind, 'jump-to-entity');
  assert.equal(execRes.primaryAction.corporation.id, 'alphabet');
  assert.equal(execRes.primaryAction.entity.name, 'Sundar Pichai');

  const emptyRes = resolveVoiceSearchCommand('   ', INITIAL_CORPORATIONS, 'alphabet');
  assert.equal(emptyRes.primaryAction, null);
  assert.equal(emptyRes.candidates.length, 0);
});

test('pinnedWatchlist maps all 22 corporations cleanly and sorts pinned items to the top', () => {
  const validSectorKeys = new Set(CANONICAL_SECTORS.map((s) => s.key));
  for (const corp of INITIAL_CORPORATIONS) {
    const sector = resolveCanonicalSector(corp.sector);
    assert.ok(validSectorKeys.has(sector.key), `Unmapped sector for ${corp.id}`);
  }

  let state: PinnedWatchlistState = {
    pinnedCorporationIds: [],
    pinnedSectorKeys: [],
  };

  state = togglePinnedCorporation(state, 'softbank');
  state = togglePinnedSector(state, 'auto-mobility');

  assert.deepEqual(state.pinnedCorporationIds, ['softbank']);
  assert.deepEqual(state.pinnedSectorKeys, ['auto-mobility']);

  const sorted = sortCorporationsWithPins(INITIAL_CORPORATIONS, state);
  assert.equal(sorted[0]?.id, 'softbank', 'Directly pinned corporation must sort first');

  const secondMeta = isCorporationPinnedOrInPinnedSector(sorted[1]!, state);
  assert.equal(secondMeta.isSectorPinned, true, 'Sector-pinned corporations must sort second');

  const totalMatches = countPinnedMatches(INITIAL_CORPORATIONS, state);
  assert.ok(totalMatches >= 3, 'Expected SoftBank + Auto & Mobility companies to match');

  // Toggle off
  const unpinned = togglePinnedCorporation(state, 'softbank');
  assert.equal(unpinned.pinnedCorporationIds.includes('softbank'), false);
});

test('parsePinnedWatchlistJson sanitizes unknown IDs and round-trips valid state', () => {
  const validCorpIds = new Set(INITIAL_CORPORATIONS.map((c) => c.id));
  const raw = JSON.stringify({
    pinnedCorporationIds: ['toyota', 'non-existent-corp', 'toyota'],
    pinnedSectorKeys: ['tech-ai', 'bogus-sector'],
  });

  const parsed = parsePinnedWatchlistJson(raw, validCorpIds);
  assert.deepEqual(parsed.pinnedCorporationIds, ['toyota']);
  assert.deepEqual(parsed.pinnedSectorKeys, ['tech-ai']);

  const fallback = parsePinnedWatchlistJson('{broken json', validCorpIds);
  assert.deepEqual(fallback, { pinnedCorporationIds: [], pinnedSectorKeys: [] });
});

test('newsTicker classifies regulatory filings and M&A announcements and links grounded sources', () => {
  assert.equal(normalizeNewsCategory('filing'), 'filing');
  assert.equal(normalizeNewsCategory('SEC Form 8-K'), 'filing');
  assert.equal(normalizeNewsCategory('JSE SENS Notice'), 'filing');
  assert.equal(normalizeNewsCategory('ma'), 'ma');
  assert.equal(normalizeNewsCategory('M&A Acquisition'), 'ma');

  const sampleJson = JSON.stringify([
    {
      headline: 'SoftBank Files EDINET Quarterly Disclosure on Arm Stake Valuation',
      summary: 'Statutory filing details updated asset backing and Vision Fund holdings.',
      category: 'filing',
      publishedLabel: '2d ago',
      sourceName: 'EDINET',
    },
    {
      headline: 'SoftBank Announces Strategic AI Semiconductor Joint Venture Acquisition',
      summary: 'Definitive merger agreement expands data-center accelerator footprint.',
      category: 'M&A',
      publishedLabel: '4d ago',
      sourceName: 'Reuters',
    },
  ]);

  const parsed = parseGroundedNewsResponse(
    sampleJson,
    [
      { web: { uri: 'https://disclosure2.edinet-fsa.go.jp/example', title: 'EDINET Filing Portal' } },
      { web: { uri: 'https://www.reuters.com/markets/deals/softbank-ai', title: 'Reuters Deals' } },
    ],
    ['SoftBank recent EDINET filings M&A news'],
    'SoftBank Group Corp.',
    '9984.T'
  );

  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0]?.category, 'filing');
  assert.equal(parsed.items[1]?.category, 'ma');
  assert.equal(parsed.sources.length, 2);
  assert.deepEqual(parsed.searchQueries, ['SoftBank recent EDINET filings M&A news']);
});
