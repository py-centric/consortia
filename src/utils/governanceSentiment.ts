import { CORPORATION_TIMELINES } from '../data/timelines.ts';
import type { Corporation } from '../types/corporate.ts';
import type { CorporateNewsCategory, CorporateNewsItem } from './newsTicker.ts';

export type SentimentPolarity = 'positive' | 'negative' | 'neutral';

export type SentimentCategoryFilter = 'all' | 'governance' | 'regulatory' | 'financial';

export interface HeadlineSentimentResult {
  score: number; // -100 to +100
  polarity: SentimentPolarity;
  positiveHits: string[];
  negativeHits: string[];
}

export interface ScoredTickerHeadline {
  id: string;
  headline: string;
  summary: string;
  category: CorporateNewsCategory;
  publishedLabel: string;
  sourceName: string;
  sourceUrl?: string;
  dayOffset: number; // 0 = 29 days ago, 29 = today (Dec 1)
  isLiveGrounded: boolean;
  sentimentScore: number;
  polarity: SentimentPolarity;
  drivers: string[];
}

export interface DailySentimentPoint {
  dayIndex: number; // 0..29
  dateIso: string;
  shortDate: string;
  sentimentScore: number; // -100..+100 daily net sentiment
  movingAvg7d: number; // 7-day rolling average
  positiveCount: number;
  negativeCount: number;
  headlineCount: number;
  topHeadline?: string;
}

export interface GovernanceSentimentSummary {
  corporationId: string;
  corporationName: string;
  filter: SentimentCategoryFilter;
  usingLiveHeadlines: boolean;
  liveHeadlineCount: number;
  totalHeadlinesParsed: number;
  currentSentiment: number;
  thirtyDayAvg: number;
  netDelta30d: number;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  posture: 'Constructive' | 'Balanced' | 'Cautious';
  points: DailySentimentPoint[];
  headlines: ScoredTickerHeadline[];
}

const POSITIVE_WEIGHTS: Record<string, number> = {
  approved: 26,
  approves: 26,
  appointed: 20,
  independent: 24,
  transparency: 26,
  oversight: 18,
  dividend: 24,
  buyback: 22,
  repurchase: 22,
  upgrade: 28,
  upgraded: 28,
  growth: 24,
  surplus: 24,
  record: 20,
  strengthens: 24,
  strengthened: 24,
  alignment: 20,
  compliant: 26,
  compliance: 16,
  exit: 20,
  cleared: 28,
  resolved: 26,
  expansion: 22,
  deleveraging: 25,
  resilient: 22,
  governance: 14,
  ratified: 24,
  diversity: 20,
  sustainability: 20,
  outperforms: 26,
  rebound: 22,
  stabilizes: 22,
  favorable: 24,
  accretive: 22,
};

const NEGATIVE_WEIGHTS: Record<string, number> = {
  antitrust: 34,
  investigation: 30,
  probe: 30,
  lawsuit: 32,
  litigation: 28,
  fine: 32,
  penalty: 34,
  sanction: 38,
  sanctions: 38,
  dispute: 26,
  turnover: 24,
  resignation: 28,
  departed: 22,
  downgrade: 34,
  remediation: 24,
  breach: 36,
  deficit: 26,
  dilution: 24,
  greylist: 32,
  'grey-list': 32,
  enforcement: 24,
  scrutiny: 24,
  opposition: 24,
  strike: 26,
  restructuring: 18,
  headwind: 22,
  headwinds: 22,
  violation: 34,
  remedy: 20,
  remedies: 20,
  impairment: 30,
  pressure: 18,
  tariff: 22,
  friction: 22,
  delay: 20,
  delayed: 20,
  regulatory: 10,
};

/**
 * Deterministic lexicon parser scoring positive vs negative corporate governance & financial sentiment
 * from a ticker headline and summary string in [-100, +100].
 */
export function analyzeHeadlineSentiment(
  headline: string,
  summary: string = ''
): HeadlineSentimentResult {
  const combined = `${headline} ${summary}`.toLowerCase();
  const tokens = combined.split(/[^a-z0-9-]+/).filter(Boolean);

  const positiveHits: string[] = [];
  const negativeHits: string[] = [];
  let rawScore = 0;

  const seenTokens = new Set<string>();
  for (const tok of tokens) {
    if (seenTokens.has(tok)) continue;
    seenTokens.add(tok);

    if (POSITIVE_WEIGHTS[tok] !== undefined) {
      rawScore += POSITIVE_WEIGHTS[tok];
      positiveHits.push(tok);
    }
    if (NEGATIVE_WEIGHTS[tok] !== undefined) {
      rawScore -= NEGATIVE_WEIGHTS[tok];
      negativeHits.push(tok);
    }
  }

  // Contextual phrases
  if (combined.includes('rate cut') || combined.includes('shareholder return')) {
    rawScore += 18;
  }
  if (combined.includes('doj') && combined.includes('remed')) {
    rawScore -= 18;
  }
  if (combined.includes('proxy') && combined.includes('contest')) {
    rawScore -= 22;
  }

  const clamped = Math.max(-100, Math.min(100, Math.round(rawScore)));
  let polarity: SentimentPolarity = 'neutral';
  if (clamped >= 12) polarity = 'positive';
  else if (clamped <= -12) polarity = 'negative';

  return {
    score: clamped,
    polarity,
    positiveHits,
    negativeHits,
  };
}

interface SeedHeadlineTemplate {
  dayOffset: number; // 0..29 (29 = Dec 1, 2026)
  headline: string;
  summary: string;
  category: CorporateNewsCategory;
  sourceName: string;
}

function buildArchiveTickerHeadlines(corporation: Corporation): SeedHeadlineTemplate[] {
  const boardMember =
    corporation.entities.find((e) => e.type === 'board')?.name ?? 'Lead Independent Director';
  const leadSub =
    corporation.entities.find((e) => e.type === 'subsidiary')?.name ?? `${corporation.shortName} Operating Group`;
  const ceo =
    corporation.entities.find((e) => e.type === 'executive')?.name ?? 'Executive Committee';
  const timelineRecent = (CORPORATION_TIMELINES[corporation.id] ?? []).slice(-2);

  const isSA = corporation.country === 'South Africa';
  const isHighRiskFootprint =
    corporation.id === 'mtn-group' ||
    corporation.id === 'sasol' ||
    corporation.id === 'airbus' ||
    corporation.id === 'stellantis' ||
    corporation.id === 'alphabet';

  const base: SeedHeadlineTemplate[] = [
    {
      dayOffset: 2,
      headline: `${corporation.shortName} Audit Committee Strengthens Cross-Border Transparency Mandate`,
      summary: `${boardMember} oversees expanded independent audit disclosure across ${leadSub} and global subsidiaries.`,
      category: 'governance',
      sourceName: isSA ? 'Business Day' : 'Financial Times',
    },
    {
      dayOffset: 6,
      headline: isHighRiskFootprint
        ? `${corporation.shortName} Faces Regulatory Scrutiny and Enforcement Review in Key Markets`
        : `${corporation.shortName} Cleared in Periodic Statutory Antitrust and Compliance Review`,
      summary: isHighRiskFootprint
        ? `Regulators examine competition remedies, cross-border compliance, and operational exposure.`
        : `Cross-border regulators confirm compliant governance alignment with zero enforcement penalties.`,
      category: 'regulatory',
      sourceName: 'Reuters',
    },
    {
      dayOffset: 10,
      headline: `${ceo} Outlines Capital Return, Buyback & Resilient Growth Framework`,
      summary: `Management highlights favorable free cash flow conversion and balance sheet discipline across ${corporation.ticker}.`,
      category: 'financial',
      sourceName: 'Bloomberg',
    },
    {
      dayOffset: 14,
      headline: isSA
        ? `SA Regulators Advance FATF Grey-List Remediation & Beneficial Ownership Compliance`
        : `Institutional Proxy Advisors Back Independent Board Oversight at ${corporation.shortName}`,
      summary: isSA
        ? `FIC and SARB progress supports stronger AML transparency, though enhanced compliance scrutiny persists.`
        : `Major institutional partners endorse board diversity and executive compensation alignment.`,
      category: 'governance',
      sourceName: isSA ? 'Daily Maverick' : 'Wall Street Journal',
    },
    {
      dayOffset: 18,
      headline:
        corporation.id === 'stellantis' || corporation.id === 'sasol'
          ? `${corporation.shortName} Navigates Margin Headwinds, Restructuring Dispute & Tariff Pressure`
          : `${corporation.shortName} Subsidiary ${leadSub} Ratifies Multi-Year Sustainability & Governance Charter`,
      summary:
        corporation.id === 'stellantis' || corporation.id === 'sasol'
          ? `Labor and industrial transition friction prompts strategic restructuring scrutiny across operations.`
          : `Board-approved governance charter anchors independent risk oversight and long-term expansion.`,
      category: 'strategy',
      sourceName: 'MarketWatch',
    },
    {
      dayOffset: 22,
      headline:
        corporation.id === 'alphabet'
          ? `DOJ Antitrust Remedies Probe Weighs on Alphabet Search Distribution Outlook`
          : isSA
            ? `${corporation.shortName} Reports Resilient Dividend Cover Despite Macro & FX Headwinds`
            : `${corporation.shortName} Reports Record Operating Surplus and Deleveraging Momentum`,
      summary:
        corporation.id === 'alphabet'
          ? `Ongoing antitrust litigation and regulatory remedy filings introduce compliance uncertainty.`
          : `Stronger cash generation stabilizes net leverage and reinforces shareholder dividend alignment.`,
      category: corporation.id === 'alphabet' ? 'regulatory' : 'financial',
      sourceName: isSA ? 'Moneyweb' : 'CNBC',
    },
    {
      dayOffset: 26,
      headline: `${corporation.shortName} Proxy Filing Confirms Independent Committee Refresh & Succession Plan`,
      summary: `Shareholders review ratified board committee appointments ahead of the upcoming governance cycle.`,
      category: 'governance',
      sourceName: 'Governance Wire',
    },
    {
      dayOffset: 29,
      headline:
        timelineRecent[0]?.title
          ? `${corporation.shortName} Advances ${timelineRecent[0].title.slice(0, 64)} With Board Approval`
          : `${corporation.shortName} Board Approves FY2027 Strategic & Compliance Roadmap`,
      summary: `Executive leadership and ${boardMember} confirm compliant milestone execution and capital discipline.`,
      category: 'governance',
      sourceName: isSA ? 'SENS / JSE' : 'Regulatory Wire',
    },
  ];

  return base;
}

function estimateDayOffsetFromLabel(label: string, index: number, total: number): number {
  const lower = label.toLowerCase();
  const daysMatch = lower.match(/(\d+)\s*d/);
  if (daysMatch) {
    const daysAgo = Math.min(29, Math.max(0, Number(daysMatch[1])));
    return 29 - daysAgo;
  }
  const hoursMatch = lower.match(/(\d+)\s*h/);
  if (hoursMatch || lower.includes('today') || lower.includes('just now') || lower.includes('recent')) {
    return 29 - (index % 3);
  }
  const weeksMatch = lower.match(/(\d+)\s*w/);
  if (weeksMatch) {
    const daysAgo = Math.min(28, Number(weeksMatch[1]) * 7);
    return 29 - daysAgo;
  }
  // Spread evenly over the recent 20-day window
  const step = Math.max(1, Math.floor(22 / Math.max(1, total)));
  return Math.max(2, 29 - index * step);
}

function formatDayLabel(anchorDate: Date, daysBack: number): { dateIso: string; shortDate: string } {
  const d = new Date(anchorDate);
  d.setUTCDate(d.getUTCDate() - daysBack);
  const dateIso = d.toISOString().slice(0, 10);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const shortDate = `${monthNames[d.getUTCMonth()]} ${d.getUTCDate()}`;
  return { dateIso, shortDate };
}

export function buildGovernanceSentimentTrend(
  corporation: Corporation,
  liveTickerItems: CorporateNewsItem[] = [],
  filter: SentimentCategoryFilter = 'all',
  anchorDate: Date = new Date('2026-12-01T12:00:00Z')
): GovernanceSentimentSummary {
  const hasLive = liveTickerItems.length > 0;

  const liveScored: ScoredTickerHeadline[] = liveTickerItems.map((item, idx) => {
    const sentiment = analyzeHeadlineSentiment(item.headline, item.summary);
    const dayOffset = estimateDayOffsetFromLabel(item.publishedLabel, idx, liveTickerItems.length);
    return {
      id: `live-${item.id}`,
      headline: item.headline,
      summary: item.summary,
      category: item.category,
      publishedLabel: item.publishedLabel,
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      dayOffset,
      isLiveGrounded: true,
      sentimentScore: sentiment.score,
      polarity: sentiment.polarity,
      drivers: [...sentiment.positiveHits, ...sentiment.negativeHits].slice(0, 4),
    };
  });

  const archiveScored: ScoredTickerHeadline[] = buildArchiveTickerHeadlines(corporation).map(
    (item, idx) => {
      const sentiment = analyzeHeadlineSentiment(item.headline, item.summary);
      const { shortDate } = formatDayLabel(anchorDate, 29 - item.dayOffset);
      return {
        id: `arc-${corporation.id}-${idx + 1}`,
        headline: item.headline,
        summary: item.summary,
        category: item.category,
        publishedLabel: shortDate,
        sourceName: item.sourceName,
        dayOffset: item.dayOffset,
        isLiveGrounded: false,
        sentimentScore: sentiment.score,
        polarity: sentiment.polarity,
        drivers: [...sentiment.positiveHits, ...sentiment.negativeHits].slice(0, 4),
      };
    }
  );

  // Merge live grounded headlines at the foreground + fill 30-day archive history
  const combined = [...liveScored, ...archiveScored];
  const filteredHeadlines =
    filter === 'all'
      ? combined
      : combined.filter((h) => h.category === filter);

  const activeHeadlines = (filteredHeadlines.length > 0 ? filteredHeadlines : combined).sort(
    (a, b) => b.dayOffset - a.dayOffset
  );

  // Build 30-day continuous daily series (dayIndex 0 = 29 days ago .. 29 = today)
  const dayBuckets = new Map<number, ScoredTickerHeadline[]>();
  for (const h of activeHeadlines) {
    const clampedDay = Math.max(0, Math.min(29, Math.round(h.dayOffset)));
    const bucket = dayBuckets.get(clampedDay) ?? [];
    bucket.push(h);
    dayBuckets.set(clampedDay, bucket);
  }

  // Compute structural baseline from corporation risk profile so days between headlines drift naturally
  const baselineBias = Math.max(-22, Math.min(28, Math.round((corporation.marketSharePct - 35) * 0.25)));

  const rawDailyScores: number[] = [];
  let carryingScore = baselineBias;

  for (let day = 0; day < 30; day += 1) {
    const itemsToday = dayBuckets.get(day) ?? [];
    if (itemsToday.length > 0) {
      const avgToday =
        itemsToday.reduce((sum, item) => sum + item.sentimentScore, 0) / itemsToday.length;
      carryingScore = Math.round(avgToday * 0.72 + carryingScore * 0.28);
    } else {
      // Gentle mean-reversion toward structural baseline between headline prints
      carryingScore = Math.round(carryingScore * 0.86 + baselineBias * 0.14);
    }
    rawDailyScores.push(Math.max(-100, Math.min(100, carryingScore)));
  }

  const points: DailySentimentPoint[] = rawDailyScores.map((score, dayIndex) => {
    const windowStart = Math.max(0, dayIndex - 6);
    const windowSlice = rawDailyScores.slice(windowStart, dayIndex + 1);
    const movingAvg7d =
      Math.round((windowSlice.reduce((s, v) => s + v, 0) / windowSlice.length) * 10) / 10;

    const itemsToday = dayBuckets.get(dayIndex) ?? [];
    const { dateIso, shortDate } = formatDayLabel(anchorDate, 29 - dayIndex);

    return {
      dayIndex,
      dateIso,
      shortDate,
      sentimentScore: score,
      movingAvg7d,
      positiveCount: itemsToday.filter((i) => i.polarity === 'positive').length,
      negativeCount: itemsToday.filter((i) => i.polarity === 'negative').length,
      headlineCount: itemsToday.length,
      topHeadline: itemsToday[0]?.headline,
    };
  });

  const currentSentiment = points[points.length - 1]?.sentimentScore ?? 0;
  const startSentiment = points[0]?.sentimentScore ?? 0;
  const netDelta30d = currentSentiment - startSentiment;
  const thirtyDayAvg =
    Math.round(
      (points.reduce((sum, p) => sum + p.sentimentScore, 0) / Math.max(1, points.length)) * 10
    ) / 10;

  let posture: GovernanceSentimentSummary['posture'] = 'Balanced';
  if (currentSentiment >= 15 && thirtyDayAvg >= 8) posture = 'Constructive';
  else if (currentSentiment <= -10 || thirtyDayAvg <= -8) posture = 'Cautious';

  return {
    corporationId: corporation.id,
    corporationName: corporation.name,
    filter,
    usingLiveHeadlines: hasLive,
    liveHeadlineCount: liveScored.length,
    totalHeadlinesParsed: activeHeadlines.length,
    currentSentiment,
    thirtyDayAvg,
    netDelta30d,
    positiveCount: activeHeadlines.filter((h) => h.polarity === 'positive').length,
    negativeCount: activeHeadlines.filter((h) => h.polarity === 'negative').length,
    neutralCount: activeHeadlines.filter((h) => h.polarity === 'neutral').length,
    posture,
    points,
    headlines: activeHeadlines,
  };
}
