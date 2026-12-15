import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampSentimentScore,
  classifyBoardSentimentPolarity,
  parseBoardSentimentResponse,
} from './boardSentimentAnalysis';
import {
  computeDateSortKey,
  normalizeFilingEventKind,
  parseRegulatoryFilingTimelineResponse,
} from './regulatoryFilingTimeline';

test('clampSentimentScore bounds values to [-100, 100]', () => {
  assert.equal(clampSentimentScore(185), 100);
  assert.equal(clampSentimentScore(-210), -100);
  assert.equal(clampSentimentScore(42.6), 43);
  assert.equal(clampSentimentScore('not-a-number', -5), -5);
  assert.equal(classifyBoardSentimentPolarity(32), 'positive');
  assert.equal(classifyBoardSentimentPolarity(0), 'neutral');
  assert.equal(classifyBoardSentimentPolarity(-30), 'negative');
});

test('parseBoardSentimentResponse parses fenced JSON, clamps scores, and rejects unsafe URLs', () => {
  const raw = [
    '```json',
    JSON.stringify({
      overallScore: 140,
      newsAvgScore: 48,
      socialAvgScore: -160,
      executiveInterpretation: 'Institutional press praised audit independence while retail forums debated chair tenure.',
      keyThemes: ['Audit Independence', 'Chair Tenure', 'Proxy Vote'],
      trendSeries: [
        { periodLabel: 'Jul 2026', newsScore: 30, socialScore: 10, compositeScore: 20, mentionVolume: 42 },
        { periodLabel: 'Aug 2026', newsScore: 150, socialScore: -200, compositeScore: -10, mentionVolume: 88 },
      ],
      snippets: [
        {
          channel: 'news',
          sourceName: 'Reuters',
          publishedLabel: 'Aug 2026',
          headline: 'Board expands independent risk committee',
          snippet: 'The board voted to add two independent directors to the risk oversight committee.',
          sentimentScore: 62,
          boardFocus: 'Risk Oversight',
          geminiInterpretation: 'Signals stronger independent check on capital allocation.',
          url: 'javascript:alert(1)',
        },
        {
          channel: 'social',
          sourceName: 'Investor Forum',
          publishedLabel: 'Aug 2026',
          headline: 'Proxy shareholders debate executive pay metrics',
          snippet: 'Several institutional commentators questioned long-term equity vesting thresholds.',
          sentimentScore: -38,
          boardFocus: 'Compensation Committee',
          geminiInterpretation: 'Reflects moderate activist pressure ahead of the AGM.',
          url: 'data:text/html,<script>alert(1)</script>',
        },
      ],
    }),
    '```',
  ].join('\n');

  const chunks = [
    { web: { uri: 'https://www.reuters.com/business/board-risk-committee', title: 'Reuters Board Risk Report' } },
    { web: { uri: 'https://www.sec.gov/Archives/proxy-vote', title: 'SEC Proxy Filing' } },
  ];

  const parsed = parseBoardSentimentResponse(
    raw,
    chunks,
    ['Alphabet board governance sentiment'],
    'Alphabet Inc.',
    'GOOGL',
    ['John Hennessy (Chair)'],
    true
  );

  assert.equal(parsed.overallScore, 100);
  assert.equal(parsed.newsAvgScore, 48);
  assert.equal(parsed.socialAvgScore, -100);
  assert.equal(parsed.customSnippetIncluded, true);
  assert.equal(parsed.trendSeries.length, 2);
  assert.equal(parsed.trendSeries[1]?.newsScore, 100);
  assert.equal(parsed.trendSeries[1]?.socialScore, -100);
  assert.equal(parsed.snippets.length, 2);
  assert.equal(parsed.snippets[0]?.channel, 'news');
  assert.equal(parsed.snippets[0]?.sourceUrl, 'https://www.reuters.com/business/board-risk-committee');
  assert.equal(parsed.snippets[1]?.channel, 'social');
  assert.ok(parsed.snippets[1]?.sourceUrl?.startsWith('https://'));
  assert.equal(parsed.keyThemes.length, 3);
});

test('parseBoardSentimentResponse handles empty or malformed responses gracefully', () => {
  const parsed = parseBoardSentimentResponse(
    'not valid json at all',
    undefined,
    undefined,
    'SoftBank Group',
    '9984.T',
    []
  );
  assert.equal(parsed.snippets.length, 0);
  assert.equal(parsed.trendSeries.length, 0);
  assert.equal(parsed.overallScore, 0);
});

test('computeDateSortKey and parseRegulatoryFilingTimelineResponse sort newest-first and sanitize URLs', () => {
  assert.ok(computeDateSortKey('2026-04-18') > computeDateSortKey('Q4 2025'));
  assert.ok(computeDateSortKey('Q4 2025') > computeDateSortKey('Nov 2024'));
  assert.equal(normalizeFilingEventKind('Board chair appointment'), 'governance-change');
  assert.equal(normalizeFilingEventKind('public-filing'), 'public-filing');

  const raw = [
    '```json',
    JSON.stringify([
      {
        dateLabel: 'Nov 2024',
        kind: 'public-filing',
        formOrCode: 'Form 10-K',
        authority: 'SEC EDGAR',
        title: 'FY2024 Annual Report Filing',
        summary: 'Filed audited annual financial statements and risk factor disclosures.',
        governanceImpact: 'Confirmed internal controls effectiveness.',
        sourceName: 'SEC EDGAR',
        url: 'javascript:void(0)',
      },
      {
        dateLabel: '2026-05-02',
        kind: 'governance-change',
        formOrCode: 'Board Appointment',
        authority: 'Board of Directors',
        title: 'Appointment of Lead Independent Director',
        summary: 'Board named a new lead independent director overseeing executive sessions.',
        governanceImpact: 'Strengthens independent board oversight.',
        sourceName: 'Investor Relations',
        url: 'https://abc.xyz/investor/governance-update',
      },
      {
        dateLabel: 'Q2 2025',
        kind: 'public-filing',
        formOrCode: 'DEF 14A',
        authority: 'SEC EDGAR',
        title: '2025 Definitive Proxy Statement',
        summary: 'Published director slate and shareholder proposals for the annual meeting.',
        governanceImpact: 'Submitted dual-class voting review proposal.',
        sourceName: 'SEC EDGAR',
      },
    ]),
    '```',
  ].join('\n');

  const chunks = [
    { web: { uri: 'https://www.sec.gov/edgar/browse/?CIK=0001652044', title: 'SEC EDGAR Filings' } },
  ];

  const parsed = parseRegulatoryFilingTimelineResponse(
    raw,
    chunks,
    ['Alphabet SEC 10-K DEF 14A board governance'],
    'Alphabet Inc.',
    'GOOGL',
    'NASDAQ'
  );

  assert.equal(parsed.events.length, 3);
  assert.equal(parsed.events[0]?.dateLabel, '2026-05-02');
  assert.equal(parsed.events[0]?.kind, 'governance-change');
  assert.equal(parsed.events[0]?.sourceUrl, 'https://abc.xyz/investor/governance-update');
  assert.equal(parsed.events[1]?.dateLabel, 'Q2 2025');
  assert.equal(parsed.events[2]?.dateLabel, 'Nov 2024');
  assert.equal(parsed.events[2]?.sourceUrl, 'https://www.sec.gov/edgar/browse/?CIK=0001652044');
});
