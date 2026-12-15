import {
  CURATED_PERSON_CAREER_PROFILES,
  type CuratedPersonCareerProfile,
  type PersonConnectedCompany,
  type PersonTimelineEvent,
  type PersonTimelineEventKind,
} from '../data/personCareerTimelines';
import { getAllTimelineEvents } from '../data/timelines';
import type {
  CorporateEntity,
  CorporateTimelineEvent,
  Corporation,
} from '../types/corporate';

export type CompanyConnectionStatus =
  | 'parent'
  | 'subsidiary'
  | 'partner'
  | 'acquired'
  | 'merged'
  | 'sold-off';

export interface CompanyConnectedEntity {
  id: string;
  companyName: string;
  relationshipLabel: string;
  status: CompanyConnectionStatus;
  ownershipPct?: number;
  dealValue?: string;
  year?: number;
  summary: string;
  linkedCorporationId?: string;
  linkedEntityId?: string;
}

export interface ResolvedPersonHistory {
  personId: string;
  fullName: string;
  headline: string;
  primaryAffiliation: string;
  nationality?: string;
  bio: string;
  isCurated: boolean;
  connectedCompanies: PersonConnectedCompany[];
  timelineEvents: PersonTimelineEvent[];
  stats: {
    connectedCount: number;
    activeCount: number;
    foundedCount: number;
    exitsAndSellOffsCount: number;
    spanLabel: string;
  };
}

export interface ResolvedCompanyHistory {
  companyName: string;
  ticker: string;
  connectedCompanies: CompanyConnectedEntity[];
  timelineEvents: CorporateTimelineEvent[];
  stats: {
    connectedCount: number;
    acquisitionsCount: number;
    mergersCount: number;
    sellOffsCount: number;
    jointVenturesCount: number;
    spanLabel: string;
  };
}

export type PersonTimelineFilter = 'all' | 'founded' | 'leadership' | 'deals' | 'sell-off';
export type CompanyTimelineFilter =
  | 'all'
  | 'ma-mergers'
  | 'acquisition'
  | 'sell-off'
  | 'joint-venture'
  | 'milestone';

export const CUSTOM_COMPANY_EVENTS_STORAGE_KEY = 'consortia:custom-company-timeline-events';

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeYearSpan(years: number[]): string {
  if (years.length === 0) return '-';
  const minY = Math.min(...years);
  const maxY = Math.max(...years);
  return minY === maxY ? `${minY}` : `${minY}-${maxY}`;
}

export function findCuratedPersonProfile(
  entity: CorporateEntity
): CuratedPersonCareerProfile | null {
  const byId = CURATED_PERSON_CAREER_PROFILES.find((p) =>
    p.matchedEntityIds.includes(entity.id)
  );
  if (byId) return byId;

  const targetNorm = normalizeName(entity.name);
  const byName = CURATED_PERSON_CAREER_PROFILES.find((p) => {
    const pNorm = normalizeName(p.fullName);
    return pNorm === targetNorm || pNorm.includes(targetNorm) || targetNorm.includes(pNorm);
  });
  return byName ?? null;
}

/**
 * Resolves connected companies and a chronological career timeline for ANY person
 * (executive or board member) across all Consortia corporations, or a curated global leader.
 */
export function resolvePersonCareerProfile(
  entity: CorporateEntity,
  corporation: Corporation,
  allCorporations: Corporation[]
): ResolvedPersonHistory {
  const curated = findCuratedPersonProfile(entity);
  if (curated) {
    return buildResolvedFromCurated(curated);
  }

  const startYear = entity.sinceYear ?? Math.max(corporation.founded, 2016);
  const connectedCompanies: PersonConnectedCompany[] = [
    {
      id: `${entity.id}-curr-${corporation.id}`,
      companyName: corporation.name,
      ticker: corporation.ticker,
      sector: corporation.sector,
      role: entity.roleOrSector,
      periodLabel: `${startYear}-Present`,
      startYear,
      status: 'active',
      summary: entity.summary,
      linkedCorporationId: corporation.id,
      linkedEntityId: corporation.rootEntityId,
    },
  ];

  const timelineEvents: PersonTimelineEvent[] = [
    {
      id: `${entity.id}-ev-join-curr`,
      date: `${startYear}-01`,
      displayDate: `${startYear}`,
      year: startYear,
      companyName: corporation.shortName,
      roleOrTitle: entity.roleOrSector,
      kind: entity.type === 'board' ? 'board' : 'leadership',
      summary: entity.summary,
      outcome: `Active ${entity.type === 'board' ? 'board governance' : 'executive leadership'} role at ${corporation.shortName}.`,
      linkedCorporationId: corporation.id,
      linkedEntityId: entity.id,
    },
  ];

  // Cross-corporation appearances matching exact name or interlockKey
  const targetNorm = normalizeName(entity.name);
  for (const otherCorp of allCorporations) {
    if (otherCorp.id === corporation.id) continue;
    for (const otherEnt of otherCorp.entities) {
      if (otherEnt.type !== 'executive' && otherEnt.type !== 'board') continue;
      if (normalizeName(otherEnt.name) === targetNorm) {
        const y = otherEnt.sinceYear ?? startYear - 2;
        connectedCompanies.push({
          id: `${entity.id}-cross-${otherCorp.id}`,
          companyName: otherCorp.name,
          ticker: otherCorp.ticker,
          sector: otherCorp.sector,
          role: otherEnt.roleOrSector,
          periodLabel: `${y}-Present`,
          startYear: y,
          status: 'active',
          summary: otherEnt.summary,
          linkedCorporationId: otherCorp.id,
          linkedEntityId: otherEnt.id,
        });
        timelineEvents.push({
          id: `${entity.id}-ev-cross-${otherCorp.id}`,
          date: `${y}-06`,
          displayDate: `${y}`,
          year: y,
          companyName: otherCorp.shortName,
          roleOrTitle: otherEnt.roleOrSector,
          kind: otherEnt.type === 'board' ? 'board' : 'leadership',
          summary: otherEnt.summary,
          outcome: `Cross-corporate connection with ${otherCorp.shortName}.`,
          linkedCorporationId: otherCorp.id,
          linkedEntityId: otherEnt.id,
        });
      }
    }
  }

  // Synthesize connected organizations from affiliations & interlockOrg
  const affiliations = entity.affiliations ?? [];
  affiliations.forEach((aff, idx) => {
    const clean = aff.trim();
    if (!clean) return;
    if (connectedCompanies.some((c) => c.companyName.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    const yr = Math.max(1990, startYear - (idx + 1) * 3);
    connectedCompanies.push({
      id: `${entity.id}-aff-${idx}`,
      companyName: clean,
      sector: corporation.sector,
      role: idx === 0 ? 'Committee / Division Leadership' : 'Prior / Affiliated Role',
      periodLabel: `${yr}-${idx === 0 ? 'Present' : startYear}`,
      startYear: yr,
      endYear: idx === 0 ? undefined : startYear,
      status: idx === 0 ? 'active' : 'former',
      summary: `Affiliated operating committee or organization linked with ${entity.name}'s governance portfolio at ${corporation.shortName}.`,
    });
    timelineEvents.push({
      id: `${entity.id}-ev-aff-${idx}`,
      date: `${yr}-04`,
      displayDate: `${yr}`,
      year: yr,
      companyName: clean,
      roleOrTitle: idx === 0 ? `Leadership Mandate - ${clean}` : `Involvement with ${clean}`,
      kind: idx === 0 ? 'joined' : 'board',
      summary: `Executive/governance engagement connected with ${clean}.`,
      outcome: `Built domain expertise leading into ${corporation.shortName} mandate.`,
    });
  });

  if (entity.interlockOrg) {
    const yr = Math.max(1995, startYear - 2);
    connectedCompanies.push({
      id: `${entity.id}-interlock`,
      companyName: entity.interlockOrg,
      sector: 'Governance & Industry Network',
      role: 'Board / Interlock Member',
      periodLabel: `${yr}-Present`,
      startYear: yr,
      status: 'active',
      summary: `Shared corporate governance interlock connecting ${entity.name} across peer boards.`,
    });
  }

  const sortedEvents = [...timelineEvents].sort((a, b) => b.date.localeCompare(a.date));
  const years = sortedEvents.map((e) => e.year);

  return {
    personId: entity.id,
    fullName: entity.name,
    headline: `${entity.roleOrSector} · ${corporation.shortName}`,
    primaryAffiliation: corporation.name,
    nationality: entity.jurisdiction,
    bio: entity.summary,
    isCurated: false,
    connectedCompanies,
    timelineEvents: sortedEvents,
    stats: {
      connectedCount: connectedCompanies.length,
      activeCount: connectedCompanies.filter((c) => c.status === 'active').length,
      foundedCount: sortedEvents.filter((e) => e.kind === 'founded').length,
      exitsAndSellOffsCount: sortedEvents.filter(
        (e) => e.kind === 'sell-off' || e.kind === 'departed'
      ).length,
      spanLabel: computeYearSpan(years),
    },
  };
}

export function buildResolvedFromCurated(
  profile: CuratedPersonCareerProfile
): ResolvedPersonHistory {
  const sortedEvents = [...profile.timelineEvents].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const years = [
    ...sortedEvents.map((e) => e.year),
    ...profile.connectedCompanies.map((c) => c.startYear),
  ];

  return {
    personId: profile.id,
    fullName: profile.fullName,
    headline: profile.headline,
    primaryAffiliation: profile.primaryAffiliation,
    nationality: profile.nationality,
    bio: profile.bio,
    isCurated: true,
    connectedCompanies: profile.connectedCompanies,
    timelineEvents: sortedEvents,
    stats: {
      connectedCount: profile.connectedCompanies.length,
      activeCount: profile.connectedCompanies.filter(
        (c) => c.status === 'active' || c.status === 'co-founder'
      ).length,
      foundedCount: sortedEvents.filter((e) => e.kind === 'founded').length,
      exitsAndSellOffsCount:
        profile.connectedCompanies.filter(
          (c) => c.status === 'sold-off' || c.status === 'merged' || c.status === 'departed'
        ).length,
      spanLabel: computeYearSpan(years),
    },
  };
}

export function getCuratedPeopleRoster(): ResolvedPersonHistory[] {
  return CURATED_PERSON_CAREER_PROFILES.map(buildResolvedFromCurated);
}

export function filterPersonTimelineEvents(
  events: PersonTimelineEvent[],
  filter: PersonTimelineFilter,
  query = '',
  sortOrder: 'desc' | 'asc' = 'desc'
): PersonTimelineEvent[] {
  const q = query.trim().toLowerCase();
  const filtered = events.filter((ev) => {
    if (filter === 'founded' && ev.kind !== 'founded') return false;
    if (filter === 'leadership' && ev.kind !== 'leadership' && ev.kind !== 'board' && ev.kind !== 'joined') {
      return false;
    }
    if (filter === 'deals' && ev.kind !== 'acquisition' && ev.kind !== 'merger') return false;
    if (filter === 'sell-off' && ev.kind !== 'sell-off' && ev.kind !== 'departed') return false;

    if (q.length > 0) {
      const hay = `${ev.companyName} ${ev.roleOrTitle} ${ev.summary} ${ev.outcome} ${ev.year}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) =>
    sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  );
}

/**
 * Resolves connected companies (active parent/subsidiaries/JVs + historical acquisitions,
 * mergers, and sold-off/divested businesses) and the full M&A / Merger / Sell-Off timeline
 * for a given company entity.
 */
export function resolveCompanyConnectionHistory(
  entity: CorporateEntity,
  corporation: Corporation,
  customEvents: CorporateTimelineEvent[] = []
): ResolvedCompanyHistory {
  const baseEvents = [...customEvents, ...getAllTimelineEvents(corporation.id)];
  const isRoot = entity.id === corporation.rootEntityId;

  // For subsidiaries/partners, prioritize events mentioning them, then fall back to parent group M&A context
  const entitySpecific = isRoot
    ? baseEvents
    : baseEvents.filter(
        (ev) =>
          ev.relatedEntityId === entity.id ||
          ev.title.toLowerCase().includes(entity.name.toLowerCase().split(' ')[0]) ||
          (ev.counterparty ?? '').toLowerCase().includes(entity.name.toLowerCase().split(' ')[0])
      );
  const timelineEvents = (entitySpecific.length >= 2 ? entitySpecific : baseEvents).sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  const connectedCompanies: CompanyConnectedEntity[] = [];
  const seenKeys = new Set<string>();

  const pushConnected = (item: CompanyConnectedEntity) => {
    const key = `${item.companyName.toLowerCase()}::${item.status}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    connectedCompanies.push(item);
  };

  // 1. Live corporate structure connections (parent, subsidiaries, partners)
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  for (const edge of corporation.edges) {
    if (edge.source === entity.id || edge.target === entity.id) {
      const peerId = edge.source === entity.id ? edge.target : edge.source;
      const peer = entityMap.get(peerId);
      if (!peer || peer.type === 'executive' || peer.type === 'board') continue;

      const status: CompanyConnectionStatus =
        peer.type === 'parent'
          ? 'parent'
          : peer.type === 'partner' || edge.kind === 'joint-venture'
            ? 'partner'
            : 'subsidiary';

      pushConnected({
        id: `edge-${edge.id}`,
        companyName: peer.name,
        relationshipLabel: edge.label,
        status,
        ownershipPct: edge.ownershipPct ?? peer.ownershipPct,
        year: peer.sinceYear,
        summary: peer.summary,
        linkedCorporationId: corporation.id,
        linkedEntityId: peer.id,
      });
    }
  }

  // 2. Historical Acquisitions, Mergers & Sell-Offs (Divestitures) from timeline
  for (const ev of timelineEvents) {
    const counterparty = (ev.counterparty ?? '').trim();
    if (!counterparty || /corporate restructuring|nasdaq|nyse|jse/i.test(counterparty)) {
      continue;
    }

    const isMerger =
      ev.maDetails?.transactionType === 'Strategic Merger' ||
      /merger|merged/i.test(ev.title);

    if (ev.category === 'divestiture') {
      pushConnected({
        id: `hist-div-${ev.id}`,
        companyName: counterparty,
        relationshipLabel: ev.title,
        status: 'sold-off',
        dealValue: ev.dealValue,
        year: ev.year,
        summary: ev.summary,
        linkedCorporationId: corporation.id,
        linkedEntityId: ev.relatedEntityId,
      });
    } else if (ev.category === 'acquisition') {
      pushConnected({
        id: `hist-acq-${ev.id}`,
        companyName: counterparty,
        relationshipLabel: ev.title,
        status: isMerger ? 'merged' : 'acquired',
        dealValue: ev.dealValue,
        year: ev.year,
        summary: ev.summary,
        linkedCorporationId: corporation.id,
        linkedEntityId: ev.relatedEntityId,
      });
    } else if (ev.category === 'joint-venture') {
      pushConnected({
        id: `hist-jv-${ev.id}`,
        companyName: counterparty,
        relationshipLabel: ev.title,
        status: 'partner',
        dealValue: ev.dealValue,
        year: ev.year,
        summary: ev.summary,
        linkedCorporationId: corporation.id,
        linkedEntityId: ev.relatedEntityId,
      });
    }
  }

  const acquisitionsCount = timelineEvents.filter((e) => e.category === 'acquisition').length;
  const mergersCount = timelineEvents.filter(
    (e) =>
      e.maDetails?.transactionType === 'Strategic Merger' ||
      /merger|merged/i.test(e.title)
  ).length;
  const sellOffsCount = timelineEvents.filter((e) => e.category === 'divestiture').length;
  const jointVenturesCount = timelineEvents.filter(
    (e) => e.category === 'joint-venture'
  ).length;

  return {
    companyName: entity.name,
    ticker: corporation.ticker,
    connectedCompanies,
    timelineEvents,
    stats: {
      connectedCount: connectedCompanies.length,
      acquisitionsCount,
      mergersCount,
      sellOffsCount,
      jointVenturesCount,
      spanLabel: computeYearSpan(timelineEvents.map((e) => e.year)),
    },
  };
}

export function filterCompanyTimelineEvents(
  events: CorporateTimelineEvent[],
  filter: CompanyTimelineFilter,
  query = '',
  sortOrder: 'desc' | 'asc' = 'desc'
): CorporateTimelineEvent[] {
  const q = query.trim().toLowerCase();
  const filtered = events.filter((ev) => {
    if (filter === 'ma-mergers') {
      if (ev.category !== 'acquisition' && ev.category !== 'divestiture' && ev.category !== 'joint-venture') {
        return false;
      }
    } else if (filter === 'acquisition' && ev.category !== 'acquisition') {
      return false;
    } else if (filter === 'sell-off' && ev.category !== 'divestiture') {
      return false;
    } else if (filter === 'joint-venture' && ev.category !== 'joint-venture') {
      return false;
    } else if (filter === 'milestone' && ev.category !== 'milestone') {
      return false;
    }

    if (q.length > 0) {
      const hay = `${ev.title} ${ev.counterparty ?? ''} ${ev.summary} ${ev.strategicImpact} ${ev.year}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) =>
    sortOrder === 'desc' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
  );
}

export function parseCustomCompanyEventsStore(
  raw: string | null
): Record<string, CorporateTimelineEvent[]> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const out: Record<string, CorporateTimelineEvent[]> = {};
    for (const [corpId, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) {
        out[corpId] = list.filter(
          (ev): ev is CorporateTimelineEvent =>
            typeof ev === 'object' &&
            ev !== null &&
            typeof ev.id === 'string' &&
            typeof ev.title === 'string' &&
            typeof ev.date === 'string'
        );
      }
    }
    return out;
  } catch {
    return {};
  }
}
