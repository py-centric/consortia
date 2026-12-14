import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { CANONICAL_SECTORS } from './pinnedWatchlist.ts';
import {
  getBenchmarkOptionsForSector,
  getSectorIndexDefinition,
  parseGroundedSectorBenchmarkResponse,
} from './sectorBenchmarkComparison.ts';
import {
  buildCorporateStrategicDossier,
  parseStrategicInsightsResponse,
} from './strategicAiInsights.ts';

test('sectorBenchmarkComparison provides valid index definitions and benchmark options for every canonical sector', () => {
  for (const sector of CANONICAL_SECTORS) {
    const def = getSectorIndexDefinition(sector.key);
    assert.equal(def.sectorKey, sector.key);
    assert.ok(def.indexName.length > 5);
    assert.ok(def.indexTicker.length >= 2);

    const options = getBenchmarkOptionsForSector(sector.key);
    assert.equal(options.length, 4);
    assert.equal(options[0].id, 'sp500');
    assert.equal(options[0].label, 'S&P 500');
    assert.equal(options[1].id, 'msci-world');
    assert.equal(options[2].id, 'ftse-global');
    assert.equal(options[3].id, 'global-sector');
  }
});

test('parseGroundedSectorBenchmarkResponse parses dual-line series, normalizes base 100, and attaches grounding sources', () => {
  const samplePayload = JSON.stringify({
    periodWindowLabel: 'Jan 2026 - Dec 2026',
    sectorPeriodReturnPct: 24.5,
    benchmarkPeriodReturnPct: 16.2,
    latestSectorLevel: '$242.10',
    latestBenchmarkLevel: '6,045.50',
    marketTakeaway:
      'Hyperscale AI infrastructure demand drove Technology & AI outperformance over the S&P 500.',
    series: [
      { periodLabel: 'Jan 26', sectorIndex: 200, benchmarkIndex: 500 },
      { periodLabel: 'Apr 26', sectorIndex: 215, benchmarkIndex: 520 },
      { periodLabel: 'Aug 26', sectorIndex: 230, benchmarkIndex: 550 },
      { periodLabel: 'Dec 26', sectorIndex: 249, benchmarkIndex: 581 },
    ],
  });

  const parsed = parseGroundedSectorBenchmarkResponse(
    `\`\`\`json\n${samplePayload}\n\`\`\``,
    [
      { web: { uri: 'https://www.spglobal.com/spdji/en/', title: 'S&P Dow Jones Indices' } },
      { web: { uri: 'https://www.msci.com/indexes', title: 'MSCI Global Indexes' } },
    ],
    ['XLK vs S&P 500 trailing 12 month performance'],
    {
      sectorLabel: 'Technology & AI',
      sectorIndexName: 'S&P 500 Information Technology (XLK)',
      sectorIndexTicker: 'XLK / S5INFT',
      benchmarkId: 'sp500',
      benchmarkLabel: 'S&P 500',
      benchmarkTicker: '^GSPC',
    }
  );

  assert.equal(parsed.series.length, 4);
  // First point re-anchored to base 100
  assert.equal(parsed.series[0].sectorIndex, 100);
  assert.equal(parsed.series[0].benchmarkIndex, 100);
  assert.equal(parsed.series[0].spreadPct, 0);

  // Final point reflects accurate relative growth
  assert.equal(parsed.series[3].sectorIndex, 124.5);
  assert.equal(parsed.series[3].benchmarkIndex, 116.2);
  assert.equal(parsed.series[3].spreadPct, 8.3);

  assert.equal(parsed.sectorPeriodReturnPct, 24.5);
  assert.equal(parsed.benchmarkPeriodReturnPct, 16.2);
  assert.equal(parsed.alphaSpreadPct, 8.3);
  assert.equal(parsed.groundingSources.length, 2);
  assert.equal(parsed.searchQueries.length, 1);
});

test('parseGroundedSectorBenchmarkResponse handles empty/malformed responses gracefully without fabricating points', () => {
  const empty = parseGroundedSectorBenchmarkResponse('not json at all', undefined, undefined, {
    sectorLabel: 'Technology & AI',
    sectorIndexName: 'XLK',
    sectorIndexTicker: 'XLK',
    benchmarkId: 'sp500',
    benchmarkLabel: 'S&P 500',
    benchmarkTicker: '^GSPC',
  });
  assert.equal(empty.series.length, 0);
});

test('buildCorporateStrategicDossier builds rich structured dossiers across tracked corporations', () => {
  for (const corp of INITIAL_CORPORATIONS.slice(0, 5)) {
    const dossier = buildCorporateStrategicDossier(corp, INITIAL_CORPORATIONS);
    assert.equal(dossier.corporationId, corp.id);
    assert.equal(dossier.corporationName, corp.name);
    assert.ok(dossier.governanceScore >= 0 && dossier.governanceScore <= 100);
    assert.ok(dossier.jurisdictionRiskScore >= 0 && dossier.jurisdictionRiskScore <= 100);
    assert.ok(dossier.esgCompositeScore >= 0 && dossier.esgCompositeScore <= 100);
    assert.ok(dossier.strongestGovernancePillar.length > 3);
    assert.ok(dossier.weakestGovernancePillar.length > 3);
  }
});

test('parseStrategicInsightsResponse parses structured Strategic Outlook JSON cleanly', () => {
  const raw = JSON.stringify({
    strategicPosture: 'Offensive Expansion',
    executiveSummary:
      'Alphabet combines dominant cloud and AI monetization headroom with dual-class voting governance scrutiny.',
    growthOpportunities: [
      {
        title: 'Enterprise AI Cloud Monetization',
        detail: 'Google Cloud and Vertex AI expansion into regulated enterprise workloads.',
        horizon: 'Near-Term',
        impactLevel: 'High',
      },
      {
        title: 'Autonomous Mobility Commercialization',
        detail: 'Scaling Waymo ride-hailing across tier-1 U.S. metros lifts Other Bets economics.',
        horizon: 'Medium-Term',
        impactLevel: 'Moderate',
      },
    ],
    governanceThreats: [
      {
        title: 'Dual-Class Founder Voting Concentration',
        detail: 'Super-voting Class B shares restrict minority institutional shareholder influence.',
        severity: 'Critical',
        governancePillar: 'Shareholder Voting Rights',
      },
      {
        title: 'Cross-Border Antitrust Remedies',
        detail: 'Parallel U.S. DOJ and EU DMA enforcement could constrain default distribution.',
        severity: 'Elevated',
        governancePillar: 'Regulatory & Antitrust Risk',
      },
    ],
    boardActionPriorities: [
      'Publish formal sunset milestones for super-voting share classes.',
      'Expand independent antitrust compliance oversight on the Audit Committee.',
    ],
  });

  const parsed = parseStrategicInsightsResponse(raw, {
    corporationId: 'alphabet',
    corporationName: 'Alphabet Inc.',
    ticker: 'GOOGL',
    modelUsed: 'sovereign-analyst-v1',
  });

  assert.ok(parsed);
  assert.equal(parsed.strategicPosture, 'Offensive Expansion');
  assert.equal(parsed.growthOpportunities.length, 2);
  assert.equal(parsed.growthOpportunities[0].horizon, 'Near-Term');
  assert.equal(parsed.growthOpportunities[0].impactLevel, 'High');
  assert.equal(parsed.governanceThreats.length, 2);
  assert.equal(parsed.governanceThreats[0].severity, 'Critical');
  assert.equal(parsed.boardActionPriorities.length, 2);

  assert.equal(
    parseStrategicInsightsResponse('malformed', {
      corporationId: 'alphabet',
      corporationName: 'Alphabet Inc.',
      ticker: 'GOOGL',
      modelUsed: 'sovereign-analyst-v1',
    }),
    null
  );
});
