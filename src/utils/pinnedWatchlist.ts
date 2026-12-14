import type { Corporation } from '../types/corporate.ts';

export type CanonicalSectorKey =
  | 'tech-ai'
  | 'financials-capital'
  | 'auto-mobility'
  | 'industrial-aerospace'
  | 'energy-resources'
  | 'consumer-telecom';

export interface CanonicalSectorMeta {
  key: CanonicalSectorKey;
  label: string;
  shortLabel: string;
}

export const CANONICAL_SECTORS: CanonicalSectorMeta[] = [
  { key: 'tech-ai', label: 'Technology, AI & Semiconductors', shortLabel: 'Tech & AI' },
  { key: 'financials-capital', label: 'Financials, Banking & Capital', shortLabel: 'Financials' },
  { key: 'auto-mobility', label: 'Automotive & Mobility', shortLabel: 'Auto & Mobility' },
  { key: 'industrial-aerospace', label: 'Industrial, Aerospace & Logistics', shortLabel: 'Industrial' },
  { key: 'energy-resources', label: 'Energy, Mining & Chemicals', shortLabel: 'Energy & Mining' },
  { key: 'consumer-telecom', label: 'Consumer, Luxury & Telecom', shortLabel: 'Consumer & Telecom' },
];

export const SECTOR_BY_KEY: Record<CanonicalSectorKey, CanonicalSectorMeta> = Object.fromEntries(
  CANONICAL_SECTORS.map((s) => [s.key, s])
) as Record<CanonicalSectorKey, CanonicalSectorMeta>;

export interface PinnedWatchlistState {
  pinnedCorporationIds: string[];
  pinnedSectorKeys: CanonicalSectorKey[];
}

export const PINNED_WATCHLIST_STORAGE_KEY = 'consortia.pinnedWatchlist.v1';

export function resolveCanonicalSector(sectorRaw: string): CanonicalSectorMeta {
  const s = sectorRaw.toLowerCase();
  if (
    s.includes('tech') ||
    s.includes('ai ') ||
    s.includes('frontier ai') ||
    s.includes('semiconductor') ||
    s.includes('gaming') ||
    s.includes('internet')
  ) {
    return SECTOR_BY_KEY['tech-ai'];
  }
  if (
    s.includes('bank') ||
    s.includes('insurance') ||
    s.includes('asset management') ||
    s.includes('capital') ||
    s.includes('healthtech')
  ) {
    return SECTOR_BY_KEY['financials-capital'];
  }
  if (s.includes('automotive') || s.includes('ev platform')) {
    return SECTOR_BY_KEY['auto-mobility'];
  }
  if (
    s.includes('aerospace') ||
    s.includes('defense') ||
    s.includes('industrial') ||
    s.includes('freight') ||
    s.includes('automation')
  ) {
    return SECTOR_BY_KEY['industrial-aerospace'];
  }
  if (
    s.includes('mining') ||
    s.includes('energy') ||
    s.includes('synthetic fuel') ||
    s.includes('chemical') ||
    s.includes('pgm')
  ) {
    return SECTOR_BY_KEY['energy-resources'];
  }
  return SECTOR_BY_KEY['consumer-telecom'];
}

export function togglePinnedCorporation(
  state: PinnedWatchlistState,
  corporationId: string
): PinnedWatchlistState {
  const exists = state.pinnedCorporationIds.includes(corporationId);
  return {
    ...state,
    pinnedCorporationIds: exists
      ? state.pinnedCorporationIds.filter((id) => id !== corporationId)
      : [...state.pinnedCorporationIds, corporationId],
  };
}

export function togglePinnedSector(
  state: PinnedWatchlistState,
  sectorKey: CanonicalSectorKey
): PinnedWatchlistState {
  const exists = state.pinnedSectorKeys.includes(sectorKey);
  return {
    ...state,
    pinnedSectorKeys: exists
      ? state.pinnedSectorKeys.filter((k) => k !== sectorKey)
      : [...state.pinnedSectorKeys, sectorKey],
  };
}

export function isCorporationPinnedOrInPinnedSector(
  corporation: Corporation,
  state: PinnedWatchlistState
): {
  isDirectlyPinned: boolean;
  isSectorPinned: boolean;
  isMatched: boolean;
  sector: CanonicalSectorMeta;
} {
  const sector = resolveCanonicalSector(corporation.sector);
  const isDirectlyPinned = state.pinnedCorporationIds.includes(corporation.id);
  const isSectorPinned = state.pinnedSectorKeys.includes(sector.key);
  return {
    isDirectlyPinned,
    isSectorPinned,
    isMatched: isDirectlyPinned || isSectorPinned,
    sector,
  };
}

/**
 * Sorts directly pinned companies first, followed by companies in pinned sectors,
 * preserving the original directory order within each tier.
 */
export function sortCorporationsWithPins(
  corporations: Corporation[],
  state: PinnedWatchlistState
): Corporation[] {
  if (
    state.pinnedCorporationIds.length === 0 &&
    state.pinnedSectorKeys.length === 0
  ) {
    return corporations;
  }

  const indexMap = new Map(corporations.map((c, idx) => [c.id, idx]));
  return [...corporations].sort((a, b) => {
    const metaA = isCorporationPinnedOrInPinnedSector(a, state);
    const metaB = isCorporationPinnedOrInPinnedSector(b, state);

    const rankA = metaA.isDirectlyPinned ? 0 : metaA.isSectorPinned ? 1 : 2;
    const rankB = metaB.isDirectlyPinned ? 0 : metaB.isSectorPinned ? 1 : 2;

    if (rankA !== rankB) return rankA - rankB;
    return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0);
  });
}

export function countPinnedMatches(
  corporations: Corporation[],
  state: PinnedWatchlistState
): number {
  return corporations.filter(
    (c) => isCorporationPinnedOrInPinnedSector(c, state).isMatched
  ).length;
}

export function parsePinnedWatchlistJson(
  rawJson: string | null | undefined,
  validCorpIds: Set<string>
): PinnedWatchlistState {
  const empty: PinnedWatchlistState = {
    pinnedCorporationIds: [],
    pinnedSectorKeys: [],
  };
  if (!rawJson) return empty;

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return empty;
    const rec = parsed as Record<string, unknown>;

    const validSectorKeys = new Set<string>(CANONICAL_SECTORS.map((s) => s.key));
    const pinnedCorporationIds = Array.isArray(rec.pinnedCorporationIds)
      ? Array.from(
          new Set(
            rec.pinnedCorporationIds.filter(
              (id): id is string => typeof id === 'string' && validCorpIds.has(id)
            )
          )
        )
      : [];

    const pinnedSectorKeys = Array.isArray(rec.pinnedSectorKeys)
      ? Array.from(
          new Set(
            rec.pinnedSectorKeys.filter(
              (k): k is CanonicalSectorKey =>
                typeof k === 'string' && validSectorKeys.has(k)
            )
          )
        )
      : [];

    return {
      pinnedCorporationIds,
      pinnedSectorKeys,
    };
  } catch {
    return empty;
  }
}
