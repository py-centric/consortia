import test from 'node:test';
import assert from 'node:assert/strict';
import worldAtlasRaw from 'world-atlas/countries-110m.json';
import { INITIAL_CORPORATIONS } from '../data/corporations';
import { buildJurisdictionHeatmap, resolveEntityCountry } from './geospatialHeatmap';

const ATLAS_COUNTRY_IDS = new Set(
  (worldAtlasRaw as { objects: { countries: { geometries: Array<{ id?: string | number }> } } })
    .objects.countries.geometries.map((g) => String(g.id ?? '').padStart(3, '0'))
);

test('resolveEntityCountry maps every corporation entity to a valid world-atlas ISO numeric ID', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    for (const entity of corp.entities) {
      const resolved = resolveEntityCountry(entity.jurisdiction);
      assert.ok(
        ATLAS_COUNTRY_IDS.has(resolved.isoNumeric),
        `Entity "${entity.name}" (${entity.jurisdiction}) resolved to invalid ISO "${resolved.isoNumeric}"`
      );
      assert.equal(resolved.coordinates.length, 2);
    }
  }
});

test('buildJurisdictionHeatmap preserves exact entity counts per corporation and globally', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const map = buildJurisdictionHeatmap([corp]);
    assert.equal(map.totalEntities, corp.entities.length);
    const sumCountries = map.countries.reduce((acc, c) => acc + c.entityCount, 0);
    assert.equal(sumCountries, corp.entities.length);

    // Countries must be sorted descending by entityCount
    for (let i = 1; i < map.countries.length; i++) {
      assert.ok(map.countries[i - 1].entityCount >= map.countries[i].entityCount);
    }
  }

  const globalMap = buildJurisdictionHeatmap(INITIAL_CORPORATIONS);
  const expectedTotal = INITIAL_CORPORATIONS.reduce((acc, c) => acc + c.entities.length, 0);
  assert.equal(globalMap.totalEntities, expectedTotal);
  assert.ok(globalMap.countries.length >= 10, 'Global heatmap should span at least 10 countries');
});

test('buildJurisdictionHeatmap maps Stellantis across 5 countries and assigns risk tiers accurately', () => {
  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const stlaMap = buildJurisdictionHeatmap([stellantis]);

  const alpha2Codes = new Set(stlaMap.countries.map((c) => c.isoAlpha2));
  assert.ok(alpha2Codes.has('NL'));
  assert.ok(alpha2Codes.has('US'));
  assert.ok(alpha2Codes.has('FR'));
  assert.ok(alpha2Codes.has('IT'));
  assert.ok(alpha2Codes.has('CN'));

  const china = stlaMap.countries.find((c) => c.isoAlpha2 === 'CN')!;
  assert.equal(china.dominantRisk, 'risk-elevated');

  // Samsung South Korea must classify as Elevated Risk
  const samsung = INITIAL_CORPORATIONS.find((c) => c.id === 'samsung')!;
  const samMap = buildJurisdictionHeatmap([samsung]);
  const korea = samMap.countries.find((c) => c.isoAlpha2 === 'KR')!;
  assert.equal(korea.dominantRisk, 'risk-elevated');
  assert.equal(korea.intensity, 1);
});
