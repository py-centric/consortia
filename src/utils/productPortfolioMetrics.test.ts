import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { CORPORATION_PRODUCTS } from '../data/products.ts';
import {
  buildEntityOfferingsTree,
  buildProductTreemapData,
  classifyOfferingMacroCategory,
  parseRevenueToUsdCents,
} from './productPortfolioMetrics.ts';

test('parseRevenueToUsdCents parses multi-currency corporate revenue strings cleanly into bigint cents', () => {
  assert.equal(parseRevenueToUsdCents('$206.4B'), 20_640_000_000_000n);
  assert.equal(parseRevenueToUsdCents('$790M'), 79_000_000_000n);
  assert.ok((parseRevenueToUsdCents('€63.5B') ?? 0n) > 6_500_000_000_000n);
  assert.ok((parseRevenueToUsdCents('¥41.2T') ?? 0n) > 25_000_000_000_000n);
  assert.equal(parseRevenueToUsdCents('Pre-Launch R&D'), null);
});

test('classifyOfferingMacroCategory separates Software, Hardware, and Services accurately', () => {
  const catalogAlph = CORPORATION_PRODUCTS.alphabet;
  const allAlphOfferings = catalogAlph.divisions.flatMap((d) => d.offerings);

  const android = allAlphOfferings.find((o) => o.id === 'prod-android');
  const pixel = allAlphOfferings.find((o) => o.id === 'prod-pixel');
  const ads = allAlphOfferings.find((o) => o.id === 'prod-gads');
  assert.ok(android && pixel && ads);

  assert.equal(classifyOfferingMacroCategory(android), 'Software');
  assert.equal(classifyOfferingMacroCategory(pixel), 'Hardware');
  assert.equal(classifyOfferingMacroCategory(ads), 'Services');

  const catalogOpenAi = CORPORATION_PRODUCTS.openai;
  const allOaiOfferings = catalogOpenAi.divisions.flatMap((d) => d.offerings);
  const chatgpt = allOaiOfferings.find((o) => o.id === 'prod-chatgpt');
  const ioHardware = allOaiOfferings.find((o) => o.id === 'prod-io-hardware');
  assert.ok(chatgpt && ioHardware);

  assert.equal(classifyOfferingMacroCategory(chatgpt), 'Software');
  assert.equal(classifyOfferingMacroCategory(ioHardware), 'Hardware');
});

test('buildProductTreemapData produces valid revenue and market-share tiles for all 22 corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const catalog = CORPORATION_PRODUCTS[corp.id];
    assert.ok(catalog, `Missing catalog for ${corp.id}`);

    const revTree = buildProductTreemapData(corp, catalog, 'revenue');
    const shareTree = buildProductTreemapData(corp, catalog, 'market-share');

    assert.ok(revTree.items.length >= 2, `Expected >= 2 treemap items for ${corp.id}`);
    assert.equal(revTree.items.length, shareTree.items.length);

    // Every item has positive numeric weight and is sorted descending
    for (let i = 0; i < revTree.items.length; i++) {
      assert.ok(revTree.items[i].value > 0);
      assert.ok(shareTree.items[i].value > 0);
      if (i > 0) {
        assert.ok(revTree.items[i - 1].value >= revTree.items[i].value);
        assert.ok(shareTree.items[i - 1].value >= shareTree.items[i].value);
      }
    }

    const revShareSum = revTree.items.reduce((s, item) => s + item.revenueSharePct, 0);
    const mktShareSum = shareTree.items.reduce((s, item) => s + item.marketShareContributionPct, 0);
    assert.ok(Math.abs(revShareSum - 100) < 1.5, `Revenue share sum out of range for ${corp.id}: ${revShareSum}`);
    assert.ok(Math.abs(mktShareSum - 100) < 1.5, `Market share sum out of range for ${corp.id}: ${mktShareSum}`);
  }
});

test('buildEntityOfferingsTree returns multi-level Software/Hardware/Services hierarchy for entities', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet');
  assert.ok(alphabet);
  const google = alphabet.entities.find((e) => e.id === 'alph-google');
  const youtube = alphabet.entities.find((e) => e.id === 'alph-youtube');
  const neal = alphabet.entities.find((e) => e.id === 'alph-mohan');
  assert.ok(google && youtube && neal);

  const googleTree = buildEntityOfferingsTree(alphabet, google, CORPORATION_PRODUCTS.alphabet);
  const googleCats = new Set(googleTree.categories.map((c) => c.category));
  assert.equal(googleCats.has('Software'), true);
  assert.equal(googleCats.has('Hardware'), true);
  assert.equal(googleCats.has('Services'), true);

  const youtubeTree = buildEntityOfferingsTree(alphabet, youtube, CORPORATION_PRODUCTS.alphabet);
  assert.equal(youtubeTree.scopeLabel, 'Direct Subsidiary Offerings');
  assert.equal(youtubeTree.totalOfferings, 3);

  const nealTree = buildEntityOfferingsTree(alphabet, neal, CORPORATION_PRODUCTS.alphabet);
  assert.ok(nealTree.scopeLabel.includes('YouTube'));
  assert.equal(nealTree.totalOfferings, 3);
});
