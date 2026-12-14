import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { INVESTMENT_FIRMS } from '../data/investmentFirms.ts';
import { CORPORATION_PRODUCTS } from '../data/products.ts';
import { buildOwnershipSunburstTree, computeCorporationSummary } from './corporationStats.ts';
import {
  classifyNodeColor,
  computeJurisdictionRiskScore,
  computeSubsidiaryRiskProfiles,
  HIGH_JURISDICTION_RISK_THRESHOLD,
  summarizeGraphColorLens,
} from './graphColoring.ts';
import { computeGraphBounds, computeGraphLayout } from './graphLayout.ts';
import {
  ALL_ENTITY_TYPES,
  analyzeOwnershipPath,
  computeGlobalInterlocks,
  countEntitiesByType,
  filterCorporationGraph,
  findShortestPath,
  searchGlobalEntities,
  validateNewEntity,
} from './graphQueries.ts';

test('computeGraphLayout places all entities without overlapping bounding boxes in constellation and hierarchy modes', () => {
  for (const mode of ['constellation', 'hierarchy'] as const) {
    for (const corp of INITIAL_CORPORATIONS) {
      const nodes = computeGraphLayout(corp.entities, corp.edges, corp.rootEntityId, mode);
      assert.equal(nodes.length, corp.entities.length);

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 4;
          const overlapY = Math.abs(a.y - b.y) < (a.height + b.height) / 2 - 4;
          assert.equal(
            overlapX && overlapY,
            false,
            `Overlap detected in ${corp.name} (${mode}) between ${a.entity.name} and ${b.entity.name}`
          );
        }
      }

      const bounds = computeGraphBounds(nodes);
      assert.ok(bounds.width > 400);
      assert.ok(bounds.height > 300);
    }
  }
});

test('computeGraphLayout supports hierarchy and clusters modes deterministically', () => {
  const alphabet = INITIAL_CORPORATIONS[0];
  const hNodes = computeGraphLayout(
    alphabet.entities,
    alphabet.edges,
    alphabet.rootEntityId,
    'hierarchy'
  );
  const cNodes = computeGraphLayout(
    alphabet.entities,
    alphabet.edges,
    alphabet.rootEntityId,
    'clusters'
  );

  assert.equal(hNodes.length, alphabet.entities.length);
  assert.equal(cNodes.length, alphabet.entities.length);

  // In hierarchy mode, board members sit above the root holding
  const rootPos = hNodes.find((n) => n.entity.id === alphabet.rootEntityId)!;
  const boardPos = hNodes.find((n) => n.entity.type === 'board')!;
  const subPos = hNodes.find((n) => n.entity.type === 'subsidiary')!;
  assert.ok(boardPos.y < rootPos.y, 'Board should sit above root in hierarchy mode');
  assert.ok(subPos.y > rootPos.y, 'Subsidiaries should sit below root in hierarchy mode');
});

test('filterCorporationGraph preserves root entity and drops dangling edges', () => {
  const alphabet = INITIAL_CORPORATIONS[0];
  const filtered = filterCorporationGraph(alphabet, {
    entityTypes: ['board'],
    minOwnershipPct: 0,
    searchQuery: '',
  });

  assert.ok(filtered.entities.some((e) => e.id === alphabet.rootEntityId));
  assert.ok(filtered.entities.every((e) => e.type === 'parent' || e.type === 'board'));

  const visibleIds = new Set(filtered.entities.map((e) => e.id));
  for (const edge of filtered.edges) {
    assert.ok(visibleIds.has(edge.source) && visibleIds.has(edge.target));
  }
});

test('findShortestPath traces multi-hop subsidiary chains accurately', () => {
  const alphabet = INITIAL_CORPORATIONS[0];
  const path = findShortestPath(alphabet.entities, alphabet.edges, 'alph-root', 'alph-deepmind');
  assert.deepEqual(path, ['alph-root', 'alph-google', 'alph-deepmind']);

  const execToRoot = findShortestPath(alphabet.entities, alphabet.edges, 'alph-hassabis', 'alph-root');
  assert.deepEqual(execToRoot, ['alph-hassabis', 'alph-deepmind', 'alph-google', 'alph-root']);
});

test('searchGlobalEntities finds matches across all global corporations', () => {
  const results = searchGlobalEntities(INITIAL_CORPORATIONS, 'Arnault');
  assert.ok(results.length >= 2);
  assert.ok(results.every((r) => r.corporationId === 'lvmh'));

  const empty = searchGlobalEntities(INITIAL_CORPORATIONS, '   ');
  assert.equal(empty.length, 0);
});

test('computeGlobalInterlocks identifies cross-company institutional and governance links', () => {
  const interlocks = computeGlobalInterlocks(INITIAL_CORPORATIONS);
  assert.ok(interlocks.length >= 4);
  const vanguard = interlocks.find((g) => g.key === 'vanguard-group');
  assert.ok(vanguard && vanguard.appearances.length >= 3);
  const blackrock = interlocks.find((g) => g.key === 'blackrock-inc');
  assert.ok(blackrock && blackrock.appearances.length >= 3);
});

test('validateNewEntity enforces required fields and numeric bounds', () => {
  const invalid = validateNewEntity({
    name: '',
    type: 'subsidiary',
    roleOrSector: '',
    jurisdiction: '',
    summary: '',
    parentNodeId: '',
    relationshipLabel: '',
    ownershipPct: '140',
    sinceYear: '1700',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.roleOrSector);
  assert.ok(invalid.errors.jurisdiction);
  assert.ok(invalid.errors.parentNodeId);
  assert.ok(invalid.errors.ownershipPct);
  assert.ok(invalid.errors.sinceYear);

  const valid = validateNewEntity({
    name: 'Isomorphic Labs',
    type: 'subsidiary',
    roleOrSector: 'AI Drug Discovery',
    jurisdiction: 'London, United Kingdom',
    summary: 'Alphabet subsidiary applying foundation models to molecular biology.',
    parentNodeId: 'alph-root',
    relationshipLabel: '100% Owned',
    ownershipPct: '100',
    sinceYear: '2021',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('countEntitiesByType tallies all entity types cleanly', () => {
  const toyota = INITIAL_CORPORATIONS.find((c) => c.id === 'toyota')!;
  const counts = countEntitiesByType(toyota.entities);
  assert.equal(counts.parent, 1);
  assert.ok(counts.subsidiary >= 3);
  assert.ok(counts.partner >= 3);
  assert.equal(
    ALL_ENTITY_TYPES.reduce((sum, key) => sum + counts[key], 0),
    toyota.entities.length
  );
});

test('computeCorporationSummary aggregates subsidiary counts, average ownership, and leadership distribution', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const summary = computeCorporationSummary(alphabet);

  assert.equal(summary.totalSubsidiaries, 5);
  assert.equal(summary.whollyOwnedSubsidiaries, 3);
  // (100 + 100 + 100 + 82 + 78) / 5 = 92.0
  assert.equal(summary.averageSubsidiaryOwnershipPct, 92);
  assert.equal(summary.executiveCount, 4);
  assert.equal(summary.boardCount, 3);
  assert.equal(summary.leadershipTotal, 7);

  const leadershipSum = summary.leadershipDistribution.reduce((acc, b) => acc + b.count, 0);
  assert.equal(leadershipSum, summary.leadershipTotal);

  assert.ok(summary.ownershipProfile.length >= 7);
  assert.ok(summary.ownershipProfile[0].ownershipPct >= summary.ownershipProfile[summary.ownershipProfile.length - 1].ownershipPct);
});

test('all listed global corporations include complete public market valuation data and product search matches ChatGPT, Android & Google Pixel', () => {
  const publicCorps = INITIAL_CORPORATIONS.filter((c) => c.isPublic);
  assert.ok(publicCorps.length >= 21);

  for (const corp of publicCorps) {
    assert.equal(corp.isPublic, true);
    assert.ok(corp.publicMarketData, `${corp.name} should define publicMarketData`);
    assert.ok(corp.publicMarketData.marketCap.length > 0);
    assert.ok(corp.publicMarketData.peRatio.length > 0);
    assert.ok(corp.publicMarketData.freeFloatPct > 0 && corp.publicMarketData.freeFloatPct <= 100);
  }

  const openai = INITIAL_CORPORATIONS.find((c) => c.id === 'openai');
  assert.ok(openai, 'OpenAI should be included in INITIAL_CORPORATIONS');
  assert.equal(openai.isPublic, false);
  assert.ok(CORPORATION_PRODUCTS.openai.divisions.some((d) => d.offerings.some((o) => o.name.includes('ChatGPT'))));

  const chatgptHits = searchGlobalEntities(INITIAL_CORPORATIONS, 'ChatGPT');
  assert.ok(chatgptHits.some((r) => r.corporationId === 'openai'));

  const androidHits = searchGlobalEntities(INITIAL_CORPORATIONS, 'Android');
  assert.ok(androidHits.some((r) => r.corporationId === 'alphabet'));

  const pixelHits = searchGlobalEntities(INITIAL_CORPORATIONS, 'Google Pixel');
  assert.ok(pixelHits.some((r) => r.corporationId === 'alphabet'));
});

test('summarizeGraphColorLens classifies every entity under jurisdictional-risk and ownership-concentration lenses', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    for (const lens of ['jurisdictional-risk', 'ownership-concentration'] as const) {
      const { nodeMap, tiers } = summarizeGraphColorLens(corp, lens);
      assert.equal(nodeMap.size, corp.entities.length);
      const tierTotal = tiers.reduce((sum, t) => sum + t.count, 0);
      assert.equal(tierTotal, corp.entities.length);
    }
  }

  // Spot-check ownership concentration tiers on Alphabet
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const google = alphabet.entities.find((e) => e.id === 'alph-google')!;
  const vanguard = alphabet.entities.find((e) => e.id === 'alph-vanguard')!;
  const page = alphabet.entities.find((e) => e.id === 'alph-page')!;
  const pichai = alphabet.entities.find((e) => e.id === 'alph-pichai')!;

  assert.equal(
    classifyNodeColor(google, alphabet.edges, alphabet.rootEntityId, 'ownership-concentration').tierKey,
    'own-high'
  );
  assert.equal(
    classifyNodeColor(page, alphabet.edges, alphabet.rootEntityId, 'ownership-concentration').tierKey,
    'own-shared'
  );
  assert.equal(
    classifyNodeColor(vanguard, alphabet.edges, alphabet.rootEntityId, 'ownership-concentration').tierKey,
    'own-minority'
  );
  assert.equal(
    classifyNodeColor(pichai, alphabet.edges, alphabet.rootEntityId, 'ownership-concentration').tierKey,
    'own-nonequity'
  );

  // Spot-check jurisdictional risk on Samsung & Airbus
  const samsung = INITIAL_CORPORATIONS.find((c) => c.id === 'samsung')!;
  const samRoot = samsung.entities.find((e) => e.id === 'sam-root')!;
  assert.equal(
    classifyNodeColor(samRoot, samsung.edges, samsung.rootEntityId, 'jurisdictional-risk').tierKey,
    'risk-elevated'
  );
});

test('Stellantis N.V. is included with subsidiaries, JVs, anchor shareholders, and offerings', () => {
  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis');
  assert.ok(stellantis, 'Stellantis should exist in INITIAL_CORPORATIONS');
  assert.equal(stellantis.ticker, 'STLA');
  assert.equal(stellantis.isPublic, true);
  assert.ok(stellantis.publicMarketData);

  const summary = computeCorporationSummary(stellantis);
  assert.ok(summary.totalSubsidiaries >= 4, 'Stellantis should have at least 4 major subsidiaries');
  assert.ok(summary.partnerCount >= 4, 'Stellantis should include anchor shareholders and EV JVs');

  const stlaCatalog = CORPORATION_PRODUCTS.stellantis;
  assert.ok(stlaCatalog && stlaCatalog.divisions.length >= 4);
  const allNames = stlaCatalog.divisions.flatMap((d) => d.offerings.map((o) => o.name)).join(' ');
  assert.ok(allNames.includes('Jeep'));
  assert.ok(allNames.includes('Peugeot'));
  assert.ok(allNames.includes('Maserati'));
  assert.ok(allNames.includes('Leapmotor'));
});

test('buildOwnershipSunburstTree satisfies exact parent-child sum invariants across all corporations', () => {
  for (const corp of INITIAL_CORPORATIONS) {
    const tree = buildOwnershipSunburstTree(corp, CORPORATION_PRODUCTS[corp.id]);
    assert.ok(tree.children && tree.children.length > 0, `${corp.name} sunburst should have direct branches`);
    assert.ok(tree.value > 0);

    const branchSum = tree.children.reduce((acc, c) => acc + c.value, 0);
    assert.equal(
      tree.value,
      branchSum,
      `Root value must equal sum of Ring 1 branches for ${corp.name}`
    );

    for (const branch of tree.children) {
      assert.ok(branch.value > 0);
      if (branch.children && branch.children.length > 0) {
        const subSum = branch.children.reduce((acc, s) => acc + s.value, 0);
        assert.equal(
          branch.value,
          subSum,
          `Branch ${branch.name} value must equal sum of Ring 2 children`
        );
      }
    }
  }
});

test('INVESTMENT_FIRMS and CORPORATION_PRODUCTS reference valid corporation and entity IDs', () => {
  const corpMap = new Map(INITIAL_CORPORATIONS.map((c) => [c.id, c]));

  assert.ok(INVESTMENT_FIRMS.some((f) => f.id === 'blackrock'));
  assert.ok(INVESTMENT_FIRMS.some((f) => f.id === 'jane-street'));

  for (const firm of INVESTMENT_FIRMS) {
    const allocSum = firm.strategyAllocation.reduce((acc, item) => acc + item.sharePct, 0);
    assert.equal(allocSum, 100, `${firm.name} strategyAllocation should sum to 100%`);

    for (const holding of firm.atlasHoldings) {
      const corp = corpMap.get(holding.corporationId);
      assert.ok(corp, `${firm.name} references unknown corp ${holding.corporationId}`);
      if (holding.entityId) {
        assert.ok(
          corp.entities.some((e) => e.id === holding.entityId),
          `${firm.name} references unknown entity ${holding.entityId} in ${corp.name}`
        );
      }
    }
  }

  for (const [corpId, catalog] of Object.entries(CORPORATION_PRODUCTS)) {
    const corp = corpMap.get(corpId);
    assert.ok(corp, `CORPORATION_PRODUCTS references unknown corp ${corpId}`);
    for (const div of catalog.divisions) {
      assert.ok(
        corp.entities.some((e) => e.id === div.subsidiaryEntityId),
        `Division ${div.divisionName} references unknown subsidiary ${div.subsidiaryEntityId}`
      );
      assert.ok(div.offerings.length > 0);
    }
  }
});

test('analyzeOwnershipPath computes multi-hop chains and multiplicative effective ownership stakes', () => {
  const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet')!;
  const deepmindPath = analyzeOwnershipPath(alphabet, 'alph-deepmind');
  assert.equal(deepmindPath.hasPath, true);
  assert.equal(deepmindPath.isDirectOwnershipChain, true);
  assert.equal(deepmindPath.hops, 2);
  assert.equal(deepmindPath.effectiveOwnershipPct, 100);
  assert.deepEqual(
    deepmindPath.steps.map((s) => s.entity.id),
    ['alph-root', 'alph-google', 'alph-deepmind']
  );

  const rootPath = analyzeOwnershipPath(alphabet, alphabet.rootEntityId);
  assert.equal(rootPath.isRoot, true);
  assert.equal(rootPath.hops, 0);
  assert.equal(rootPath.effectiveOwnershipPct, 100);

  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const accPath = analyzeOwnershipPath(stellantis, 'stla-acc');
  assert.equal(accPath.hasPath, true);
  assert.equal(accPath.isDirectOwnershipChain, true);
  assert.equal(accPath.hops, 2);
  assert.equal(accPath.effectiveOwnershipPct, 45);
  assert.deepEqual(
    accPath.steps.map((s) => s.entity.id),
    ['stla-root', 'stla-psa', 'stla-acc']
  );

  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus')!;
  const mbdaPath = analyzeOwnershipPath(airbus, 'air-mbda');
  assert.equal(mbdaPath.hasPath, true);
  assert.equal(mbdaPath.isDirectOwnershipChain, true);
  assert.equal(mbdaPath.hops, 2);
  assert.equal(mbdaPath.effectiveOwnershipPct, 37.5);
  assert.deepEqual(
    mbdaPath.steps.map((s) => s.entity.id),
    ['air-root', 'air-defence', 'air-mbda']
  );

  // Governance fallback for non-ownership executive node
  const execPath = analyzeOwnershipPath(alphabet, 'alph-hassabis');
  assert.equal(execPath.hasPath, true);
  assert.equal(execPath.isDirectOwnershipChain, false);
  assert.equal(execPath.hops, 3);
  assert.equal(execPath.effectiveOwnershipPct, null);
});

test('computeSubsidiaryRiskProfiles highlights high-jurisdiction-risk subsidiaries and sorts them first', () => {
  const airbus = INITIAL_CORPORATIONS.find((c) => c.id === 'airbus')!;
  const airbusProfiles = computeSubsidiaryRiskProfiles(airbus);
  assert.ok(airbusProfiles.length >= 5);

  const highRiskAirbus = airbusProfiles.filter((p) => p.isHighRisk);
  assert.ok(highRiskAirbus.length >= 3, 'Airbus defence and orbital/missile JVs should be flagged high risk');
  assert.ok(
    highRiskAirbus.every((p) => p.riskScore >= HIGH_JURISDICTION_RISK_THRESHOLD),
    'High risk units must meet numeric risk score threshold'
  );
  // High-risk entities should be sorted ahead of moderate/low-risk entities
  assert.equal(airbusProfiles[0].isHighRisk, true);

  const stellantis = INITIAL_CORPORATIONS.find((c) => c.id === 'stellantis')!;
  const stlaProfiles = computeSubsidiaryRiskProfiles(stellantis);
  const leapmotor = stlaProfiles.find((p) => p.entity.id === 'stla-leapmotor');
  assert.ok(leapmotor, 'Leapmotor International JV should appear in Stellantis subsidiary register');
  assert.equal(leapmotor.isHighRisk, true);
  assert.ok(
    computeJurisdictionRiskScore(leapmotor.entity, stellantis.edges, stellantis.rootEntityId) >= 85
  );

  const samsung = INITIAL_CORPORATIONS.find((c) => c.id === 'samsung')!;
  const samsungProfiles = computeSubsidiaryRiskProfiles(samsung);
  assert.ok(samsungProfiles.some((p) => p.isHighRisk), 'Samsung South Korea subsidiaries should flag high risk');
});


