export type EntityType =
  | 'parent'
  | 'subsidiary'
  | 'executive'
  | 'board'
  | 'partner';

export type RelationshipKind =
  | 'owns'
  | 'leads'
  | 'governs'
  | 'joint-venture'
  | 'stakeholder';

export type LayoutMode = 'constellation' | 'hierarchy' | 'clusters' | 'sector-clusters';

export type WorkspaceView =
  | 'map'
  | 'summary'
  | 'timeline'
  | 'investors'
  | 'ipo-calendar'
  | 'offices'
  | 'directory'
  | 'interlocks'
  | 'conflict-watch';

export type CurrencyCode = 'ZAR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'KRW' | 'CAD';

/**
 * [INV-ZAR-CENTS] Canonical 64-bit integer minor-unit money representation (cents).
 */
export type MinorUnitsCents = bigint;

export interface MonetaryAmount {
  cents: MinorUnitsCents;
  currency: CurrencyCode;
}

export interface PublicMarketData {
  marketCap: string;
  marketCapCents?: MinorUnitsCents;
  sharePrice: string;
  sharePriceCents?: MinorUnitsCents;
  peRatio: string;
  dividendYield: string;
  enterpriseValue: string;
  enterpriseValueCents?: MinorUnitsCents;
  freeFloatPct: number;
  operatingMarginPct: number;
  fiftyTwoWeekRange: string;
  marketSharePct: number;
  marketShareSegment: string;
}

export interface CorporateEntity {
  id: string;
  name: string;
  type: EntityType;
  roleOrSector: string;
  jurisdiction: string;
  summary: string;
  /** Ownership percentage held by parent or held in parent (0-100) */
  ownershipPct?: number;
  /** Annual revenue or valuation label for organizations */
  revenue?: string;
  /** Optional integer minor-unit revenue in cents */
  revenueCents?: MinorUnitsCents;
  /** Headcount or board tenure label */
  metricLabel?: string;
  metricValue?: string;
  /** Founding year or start year in role */
  sinceYear?: number;
  /** Committees or key operating divisions */
  affiliations?: string[];
  /** Shared external board seats or institutional identifier for cross-corporation interlocks */
  interlockKey?: string;
  interlockOrg?: string;
  /** Optional URL or data URI for the entity's official brand logo image */
  brandImageUrl?: string;
  /** True when created by the user in-session */
  isCustom?: boolean;
}

export interface CorporateEdge {
  id: string;
  source: string;
  target: string;
  kind: RelationshipKind;
  label: string;
  ownershipPct?: number;
}

export interface Corporation {
  id: string;
  name: string;
  shortName: string;
  ticker: string;
  exchange: string;
  isPublic: boolean;
  publicMarketData?: PublicMarketData;
  marketSharePct: number;
  marketShareSegment: string;
  structureType: string;
  sector: string;
  headquarters: string;
  country: string;
  founded: number;
  annualRevenue: string;
  annualRevenueCents?: MinorUnitsCents;
  employees: string;
  description: string;
  rootEntityId: string;
  entities: CorporateEntity[];
  edges: CorporateEdge[];
}

export interface PositionedNode {
  entity: CorporateEntity;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GraphFilterState {
  entityTypes: EntityType[];
  minOwnershipPct: number;
  searchQuery: string;
}

export interface GlobalSearchResult {
  corporationId: string;
  corporationName: string;
  ticker: string;
  entity: CorporateEntity;
}

export interface InterlockGroup {
  key: string;
  label: string;
  category: 'institutional' | 'governance' | 'consortium';
  description: string;
  appearances: Array<{
    corporationId: string;
    corporationName: string;
    ticker: string;
    entityId: string;
    entityName: string;
    roleOrSector: string;
    ownershipPct?: number;
  }>;
}

export interface NewEntityInput {
  name: string;
  type: Exclude<EntityType, 'parent'>;
  roleOrSector: string;
  jurisdiction: string;
  summary: string;
  parentNodeId: string;
  relationshipLabel: string;
  ownershipPct?: string;
  sinceYear?: string;
}

export type TimelineEventCategory =
  | 'acquisition'
  | 'divestiture'
  | 'milestone'
  | 'joint-venture';

export type MaTransactionKind =
  | 'Majority Acquisition'
  | 'Full Buyout'
  | 'Strategic Merger'
  | 'Carve-Out / Spin-Off'
  | 'Joint Venture';

export interface MaTransactionDetails {
  transactionType: MaTransactionKind;
  targetOrPartner: string;
  valuationMultiple?: string;
  growthImpactMetric: string;
}

export interface CorporateTimelineEvent {
  id: string;
  /** ISO date string YYYY-MM or YYYY-MM-DD for deterministic chronological sorting */
  date: string;
  displayDate: string;
  year: number;
  category: TimelineEventCategory;
  title: string;
  counterparty?: string;
  dealValue?: string;
  dealValueCents?: MinorUnitsCents;
  summary: string;
  strategicImpact: string;
  relatedEntityId?: string;
  /** 'upcoming' denotes scheduled corporate actions in the next 12-month outlook */
  status?: 'historical' | 'upcoming';
  /** Expected jurisdictional / structural risk delta in points (-15 to +15) when event materializes */
  projectedRiskDelta?: number;
  /** Enriched M&A deal node metadata displayed distinctly along the TimelineView */
  maDetails?: MaTransactionDetails;
}

