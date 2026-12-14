import { CORPORATION_PRODUCTS } from '../data/products.ts';
import type {
  CorporateEdge,
  CorporateEntity,
  Corporation,
  EntityType,
  GlobalSearchResult,
  GraphFilterState,
  InterlockGroup,
  NewEntityInput,
} from '../types/corporate.ts';

export const ALL_ENTITY_TYPES: EntityType[] = [
  'parent',
  'subsidiary',
  'executive',
  'board',
  'partner',
];

/**
 * Filters a corporation's entities and retains only edges whose source & target remain visible.
 * Always keeps the root parent entity anchored so ownership chains stay legible.
 */
export function filterCorporationGraph(
  corporation: Corporation,
  filter: GraphFilterState
): { entities: CorporateEntity[]; edges: CorporateEdge[] } {
  const allowedTypes = new Set(filter.entityTypes);
  const query = filter.searchQuery.trim().toLowerCase();

  const matchedEntities = corporation.entities.filter((entity) => {
    if (entity.id === corporation.rootEntityId) {
      return true;
    }

    if (!allowedTypes.has(entity.type)) {
      return false;
    }

    if (
      filter.minOwnershipPct > 0 &&
      (entity.type === 'subsidiary' || entity.type === 'partner')
    ) {
      const stake = entity.ownershipPct ?? 0;
      if (stake < filter.minOwnershipPct) {
        return false;
      }
    }

    if (query.length > 0) {
      const haystack = `${entity.name} ${entity.roleOrSector} ${entity.jurisdiction} ${entity.summary}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  const visibleIds = new Set(matchedEntities.map((e) => e.id));
  const edges = corporation.edges.filter(
    (edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)
  );

  return { entities: matchedEntities, edges };
}

/**
 * Finds the shortest undirected path between two entity IDs using BFS.
 * Returns the ordered array of entity IDs from startId to targetId, or empty array if disconnected.
 */
export function findShortestPath(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  startId: string,
  targetId: string
): string[] {
  if (startId === targetId) {
    return entities.some((e) => e.id === startId) ? [startId] : [];
  }

  const adjacency = new Map<string, string[]>();
  for (const entity of entities) {
    adjacency.set(entity.id, []);
  }
  for (const edge of edges) {
    if (adjacency.has(edge.source) && adjacency.has(edge.target)) {
      adjacency.get(edge.source)!.push(edge.target);
      adjacency.get(edge.target)!.push(edge.source);
    }
  }

  const visited = new Set<string>([startId]);
  const parent = new Map<string, string>();
  const queue: string[] = [startId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === targetId) {
      const path: string[] = [];
      let cursor: string | undefined = targetId;
      while (cursor !== undefined) {
        path.push(cursor);
        cursor = parent.get(cursor);
      }
      return path.reverse();
    }

    for (const neighbor of adjacency.get(current) ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        parent.set(neighbor, current);
        queue.push(neighbor);
      }
    }
  }

  return [];
}

export interface OwnershipPathStep {
  entity: CorporateEntity;
  incomingEdge?: CorporateEdge;
  edgeDirection?: 'downstream' | 'upstream';
  hopOwnershipPct?: number;
  cumulativeOwnershipPct?: number;
}

export interface OwnershipPathAnalysis {
  rootEntityId: string;
  targetEntityId: string;
  hasPath: boolean;
  isRoot: boolean;
  isDirectOwnershipChain: boolean;
  hops: number;
  effectiveOwnershipPct: number | null;
  distinctJurisdictions: string[];
  steps: OwnershipPathStep[];
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Finds the shortest directed ownership/joint-venture path from rootId to targetId.
 */
function findDirectedOwnershipPath(
  entities: CorporateEntity[],
  edges: CorporateEdge[],
  rootId: string,
  targetId: string
): { nodeIds: string[]; edgeChain: CorporateEdge[] } | null {
  if (rootId === targetId) {
    return { nodeIds: [rootId], edgeChain: [] };
  }

  const validIds = new Set(entities.map((e) => e.id));
  const outgoing = new Map<string, CorporateEdge[]>();
  for (const edge of edges) {
    if (
      (edge.kind === 'owns' || edge.kind === 'joint-venture') &&
      validIds.has(edge.source) &&
      validIds.has(edge.target)
    ) {
      const list = outgoing.get(edge.source) ?? [];
      list.push(edge);
      outgoing.set(edge.source, list);
    }
  }

  const visited = new Set<string>([rootId]);
  const prevNode = new Map<string, string>();
  const prevEdge = new Map<string, CorporateEdge>();
  const queue: string[] = [rootId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === targetId) {
      const nodeIds: string[] = [];
      const edgeChain: CorporateEdge[] = [];
      let cursor: string | undefined = targetId;
      while (cursor !== undefined) {
        nodeIds.push(cursor);
        const edge = prevEdge.get(cursor);
        if (edge) edgeChain.push(edge);
        cursor = prevNode.get(cursor);
      }
      return { nodeIds: nodeIds.reverse(), edgeChain: edgeChain.reverse() };
    }

    for (const edge of outgoing.get(current) ?? []) {
      if (!visited.has(edge.target)) {
        visited.add(edge.target);
        prevNode.set(edge.target, current);
        prevEdge.set(edge.target, edge);
        queue.push(edge.target);
      }
    }
  }

  return null;
}

/**
 * Calculates the ownership or governance chain between a corporation's global parent holding
 * and any selected entity, including hop count, step-by-step edges, and multiplicative effective ownership %.
 */
export function analyzeOwnershipPath(
  corporation: Corporation,
  targetEntityId: string
): OwnershipPathAnalysis {
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const rootEntity = entityMap.get(corporation.rootEntityId);
  const targetEntity = entityMap.get(targetEntityId);

  if (!rootEntity || !targetEntity) {
    return {
      rootEntityId: corporation.rootEntityId,
      targetEntityId,
      hasPath: false,
      isRoot: false,
      isDirectOwnershipChain: false,
      hops: 0,
      effectiveOwnershipPct: null,
      distinctJurisdictions: [],
      steps: [],
    };
  }

  if (targetEntityId === corporation.rootEntityId) {
    return {
      rootEntityId: corporation.rootEntityId,
      targetEntityId,
      hasPath: true,
      isRoot: true,
      isDirectOwnershipChain: true,
      hops: 0,
      effectiveOwnershipPct: 100,
      distinctJurisdictions: [rootEntity.jurisdiction],
      steps: [
        {
          entity: rootEntity,
          cumulativeOwnershipPct: 100,
        },
      ],
    };
  }

  const directed = findDirectedOwnershipPath(
    corporation.entities,
    corporation.edges,
    corporation.rootEntityId,
    targetEntityId
  );

  if (directed) {
    let runningPct: number | undefined = 100;
    const steps: OwnershipPathStep[] = [
      {
        entity: rootEntity,
        cumulativeOwnershipPct: 100,
      },
    ];

    for (let i = 1; i < directed.nodeIds.length; i += 1) {
      const entity = entityMap.get(directed.nodeIds[i])!;
      const edge = directed.edgeChain[i - 1];
      const hopPct =
        typeof edge.ownershipPct === 'number'
          ? edge.ownershipPct
          : typeof entity.ownershipPct === 'number'
            ? entity.ownershipPct
            : undefined;

      if (runningPct !== undefined && hopPct !== undefined) {
        runningPct = roundToOneDecimal((runningPct * hopPct) / 100);
      } else {
        runningPct = undefined;
      }

      steps.push({
        entity,
        incomingEdge: edge,
        edgeDirection: 'downstream',
        hopOwnershipPct: hopPct,
        cumulativeOwnershipPct: runningPct,
      });
    }

    const jurisdictions = Array.from(new Set(steps.map((s) => s.entity.jurisdiction)));

    return {
      rootEntityId: corporation.rootEntityId,
      targetEntityId,
      hasPath: true,
      isRoot: false,
      isDirectOwnershipChain: true,
      hops: directed.edgeChain.length,
      effectiveOwnershipPct: runningPct ?? null,
      distinctJurisdictions: jurisdictions,
      steps,
    };
  }

  // Fallback to shortest undirected relationship/governance path for executives, board, or upstream shareholders
  const undirectedIds = findShortestPath(
    corporation.entities,
    corporation.edges,
    corporation.rootEntityId,
    targetEntityId
  );

  if (undirectedIds.length === 0) {
    return {
      rootEntityId: corporation.rootEntityId,
      targetEntityId,
      hasPath: false,
      isRoot: false,
      isDirectOwnershipChain: false,
      hops: 0,
      effectiveOwnershipPct: null,
      distinctJurisdictions: [],
      steps: [],
    };
  }

  const steps: OwnershipPathStep[] = [{ entity: rootEntity }];
  for (let i = 1; i < undirectedIds.length; i += 1) {
    const prevId = undirectedIds[i - 1];
    const currId = undirectedIds[i];
    const entity = entityMap.get(currId)!;
    const edge = corporation.edges.find(
      (e) =>
        (e.source === prevId && e.target === currId) ||
        (e.source === currId && e.target === prevId)
    );
    const edgeDirection =
      edge && edge.source === prevId ? 'downstream' : 'upstream';

    steps.push({
      entity,
      incomingEdge: edge,
      edgeDirection,
      hopOwnershipPct: edge?.ownershipPct,
    });
  }

  const jurisdictions = Array.from(new Set(steps.map((s) => s.entity.jurisdiction)));

  return {
    rootEntityId: corporation.rootEntityId,
    targetEntityId,
    hasPath: true,
    isRoot: false,
    isDirectOwnershipChain: false,
    hops: Math.max(0, undirectedIds.length - 1),
    effectiveOwnershipPct: null,
    distinctJurisdictions: jurisdictions,
    steps,
  };
}


/**
 * Searches across all corporations for matching entities by name, role, sector, or jurisdiction.
 */
export function searchGlobalEntities(
  corporations: Corporation[],
  query: string,
  limit = 12
): GlobalSearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const results: GlobalSearchResult[] = [];
  const seenKeys = new Set<string>();
  const productMatchedKeys = new Set<string>();

  for (const corp of corporations) {
    const catalog = CORPORATION_PRODUCTS[corp.id];
    const entityProductsMap = new Map<string, string>();
    if (catalog) {
      for (const div of catalog.divisions) {
        const offeringsText = `${div.divisionName} ${div.offerings
          .map((o) => `${o.name} ${o.category}`)
          .join(' ')}`.toLowerCase();
        const prev = entityProductsMap.get(div.subsidiaryEntityId) ?? '';
        entityProductsMap.set(div.subsidiaryEntityId, `${prev} ${offeringsText}`);
      }
    }

    for (const entity of corp.entities) {
      const key = `${corp.id}::${entity.id}`;
      if (seenKeys.has(key)) continue;

      const productText =
        entity.id === corp.rootEntityId && catalog
          ? catalog.divisions
              .map(
                (d) =>
                  `${d.divisionName} ${d.offerings.map((o) => `${o.name} ${o.category}`).join(' ')}`
              )
              .join(' ')
              .toLowerCase()
          : (entityProductsMap.get(entity.id) ?? '');

      const directHay = `${entity.name} ${entity.roleOrSector} ${entity.jurisdiction} ${corp.name} ${corp.ticker}`.toLowerCase();
      const productMatched = productText.includes(normalized);
      if (directHay.includes(normalized) || productMatched) {
        seenKeys.add(key);
        if (productMatched && !directHay.includes(normalized)) {
          productMatchedKeys.add(key);
        }
        results.push({
          corporationId: corp.id,
          corporationName: corp.name,
          ticker: corp.ticker,
          entity,
        });
      }
    }
  }

  // Prioritize direct entity/product matches (subsidiary product hits ahead of broad parent hits)
  results.sort((a, b) => {
    const aName = a.entity.name.toLowerCase().includes(normalized) ? 0 : 1;
    const bName = b.entity.name.toLowerCase().includes(normalized) ? 0 : 1;
    if (aName !== bName) return aName - bName;

    const aSubHit =
      productMatchedKeys.has(`${a.corporationId}::${a.entity.id}`) && a.entity.type === 'subsidiary'
        ? 0
        : 1;
    const bSubHit =
      productMatchedKeys.has(`${b.corporationId}::${b.entity.id}`) && b.entity.type === 'subsidiary'
        ? 0
        : 1;
    if (aSubHit !== bSubHit) return aSubHit - bSubHit;

    return a.entity.name.localeCompare(b.entity.name);
  });

  return results.slice(0, limit);
}

/**
 * Returns IDs of entities within a single entity list that match the global search query
 * across name, role/sector, jurisdiction, summary, affiliations, or tracked offerings.
 */
export function findMatchingEntityIds(
  entities: CorporateEntity[],
  query: string,
  corporationId?: string
): string[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const catalog = corporationId ? CORPORATION_PRODUCTS[corporationId] : undefined;
  const offeringsBySub = new Map<string, string>();
  if (catalog) {
    for (const div of catalog.divisions) {
      const text = `${div.divisionName} ${div.offerings.map((o) => `${o.name} ${o.category}`).join(' ')}`.toLowerCase();
      offeringsBySub.set(div.subsidiaryEntityId, `${offeringsBySub.get(div.subsidiaryEntityId) ?? ''} ${text}`);
    }
  }

  const matchedIds: string[] = [];
  for (const entity of entities) {
    const affiliations = entity.affiliations ? entity.affiliations.join(' ') : '';
    const productText = offeringsBySub.get(entity.id) ?? '';
    const haystack = `${entity.name} ${entity.roleOrSector} ${entity.jurisdiction} ${entity.summary} ${affiliations} ${productText}`.toLowerCase();
    if (haystack.includes(normalized)) {
      matchedIds.push(entity.id);
    }
  }
  return matchedIds;
}

const INTERLOCK_METADATA: Record<
  string,
  { category: InterlockGroup['category']; description: string }
> = {
  'vanguard-group': {
    category: 'institutional',
    description:
      'Common institutional index ownership spanning U.S. technology, insurance/rail conglomerates, and European industrial leaders.',
  },
  'blackrock-inc': {
    category: 'institutional',
    description:
      'Cross-border passive and active asset management stakes connecting U.S., French luxury, and South Korean semiconductor flagships.',
  },
  'european-bluechip-governance': {
    category: 'governance',
    description:
      'Independent chairpersons and lead directors active across European blue-chip governance structures in France and Germany.',
  },
  'independent-audit-network': {
    category: 'governance',
    description:
      'Audit committee leaders overseeing multinational financial compliance across technology, aerospace, and diversified holdings.',
  },
  'silicon-valley-governance': {
    category: 'governance',
    description:
      'Veteran technology board chairs bridging Silicon Valley innovation holdings and diversified U.S. conglomerates.',
  },
  'japan-mobility-keiretsu': {
    category: 'consortium',
    description:
      'Reciprocal equity cross-shareholdings uniting automotive manufacturing, tier-1 electronics, and mineral trading houses.',
  },
  'pic-south-africa': {
    category: 'institutional',
    description:
      'Africa’s largest institutional asset manager (R2.7T AUM) holding cornerstone Government Employees Pension Fund stakes across JSE Top 40 leaders.',
  },
  'jse-bluechip-governance': {
    category: 'governance',
    description:
      'Independent chairpersons and senior directors steering board governance across South Africa’s flagship banking, telecom, retail, mining, and industrial groups.',
  },
};

/**
 * Computes institutional, board governance, and consortium interlocks across all corporations.
 */
export function computeGlobalInterlocks(corporations: Corporation[]): InterlockGroup[] {
  const buckets = new Map<string, InterlockGroup>();

  for (const corp of corporations) {
    for (const entity of corp.entities) {
      if (!entity.interlockKey) continue;

      let group = buckets.get(entity.interlockKey);
      if (!group) {
        const meta = INTERLOCK_METADATA[entity.interlockKey] ?? {
          category: 'governance' as const,
          description: 'Shared governance or institutional linkage across tracked corporations.',
        };
        group = {
          key: entity.interlockKey,
          label: entity.interlockOrg ?? entity.name,
          category: meta.category,
          description: meta.description,
          appearances: [],
        };
        buckets.set(entity.interlockKey, group);
      }

      group.appearances.push({
        corporationId: corp.id,
        corporationName: corp.name,
        ticker: corp.ticker,
        entityId: entity.id,
        entityName: entity.name,
        roleOrSector: entity.roleOrSector,
        ownershipPct: entity.ownershipPct,
      });
    }
  }

  return Array.from(buckets.values())
    .filter((g) => g.appearances.length >= 2)
    .sort((a, b) => b.appearances.length - a.appearances.length);
}

export interface EntityValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof NewEntityInput, string>>;
}

export function validateNewEntity(input: NewEntityInput): EntityValidationResult {
  const errors: Partial<Record<keyof NewEntityInput, string>> = {};

  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Enter an entity or person name (at least 2 characters).';
  }
  if (!input.roleOrSector.trim()) {
    errors.roleOrSector = 'Specify a role title or operating sector.';
  }
  if (!input.jurisdiction.trim()) {
    errors.jurisdiction = 'Specify a jurisdiction or country.';
  }
  if (!input.parentNodeId.trim()) {
    errors.parentNodeId = 'Select a connected entity in this corporation.';
  }
  if (input.ownershipPct !== undefined && input.ownershipPct.trim() !== '') {
    const parsed = Number(input.ownershipPct);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      errors.ownershipPct = 'Ownership stake must be a number between 0 and 100.';
    }
  }
  if (input.sinceYear !== undefined && input.sinceYear.trim() !== '') {
    const year = Number(input.sinceYear);
    if (!Number.isInteger(year) || year < 1800 || year > 2030) {
      errors.sinceYear = 'Enter a valid year between 1800 and 2030.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Counts entities grouped by EntityType for summary displays.
 */
export function countEntitiesByType(entities: CorporateEntity[]): Record<EntityType, number> {
  const counts: Record<EntityType, number> = {
    parent: 0,
    subsidiary: 0,
    executive: 0,
    board: 0,
    partner: 0,
  };
  for (const e of entities) {
    counts[e.type] += 1;
  }
  return counts;
}
