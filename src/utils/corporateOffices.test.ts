import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_CORPORATE_FACILITIES } from '../data/corporateOffices';
import {
  buildFacilitiesCsv,
  computeFacilityMetrics,
  filterCorporateFacilities,
  formatCoordinates,
  parseCustomFacilitiesJson,
  projectFacilitiesWithOverlapSpread,
  projectLatLonToSvg,
  sortCorporateFacilities,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_WIDTH,
} from './corporateOffices';

describe('Corporate Offices, IT Hubs & Plants Engine', () => {
  it('contains rich BMW Munich HQ/IT Hubs/Plants and Amazon offices/AWS hubs', () => {
    const bmwSites = filterCorporateFacilities(INITIAL_CORPORATE_FACILITIES, {
      query: '',
      company: 'BMW Group',
      category: 'all',
      region: 'all',
    });
    assert.ok(bmwSites.length >= 6, 'Expected at least 6 BMW Group offices, IT hubs, and plants');
    assert.ok(bmwSites.some((f) => /Munich/i.test(f.city) && f.category === 'hq'));
    assert.ok(bmwSites.some((f) => f.category === 'it-hub'));
    assert.ok(bmwSites.some((f) => f.category === 'plant'));

    // Verify co-located Munich BMW pins spread cleanly apart so each is individually clickable
    const spread = projectFacilitiesWithOverlapSpread(bmwSites);
    const munichPins = spread.filter((s) => /Munich/i.test(s.facility.city));
    assert.equal(munichPins.length, 3);
    for (let i = 0; i < munichPins.length; i++) {
      for (let j = i + 1; j < munichPins.length; j++) {
        const dist = Math.hypot(
          munichPins[i].point.x - munichPins[j].point.x,
          munichPins[i].point.y - munichPins[j].point.y
        );
        assert.ok(dist >= 12, `Expected separated Munich pins, got distance ${dist}`);
      }
    }

    const amazonSites = filterCorporateFacilities(INITIAL_CORPORATE_FACILITIES, {
      query: '',
      company: 'Amazon',
      category: 'all',
      region: 'all',
    });
    assert.ok(amazonSites.length >= 6, 'Expected at least 6 Amazon offices, AWS hubs, and centers');
    assert.ok(amazonSites.some((f) => /Seattle/i.test(f.city) && f.category === 'hq'));
    assert.ok(amazonSites.some((f) => f.category === 'it-hub'));
  });

  it('filters accurately by search query, category (grouping HQ+Offices), and region', () => {
    const munichHits = filterCorporateFacilities(INITIAL_CORPORATE_FACILITIES, {
      query: 'Munich',
      company: 'all',
      category: 'all',
      region: 'all',
    });
    assert.ok(munichHits.length >= 4, 'Expected BMW + Siemens Munich sites');

    const officeOnly = filterCorporateFacilities(INITIAL_CORPORATE_FACILITIES, {
      query: '',
      company: 'all',
      category: 'office',
      region: 'all',
    });
    assert.ok(officeOnly.length > 0);
    assert.ok(officeOnly.every((f) => f.category === 'hq' || f.category === 'office'));

    const africaItHubs = filterCorporateFacilities(INITIAL_CORPORATE_FACILITIES, {
      query: '',
      company: 'all',
      category: 'it-hub',
      region: 'Africa & Middle East',
    });
    assert.ok(africaItHubs.length >= 3, 'Expected BMW Pretoria, AWS Cape Town, MTN IT hubs');
  });

  it('projects geographic coordinates smoothly within SVG world map bounds and formats lat/lon', () => {
    for (const fac of INITIAL_CORPORATE_FACILITIES) {
      const pt = projectLatLonToSvg(fac.latitude, fac.longitude);
      assert.ok(pt.x >= 0 && pt.x <= WORLD_MAP_WIDTH, `Out-of-bounds x for ${fac.id}: ${pt.x}`);
      assert.ok(pt.y >= 0 && pt.y <= WORLD_MAP_HEIGHT, `Out-of-bounds y for ${fac.id}: ${pt.y}`);
    }

    assert.equal(formatCoordinates(48.1769, 11.5597), '48.1769° N, 11.5597° E');
    assert.equal(formatCoordinates(-33.9321, 18.4682), '33.9321° S, 18.4682° E');
    assert.equal(formatCoordinates(47.6156, -122.3396), '47.6156° N, 122.3396° W');
  });

  it('computes accurate metrics, sorts deterministically, sanitizes CSV exports, and parses localStorage safely', () => {
    const metrics = computeFacilityMetrics(INITIAL_CORPORATE_FACILITIES);
    assert.equal(metrics.totalCount, INITIAL_CORPORATE_FACILITIES.length);
    assert.equal(
      metrics.hqAndOfficeCount + metrics.itHubCount + metrics.plantCount + metrics.logisticsCount,
      metrics.totalCount
    );
    assert.ok(metrics.totalHeadcount > 200000);
    assert.ok(metrics.countriesCount >= 10);

    const byHeadcountDesc = sortCorporateFacilities(
      INITIAL_CORPORATE_FACILITIES,
      'headcount',
      false
    );
    assert.ok(byHeadcountDesc[0].headcountEstimate >= byHeadcountDesc[1].headcountEstimate);

    const csv = buildFacilitiesCsv([
      {
        ...INITIAL_CORPORATE_FACILITIES[0],
        facilityName: '=SUM(A1:A2) Munich HQ',
      },
    ]);
    assert.ok(csv.includes("'=SUM(A1:A2) Munich HQ"));

    assert.deepEqual(parseCustomFacilitiesJson('invalid-json'), []);
    assert.equal(
      parseCustomFacilitiesJson(JSON.stringify([INITIAL_CORPORATE_FACILITIES[0]])).length,
      1
    );
  });
});
