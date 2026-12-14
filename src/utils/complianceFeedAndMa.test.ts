import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import { HISTORICAL_MA_TRANSACTIONS } from '../data/maTransactions.ts';
import { getAllTimelineEvents } from '../data/timelines.ts';
import { parseGroundedComplianceFeedResponse } from './complianceFeed.ts';
import {
  computeTimelineSummary,
  filterAndSortTimelineEvents,
  isMaTimelineEvent,
} from './timelineQueries.ts';

describe('Compliance Feed Search Grounding Parser', () => {
  it('parses structured JSON filings, enforcement actions, and press releases and binds verified grounding URLs', () => {
    const rawJson = `\`\`\`json
    [
      {
        "category": "filing",
        "severity": "routine",
        "authority": "SEC EDGAR",
        "jurisdiction": "United States",
        "filingCode": "Form 8-K",
        "title": "SoftBank Group Submits Arm Secondary Allocation Filing",
        "summary": "Filed Form 8-K detailing quarterly capital structure and Arm equity collateral disclosures.",
        "publishedLabel": "Nov 2026",
        "sourceName": "SEC.gov"
      },
      {
        "category": "enforcement",
        "severity": "critical",
        "authority": "European Commission",
        "jurisdiction": "European Union",
        "filingCode": "Case AT.40900",
        "title": "EU Competition Directorate Opens Behavioral Compliance Review",
        "summary": "Examines licensing remedies across European digital markets.",
        "publishedLabel": "2d ago",
        "sourceName": "European Commission"
      },
      {
        "category": "press-release",
        "severity": "elevated",
        "authority": "Japan FSA / EDINET",
        "jurisdiction": "Japan",
        "filingCode": "EDINET-2026",
        "title": "FSA Issues Cross-Border AI Compute Disclosure Guidance",
        "summary": "Clarifies governance disclosures for Japanese holding groups.",
        "publishedLabel": "1w ago",
        "sourceName": "FSA Japan"
      }
    ]
    \`\`\``;

    const chunks = [
      { web: { uri: 'https://www.sec.gov/edgar/test-8k', title: 'SEC.gov Form 8-K' } },
      { web: { uri: 'https://ec.europa.eu/competition/test', title: 'European Commission Press Release' } },
      { web: { uri: 'javascript:alert(1)', title: 'Unsafe Link' } },
    ];

    const parsed = parseGroundedComplianceFeedResponse(
      rawJson,
      chunks,
      ['SoftBank Group regulatory filings', 'SoftBank SEC EDINET'],
      'SoftBank Group Corp.',
      '9984.T'
    );

    assert.equal(parsed.items.length, 3);
    assert.equal(parsed.items[0].category, 'filing');
    assert.equal(parsed.items[0].filingCode, 'Form 8-K');
    assert.equal(parsed.items[0].sourceUrl, 'https://www.sec.gov/edgar/test-8k');
    assert.equal(parsed.items[1].category, 'enforcement');
    assert.equal(parsed.items[1].severity, 'critical');
    assert.equal(parsed.items[2].category, 'press-release');
    assert.equal(parsed.sources.length, 2, 'Unsafe javascript: URL must be filtered out');
    assert.equal(parsed.searchQueries.length, 2);
  });
});

describe('Expanded Corporations Library & Historical M&A Timeline Integration', () => {
  it('includes SoftBank Group, Brookfield Corporation, and Sony Group with valid graph and timeline schemas', () => {
    const expectedNewIds = ['softbank', 'brookfield', 'sony'];
    for (const id of expectedNewIds) {
      const corp = INITIAL_CORPORATIONS.find((c) => c.id === id);
      assert.ok(corp, `Expected corporation ${id} in INITIAL_CORPORATIONS`);
      assert.ok(corp.entities.length >= 10, `${id} should have >= 10 entities`);
      assert.ok(corp.edges.length >= 10, `${id} should have >= 10 edges`);
    }
  });

  it('merges major historical M&A transaction nodes with valid entity references and supports ma-all filtering', () => {
    for (const corp of INITIAL_CORPORATIONS) {
      const allEvents = getAllTimelineEvents(corp.id);
      assert.ok(allEvents.length >= 5, `${corp.id} must have >= 5 merged timeline events`);

      const maEvents = filterAndSortTimelineEvents(allEvents, {
        category: 'ma-all',
        sortOrder: 'desc',
        searchQuery: '',
      });
      assert.ok(maEvents.length >= 2, `${corp.id} should include >= 2 M&A nodes`);
      assert.ok(maEvents.every((ev) => isMaTimelineEvent(ev)));

      const summary = computeTimelineSummary(allEvents);
      assert.equal(summary.maTransactions, maEvents.length);

      for (const ev of allEvents) {
        if (ev.relatedEntityId) {
          assert.ok(
            corp.entities.some((e) => e.id === ev.relatedEntityId),
            `${corp.id} timeline event ${ev.id} references unknown entity ${ev.relatedEntityId}`
          );
        }
      }
    }

    assert.ok((HISTORICAL_MA_TRANSACTIONS.alphabet?.length ?? 0) >= 5);
    const alphabetAll = getAllTimelineEvents('alphabet');
    assert.ok(alphabetAll.some((e) => e.id === 'alph-ma-doubleclick' && e.maDetails?.targetOrPartner === 'DoubleClick Inc.'));
  });
});
