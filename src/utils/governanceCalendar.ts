import type { Corporation } from '../types/corporate.ts';

export type GovernanceEventCategory =
  | 'board-meeting'
  | 'shareholder-vote'
  | 'agm';

export interface GovernanceCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  displayDate: string;
  monthLabel: string;
  daysFromReference: number;
  category: GovernanceEventCategory;
  categoryLabel: string;
  title: string;
  locationOrFormat: string;
  presidingOfficer: string;
  presidingEntityId?: string;
  quorumOrThreshold: string;
  agendaItems: string[];
  summary: string;
}

export interface GovernanceCalendarModel {
  corporationId: string;
  corporationName: string;
  referenceDateLabel: string;
  fiscalYearEnd: string;
  events: GovernanceCalendarEvent[];
  nextEvent: GovernanceCalendarEvent | null;
  countsByCategory: Record<GovernanceEventCategory, number>;
  primaryOfficerName: string;
  primaryOfficerEntityId?: string;
}

interface RawCalendarSeed {
  offsetDays: number;
  date: string;
  category: GovernanceEventCategory;
  title: string;
  locationOrFormat: string;
  quorumOrThreshold: string;
  agendaItems: string[];
  summary: string;
  preferRole?: 'board' | 'executive';
}

const REFERENCE_DATE_ISO = '2026-12-01';

const CATEGORY_LABELS: Record<GovernanceEventCategory, string> = {
  'board-meeting': 'Board Meeting',
  'shareholder-vote': 'Shareholder Vote',
  agm: 'Annual General Meeting',
};

const CORP_GOVERNANCE_SCHEDULES: Record<
  string,
  { fiscalYearEnd: string; seeds: RawCalendarSeed[] }
> = {
  alphabet: {
    fiscalYearEnd: 'Dec 31',
    seeds: [
      {
        offsetDays: 14,
        date: '2026-12-15',
        category: 'board-meeting',
        title: 'Q4 AI CapEx & Cloud Budget Board Review',
        locationOrFormat: 'Mountain View, CA · Executive Session',
        quorumOrThreshold: 'Majority Independent Directors',
        agendaItems: ['2027 TPU/Data-Center CapEx authorization', 'DOJ Search remedy compliance briefing'],
        summary: 'Full board review of 2027 capital expenditure envelope and regulatory litigation milestones.',
        preferRole: 'board',
      },
      {
        offsetDays: 64,
        date: '2027-02-03',
        category: 'board-meeting',
        title: 'FY2026 Form 10\u2011K Audit & Risk Sign-Off',
        locationOrFormat: 'Mountain View, CA · Audit Committee',
        quorumOrThreshold: '100% Independent Audit Committee',
        agendaItems: ['FY2026 audited financials approval', 'Cybersecurity & AI safety attestation'],
        summary: 'Audit committee sign-off on annual SEC Form 10-K filing and dividend capital return.',
        preferRole: 'board',
      },
      {
        offsetDays: 142,
        date: '2027-04-22',
        category: 'shareholder-vote',
        title: 'Proxy Statement Record & Class A/B E-Voting Open',
        locationOrFormat: 'Broadridge ProxyVote · Electronic Ballot',
        quorumOrThreshold: '50% Combined Voting Power',
        agendaItems: ['Director slate ratification', 'Executive Say-on-Pay advisory vote', 'AI ethics disclosure proposals'],
        summary: 'Proxy ballot window opens covering director elections and dual-class shareholder proposals.',
        preferRole: 'board',
      },
      {
        offsetDays: 185,
        date: '2027-06-04',
        category: 'agm',
        title: '2027 Annual Meeting of Stockholders',
        locationOrFormat: 'Mountain View, CA · Virtual Webcast',
        quorumOrThreshold: 'Simple Majority (Class B 10x Weight)',
        agendaItems: ['Formal proxy ballot certification', 'CEO Sundar Pichai strategic address', 'Auditor ratification'],
        summary: 'Annual statutory stockholder meeting certifying board elections and capital-allocation mandates.',
        preferRole: 'executive',
      },
      {
        offsetDays: 258,
        date: '2027-08-16',
        category: 'board-meeting',
        title: 'Mid-Year Waymo & DeepMind Governance Review',
        locationOrFormat: 'London, UK · Hybrid Board Session',
        quorumOrThreshold: '2/3 Board Quorum',
        agendaItems: ['Other Bets external capital check-in', 'EU DMA & UK CMA compliance review'],
        summary: 'Mid-year subsidiary oversight covering autonomous fleet scaling and frontier model governance.',
        preferRole: 'board',
      },
      {
        offsetDays: 318,
        date: '2027-10-15',
        category: 'shareholder-vote',
        title: 'Omnibus Equity Incentive Plan Amendment Ballot',
        locationOrFormat: 'Electronic Shareholder Consent Window',
        quorumOrThreshold: 'Majority of Votes Cast',
        agendaItems: ['AI research retention pool sizing', 'Share repurchase offset authorization'],
        summary: 'Special shareholder ballot reviewing RSU dilution limits and buyback pacing.',
        preferRole: 'executive',
      },
    ],
  },
  sasol: {
    fiscalYearEnd: 'Jun 30',
    seeds: [
      {
        offsetDays: 10,
        date: '2026-12-11',
        category: 'agm',
        title: '2026 Adjourned Climate & Remuneration AGM Vote',
        locationOrFormat: 'Sandton, Johannesburg · Hybrid JSE/NYSE',
        quorumOrThreshold: '75% Special / 50% Ordinary',
        agendaItems: ['Non-binding Say-on-Climate resolution', 'Remuneration policy approval', 'B-BBEE Khanyisa review'],
        summary: 'Annual shareholder assembly under JSE King IV governance rules and Say-on-Climate mandate.',
        preferRole: 'board',
      },
      {
        offsetDays: 82,
        date: '2027-02-21',
        category: 'board-meeting',
        title: 'FY27 Interim Results & Deleveraging Board Meeting',
        locationOrFormat: 'Sasol Place, Sandton · Boardroom',
        quorumOrThreshold: 'Majority Independent Board',
        agendaItems: ['Net-debt covenant headroom review', 'Secunda 750MW renewable PPA milestones'],
        summary: 'Interim financial approval and capital allocation assessment between SA Synfuels and U.S. Chemicals.',
        preferRole: 'executive',
      },
      {
        offsetDays: 158,
        date: '2027-05-08',
        category: 'board-meeting',
        title: 'Safety, Social & Ethics Committee Mid-Year Audit',
        locationOrFormat: 'Secunda / Sandton · Hybrid Session',
        quorumOrThreshold: 'Committee Quorum (4 Directors)',
        agendaItems: ['Secunda Scope 1 decarbonization roadmap', 'Mozambique Temane PSA gas reserves audit'],
        summary: 'Statutory King IV committee oversight on environmental compliance and upstream gas supply.',
        preferRole: 'board',
      },
      {
        offsetDays: 263,
        date: '2027-08-21',
        category: 'board-meeting',
        title: 'FY2027 Integrated Report & SEC 20-F Sign-Off',
        locationOrFormat: 'Sandton, Johannesburg · Audit & Risk',
        quorumOrThreshold: 'Full Board Attendance',
        agendaItems: ['FY27 audited financial statements', 'Dividend resumption trigger evaluation'],
        summary: 'Annual financial statements sign-off for dual JSE and NYSE Form 20-F reporting.',
        preferRole: 'board',
      },
      {
        offsetDays: 304,
        date: '2027-10-01',
        category: 'shareholder-vote',
        title: 'JSE & ADR Proxy Electronic Voting Window',
        locationOrFormat: 'Computershare / JPMorgan ADR Portal',
        quorumOrThreshold: '25% Issued Share Quorum',
        agendaItems: ['Director rotation re-elections', 'General authority to repurchase shares', 'Climate transition vote'],
        summary: 'Pre-AGM electronic proxy voting window for South African institutional and ADR holders.',
        preferRole: 'board',
      },
      {
        offsetDays: 350,
        date: '2027-11-16',
        category: 'agm',
        title: '2027 Sasol Annual General Meeting',
        locationOrFormat: 'Sasol Place, Sandton · Hybrid Event',
        quorumOrThreshold: '50% Ordinary / 75% Special',
        agendaItems: ['CEO Simon Baloyi operations update', 'Board election results', 'ESG target assurance'],
        summary: 'Flagship annual general meeting covering Secunda transition progress and balance-sheet health.',
        preferRole: 'executive',
      },
    ],
  },
  stellantis: {
    fiscalYearEnd: 'Dec 31',
    seeds: [
      {
        offsetDays: 17,
        date: '2026-12-18',
        category: 'board-meeting',
        title: 'Q4 North America Turnaround & CapEx Board Session',
        locationOrFormat: 'Amsterdam, Netherlands · Boardroom',
        quorumOrThreshold: 'Majority Non-Executive Directors',
        agendaItems: ['U.S. dealer inventory normalization', 'ACC European gigafactory capital pacing'],
        summary: 'Year-end strategic review of North American retail margins and European EV launch cadence.',
        preferRole: 'board',
      },
      {
        offsetDays: 78,
        date: '2027-02-17',
        category: 'board-meeting',
        title: 'FY2026 Annual Accounts & Dividend Proposal Sign-Off',
        locationOrFormat: 'Hoofddorp, Netherlands',
        quorumOrThreshold: '2/3 Dutch Civil Code Quorum',
        agendaItems: ['FY26 IFRS consolidated results', 'Proposed ordinary dividend & share buyback'],
        summary: 'Approval of full-year financial accounts and capital return proposals prior to AGM notice.',
        preferRole: 'board',
      },
      {
        offsetDays: 118,
        date: '2027-03-29',
        category: 'shareholder-vote',
        title: 'Dutch AGM Proxy & Loyalty Voting Registration',
        locationOrFormat: 'Euronext / NYSE Proxy Platform',
        quorumOrThreshold: 'No Statutory Minimum Quorum',
        agendaItems: ['Loyalty voting A-share verification', 'Remuneration report advisory ballot', 'Board mandate renewals'],
        summary: 'Shareholder e-voting window incorporating Exor, Peugeot 1810, and Bpifrance loyalty shares.',
        preferRole: 'board',
      },
      {
        offsetDays: 136,
        date: '2027-04-16',
        category: 'agm',
        title: '2027 Stellantis Annual General Meeting',
        locationOrFormat: 'Amsterdam, Netherlands · Hybrid',
        quorumOrThreshold: 'Simple Majority Votes Cast',
        agendaItems: ['2026 dividend distribution vote', 'CEO strategic outlook', 'Dutch Governance Code compliance'],
        summary: 'Annual Dutch statutory general meeting of shareholders across NYSE, Milan, and Paris listings.',
        preferRole: 'executive',
      },
      {
        offsetDays: 235,
        date: '2027-07-24',
        category: 'board-meeting',
        title: 'H1 2027 Margin & Leapmotor JV Oversight Board',
        locationOrFormat: 'Auburn Hills, MI · Hybrid Session',
        quorumOrThreshold: 'Majority Board Quorum',
        agendaItems: ['H1 financial release review', 'Leapmotor International European ramp audit'],
        summary: 'Mid-year financial review and international EV joint-venture checkpoint.',
        preferRole: 'executive',
      },
      {
        offsetDays: 314,
        date: '2027-10-11',
        category: 'shareholder-vote',
        title: 'Extraordinary Capital Allocation & Buyback Ballot',
        locationOrFormat: 'EGM Electronic Proxy Window',
        quorumOrThreshold: '50% Votes Cast',
        agendaItems: ['18-month share buyback renewal', 'Battery JV guarantee authorization'],
        summary: 'Shareholder authorization for treasury-share cancellation and industrial JV financing.',
        preferRole: 'board',
      },
    ],
  },
};

function formatShortDisplayDate(isoDate: string): { displayDate: string; monthLabel: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const mon = months[(m ?? 1) - 1] ?? 'Jan';
  return {
    displayDate: `${mon} ${d}, ${y}`,
    monthLabel: `${mon} '${String(y).slice(-2)}`,
  };
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00Z`);
  const to = Date.parse(`${toIso}T00:00:00Z`);
  return Math.max(0, Math.round((to - from) / 86400000));
}

function buildGenericSchedule(corporation: Corporation): {
  fiscalYearEnd: string;
  seeds: RawCalendarSeed[];
} {
  const isSouthAfrica = corporation.country === 'South Africa';
  const isJapan = corporation.country === 'Japan';
  const hqCity = corporation.headquarters;

  if (isSouthAfrica) {
    return {
      fiscalYearEnd: 'Jun 30 / Dec 31',
      seeds: [
        {
          offsetDays: 18,
          date: '2026-12-19',
          category: 'board-meeting',
          title: `Q4 ${corporation.shortName} Risk & Capital Board Review`,
          locationOrFormat: `${hqCity} · Boardroom`,
          quorumOrThreshold: 'Majority Independent Board',
          agendaItems: ['2027 capital & liquidity budget', 'King IV compliance & ESG target tracking'],
          summary: `Year-end board strategy and capital allocation review for ${corporation.shortName}.`,
          preferRole: 'board',
        },
        {
          offsetDays: 84,
          date: '2027-02-23',
          category: 'board-meeting',
          title: 'Annual Results & Dividend Declaration Board',
          locationOrFormat: `${hqCity} · Audit Committee`,
          quorumOrThreshold: '100% Audit Committee Quorum',
          agendaItems: ['SENS results release sign-off', 'Final dividend & capital distribution approval'],
          summary: 'Board and Audit Committee approval of audited financial statements for JSE SENS release.',
          preferRole: 'board',
        },
        {
          offsetDays: 129,
          date: '2027-04-09',
          category: 'shareholder-vote',
          title: 'JSE Proxy Electronic Voting & Remuneration Ballot',
          locationOrFormat: 'Strate / Computershare Electronic Proxy',
          quorumOrThreshold: '25% Issued Share Quorum',
          agendaItems: ['Non-binding Say-on-Pay vote', 'Independent director rotation', 'General share buyback authority'],
          summary: 'Shareholder e-voting window open for institutional asset managers including PIC and minority holders.',
          preferRole: 'board',
        },
        {
          offsetDays: 162,
          date: '2027-05-12',
          category: 'agm',
          title: `2027 ${corporation.shortName} Annual General Meeting`,
          locationOrFormat: `${hqCity} · Hybrid JSE Shareholder Forum`,
          quorumOrThreshold: '50% Ordinary / 75% Special',
          agendaItems: ['CEO operational review', 'Ordinary & special resolution certification', 'Social & Ethics report'],
          summary: `Statutory annual general meeting of ${corporation.name} shareholders under South African Companies Act.`,
          preferRole: 'executive',
        },
        {
          offsetDays: 248,
          date: '2027-08-06',
          category: 'board-meeting',
          title: 'Mid-Year Subsidiary & Regulatory Risk Review',
          locationOrFormat: `${hqCity} · Executive & Board Session`,
          quorumOrThreshold: 'Majority Board Quorum',
          agendaItems: ['Interim trading performance review', 'Subsidiary expansion & M&A pipeline check'],
          summary: 'Mid-year governance oversight across domestic South African and cross-border operating units.',
          preferRole: 'executive',
        },
        {
          offsetDays: 312,
          date: '2027-10-09',
          category: 'shareholder-vote',
          title: 'B-BBEE & Capital Authority Special Shareholder Vote',
          locationOrFormat: 'Electronic General Meeting Ballot',
          quorumOrThreshold: '75% Special Resolution Threshold',
          agendaItems: ['Empowerment & subsidiary stake alignment', 'Debt-facility headroom extension'],
          summary: 'Special shareholder consent ballot for structural capital and empowerment mandates.',
          preferRole: 'board',
        },
      ],
    };
  }

  if (isJapan) {
    return {
      fiscalYearEnd: 'Mar 31',
      seeds: [
        {
          offsetDays: 16,
          date: '2026-12-17',
          category: 'board-meeting',
          title: `FY27 Q3 Strategy & Electrification Board Review`,
          locationOrFormat: `${hqCity} · Global HQ`,
          quorumOrThreshold: 'Majority Statutory Directors',
          agendaItems: ['EV & battery CapEx progress', 'Cross-shareholding unwind review'],
          summary: `Quarterly board review of operational targets and keiretsu capital efficiency.`,
          preferRole: 'board',
        },
        {
          offsetDays: 128,
          date: '2027-04-08',
          category: 'board-meeting',
          title: 'FY2027 Full-Year Financial & Dividend Sign-Off',
          locationOrFormat: `${hqCity} · Board & Audit Committee`,
          quorumOrThreshold: 'Full Board Quorum',
          agendaItems: ['FY27 TSE earnings approval', 'Annual dividend & share repurchase allocation'],
          summary: 'Approval of Japanese GAAP / IFRS annual earnings following March 31 fiscal close.',
          preferRole: 'executive',
        },
        {
          offsetDays: 170,
          date: '2027-05-20',
          category: 'shareholder-vote',
          title: 'TSE Electronic Proxy & Director Slate Voting',
          locationOrFormat: 'ICJ Electronic Voting Platform',
          quorumOrThreshold: '1/3 Voting Rights Quorum',
          agendaItems: ['Board Chair & CEO re-election', 'Outside independent director appointments'],
          summary: 'Institutional and retail shareholder voting window ahead of June Japanese AGM season.',
          preferRole: 'board',
        },
        {
          offsetDays: 199,
          date: '2027-06-18',
          category: 'agm',
          title: `2027 ${corporation.shortName} Ordinary General Meeting`,
          locationOrFormat: `${hqCity} · Hybrid Shareholder Assembly`,
          quorumOrThreshold: 'Simple Majority Votes Cast',
          agendaItems: ['Management strategy Q&A', 'Board slate ratification', 'Capital efficiency briefing'],
          summary: `Annual Ordinary General Meeting of Shareholders under Japan Companies Act.`,
          preferRole: 'executive',
        },
        {
          offsetDays: 274,
          date: '2027-09-01',
          category: 'board-meeting',
          title: 'Mid-Year Affiliate Governance & Supply Chain Audit',
          locationOrFormat: `${hqCity} · Risk Committee`,
          quorumOrThreshold: 'Majority Independent Outside Directors',
          agendaItems: ['Affiliate quality compliance audit', 'Global tariff & FX hedging check'],
          summary: 'Oversight session covering subsidiary compliance and global supply-chain resilience.',
          preferRole: 'board',
        },
        {
          offsetDays: 325,
          date: '2027-10-22',
          category: 'shareholder-vote',
          title: 'Interim Capital Policy & Strategic Stake Ballot',
          locationOrFormat: 'Electronic Proxy Consent',
          quorumOrThreshold: '50% Votes Cast',
          agendaItems: ['Interim dividend authorization', 'Strategic partner equity adjustment'],
          summary: 'Shareholder voting session on capital return and strategic cross-holding adjustments.',
          preferRole: 'board',
        },
      ],
    };
  }

  return {
    fiscalYearEnd: 'Dec 31',
    seeds: [
      {
        offsetDays: 15,
        date: '2026-12-16',
        category: 'board-meeting',
        title: `Q4 ${corporation.shortName} 2027 Budget & Risk Board`,
        locationOrFormat: `${hqCity} · Boardroom`,
        quorumOrThreshold: 'Majority Independent Directors',
        agendaItems: ['FY2027 operating plan & CapEx', 'Regulatory & geopolitical risk assessment'],
        summary: `Year-end full board meeting approving ${corporation.shortName} 2027 capital allocation.`,
        preferRole: 'board',
      },
      {
        offsetDays: 76,
        date: '2027-02-15',
        category: 'board-meeting',
        title: 'FY2026 Audited Financial Statements Sign-Off',
        locationOrFormat: `${hqCity} · Audit Committee`,
        quorumOrThreshold: '100% Independent Audit Quorum',
        agendaItems: ['FY26 full-year earnings release', 'Dividend & share repurchase recommendation'],
        summary: 'Audit committee and full board approval of annual statutory filings.',
        preferRole: 'board',
      },
      {
        offsetDays: 122,
        date: '2027-04-02',
        category: 'shareholder-vote',
        title: 'Annual Proxy Electronic Voting & Say-on-Pay',
        locationOrFormat: `${corporation.exchange} Electronic Proxy Portal`,
        quorumOrThreshold: '50% Outstanding Voting Shares',
        agendaItems: ['Executive compensation advisory vote', 'Board member re-elections', 'ESG disclosure proposals'],
        summary: 'Shareholder ballot period covering executive pay, audit ratification, and board elections.',
        preferRole: 'board',
      },
      {
        offsetDays: 150,
        date: '2027-04-30',
        category: 'agm',
        title: `2027 ${corporation.shortName} Annual General Meeting`,
        locationOrFormat: `${hqCity} · Hybrid Shareholder Meeting`,
        quorumOrThreshold: 'Simple Majority Votes Cast',
        agendaItems: ['Formal proxy results certification', 'Leadership strategic keynote', 'Shareholder Q&A'],
        summary: `Annual statutory meeting of ${corporation.name} shareholders.`,
        preferRole: 'executive',
      },
      {
        offsetDays: 238,
        date: '2027-07-27',
        category: 'board-meeting',
        title: 'Mid-Year Subsidiary & M&A Integration Board Review',
        locationOrFormat: `${hqCity} · Executive & Board Session`,
        quorumOrThreshold: 'Majority Board Quorum',
        agendaItems: ['H1 subsidiary performance check', 'Cross-border M&A & R&D roadmap review'],
        summary: 'Mid-year governance oversight across core operating subsidiaries and joint ventures.',
        preferRole: 'executive',
      },
      {
        offsetDays: 308,
        date: '2027-10-05',
        category: 'shareholder-vote',
        title: 'Capital Return & Equity Plan Authorization Vote',
        locationOrFormat: 'Electronic Shareholder Consent Window',
        quorumOrThreshold: 'Majority of Votes Cast',
        agendaItems: ['Share repurchase mandate renewal', 'Long-term incentive equity authorization'],
        summary: 'Mid-cycle shareholder consent vote on treasury buyback capacity and governance bylaws.',
        preferRole: 'board',
      },
    ],
  };
}

export function buildGovernanceCalendar(corporation: Corporation): GovernanceCalendarModel {
  const boardMembers = corporation.entities.filter((e) => e.type === 'board');
  const executives = corporation.entities.filter((e) => e.type === 'executive');

  const leadChair =
    boardMembers.find((b) => /chair|lead/i.test(b.roleOrSector)) ??
    boardMembers[0] ??
    executives[0];
  const leadCeo =
    executives.find((e) => /ceo|chief executive|president/i.test(e.roleOrSector)) ??
    executives[0] ??
    leadChair;

  const schedule =
    CORP_GOVERNANCE_SCHEDULES[corporation.id] ?? buildGenericSchedule(corporation);

  const countsByCategory: Record<GovernanceEventCategory, number> = {
    'board-meeting': 0,
    'shareholder-vote': 0,
    agm: 0,
  };

  const events: GovernanceCalendarEvent[] = schedule.seeds
    .map((seed, idx) => {
      countsByCategory[seed.category] += 1;
      const officer = seed.preferRole === 'executive' ? leadCeo ?? leadChair : leadChair ?? leadCeo;
      const formatted = formatShortDisplayDate(seed.date);
      return {
        id: `gov-cal-${corporation.id}-${idx}`,
        date: seed.date,
        displayDate: formatted.displayDate,
        monthLabel: formatted.monthLabel,
        daysFromReference: daysBetween(REFERENCE_DATE_ISO, seed.date),
        category: seed.category,
        categoryLabel: CATEGORY_LABELS[seed.category],
        title: seed.title,
        locationOrFormat: seed.locationOrFormat,
        presidingOfficer: officer ? `${officer.name} (${officer.roleOrSector})` : corporation.shortName,
        presidingEntityId: officer?.id,
        quorumOrThreshold: seed.quorumOrThreshold,
        agendaItems: seed.agendaItems,
        summary: seed.summary,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    corporationId: corporation.id,
    corporationName: corporation.shortName,
    referenceDateLabel: 'Dec 1, 2026',
    fiscalYearEnd: schedule.fiscalYearEnd,
    events,
    nextEvent: events[0] ?? null,
    countsByCategory,
    primaryOfficerName: leadChair?.name ?? leadCeo?.name ?? corporation.shortName,
    primaryOfficerEntityId: leadChair?.id ?? leadCeo?.id,
  };
}
