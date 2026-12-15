export type ConflictSectorCategory =
  | 'Cloud & AI Compute'
  | 'Military AI & Intelligence'
  | 'Defense & Aerospace'
  | 'Infrastructure & Energy';

export type ConflictOversightStatus =
  | 'UN / NGO Investigation'
  | 'Public Defense Contract'
  | 'Active Litigation / ICJ Context'
  | 'Investor Divestment Review';

export interface ConflictExternalReference {
  label: string;
  publisher: string;
  url: string;
}

export interface ConflictAccountabilityRecord {
  id: string;
  companyName: string;
  ticker?: string;
  /** Optional Consortia corporation ID when tracked in the live graph */
  linkedCorporationId?: string;
  /** Optional entity IDs inside that corporation */
  linkedEntityIds?: string[];
  sectorCategory: ConflictSectorCategory;
  conflictTheater: string;
  contractOrActivity: string;
  timeframe: string;
  oversightStatus: ConflictOversightStatus;
  /** Explicitly source-attributed findings/allegations from UN, NGO, legal, or journalistic reports */
  reportedConcerns: string;
  /** Explicitly attributed official response or policy position from the company */
  companyResponse: string;
  references: ConflictExternalReference[];
  isCustom?: boolean;
}

export const CONFLICT_WATCH_STORAGE_KEY = 'consortia:conflict-accountability-custom-v1';

/**
 * Balanced, source-attributed public accountability directory documenting
 * UN/OHCHR, ICJ, NGO, investor, and investigative journalism records alongside
 * official corporate statements under the UN Guiding Principles on Business and Human Rights (UNGPs).
 */
export const CONFLICT_ACCOUNTABILITY_RECORDS: ConflictAccountabilityRecord[] = [
  {
    id: 'conflict-microsoft-azure-israel',
    companyName: 'Microsoft Corporation',
    ticker: 'MSFT',
    sectorCategory: 'Cloud & AI Compute',
    conflictTheater: 'Gaza / Israel-Palestine',
    contractOrActivity: 'Azure Cloud Compute, Storage & AI Model Capacity (Israel MoD / IDF)',
    timeframe: '2023-Present',
    oversightStatus: 'UN / NGO Investigation',
    reportedConcerns:
      'Investigative reporting by the Associated Press, +972 Magazine, and The Guardian (2024-2025), alongside briefings cited by UN human rights experts and civil society groups (including the Business & Human Rights Resource Centre), documented expanded Azure cloud storage, compute, and AI API usage by units of the Israel Ministry of Defense during military operations in Gaza, raising International Humanitarian Law (IHL) due-diligence concerns.',
    companyResponse:
      'Microsoft stated in a May 2025 corporate review update that it provides commercial cloud services under its Acceptable Use Policy and AI Code of Conduct, and reported that internal and external reviews had found no evidence to date that Azure or its AI technologies were used to target or harm people in Gaza.',
    references: [
      {
        label: 'UN OHCHR - Business & Human Rights in Conflict Contexts',
        publisher: 'United Nations OHCHR',
        url: 'https://www.ohchr.org/en/business',
      },
      {
        label: 'BHRRC - Tech Sector & Israel/OPT Corporate Accountability Tracker',
        publisher: 'Business & Human Rights Resource Centre',
        url: 'https://www.business-humanrights.org/en/big-issues/natural-resources/conflict-affected-areas/',
      },
      {
        label: 'ICJ - Application of the Genocide Convention (South Africa v. Israel)',
        publisher: 'International Court of Justice',
        url: 'https://www.icj-cij.org/case/192',
      },
    ],
  },
  {
    id: 'conflict-palantir-defense-ai',
    companyName: 'Palantir Technologies Inc.',
    ticker: 'PLTR',
    sectorCategory: 'Military AI & Intelligence',
    conflictTheater: 'Gaza / Israel-Palestine & Ukraine',
    contractOrActivity: 'Strategic Military AI & Targeting Support Software (AIP / Gotham)',
    timeframe: '2023-Present',
    oversightStatus: 'Investor Divestment Review',
    reportedConcerns:
      'Following Palantir’s publicly announced January 2024 strategic partnership with the Israel Ministry of Defense to supply AI platforms for war-related missions, human rights organizations (including Amnesty International and BHRRC) and Nordic institutional asset manager Storebrand (which divested in Oct 2024) cited heightened IHL and human-rights due diligence risks regarding AI-assisted military operations in Gaza and the occupied Palestinian territory.',
    companyResponse:
      'Palantir leadership has publicly affirmed its defense contracts with allied governments including the United States, Israel, and Ukraine, stating that its software is deployed lawfully under U.S. export controls to strengthen defense readiness and operational accuracy for democratic allies.',
    references: [
      {
        label: 'BHRRC - Palantir Technologies Human Rights Inquiries',
        publisher: 'Business & Human Rights Resource Centre',
        url: 'https://www.business-humanrights.org/en/companies/palantir-technologies/',
      },
      {
        label: 'Amnesty International - Automated Systems & IHL Briefing',
        publisher: 'Amnesty International',
        url: 'https://www.amnesty.org/en/what-we-do/technology/',
      },
      {
        label: 'UN Special Rapporteur on OPT - Corporate Complicity Reports',
        publisher: 'United Nations OHCHR',
        url: 'https://www.ohchr.org/en/special-procedures/sr-palestine',
      },
    ],
  },
  {
    id: 'conflict-alphabet-google-nimbus',
    companyName: 'Alphabet Inc. (Google Cloud)',
    ticker: 'GOOGL',
    linkedCorporationId: 'alphabet',
    linkedEntityIds: ['alpha-root', 'alpha-google', 'alpha-gcp'],
    sectorCategory: 'Cloud & AI Compute',
    conflictTheater: 'Gaza / Israel-Palestine',
    contractOrActivity: 'Project Nimbus Sovereign Cloud & AI Services ($1.2B Joint Contract)',
    timeframe: '2021-Present',
    oversightStatus: 'UN / NGO Investigation',
    reportedConcerns:
      'Human Rights Watch, Amnesty International, and UN human rights mandate holders have questioned the adequacy of human-rights due diligence for Project Nimbus-a $1.2B public-sector cloud contract shared by Google Cloud and AWS-amid reporting by TIME and +972 Magazine alleging direct cloud provisioning to Israeli defense agencies.',
    companyResponse:
      'Google has stated that Project Nimbus is directed at civilian Israeli government ministries (finance, healthcare, transportation, and education), that work is not directed at highly sensitive, classified, or military workloads relevant to weapons or intelligence services, and that all customers must comply with its Terms of Service and Acceptable Use Policy.',
    references: [
      {
        label: 'Human Rights Watch - Technology & Armed Conflict',
        publisher: 'Human Rights Watch',
        url: 'https://www.hrw.org/topic/technology-and-rights',
      },
      {
        label: 'BHRRC - Project Nimbus Corporate Responses',
        publisher: 'Business & Human Rights Resource Centre',
        url: 'https://www.business-humanrights.org/en/latest-news/project-nimbus/',
      },
      {
        label: 'UN OHCHR - Guiding Principles on Business and Human Rights',
        publisher: 'United Nations OHCHR',
        url: 'https://www.ohchr.org/en/publications/reference-publications/guiding-principles-business-and-human-rights',
      },
    ],
  },
  {
    id: 'conflict-amazon-aws-nimbus',
    companyName: 'Amazon.com, Inc. (AWS)',
    ticker: 'AMZN',
    sectorCategory: 'Cloud & AI Compute',
    conflictTheater: 'Gaza / Israel-Palestine',
    contractOrActivity: 'Project Nimbus AWS Cloud Infrastructure & Sovereign Region',
    timeframe: '2021-Present',
    oversightStatus: 'Public Defense Contract',
    reportedConcerns:
      'Civil society organizations and shareholder resolution filers have called on Amazon Web Services to publish an independent human-rights impact assessment on Project Nimbus and sovereign cloud infrastructure in Israel to verify compliance with UNGP heightened due-diligence standards in conflict-affected areas.',
    companyResponse:
      'Amazon has stated that AWS focuses on making the benefits of cloud technology widely available to commercial and public-sector customers across the region, while enforcing its AWS Acceptable Use Policy and applicable international export laws.',
    references: [
      {
        label: 'BHRRC - Amazon & Conflict-Zone Due Diligence',
        publisher: 'Business & Human Rights Resource Centre',
        url: 'https://www.business-humanrights.org/en/companies/amazon/',
      },
      {
        label: 'UN OHCHR - Heightened Human Rights Due Diligence Guide',
        publisher: 'United Nations OHCHR',
        url: 'https://www.ohchr.org/en/business/working-group',
      },
    ],
  },
  {
    id: 'conflict-airbus-defense-exports',
    companyName: 'Airbus SE (Airbus Defence & Space)',
    ticker: 'AIR.PA',
    linkedCorporationId: 'airbus',
    linkedEntityIds: ['airbus-root', 'airbus-defence'],
    sectorCategory: 'Defense & Aerospace',
    conflictTheater: 'Yemen / Middle East & Export Control Reviews',
    contractOrActivity: 'Military Aircraft Components, Maintenance & Satellite Imagery',
    timeframe: '2018-Present',
    oversightStatus: 'Active Litigation / ICJ Context',
    reportedConcerns:
      'European NGOs (including ECCHR and Amnesty International) and UN Group of Eminent Experts reports examined European defense consortium exports-including Eurofighter Typhoon maintenance and aircraft components-for potential IHL risks in the Yemen conflict and broader Middle East export-licensing reviews.',
    companyResponse:
      'Airbus states that all defense exports strictly require prior authorization from national export-control authorities under the EU Common Position on Arms Exports and the Arms Trade Treaty (ATT), and maintains internal export-compliance governance.',
    references: [
      {
        label: 'ECCHR - European Arms Exports & IHL Accountability',
        publisher: 'European Center for Constitutional and Human Rights',
        url: 'https://www.ecchr.eu/en/topic/arms-exports/',
      },
      {
        label: 'SIPRI - Arms Transfers & Export Control Database',
        publisher: 'Stockholm International Peace Research Institute',
        url: 'https://www.sipri.org/databases/armstransfers',
      },
    ],
  },
  {
    id: 'conflict-lockheed-rtx-munitions',
    companyName: 'Lockheed Martin / RTX (Defense Primes)',
    ticker: 'LMT / RTX',
    sectorCategory: 'Defense & Aerospace',
    conflictTheater: 'Gaza / Israel-Palestine & Yemen',
    contractOrActivity: 'F-35 Fighter Sustainment & Precision-Guided Munitions Supply',
    timeframe: '2023-Present',
    oversightStatus: 'Active Litigation / ICJ Context',
    reportedConcerns:
      'UN independent experts (June 2024), Amnesty International munitions-remnant investigations, and Dutch/UK appellate court proceedings (including the Feb 2024 Netherlands Court of Appeal F-35 parts export ruling) cited clear risk of serious IHL violations linked to weapons transfers and fighter-jet component supply chains.',
    companyResponse:
      'Defense contractors state that all international military aircraft and munitions deliveries occur strictly under U.S. government Foreign Military Sales (FMS) authorizations and allied sovereign defense treaties subject to government oversight.',
    references: [
      {
        label: 'UN OHCHR - Arms Transfers to Israel & IHL Legal Obligations',
        publisher: 'United Nations OHCHR',
        url: 'https://www.ohchr.org/en/press-releases/2024/06/states-and-companies-must-end-arms-transfers-israel-immediately-or-risk',
      },
      {
        label: 'ICJ - Advisory & Provisional Orders Archive',
        publisher: 'International Court of Justice',
        url: 'https://www.icj-cij.org/cases',
      },
    ],
  },
  {
    id: 'conflict-siemens-infrastructure',
    companyName: 'Siemens AG / Siemens Energy',
    ticker: 'SIE.DE',
    linkedCorporationId: 'siemens',
    linkedEntityIds: ['siem-root', 'siem-energy'],
    sectorCategory: 'Infrastructure & Energy',
    conflictTheater: 'Occupied Palestinian Territory / Regional Grid',
    contractOrActivity: 'Cross-Border High-Voltage Grid & Transit Infrastructure Contracts',
    timeframe: '2020-Present',
    oversightStatus: 'UN / NGO Investigation',
    reportedConcerns:
      'Human rights groups and UN OHCHR corporate-activity monitoring frameworks have urged European infrastructure suppliers involved in regional grid interconnectors and rail modernization to conduct heightened UNGP assessments ensuring infrastructure does not entrench unlawful territorial annexations.',
    companyResponse:
      'Siemens maintains a Human Rights Policy aligned with the UN Guiding Principles on Business and Human Rights and OECD Guidelines, emphasizing environmental and human-rights risk screening across major infrastructure tenders.',
    references: [
      {
        label: 'UN OHCHR - Database on Business Activities in OPT',
        publisher: 'United Nations OHCHR',
        url: 'https://www.ohchr.org/en/hr-bodies/hrc/regular-sessions/session31/database-hrc3136',
      },
      {
        label: 'OECD Guidelines for Multinational Enterprises',
        publisher: 'OECD',
        url: 'https://mneguidelines.oecd.org/',
      },
    ],
  },
];
