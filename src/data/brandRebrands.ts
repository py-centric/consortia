import type { SocialMediaHandle } from './socialHandles';

export type BrandRebrandIndustry =
  | 'Automotive'
  | 'Food & Beverage'
  | 'Technology'
  | 'Luxury & Apparel'
  | 'Telecom & Aerospace';

export type BrandRebrandScope =
  | 'Total Identity Overhaul'
  | 'Logo & Wordmark Refresh'
  | 'Corporate Renaming'
  | 'Digital Flat Modernization'
  | 'Heritage Revival';

export interface BrandRebrandMilestone {
  id: string;
  year: number;
  displayDate: string;
  eraTitle: string;
  scope: BrandRebrandScope;
  wordmarkSample: string;
  wordmarkStyle: 'serif' | 'geometric-sans' | 'mixed-case-modern' | 'bold-condensed' | 'monogram';
  paletteBefore: [string, string];
  paletteAfter: [string, string];
  agencyOrLead: string;
  summary: string;
  strategicRationale: string;
  marketReception: string;
  isCustom?: boolean;
}

export interface BrandRebrandProfile {
  id: string;
  brandName: string;
  parentGroup: string;
  linkedCorporationId?: string;
  industry: BrandRebrandIndustry;
  headquarters: string;
  foundedYear: number;
  latestRebrandYear: number;
  taglineCurrent: string;
  overview: string;
  socialHandles: SocialMediaHandle[];
  milestones: BrandRebrandMilestone[];
}

export const BRAND_REBRAND_PROFILES: BrandRebrandProfile[] = [
  {
    id: 'rebrand-jaguar',
    brandName: 'Jaguar',
    parentGroup: 'JLR (Tata Motors)',
    industry: 'Automotive',
    headquarters: 'Coventry, United Kingdom',
    foundedYear: 1922,
    latestRebrandYear: 2024,
    taglineCurrent: 'Copy Nothing',
    overview:
      'One of automotive history’s boldest identity resets: transitioning from heritage British racing green and metallic leaper badges to an ultra-luxury all-electric minimalist visual system.',
    socialHandles: [
      { platform: 'x', handle: '@Jaguar', url: 'https://x.com/Jaguar', verified: true },
      { platform: 'instagram', handle: '@jaguar', url: 'https://instagram.com/jaguar', verified: true },
      { platform: 'linkedin', handle: 'jaguar-land-rover', url: 'https://www.linkedin.com/company/jaguar-land-rover', verified: true },
      { platform: 'youtube', handle: '@Jaguar', url: 'https://www.youtube.com/@Jaguar', verified: true },
    ],
    milestones: [
      {
        id: 'jaguar-1945',
        year: 1945,
        displayDate: 'Mar 1945',
        eraTitle: 'SS Cars Renamed to Jaguar Cars',
        scope: 'Corporate Renaming',
        wordmarkSample: 'JAGUAR',
        wordmarkStyle: 'serif',
        paletteBefore: ['#1F2937', '#9CA3AF'],
        paletteAfter: ['#064E3B', '#D4AF37'],
        agencyOrLead: 'Sir William Lyons',
        summary:
          'Dropped the pre-war Swallow Sidecar ("SS") acronym in favor of the Jaguar model name and introduced the leaping cat hood ornament.',
        strategicRationale:
          'Distance the British automaker permanently from wartime associations while elevating motorsport prestige.',
        marketReception:
          'Widely celebrated; cemented Jaguar as an emblem of British grand touring performance.',
      },
      {
        id: 'jaguar-2012',
        year: 2012,
        displayDate: 'Feb 2012',
        eraTitle: '3D Metallic Leaper & "Alive" Identity',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'JAGUAR',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#111827', '#94A3B8'],
        paletteAfter: ['#0F172A', '#B91C1C'],
        agencyOrLead: 'Spark44 / JLR Design',
        summary:
          'Updated the leaping jaguar into a high-sheen 3D chrome sculpture paired with sharp silver geometric lettering and crimson growler grille badges.',
        strategicRationale:
          'Align with modern aluminum-chassis F-Type and XF product launches targeting German luxury rivals.',
        marketReception:
          'Positive among enthusiasts; preserved strong brand recognition across global dealerships.',
      },
      {
        id: 'jaguar-2024',
        year: 2024,
        displayDate: 'Nov 2024',
        eraTitle: '"Exuberant Modernism" & jaGUar Device Mark',
        scope: 'Total Identity Overhaul',
        wordmarkSample: 'jaGUar',
        wordmarkStyle: 'mixed-case-modern',
        paletteBefore: ['#0F172A', '#9CA3AF'],
        paletteAfter: ['#D97706', '#EC4899'],
        agencyOrLead: 'Gerry McGovern / JLR Creative',
        summary:
          'Replaced the classic chrome leaper and growler with a spaced mixed-case geometric wordmark ("jaGUar"), brass strikethrough "strikethrough" motif, and circular "jr" maker’s mark ahead of Type 00 EV.',
        strategicRationale:
          'Reposition Jaguar from a volume premium brand into a high-margin, low-volume electric ultra-luxury house competing with Bentley and Porsche.',
        marketReception:
          'Highly polarizing viral debate across social media, driving massive global awareness ahead of the Miami Art Week Type 00 concept reveal.',
      },
    ],
  },
  {
    id: 'rebrand-kia',
    brandName: 'Kia',
    parentGroup: 'Hyundai Motor Group',
    industry: 'Automotive',
    headquarters: 'Seoul, South Korea',
    foundedYear: 1944,
    latestRebrandYear: 2021,
    taglineCurrent: 'Movement that inspires',
    overview:
      'A textbook brand turnaround that shed budget-car perceptions by removing "Motors" from its corporate name and unveiling a continuous calligraphic geometric emblem.',
    socialHandles: [
      { platform: 'x', handle: '@Kia', url: 'https://x.com/Kia', verified: true },
      { platform: 'instagram', handle: '@kia', url: 'https://instagram.com/kia', verified: true },
      { platform: 'linkedin', handle: 'kia-worldwide', url: 'https://www.linkedin.com/company/kia-worldwide', verified: true },
      { platform: 'youtube', handle: '@KiaWorldwide', url: 'https://www.youtube.com/@KiaWorldwide', verified: true },
    ],
    milestones: [
      {
        id: 'kia-1994',
        year: 1994,
        displayDate: 'Jan 1994',
        eraTitle: 'Classic Red Oval Emblem',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'KIA',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#1D4ED8', '#E2E8F0'],
        paletteAfter: ['#BB162B', '#FFFFFF'],
        agencyOrLead: 'Kia Corporate Design',
        summary:
          'Introduced the iconic crimson oval framing a stylized sans-serif "KIA" mark as the company expanded aggressively into North America and Europe.',
        strategicRationale:
          'Create an unmistakable, approachable badge for international mass-market export vehicles.',
        marketReception:
          'Strong global recognition over 25+ years, though eventually associated with legacy economy sedans.',
      },
      {
        id: 'kia-2021',
        year: 2021,
        displayDate: 'Jan 2021',
        eraTitle: 'Kia Corporation & Continuous Geometric Emblem',
        scope: 'Total Identity Overhaul',
        wordmarkSample: 'KΛ',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#BB162B', '#FFFFFF'],
        paletteAfter: ['#05141F', '#F8FAFC'],
        agencyOrLead: 'Karim Habib / Kia Design Center',
        summary:
          'Dropped "Motors" from Kia Motors Corporation, retired the red oval, and launched a sharp unbroken calligraphic emblem revealed via a Guinness-record 303-drone pyrotechnic show in Incheon.',
        strategicRationale:
          'Signal the Plan S shift toward dedicated EVs (EV6, EV9), sustainable mobility services, and design-led brand equity.',
        marketReception:
          'Commercial triumph: boosted brand consideration and EV sales significantly, despite humorous initial "KN car" search spikes.',
      },
    ],
  },
  {
    id: 'rebrand-pepsi',
    brandName: 'Pepsi',
    parentGroup: 'PepsiCo, Inc.',
    industry: 'Food & Beverage',
    headquarters: 'Purchase, New York, USA',
    foundedYear: 1898,
    latestRebrandYear: 2023,
    taglineCurrent: 'Thirsty for More',
    overview:
      'Over 125 years of pop-culture visual evolution culminating in a bold 2023 return to an electric-blue, pulse-black globe integrating the wordmark directly inside the iconic stripe.',
    socialHandles: [
      { platform: 'x', handle: '@pepsi', url: 'https://x.com/pepsi', verified: true },
      { platform: 'instagram', handle: '@pepsi', url: 'https://instagram.com/pepsi', verified: true },
      { platform: 'linkedin', handle: 'pepsico', url: 'https://www.linkedin.com/company/pepsico', verified: true },
      { platform: 'youtube', handle: '@Pepsi', url: 'https://www.youtube.com/@Pepsi', verified: true },
      { platform: 'tiktok', handle: '@pepsi', url: 'https://www.tiktok.com/@pepsi', verified: true },
    ],
    milestones: [
      {
        id: 'pepsi-1973',
        year: 1973,
        displayDate: 'Jan 1973',
        eraTitle: 'Boxed Minimalist Red-White-Blue Globe',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'PEPSI',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#B91C1C', '#FEF2F2'],
        paletteAfter: ['#DC2626', '#1D4ED8'],
        agencyOrLead: 'Lippincott & Margulies',
        summary:
          'Simplified the bottle-cap motif into a crisp circular globe with bold uppercase PEPSI typography centered inside the white wave.',
        strategicRationale:
          'Modernize shelf visibility during the height of the Cola Wars and television advertising boom.',
        marketReception:
          'Became the nostalgic benchmark that consumers still recall as the quintessential Pepsi visual mark.',
      },
      {
        id: 'pepsi-2008',
        year: 2008,
        displayDate: 'Oct 2008',
        eraTitle: 'Asymmetric "Smile" Globe & Lowercase Type',
        scope: 'Total Identity Overhaul',
        wordmarkSample: 'pepsi',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#DC2626', '#1D4ED8'],
        paletteAfter: ['#E11D48', '#2563EB'],
        agencyOrLead: 'Arnell Group',
        summary:
          'Separated the thin lowercase wordmark from the globe and tilted the white stripe into an asymmetric "smile" arc tailored per beverage variant.',
        strategicRationale:
          'Project youthful minimalism and unify Diet, Max, and regular Pepsi lines under a single contemporary mark.',
        marketReception:
          'Mixed critical reception; many consumers felt the thin lowercase type lacked punch against Coca-Cola.',
      },
      {
        id: 'pepsi-2023',
        year: 2023,
        displayDate: 'Mar 2023',
        eraTitle: '125th Anniversary Pulse-Black & Electric Blue Revival',
        scope: 'Heritage Revival',
        wordmarkSample: 'PEPSI',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#2563EB', '#E11D48'],
        paletteAfter: ['#0025FF', '#09090B'],
        agencyOrLead: 'PepsiCo Design & Innovation (Mauro Porcini)',
        summary:
          'Restored bold custom uppercase PEPSI lettering inside the white wave, introduced high-contrast electric blue and black accents, and unified Pepsi Zero Sugar as the hero SKU.',
        strategicRationale:
          'Reclaim shelf dominance, tap multi-generational heritage nostalgia, and make Zero Sugar central to the visual identity.',
        marketReception:
          'Broadly praised by design critics and shoppers for restoring confidence and instant recognition.',
      },
    ],
  },
  {
    id: 'rebrand-meta',
    brandName: 'Meta (formerly Facebook)',
    parentGroup: 'Meta Platforms, Inc.',
    industry: 'Technology',
    headquarters: 'Menlo Park, California, USA',
    foundedYear: 2004,
    latestRebrandYear: 2021,
    taglineCurrent: 'The future of connection',
    overview:
      'Renamed the parent holding company from Facebook, Inc. to Meta Platforms to separate corporate identity from the social app and anchor spatial computing and AI investments.',
    socialHandles: [
      { platform: 'x', handle: '@Meta', url: 'https://x.com/Meta', verified: true },
      { platform: 'instagram', handle: '@meta', url: 'https://instagram.com/meta', verified: true },
      { platform: 'linkedin', handle: 'meta', url: 'https://www.linkedin.com/company/meta', verified: true },
    ],
    milestones: [
      {
        id: 'meta-2019',
        year: 2019,
        displayDate: 'Nov 2019',
        eraTitle: 'Corporate All-Caps "FACEBOOK" Umbrella Mark',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'FACEBOOK',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#1877F2', '#FFFFFF'],
        paletteAfter: ['#1E293B', '#3B82F6'],
        agencyOrLead: 'Saffron / Facebook Brand Team',
        summary:
          'Created a distinct uppercase parent wordmark with adaptive color gradients for Instagram, WhatsApp, and Oculus ownership attribution.',
        strategicRationale:
          'Clarify parent-company ownership across the family of apps without changing the core blue Facebook app icon.',
        marketReception:
          'Seen as a transitional governance step before a more decisive corporate name separation.',
      },
      {
        id: 'meta-2021',
        year: 2021,
        displayDate: 'Oct 2021',
        eraTitle: 'Meta Platforms & Continuous 3D Infinity Loop',
        scope: 'Corporate Renaming',
        wordmarkSample: 'Meta',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#1877F2', '#E2E8F0'],
        paletteAfter: ['#0064E0', '#0668E1'],
        agencyOrLead: 'Meta Brand Design',
        summary:
          'Officially renamed Facebook, Inc. to Meta Platforms (ticker META) with a sculpted M-shaped continuous loop built to render natively in 3D/VR space.',
        strategicRationale:
          'Signal long-term commitment to Reality Labs, open-weights AI (Llama), and a multi-app corporate architecture beyond Facebook.',
        marketReception:
          'Sparked intense scrutiny during 2022-2023 Reality Labs losses before stabilizing as the accepted umbrella name.',
      },
    ],
  },
  {
    id: 'rebrand-x',
    brandName: 'X (formerly Twitter)',
    parentGroup: 'X Corp. (xAI Holdings)',
    industry: 'Technology',
    headquarters: 'Bastrop, Texas, USA',
    foundedYear: 2006,
    latestRebrandYear: 2023,
    taglineCurrent: 'Blaze your glory',
    overview:
      'Retired one of the world’s most recognizable social media icons - the blue Twitter bird - overnight in favor of a stark monochrome X monogram representing an all-in-one platform.',
    socialHandles: [
      { platform: 'x', handle: '@X', url: 'https://x.com/X', verified: true },
      { platform: 'linkedin', handle: 'x-corp', url: 'https://www.linkedin.com/company/x-corp', verified: true },
    ],
    milestones: [
      {
        id: 'x-2012',
        year: 2012,
        displayDate: 'Jun 2012',
        eraTitle: 'Geometric Sky-Blue Twitter Bird',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'twitter',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#38BDF8', '#0284C7'],
        paletteAfter: ['#1DA1F2', '#FFFFFF'],
        agencyOrLead: 'Doug Bowman / Twitter Design',
        summary:
          'Refined the silhouette using overlapping geometric circles and dropped the wordmark so the blue bird stood alone globally.',
        strategicRationale:
          'Achieve Nike-level wordless recognition across mobile screens, broadcast lower-thirds, and journalism.',
        marketReception:
          'Widely regarded as a modern branding classic; "tweet" entered everyday global dictionaries.',
      },
      {
        id: 'x-2023',
        year: 2023,
        displayDate: 'Jul 2023',
        eraTitle: 'X Monochrome Everything-App Rebrand',
        scope: 'Corporate Renaming',
        wordmarkSample: '𝕏',
        wordmarkStyle: 'monogram',
        paletteBefore: ['#1DA1F2', '#FFFFFF'],
        paletteAfter: ['#09090B', '#F8FAFC'],
        agencyOrLead: 'Elon Musk / X Corp.',
        summary:
          'Replaced the blue bird, "Twitter" name, and twitter.com domain with a stark black-and-white double-struck X emblem inspired by Musk’s 1999 X.com vision.',
        strategicRationale:
          'Break out of microblogging expectations toward payments, long-form video, creator subscriptions, and Grok AI integration.',
        marketReception:
          'Controversial among marketers due to discarded brand equity, though X.com traffic and Grok integration scaled rapidly.',
      },
    ],
  },
  {
    id: 'rebrand-alphabet',
    brandName: 'Google → Alphabet',
    parentGroup: 'Alphabet Inc.',
    linkedCorporationId: 'alphabet',
    industry: 'Technology',
    headquarters: 'Mountain View, California, USA',
    foundedYear: 1998,
    latestRebrandYear: 2015,
    taglineCurrent: 'G is for Google',
    overview:
      'Restructured Google under the Alphabet holding umbrella while simultaneously replacing Google’s 16-year serif wordmark with the clean geometric Product Sans identity.',
    socialHandles: [
      { platform: 'x', handle: '@Google', url: 'https://x.com/Google', verified: true },
      { platform: 'instagram', handle: '@google', url: 'https://instagram.com/google', verified: true },
      { platform: 'linkedin', handle: 'alphabet-inc', url: 'https://www.linkedin.com/company/alphabet-inc', verified: true },
      { platform: 'youtube', handle: '@Google', url: 'https://www.youtube.com/@Google', verified: true },
    ],
    milestones: [
      {
        id: 'google-1999',
        year: 1999,
        displayDate: 'May 1999',
        eraTitle: 'Catull Serif Primary-Color Wordmark',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'Google',
        wordmarkStyle: 'serif',
        paletteBefore: ['#2563EB', '#DC2626'],
        paletteAfter: ['#4285F4', '#EA4335'],
        agencyOrLead: 'Ruth Kedar',
        summary:
          'Established the iconic four-color serif wordmark with a playful secondary-green "l" signaling Google’s refusal to follow convention.',
        strategicRationale:
          'Balance academic search credibility with approachable, human warmth during the early web era.',
        marketReception:
          'Became one of the most visited and recognized logos on Earth for over 16 years.',
      },
      {
        id: 'alphabet-2015',
        year: 2015,
        displayDate: 'Sep 2015',
        eraTitle: 'Alphabet Holding Creation & Product Sans Identity',
        scope: 'Total Identity Overhaul',
        wordmarkSample: 'Alphabet',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#4285F4', '#34A853'],
        paletteAfter: ['#EA4335', '#4285F4'],
        agencyOrLead: 'Google Creative Lab & Material Design',
        summary:
          'Launched Alphabet Inc. (abc.xyz) as parent holding for Waymo, Verily, and DeepMind, and refreshed Google’s wordmark into geometric Product Sans plus the 4-color "G" favicon.',
        strategicRationale:
          'Optimize legibility on tiny smartwatch/mobile screens and cleanly separate core Search/Cloud financials from moonshot "Other Bets."',
        marketReception:
          'Acclaimed by both Wall Street and designers for engineering clarity and scalable multi-device elegance.',
      },
    ],
  },
  {
    id: 'rebrand-bmw',
    brandName: 'BMW',
    parentGroup: 'BMW Group',
    linkedCorporationId: 'bmw',
    industry: 'Automotive',
    headquarters: 'Munich, Germany',
    foundedYear: 1916,
    latestRebrandYear: 2020,
    taglineCurrent: 'Sheer Driving Pleasure',
    overview:
      'Preserved a century-old Bavarian blue-and-white quartered roundel while stripping away heavy 3D chrome and black rings for a transparent digital-first communication emblem.',
    socialHandles: [
      { platform: 'x', handle: '@BMW', url: 'https://x.com/BMW', verified: true },
      { platform: 'instagram', handle: '@bmw', url: 'https://instagram.com/bmw', verified: true },
      { platform: 'linkedin', handle: 'bmw-group', url: 'https://www.linkedin.com/company/bmw-group', verified: true },
      { platform: 'youtube', handle: '@BMW', url: 'https://www.youtube.com/@BMW', verified: true },
    ],
    milestones: [
      {
        id: 'bmw-1997',
        year: 1997,
        displayDate: 'Jan 1997',
        eraTitle: '3D Beveled Chrome Roundel',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'BMW',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#0066B1', '#111827'],
        paletteAfter: ['#1C69D4', '#0F172A'],
        agencyOrLead: 'BMW Brand Design Munich',
        summary:
          'Added glossy 3D metallic highlights and deep black ring shading to match the E46 and E39 generation performance image.',
        strategicRationale:
          'Convey precision German engineering and sculptural luxury across print and dealership signage.',
        marketReception:
          'Iconic across two decades of automotive design.',
      },
      {
        id: 'bmw-2020',
        year: 2020,
        displayDate: 'Mar 2020',
        eraTitle: 'Transparent Flat Roundel for Digital & Neue Klasse',
        scope: 'Digital Flat Modernization',
        wordmarkSample: 'BMW',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#0F172A', '#1C69D4'],
        paletteAfter: ['#1C69D4', '#E2E8F0'],
        agencyOrLead: 'Jens Thiemer / BMW Group Design',
        summary:
          'Removed the solid black outer ring in brand communications in favor of a transparent flat 2D roundel that lets background surfaces shine through.',
        strategicRationale:
          'Radiate openness and clarity for younger digital-native buyers entering BMW’s electric Neue Klasse era.',
        marketReception:
          'Well received for digital apps and UI while keeping the classic physical badge on vehicle hoods.',
      },
    ],
  },
  {
    id: 'rebrand-burberry',
    brandName: 'Burberry',
    parentGroup: 'Burberry Group plc',
    industry: 'Luxury & Apparel',
    headquarters: 'London, United Kingdom',
    foundedYear: 1856,
    latestRebrandYear: 2023,
    taglineCurrent: 'Modern British Luxury',
    overview:
      'A dramatic boomerang in luxury branding: abandoning its 117-year Equestrian Knight for minimalist sans-serif "blanding" in 2018, then passionately reviving British heritage serif craft in 2023.',
    socialHandles: [
      { platform: 'x', handle: '@Burberry', url: 'https://x.com/Burberry', verified: true },
      { platform: 'instagram', handle: '@burberry', url: 'https://instagram.com/burberry', verified: true },
      { platform: 'linkedin', handle: 'burberry', url: 'https://www.linkedin.com/company/burberry', verified: true },
    ],
    milestones: [
      {
        id: 'burberry-2018',
        year: 2018,
        displayDate: 'Aug 2018',
        eraTitle: 'Peter Saville Sans-Serif & TB Monogram',
        scope: 'Total Identity Overhaul',
        wordmarkSample: 'BURBERRY',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#1C1917', '#D6D3D1'],
        paletteAfter: ['#0F172A', '#EA580C'],
        agencyOrLead: 'Riccardo Tisci & Peter Saville',
        summary:
          'Retired the classic Bodoni-inspired serif and 1901 Equestrian Knight Device in favor of bold uppercase geometric sans-serif and an interlocking "TB" pattern.',
        strategicRationale:
          'Capture streetwear energy and align with luxury houses adopting clean high-contrast digital wordmarks.',
        marketReception:
          'Criticized by heritage loyalists as indistinguishable from rival luxury "blanding" rebrands.',
      },
      {
        id: 'burberry-2023',
        year: 2023,
        displayDate: 'Feb 2023',
        eraTitle: 'Return of the Equestrian Knight & Archive Serif',
        scope: 'Heritage Revival',
        wordmarkSample: 'Burberry',
        wordmarkStyle: 'serif',
        paletteBefore: ['#0F172A', '#EA580C'],
        paletteAfter: ['#1E3A8A', '#1C1917'],
        agencyOrLead: 'Daniel Lee',
        summary:
          'Resurrected the archival Equestrian Knight bearing "Prorsum" ("Forwards") in signature royal blue alongside a slender, refined heritage serif wordmark.',
        strategicRationale:
          'Re-anchor authentic British craftsmanship and distinct emotional storytelling in a saturated luxury market.',
        marketReception:
          'Widely celebrated across fashion and branding circles as the end of luxury sans-serif uniformity.',
      },
    ],
  },
  {
    id: 'rebrand-mtn',
    brandName: 'MTN Group',
    parentGroup: 'MTN Group Limited',
    linkedCorporationId: 'mtn-group',
    industry: 'Telecom & Aerospace',
    headquarters: 'Johannesburg, South Africa',
    foundedYear: 1994,
    latestRebrandYear: 2022,
    taglineCurrent: 'What are we doing today?',
    overview:
      'Africa’s largest mobile operator refreshed its famous yellow-and-black oval after 18 years to reflect its Ambition 2025 transformation from telecom carrier into a fintech and digital platform leader.',
    socialHandles: [
      { platform: 'x', handle: '@MTNGroup', url: 'https://x.com/MTNGroup', verified: true },
      { platform: 'instagram', handle: '@mtngroup', url: 'https://instagram.com/mtngroup', verified: true },
      { platform: 'linkedin', handle: 'mtn', url: 'https://www.linkedin.com/company/mtn', verified: true },
    ],
    milestones: [
      {
        id: 'mtn-2004',
        year: 2004,
        displayDate: 'May 2004',
        eraTitle: 'Classic Yellow, Navy & Red-Underline Oval',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'MTN',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#1E3A8A', '#FACC15'],
        paletteAfter: ['#FFCB05', '#004F71'],
        agencyOrLead: 'MTN Group Brand Team',
        summary:
          'Consolidated Pan-African operations under the unmistakable sunshine-yellow background, navy oval, and red underline beneath the italic "T".',
        strategicRationale:
          'Build rapid continental recall across South Africa, Nigeria, Ghana, Uganda, and 15+ emerging markets.',
        marketReception:
          'Achieved near-universal brand awareness across Africa and became the continent’s most valuable telecom brand.',
      },
      {
        id: 'mtn-2022',
        year: 2022,
        displayDate: 'Feb 2022',
        eraTitle: 'Ambition 2025 Monoline Oval & Digital Platform Refresh',
        scope: 'Digital Flat Modernization',
        wordmarkSample: 'MTN',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#FFCB05', '#004F71'],
        paletteAfter: ['#FFCB05', '#09090B'],
        agencyOrLead: 'MTN Brand & Ambition 2025 Studio',
        summary:
          'Stripped away the navy fill and red accent in favor of a bold black-outlined oval and custom upright geometric "MTN" wordmark anchored on vibrant yellow.',
        strategicRationale:
          'Reflect MTN’s pivot into MoMo fintech, Ayoba super-app, and digital enterprise connectivity.',
        marketReception:
          'Praised for crisp mobile-app legibility and modern simplicity while preserving unmistakable yellow equity.',
      },
    ],
  },
  {
    id: 'rebrand-nokia',
    brandName: 'Nokia',
    parentGroup: 'Nokia Corporation',
    industry: 'Telecom & Aerospace',
    headquarters: 'Espoo, Finland',
    foundedYear: 1865,
    latestRebrandYear: 2023,
    taglineCurrent: 'At Nokia, we create technology that helps the world act together',
    overview:
      'Executed its first major logo change in nearly 60 years at MWC 2023, retiring the handset-era royal blue wordmark to clarify its identity as a B2B cloud and 5G network infrastructure titan.',
    socialHandles: [
      { platform: 'x', handle: '@nokia', url: 'https://x.com/nokia', verified: true },
      { platform: 'instagram', handle: '@nokia', url: 'https://instagram.com/nokia', verified: true },
      { platform: 'linkedin', handle: 'nokia', url: 'https://www.linkedin.com/company/nokia', verified: true },
    ],
    milestones: [
      {
        id: 'nokia-1978',
        year: 1978,
        displayDate: 'Jan 1978',
        eraTitle: 'Classic Yale Blue "Connecting People" Wordmark',
        scope: 'Logo & Wordmark Refresh',
        wordmarkSample: 'NOKIA',
        wordmarkStyle: 'bold-condensed',
        paletteBefore: ['#0F172A', '#94A3B8'],
        paletteAfter: ['#124191', '#FFFFFF'],
        agencyOrLead: 'Nokia Corporate Identity',
        summary:
          'Defined the mobile revolution with heavy industrial royal-blue uppercase letters featured on hundreds of millions of phones.',
        strategicRationale:
          'Establish bold Nordic engineering clarity across telecommunications and consumer mobile devices.',
        marketReception:
          'Became synonymous with global mobile phones throughout the 1990s and 2000s.',
      },
      {
        id: 'nokia-2023',
        year: 2023,
        displayDate: 'Feb 2023',
        eraTitle: 'Deconstructed Geometric B2B Tech Mark',
        scope: 'Total Identity Overhaul',
        wordmarkSample: 'NOKIA',
        wordmarkStyle: 'geometric-sans',
        paletteBefore: ['#124191', '#FFFFFF'],
        paletteAfter: ['#005AFF', '#06B6D4'],
        agencyOrLead: 'Lippincott / Pekka Lundmark',
        summary:
          'Unveiled five dynamic geometric shapes forming the word NOKIA across adaptive gradient colorways at Mobile World Congress 2023.',
        strategicRationale:
          'Break residual consumer-phone association and position Nokia squarely as a B2B 5G, optical fiber, and industrial AI leader.',
        marketReception:
          'Strong B2B reception; immediately signaled strategic reinvention to enterprise and telecom buyers.',
      },
    ],
  },
];
