import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { INITIAL_CORPORATIONS } from '../data/corporations.ts';
import {
  analyzeHeadlineSentiment,
  buildGovernanceSentimentTrend,
} from './governanceSentiment.ts';
import type { CorporateNewsItem } from './newsTicker.ts';
import {
  computePollWithUserVote,
  getPollsForCorporation,
  VOTER_PERSONAS,
} from './opinionPolls.ts';

describe('Governance Sentiment Analysis & 30-Day Trend', () => {
  it('scores positive governance and capital return headlines above zero', () => {
    const res = analyzeHeadlineSentiment(
      'Board Approves Independent Audit Committee Transparency & Dividend Growth',
      'Cleared statutory compliance review with strong surplus.'
    );
    assert.ok(res.score > 20, `Expected positive score > 20, got ${res.score}`);
    assert.equal(res.polarity, 'positive');
    assert.ok(res.positiveHits.length >= 2);
  });

  it('scores antitrust, sanctions, and penalty headlines below zero', () => {
    const res = analyzeHeadlineSentiment(
      'Regulators Open Antitrust Probe Over Sanctions Breach & Penalty Dispute',
      'Ongoing litigation and remediation pressure weigh on governance outlook.'
    );
    assert.ok(res.score < -30, `Expected negative score < -30, got ${res.score}`);
    assert.equal(res.polarity, 'negative');
    assert.ok(res.negativeHits.length >= 3);
  });

  it('scores neutral informational headlines near zero as neutral', () => {
    const res = analyzeHeadlineSentiment(
      'Company Releases Quarterly Operational Calendar for Regional Offices',
      'Standard scheduling notice for fiscal Q2 dates.'
    );
    assert.equal(res.polarity, 'neutral');
    assert.ok(res.score >= -11 && res.score <= 11);
  });

  it('builds a continuous 30-day sentiment series in [-100, +100] for all corporations', () => {
    for (const corp of INITIAL_CORPORATIONS) {
      const summary = buildGovernanceSentimentTrend(corp);
      assert.equal(summary.points.length, 30, `${corp.id} should produce 30 daily points`);
      assert.ok(summary.totalHeadlinesParsed >= 6, `${corp.id} should parse archive headlines`);
      assert.equal(summary.usingLiveHeadlines, false);

      for (const pt of summary.points) {
        assert.ok(
          pt.sentimentScore >= -100 && pt.sentimentScore <= 100,
          `${corp.id} day ${pt.dayIndex} out of bounds: ${pt.sentimentScore}`
        );
        assert.ok(
          pt.movingAvg7d >= -100 && pt.movingAvg7d <= 100,
          `${corp.id} 7d avg out of bounds: ${pt.movingAvg7d}`
        );
      }
    }
  });

  it('merges live grounded ticker headlines and shifts daily sentiment accordingly', () => {
    const corp = INITIAL_CORPORATIONS[0];
    const baseline = buildGovernanceSentimentTrend(corp, []);
    const liveItems: CorporateNewsItem[] = [
      {
        id: 'live-1',
        headline: `${corp.shortName} Cleared in Major Antitrust Probe with Upgraded Independent Oversight`,
        summary: 'Favorable resolution strengthens board transparency and dividend growth.',
        category: 'governance',
        publishedLabel: 'Today',
        sourceName: 'Financial Times',
      },
      {
        id: 'live-2',
        headline: `${corp.shortName} Approves Record Buyback and Deleveraging Surplus Plan`,
        summary: 'Resilient growth and compliant capital discipline.',
        category: 'financial',
        publishedLabel: '1d ago',
        sourceName: 'Bloomberg',
      },
    ];

    const withLive = buildGovernanceSentimentTrend(corp, liveItems, 'all');
    assert.equal(withLive.usingLiveHeadlines, true);
    assert.equal(withLive.liveHeadlineCount, 2);
    assert.equal(withLive.totalHeadlinesParsed, baseline.totalHeadlinesParsed + 2);
    assert.ok(
      withLive.headlines.some(
        (h) => h.isLiveGrounded && h.id === 'live-live-1' && h.sentimentScore > 0
      )
    );

    const govOnly = buildGovernanceSentimentTrend(corp, liveItems, 'governance');
    assert.ok(govOnly.headlines.every((h) => h.category === 'governance'));
    assert.equal(govOnly.points.length, 30);
  });
});

describe('Governance & Strategic Opinion Polls', () => {
  it('generates at least 2 structured ballots with 3 options for every corporation', () => {
    for (const corp of INITIAL_CORPORATIONS) {
      const polls = getPollsForCorporation(corp);
      assert.ok(polls.length >= 2, `${corp.id} should have at least 2 ballots`);
      for (const poll of polls) {
        assert.equal(poll.corporationId, corp.id);
        assert.ok(poll.options.length >= 3, `${poll.id} should have >= 3 options`);
      }
    }
  });

  it('adds exact persona vote weight without mutating seed data and calculates percentages summing near 100%', () => {
    const alphabet = INITIAL_CORPORATIONS.find((c) => c.id === 'alphabet') ?? INITIAL_CORPORATIONS[0];
    const poll = getPollsForCorporation(alphabet)[0];
    const initial = computePollWithUserVote(poll, null);

    const institutional = VOTER_PERSONAS.find((p) => p.id === 'institutional')!;
    const advisor = VOTER_PERSONAS.find((p) => p.id === 'independent')!;
    const retail = VOTER_PERSONAS.find((p) => p.id === 'retail')!;

    assert.equal(institutional.weight, 100);
    assert.equal(advisor.weight, 25);
    assert.equal(retail.weight, 5);

    const targetOptId = poll.options[1].id;
    const afterInstVote = computePollWithUserVote(poll, {
      optionId: targetOptId,
      persona: 'institutional',
    });

    assert.equal(afterInstVote.totalVotes, initial.totalVotes + 100);
    assert.equal(afterInstVote.userSelectedOptionId, targetOptId);

    const votedOpt = afterInstVote.computedOptions.find((o) => o.id === targetOptId)!;
    const baseOpt = initial.computedOptions.find((o) => o.id === targetOptId)!;
    assert.equal(votedOpt.votes, baseOpt.votes + 100);
    assert.equal(votedOpt.isUserChoice, true);

    const sumPct = afterInstVote.computedOptions.reduce((s, o) => s + o.sharePct, 0);
    assert.ok(sumPct >= 99.5 && sumPct <= 100.5, `Expected pct sum near 100, got ${sumPct}`);

    // Changing vote cleanly transfers weight without double counting
    const afterSwitch = computePollWithUserVote(poll, {
      optionId: poll.options[0].id,
      persona: 'retail',
    });
    assert.equal(afterSwitch.totalVotes, initial.totalVotes + 5);
    assert.equal(
      afterSwitch.computedOptions.find((o) => o.id === targetOptId)!.votes,
      baseOpt.votes
    );
  });
});
