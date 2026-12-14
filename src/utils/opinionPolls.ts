import type { Corporation } from '../types/corporate.ts';

export type VoterPersona = 'institutional' | 'independent' | 'retail';

export interface PollOptionSeed {
  id: string;
  label: string;
  rationale: string;
  baseVotes: number;
}

export interface GovernancePoll {
  id: string;
  corporationId: string;
  category: 'Governance' | 'Capital Strategy' | 'Risk & Regulatory';
  resolutionCode: string;
  title: string;
  summary: string;
  closingLabel: string;
  options: PollOptionSeed[];
}

export interface ComputedPollOption extends PollOptionSeed {
  votes: number;
  sharePct: number;
  isUserChoice: boolean;
}

export interface ComputedPollState extends GovernancePoll {
  totalVotes: number;
  userSelectedOptionId: string | null;
  leadingOption: ComputedPollOption;
  quorumStatus: 'Supermajority' | 'Majority Lead' | 'Contested Split';
  computedOptions: ComputedPollOption[];
}

export const VOTER_PERSONAS: Array<{ id: VoterPersona; label: string; weight: number }> = [
  { id: 'institutional', label: 'Institutional Proxy (100 votes)', weight: 100 },
  { id: 'independent', label: 'Governance Advisor (25 votes)', weight: 25 },
  { id: 'retail', label: 'Retail Shareholder (5 votes)', weight: 5 },
];

const CORPORATION_SPECIFIC_POLLS: Record<string, Omit<GovernancePoll, 'corporationId'>[]> = {
  alphabet: [
    {
      id: 'alph-poll-ai-remedy',
      category: 'Risk & Regulatory',
      resolutionCode: 'PROP-01',
      title: 'DOJ Search Remedy vs Structural Spin-Off Posture',
      summary:
        'Should Alphabet prioritize behavioral distribution settlements or preemptively ring-fence Chrome / Android operating units?',
      closingLabel: 'Ballot Open · Q1 2027 Special Proxy',
      options: [
        {
          id: 'behavioral',
          label: 'Negotiate Behavioral Non-Exclusive Remedies',
          rationale: 'Preserve integrated ad-tech & AI ecosystem while ending exclusive defaults.',
          baseVotes: 1420,
        },
        {
          id: 'structural',
          label: 'Ring-Fence Chrome & Commercial Search API',
          rationale: 'De-risk prolonged federal appeals by granting structural separation.',
          baseVotes: 640,
        },
        {
          id: 'appeal',
          label: 'Litigate Full Appellate Stay',
          rationale: 'Defend integrated distribution agreements through federal appellate courts.',
          baseVotes: 380,
        },
      ],
    },
    {
      id: 'alph-poll-voting-sunset',
      category: 'Governance',
      resolutionCode: 'PROP-02',
      title: '10-to-1 Dual-Class Voting Power Sunset Clause',
      summary:
        'Non-binding shareholder resolution proposing a 7-year transition toward one-share, one-vote Class A/B parity.',
      closingLabel: 'AGM Proxy Ballot · Jun 2027',
      options: [
        {
          id: 'for-sunset',
          label: 'For · Enact Phased 7-Year Sunset',
          rationale: 'Aligns voting power directly with economic equity ownership.',
          baseVotes: 1180,
        },
        {
          id: 'retain-dual',
          label: 'Against · Retain Founder Control Shield',
          rationale: 'Protects long-horizon AI & DeepMind R&D bets from short-termism.',
          baseVotes: 1310,
        },
        {
          id: 'abstain',
          label: 'Abstain · Require Independent Committee Review',
          rationale: 'Defer transition terms to Lead Independent Director panel.',
          baseVotes: 240,
        },
      ],
    },
    {
      id: 'alph-poll-capex',
      category: 'Capital Strategy',
      resolutionCode: 'PROP-03',
      title: '2027 AI Compute CapEx vs Dividend Acceleration',
      summary:
        'Strategic capital allocation guidance balancing $75B+ TPU/data-center buildout against expanded shareholder buybacks.',
      closingLabel: 'Capital Committee Consult',
      options: [
        {
          id: 'ai-infra',
          label: 'Prioritize Sovereign & Cloud AI Infrastructure',
          rationale: 'Lock in multi-year frontier AI capacity & Cloud market share.',
          baseVotes: 1510,
        },
        {
          id: 'cash-return',
          label: 'Cap CapEx & Boost Dividend Yield',
          rationale: 'Maximize near-term FCF return above $70B/yr buyback pace.',
          baseVotes: 790,
        },
        {
          id: 'waymo-spin',
          label: 'Partial External Spin-Out of Waymo',
          rationale: 'Unlock Other Bets valuation via 20% minority listing.',
          baseVotes: 460,
        },
      ],
    },
  ],
  sasol: [
    {
      id: 'sasol-poll-decarb',
      category: 'Capital Strategy',
      resolutionCode: 'SOL-01',
      title: 'Secunda Transition CapEx vs Balance-Sheet Deleveraging',
      summary:
        'Guide Sasol’s 2027-2029 capital budget between green feedstock/gas transition and retiring 2028 senior debt ahead of schedule.',
      closingLabel: 'Shareholder Say-on-Climate · Nov 2027',
      options: [
        {
          id: 'deleverage',
          label: 'Debt First · Retire $1.2B Senior Notes Early',
          rationale: 'Lower net debt below $3.2B before accelerating green capex.',
          baseVotes: 1380,
        },
        {
          id: 'transition',
          label: 'Accelerate Gas & Green Hydrogen Feedstock',
          rationale: 'Mitigate escalating carbon tax exposure at Secunda synfuels.',
          baseVotes: 920,
        },
        {
          id: 'intl-spin',
          label: 'Monetize International Chemicals Portfolio',
          rationale: 'Carve out European/US specialty chemicals to fund transition.',
          baseVotes: 540,
        },
      ],
    },
    {
      id: 'sasol-poll-board',
      category: 'Governance',
      resolutionCode: 'SOL-02',
      title: 'Tie 40% of Executive LTIP to Scope 1/2 & Debt Covenants',
      summary:
        'Binding remuneration charter amendment linking executive long-term incentives equally to decarbonization and net-debt targets.',
      closingLabel: 'Remuneration Poll · AGM 2027',
      options: [
        {
          id: 'approve-ltip',
          label: 'Approve Dual Sustainability & Debt LTIP',
          rationale: 'Prevents emissions slippage while enforcing credit discipline.',
          baseVotes: 1620,
        },
        {
          id: 'oppose-ltip',
          label: 'Oppose · Focus Strictly on ROIC & Cash Flow',
          rationale: 'Avoid conflicting KPIs during volatile chemical cycles.',
          baseVotes: 490,
        },
        {
          id: 'abstain-ltip',
          label: 'Abstain · Request Peer Benchmark Audit',
          rationale: 'Await comparative JSE energy peer remuneration review.',
          baseVotes: 180,
        },
      ],
    },
  ],
  'mtn-group': [
    {
      id: 'mtn-poll-fintech',
      category: 'Capital Strategy',
      resolutionCode: 'MTN-01',
      title: 'MoMo FinTech Majority Spin-Off vs Strategic Minority Sale',
      summary:
        'Evaluate strategic options to unlock Mobile Money fintech valuation across 18 African markets.',
      closingLabel: 'Strategic Review Ballot · Q2 2027',
      options: [
        {
          id: 'ipo-spin',
          label: 'Separate JSE / London Minority Listing',
          rationale: 'Surface independent 18x+ fintech multiple for shareholders.',
          baseVotes: 1490,
        },
        {
          id: 'mastercard-expand',
          label: 'Expand Strategic Partner Equity Stake',
          rationale: 'Raise non-dilutive HoldCo liquidity via Mastercard/private tranche.',
          baseVotes: 880,
        },
        {
          id: 'retain-integrated',
          label: 'Retain 100% Integrated Ecosystem',
          rationale: 'Keep mobile data and fintech cash flows unified under HoldCo.',
          baseVotes: 370,
        },
      ],
    },
    {
      id: 'mtn-poll-nigeria',
      category: 'Risk & Regulatory',
      resolutionCode: 'MTN-02',
      title: 'West Africa FX Exposure & Portfolio Footprint Simplification',
      summary:
        'Authorize accelerated exit from sub-scale Francophone markets to concentrate liquidity on Nigeria & South Africa.',
      closingLabel: 'Portfolio Mandate · AGM 2027',
      options: [
        {
          id: 'accelerate-exit',
          label: 'For · Accelerate Sub-Scale Market Exits',
          rationale: 'Reduce FATF/FX risk concentration and bolster HoldCo USD cash.',
          baseVotes: 1580,
        },
        {
          id: 'selective-jv',
          label: 'Pivot to TowerCo & Wholesale JVs Only',
          rationale: 'Retain spectrum optionality without direct capex burden.',
          baseVotes: 620,
        },
        {
          id: 'hold',
          label: 'Against · Defend Pan-African Footprint',
          rationale: 'Preserve long-term subscriber growth across all regions.',
          baseVotes: 290,
        },
      ],
    },
  ],
};

export function getPollsForCorporation(corporation: Corporation): GovernancePoll[] {
  const custom = CORPORATION_SPECIFIC_POLLS[corporation.id];
  if (custom) {
    return custom.map((p) => ({
      ...p,
      corporationId: corporation.id,
    }));
  }

  const leadSub =
    corporation.entities.find((e) => e.type === 'subsidiary')?.name ??
    `${corporation.shortName} Operating Units`;
  const isSA = corporation.country === 'South Africa';

  return [
    {
      id: `${corporation.id}-poll-capital`,
      corporationId: corporation.id,
      category: 'Capital Strategy',
      resolutionCode: 'RES-01',
      title: `${corporation.shortName} Capital Allocation: Expansion vs Shareholder Returns`,
      summary: `Advise the board on deploying FY2027 free cash flow across ${leadSub} organic growth versus dividend & buyback acceleration.`,
      closingLabel: isSA ? 'JSE Proxy Advisory · FY2027' : 'Annual Proxy Consultation · 2027',
      options: [
        {
          id: 'balanced',
          label: 'Balanced 50/50 Growth CapEx & Buybacks',
          rationale: `Sustain ${corporation.sector} leadership while returning excess FCF.`,
          baseVotes: 1340,
        },
        {
          id: 'return-heavy',
          label: 'Prioritize Debt Reduction & Special Dividends',
          rationale: 'Strengthen credit cushion and lift near-term shareholder yield.',
          baseVotes: 890,
        },
        {
          id: 'ma-expansion',
          label: 'Authorize Bolt-On M&A Expansion Pool',
          rationale: 'Expand adjacent regional footprint while valuations remain disciplined.',
          baseVotes: 510,
        },
      ],
    },
    {
      id: `${corporation.id}-poll-governance`,
      corporationId: corporation.id,
      category: 'Governance',
      resolutionCode: 'RES-02',
      title: 'Board Independence & Audit Committee Rotation Mandate',
      summary: `Proposal to raise independent non-executive director threshold above 65% and cap audit chair tenure at 9 years.`,
      closingLabel: 'AGM Governance Ballot · 2027',
      options: [
        {
          id: 'approve-ind',
          label: 'For · Adopt 65%+ Independence Standard',
          rationale: 'Aligns board oversight with OECD and institutional stewardship benchmarks.',
          baseVotes: 1560,
        },
        {
          id: 'amend-tenure',
          label: 'Amend · Allow Staggered 12-Year Transition',
          rationale: 'Preserve institutional continuity across complex subsidiary operations.',
          baseVotes: 610,
        },
        {
          id: 'against-cap',
          label: 'Against · Retain Current Charter Rules',
          rationale: 'Avoid mandatory turnover during critical multi-year initiatives.',
          baseVotes: 280,
        },
      ],
    },
    {
      id: `${corporation.id}-poll-risk`,
      corporationId: corporation.id,
      category: 'Risk & Regulatory',
      resolutionCode: 'RES-03',
      title: 'Cross-Border AML, Tax Nexus & Supply Chain Disclosure Audit',
      summary: `Mandate annual third-party verification of Pillar Two tax alignment and supplier sanctions screening across ${corporation.country} and global hubs.`,
      closingLabel: 'Risk Committee Resolution · 2027',
      options: [
        {
          id: 'full-assurance',
          label: 'For · Full Third-Party Reasonable Assurance',
          rationale: 'Reduces regulatory penalty tail-risk and improves ESG rating grade.',
          baseVotes: 1410,
        },
        {
          id: 'limited-review',
          label: 'Approve Internal Audit Committee Attestation',
          rationale: 'Contain external compliance fees while maintaining board visibility.',
          baseVotes: 730,
        },
        {
          id: 'abstain-audit',
          label: 'Abstain · Pending Statutory Harmonization',
          rationale: 'Await finalized international reporting rules before expanding scope.',
          baseVotes: 210,
        },
      ],
    },
  ];
}

export function computePollWithUserVote(
  poll: GovernancePoll,
  userSelection: { optionId: string; persona: VoterPersona } | null
): ComputedPollState {
  const personaMeta =
    VOTER_PERSONAS.find((p) => p.id === userSelection?.persona) ?? VOTER_PERSONAS[0];
  const addedWeight = userSelection ? personaMeta.weight : 0;

  const rawOptions = poll.options.map((opt) => {
    const isUserChoice = userSelection?.optionId === opt.id;
    const votes = opt.baseVotes + (isUserChoice ? addedWeight : 0);
    return {
      ...opt,
      votes,
      isUserChoice,
    };
  });

  const totalVotes = rawOptions.reduce((sum, o) => sum + o.votes, 0);

  const computedOptions: ComputedPollOption[] = rawOptions.map((o) => ({
    ...o,
    sharePct:
      totalVotes > 0 ? Math.round((o.votes / totalVotes) * 1000) / 10 : 0,
  }));

  const sortedByVotes = [...computedOptions].sort((a, b) => b.votes - a.votes);
  const leadingOption = sortedByVotes[0];
  const runnerUp = sortedByVotes[1];

  let quorumStatus: ComputedPollState['quorumStatus'] = 'Majority Lead';
  if (leadingOption.sharePct >= 60) {
    quorumStatus = 'Supermajority';
  } else if (runnerUp && leadingOption.sharePct - runnerUp.sharePct < 8) {
    quorumStatus = 'Contested Split';
  }

  return {
    ...poll,
    totalVotes,
    userSelectedOptionId: userSelection?.optionId ?? null,
    leadingOption,
    quorumStatus,
    computedOptions,
  };
}
