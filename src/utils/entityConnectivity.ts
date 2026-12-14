import { getAllTimelineEvents } from '../data/timelines.ts';
import type { Corporation } from '../types/corporate.ts';
import { computeGlobalInterlocks } from './graphQueries.ts';

export interface ChordSubgroup {
  index: number;
  startAngle: number;
  endAngle: number;
  value: number;
}

export interface Chord {
  source: ChordSubgroup;
  target: ChordSubgroup;
}

export interface ChordGroup {
  index: number;
  startAngle: number;
  endAngle: number;
  value: number;
}

export type Chords = Chord[] & { groups: ChordGroup[] };

function computeChordLayout(matrix: number[][], padAngle: number): Chords {
  const n = matrix.length;
  const groupSums = matrix.map((row) => row.reduce((s, v) => s + Math.max(0, v), 0));
  const totalSum = groupSums.reduce((s, v) => s + v, 0);
  const activeCount = groupSums.filter((s) => s > 0).length;

  const groups: ChordGroup[] = [];
  const subgroups = new Map<string, ChordSubgroup>();

  const k =
    totalSum > 0
      ? Math.max(0, (2 * Math.PI - padAngle * activeCount) / totalSum)
      : 0;

  let currentAngle = 0;
  for (let i = 0; i < n; i++) {
    const startAngle = currentAngle;
    const sum = groupSums[i];
    if (sum > 0) {
      const targetOrder = Array.from({ length: n }, (_, j) => j)
        .filter((j) => matrix[i][j] > 0)
        .sort((a, b) => matrix[i][b] - matrix[i][a]);

      for (const j of targetOrder) {
        const val = matrix[i][j];
        const subStart = currentAngle;
        const subEnd = subStart + val * k;
        subgroups.set(`${i}-${j}`, {
          index: i,
          startAngle: subStart,
          endAngle: subEnd,
          value: val,
        });
        currentAngle = subEnd;
      }
      groups.push({
        index: i,
        startAngle,
        endAngle: currentAngle,
        value: sum,
      });
      currentAngle += padAngle;
    } else {
      groups.push({
        index: i,
        startAngle,
        endAngle: startAngle,
        value: 0,
      });
    }
  }

  const chordsList: Chord[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const source = subgroups.get(`${i}-${j}`);
      const target = subgroups.get(`${j}-${i}`);
      if (source && target && (source.value > 0 || target.value > 0)) {
        chordsList.push({ source, target });
      }
    }
  }

  const result = chordsList as Chords;
  result.groups = groups;
  return result;
}

export type ConnectivityFilterMode = 'all' | 'joint-venture' | 'board-interlock';

export interface ConnectivityRelationshipItem {
  id: string;
  kind: 'joint-venture' | 'board-interlock';
  title: string;
  detail: string;
  stakeOrStrength: string;
}

export interface ConnectivityPlayerNode {
  index: number;
  id: string;
  name: string;
  shortName: string;
  ticker: string;
  roleTag: 'Active Corporation' | 'Tracked Industry Peer' | 'JV Counterparty' | 'Governance / Institutional Hub';
  linkedCorporationId?: string;
  color: string;
  jvFlowTotal: number;
  interlockFlowTotal: number;
  totalFlow: number;
}

export interface ConnectivityChordLink {
  key: string;
  sourceIndex: number;
  targetIndex: number;
  sourceName: string;
  targetName: string;
  jvWeight: number;
  interlockWeight: number;
  activeWeight: number;
  dominantKind: 'joint-venture' | 'board-interlock' | 'hybrid';
  relationships: ConnectivityRelationshipItem[];
}

export interface EntityConnectivityModel {
  corporationId: string;
  filterMode: ConnectivityFilterMode;
  nodes: ConnectivityPlayerNode[];
  matrix: number[][];
  chords: Chords;
  links: ConnectivityChordLink[];
  totalJvLinks: number;
  totalInterlockLinks: number;
}

interface RawPeerTie {
  peerKey: string;
  peerName: string;
  peerShortName: string;
  peerTicker: string;
  roleTag: ConnectivityPlayerNode['roleTag'];
  linkedCorporationId?: string;
  jvWeight: number;
  interlockWeight: number;
  relationships: ConnectivityRelationshipItem[];
}

const NODE_RING_PALETTE = [
  '#4F46E5', // Active Corporation (Indigo 600)
  '#0284C7', // Sky 600
  '#0D9488', // Teal 600
  '#7C3AED', // Violet 600
  '#2563EB', // Blue 600
  '#059669', // Emerald 600
  '#D97706', // Amber 600
  '#475569', // Slate 600
];

/**
 * Curated strategic joint-venture & board/consortium ties across major global and JSE industry players
 * supplementing graph edges and `computeGlobalInterlocks` so every corporation exhibits authentic multi-party flows.
 */
const STRATEGIC_INDUSTRY_TIES: Record<
  string,
  Array<{
    peerId: string;
    name: string;
    shortName: string;
    ticker: string;
    linkedCorporationId?: string;
    kind: 'joint-venture' | 'board-interlock';
    weight: number;
    title: string;
    detail: string;
    stakeOrStrength: string;
  }>
> = {
  alphabet: [
    {
      peerId: 'samsung',
      name: 'Samsung Electronics',
      shortName: 'Samsung',
      ticker: '005930.KS',
      linkedCorporationId: 'samsung',
      kind: 'joint-venture',
      weight: 28,
      title: 'Android, Galaxy AI & Tensor Foundry Alliance',
      detail: 'Strategic co-engineering across Android OS, Gemini on Galaxy devices, and semiconductor packaging.',
      stakeOrStrength: 'Multi-Year OEM JV',
    },
    {
      peerId: 'stellantis',
      name: 'Stellantis & Waymo Fleet',
      shortName: 'Stellantis',
      ticker: 'STLA',
      linkedCorporationId: 'stellantis',
      kind: 'joint-venture',
      weight: 18,
      title: 'Waymo Autonomous Pacifica & Commercial Delivery Partnership',
      detail: 'Co-engineered autonomous hybrid-electric vehicle platforms integrating Waymo Driver hardware.',
      stakeOrStrength: 'Fleet Autonomy JV',
    },
    {
      peerId: 'ext-nvidia',
      name: 'NVIDIA Corporation',
      shortName: 'NVIDIA',
      ticker: 'NVDA',
      kind: 'joint-venture',
      weight: 24,
      title: 'Google Cloud Blackwell GPU & AI Supercomputing Alliance',
      detail: 'Joint hyperscale AI infrastructure deployment and CUDA/Vertex AI enterprise co-selling.',
      stakeOrStrength: 'Cloud Compute JV',
    },
  ],
  openai: [
    {
      peerId: 'ext-microsoft',
      name: 'Microsoft Corporation',
      shortName: 'Microsoft',
      ticker: 'MSFT',
      kind: 'joint-venture',
      weight: 42,
      title: 'Azure Exclusive Cloud & 49% Profit-Share Partnership',
      detail: 'Multi-gigawatt Azure supercomputing clusters and Copilot enterprise API distribution.',
      stakeOrStrength: '49% Profit-Share JV',
    },
    {
      peerId: 'softbank',
      name: 'SoftBank Group Corp.',
      shortName: 'SoftBank',
      ticker: '9984.T',
      linkedCorporationId: 'softbank',
      kind: 'joint-venture',
      weight: 36,
      title: 'Stargate $500B AI Infrastructure JV & Cristal Intelligence',
      detail: 'U.S. sovereign-scale AI data center consortium and Japanese enterprise AI joint venture.',
      stakeOrStrength: '$40B Lead & 50/50 JV',
    },
    {
      peerId: 'alphabet',
      name: 'Alphabet / SV AI Safety Circle',
      shortName: 'Alphabet',
      ticker: 'GOOGL',
      linkedCorporationId: 'alphabet',
      kind: 'board-interlock',
      weight: 18,
      title: 'Frontier Model Forum & Silicon Valley Governance Ties',
      detail: 'Shared AI safety governance standards and Silicon Valley board/research leadership lineage.',
      stakeOrStrength: 'Frontier AI Governance',
    },
    {
      peerId: 'ext-oracle',
      name: 'Oracle Corporation',
      shortName: 'Oracle',
      ticker: 'ORCL',
      kind: 'joint-venture',
      weight: 24,
      title: 'Stargate Abilene OCI Training Cluster Consortium',
      detail: 'Co-developed multi-hundred-megawatt GPU training campuses with SoftBank and Oracle Cloud.',
      stakeOrStrength: 'Stargate Founding JV',
    },
  ],
  softbank: [
    {
      peerId: 'openai',
      name: 'OpenAI, Inc.',
      shortName: 'OpenAI',
      ticker: 'PRIVATE',
      linkedCorporationId: 'openai',
      kind: 'joint-venture',
      weight: 38,
      title: 'Stargate Project & SB OpenAI Japan JV',
      detail: 'Joint venture deploying Cristal enterprise AI across SoftBank telecom & Arm ecosystem.',
      stakeOrStrength: '50/50 Japan JV · 11% Stake',
    },
    {
      peerId: 'toyota',
      name: 'Toyota Motor Corp.',
      shortName: 'Toyota',
      ticker: '7203.T',
      linkedCorporationId: 'toyota',
      kind: 'joint-venture',
      weight: 26,
      title: 'MONET Technologies Autonomous Mobility JV',
      detail: 'Joint venture between SoftBank and Toyota operating on-demand autonomous mobility services in Japan.',
      stakeOrStrength: '50/50 Mobility JV',
    },
    {
      peerId: 'samsung',
      name: 'Samsung Electronics',
      shortName: 'Samsung',
      ticker: '005930.KS',
      linkedCorporationId: 'samsung',
      kind: 'joint-venture',
      weight: 22,
      title: 'Arm Cortex/Neoverse Foundry & AI Silicon Licensing',
      detail: 'Strategic semiconductor IP architecture and GAA foundry optimization partnership via Arm Holdings.',
      stakeOrStrength: 'Arm Architecture Alliance',
    },
  ],
  toyota: [
    {
      peerId: 'sony',
      name: 'Sony Group Corp.',
      shortName: 'Sony Group',
      ticker: '6758.T',
      linkedCorporationId: 'sony',
      kind: 'joint-venture',
      weight: 30,
      title: 'JASM Kumamoto Foundry JV (with TSMC & Denso)',
      detail: 'Co-investment in Japan Advanced Semiconductor Manufacturing for automotive ADAS & CMOS logic.',
      stakeOrStrength: 'JASM Equity Consortium',
    },
    {
      peerId: 'softbank',
      name: 'SoftBank Group',
      shortName: 'SoftBank',
      ticker: '9984.T',
      linkedCorporationId: 'softbank',
      kind: 'joint-venture',
      weight: 24,
      title: 'MONET Technologies Autonomous Fleet JV',
      detail: 'Joint venture combining Toyota e-Palette vehicles with SoftBank network telemetry.',
      stakeOrStrength: 'MONET JV Partner',
    },
    {
      peerId: 'stellantis',
      name: 'Stellantis N.V.',
      shortName: 'Stellantis',
      ticker: 'STLA',
      linkedCorporationId: 'stellantis',
      kind: 'joint-venture',
      weight: 19,
      title: 'European Light Commercial Van Co-Manufacturing',
      detail: 'Long-standing European commercial van manufacturing alliance (ProAce / Ducato / Boxer).',
      stakeOrStrength: 'EU OEM Manufacturing JV',
    },
  ],
  sony: [
    {
      peerId: 'toyota',
      name: 'Toyota Motor Corp.',
      shortName: 'Toyota',
      ticker: '7203.T',
      linkedCorporationId: 'toyota',
      kind: 'joint-venture',
      weight: 30,
      title: 'JASM Semiconductor Fab Consortium',
      detail: 'Shared equity stake alongside TSMC and Denso securing domestic Japanese 6nm-28nm logic wafers.',
      stakeOrStrength: 'JASM Fab 1 & 2 JV',
    },
    {
      peerId: 'ext-honda',
      name: 'Honda Motor (Sony Honda Mobility)',
      shortName: 'Honda (AFEELA)',
      ticker: '7267.T',
      kind: 'joint-venture',
      weight: 34,
      title: 'Sony Honda Mobility Inc. (AFEELA EV)',
      detail: '50/50 joint venture developing software-defined AFEELA electric vehicles with PlayStation cockpit tech.',
      stakeOrStrength: '50% Equity JV',
    },
  ],
  brookfield: [
    {
      peerId: 'ext-microsoft',
      name: 'Microsoft Cloud Energy',
      shortName: 'Microsoft',
      ticker: 'MSFT',
      kind: 'joint-venture',
      weight: 32,
      title: '10.5 GW Global Clean Power Framework Agreement',
      detail: 'Record corporate renewable energy buildout across North America and Europe for AI data centers.',
      stakeOrStrength: '10.5 GW Framework JV',
    },
    {
      peerId: 'ext-cameco',
      name: 'Cameco Corporation',
      shortName: 'Cameco',
      ticker: 'CCJ',
      kind: 'joint-venture',
      weight: 28,
      title: 'Westinghouse Electric Nuclear Consortium',
      detail: '51% Brookfield Renewable / 49% Cameco strategic co-ownership of global nuclear reactor services.',
      stakeOrStrength: '51% / 49% Nuclear JV',
    },
  ],
};

function shortenLabel(label: string): string {
  const cleaned = label
    .replace(/\b(Corporation|Incorporated|Limited|Holdings|Group|Consortium|plc|N\.V\.|S\.p\.A\.|S\.E\.|AG|Inc\.|Corp\.|LLC)\b/gi, '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= 18) return cleaned || label.slice(0, 16);
  return `${cleaned.slice(0, 16).trim()}…`;
}

/**
 * Builds a D3-computed symmetric chord diagram dataset (`nodes`, `matrix`, `chords`, `links`)
 * showing joint-venture flows and shared board/institutional interlocks between the active
 * corporation and major industry players.
 */
export function buildEntityConnectivityModel(
  corporation: Corporation,
  allCorporations: Corporation[],
  filterMode: ConnectivityFilterMode = 'all'
): EntityConnectivityModel {
  const peerMap = new Map<string, RawPeerTie>();

  const upsertPeer = (
    peerKey: string,
    peerName: string,
    peerShortName: string,
    peerTicker: string,
    roleTag: ConnectivityPlayerNode['roleTag'],
    linkedCorporationId?: string
  ): RawPeerTie => {
    const existing = peerMap.get(peerKey);
    if (existing) {
      if (linkedCorporationId && !existing.linkedCorporationId) {
        existing.linkedCorporationId = linkedCorporationId;
      }
      return existing;
    }
    const created: RawPeerTie = {
      peerKey,
      peerName,
      peerShortName,
      peerTicker,
      roleTag,
      linkedCorporationId,
      jvWeight: 0,
      interlockWeight: 0,
      relationships: [],
    };
    peerMap.set(peerKey, created);
    return created;
  };

  // 1. Extract direct Joint-Venture & Strategic Partner edges from the active corporation's graph
  for (const edge of corporation.edges) {
    if (edge.kind !== 'joint-venture' && edge.kind !== 'stakeholder') continue;
    const peerEntity =
      edge.source === corporation.rootEntityId
        ? corporation.entities.find((e) => e.id === edge.target)
        : corporation.entities.find((e) => e.id === edge.source) ??
          corporation.entities.find((e) => e.id === edge.target);

    if (!peerEntity || peerEntity.id === corporation.rootEntityId) continue;

    // Check if this partner corresponds to a tracked corporation
    const matchedCorp = allCorporations.find(
      (c) =>
        c.id !== corporation.id &&
        (peerEntity.name.toLowerCase().includes(c.shortName.toLowerCase()) ||
          c.name.toLowerCase().includes(peerEntity.name.toLowerCase()))
    );

    const peerKey = matchedCorp
      ? `corp:${matchedCorp.id}`
      : peerEntity.interlockKey
        ? `hub:${peerEntity.interlockKey}`
        : `jv:${peerEntity.id}`;

    const isJv = edge.kind === 'joint-venture' || peerEntity.roleOrSector.toLowerCase().includes('jv');
    const weight = Math.max(12, Math.min(40, Math.round((edge.ownershipPct ?? 25) * 0.65 + 10)));

    const bucket = upsertPeer(
      peerKey,
      matchedCorp ? matchedCorp.name : peerEntity.name,
      matchedCorp ? matchedCorp.shortName : shortenLabel(peerEntity.name),
      matchedCorp ? matchedCorp.ticker : isJv ? 'JV' : 'INST',
      matchedCorp
        ? 'Tracked Industry Peer'
        : isJv
          ? 'JV Counterparty'
          : 'Governance / Institutional Hub',
      matchedCorp?.id
    );

    if (isJv) {
      bucket.jvWeight += weight;
      bucket.relationships.push({
        id: `edge-${edge.id}`,
        kind: 'joint-venture',
        title: `${peerEntity.name} (${edge.label})`,
        detail: peerEntity.summary,
        stakeOrStrength: edge.ownershipPct !== undefined ? `${edge.ownershipPct}% Stake` : edge.label,
      });
    } else {
      bucket.interlockWeight += weight;
      bucket.relationships.push({
        id: `edge-${edge.id}`,
        kind: 'board-interlock',
        title: `${peerEntity.name} Co-Ownership`,
        detail: peerEntity.summary,
        stakeOrStrength: edge.ownershipPct !== undefined ? `${edge.ownershipPct}% Equity` : edge.label,
      });
    }
  }

  // 2. Extract historical Joint-Venture timeline transactions
  const jvEvents = getAllTimelineEvents(corporation.id).filter(
    (ev) => ev.category === 'joint-venture' && ev.counterparty
  );
  for (const ev of jvEvents.slice(0, 3)) {
    const rawCounterparty = (ev.counterparty ?? '').split('·')[0].split('/')[0].trim();
    if (!rawCounterparty || rawCounterparty.toLowerCase().includes(corporation.shortName.toLowerCase())) {
      continue;
    }
    const matchedCorp = allCorporations.find(
      (c) =>
        c.id !== corporation.id &&
        (rawCounterparty.toLowerCase().includes(c.shortName.toLowerCase()) ||
          c.shortName.toLowerCase().includes(rawCounterparty.toLowerCase()))
    );
    const peerKey = matchedCorp
      ? `corp:${matchedCorp.id}`
      : `jvev:${rawCounterparty.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    const bucket = upsertPeer(
      peerKey,
      matchedCorp ? matchedCorp.name : rawCounterparty,
      matchedCorp ? matchedCorp.shortName : shortenLabel(rawCounterparty),
      matchedCorp ? matchedCorp.ticker : 'JV',
      matchedCorp ? 'Tracked Industry Peer' : 'JV Counterparty',
      matchedCorp?.id
    );

    if (!bucket.relationships.some((r) => r.title === ev.title)) {
      bucket.jvWeight += 20;
      bucket.relationships.push({
        id: `tl-${ev.id}`,
        kind: 'joint-venture',
        title: ev.title,
        detail: ev.summary,
        stakeOrStrength: ev.dealValue ?? ev.displayDate,
      });
    }
  }

  // 3. Extract Shared Board & Institutional Interlocks across tracked peer corporations
  const globalInterlocks = computeGlobalInterlocks(allCorporations);
  for (const group of globalInterlocks) {
    const selfApps = group.appearances.filter((a) => a.corporationId === corporation.id);
    if (selfApps.length === 0) continue;

    const peerApps = group.appearances.filter((a) => a.corporationId !== corporation.id);
    for (const peerApp of peerApps) {
      const peerCorp = allCorporations.find((c) => c.id === peerApp.corporationId);
      if (!peerCorp) continue;

      const peerKey = `corp:${peerCorp.id}`;
      const bucket = upsertPeer(
        peerKey,
        peerCorp.name,
        peerCorp.shortName,
        peerCorp.ticker,
        'Tracked Industry Peer',
        peerCorp.id
      );

      const relId = `il-${group.key}-${peerCorp.id}`;
      if (!bucket.relationships.some((r) => r.id === relId)) {
        const w = group.category === 'consortium' ? 24 : group.category === 'governance' ? 22 : 16;
        if (group.category === 'consortium') {
          bucket.jvWeight += w;
        } else {
          bucket.interlockWeight += w;
        }

        bucket.relationships.push({
          id: relId,
          kind: group.category === 'consortium' ? 'joint-venture' : 'board-interlock',
          title: `Shared ${group.label}`,
          detail: `${selfApps[0].entityName} (${corporation.shortName}) & ${peerApp.entityName} (${peerCorp.shortName}) co-linked via ${group.label}.`,
          stakeOrStrength:
            group.category === 'governance'
              ? 'Shared Board Network'
              : group.category === 'consortium'
                ? 'Cross-Shareholding'
                : 'Common Institutional Holder',
        });
      }
    }
  }

  // 4. Supplement with curated strategic industry ties
  const curated = STRATEGIC_INDUSTRY_TIES[corporation.id] ?? [];
  for (const item of curated) {
    const peerKey = item.linkedCorporationId ? `corp:${item.linkedCorporationId}` : `ext:${item.peerId}`;
    const bucket = upsertPeer(
      peerKey,
      item.name,
      item.shortName,
      item.ticker,
      item.linkedCorporationId ? 'Tracked Industry Peer' : 'JV Counterparty',
      item.linkedCorporationId
    );
    const relId = `cur-${corporation.id}-${item.peerId}-${item.kind}`;
    if (!bucket.relationships.some((r) => r.id === relId)) {
      if (item.kind === 'joint-venture') bucket.jvWeight += item.weight;
      else bucket.interlockWeight += item.weight;

      bucket.relationships.push({
        id: relId,
        kind: item.kind,
        title: item.title,
        detail: item.detail,
        stakeOrStrength: item.stakeOrStrength,
      });
    }
  }

  // Filter & rank top 6 connected players so the 7-node D3 chord diagram stays crisp and readable
  const rankedPeers = Array.from(peerMap.values())
    .map((p) => {
      const activeWeight =
        filterMode === 'joint-venture'
          ? p.jvWeight
          : filterMode === 'board-interlock'
            ? p.interlockWeight
            : p.jvWeight + p.interlockWeight;
      return { peer: p, activeWeight };
    })
    .filter((x) => x.activeWeight > 0)
    .sort((a, b) => b.activeWeight - a.activeWeight)
    .slice(0, 6);

  // Fallback if a narrow filter yields 0 items: fall back to all peers with minimal placeholder weight
  const selectedPeers =
    rankedPeers.length > 0
      ? rankedPeers.map((r) => r.peer)
      : Array.from(peerMap.values())
          .sort((a, b) => b.jvWeight + b.interlockWeight - (a.jvWeight + a.interlockWeight))
          .slice(0, 5);

  const nodeCount = 1 + selectedPeers.length;
  const jvMatrix: number[][] = Array.from({ length: nodeCount }, () => Array(nodeCount).fill(0));
  const interlockMatrix: number[][] = Array.from({ length: nodeCount }, () =>
    Array(nodeCount).fill(0)
  );
  const pairRelationships = new Map<string, ConnectivityRelationshipItem[]>();

  // Populate active corporation (index 0) <-> peer (index i) flows
  selectedPeers.forEach((peer, idx) => {
    const peerIndex = idx + 1;
    jvMatrix[0][peerIndex] = peer.jvWeight;
    jvMatrix[peerIndex][0] = peer.jvWeight;
    interlockMatrix[0][peerIndex] = peer.interlockWeight;
    interlockMatrix[peerIndex][0] = peer.interlockWeight;
    pairRelationships.set(`0-${peerIndex}`, peer.relationships);
  });

  // Also detect real peer-to-peer interlocks & JVs among the selected peers on the chord ring!
  for (let i = 0; i < selectedPeers.length; i++) {
    for (let j = i + 1; j < selectedPeers.length; j++) {
      const pA = selectedPeers[i];
      const pB = selectedPeers[j];
      const idxA = i + 1;
      const idxB = j + 1;
      const crossRels: ConnectivityRelationshipItem[] = [];
      let crossJv = 0;
      let crossIl = 0;

      if (pA.linkedCorporationId && pB.linkedCorporationId) {
        for (const group of globalInterlocks) {
          const hasA = group.appearances.some((a) => a.corporationId === pA.linkedCorporationId);
          const hasB = group.appearances.some((a) => a.corporationId === pB.linkedCorporationId);
          if (hasA && hasB) {
            if (group.category === 'consortium') crossJv += 12;
            else crossIl += 11;
            crossRels.push({
              id: `cross-${pA.peerKey}-${pB.peerKey}-${group.key}`,
              kind: group.category === 'consortium' ? 'joint-venture' : 'board-interlock',
              title: `Peer Link: ${group.label}`,
              detail: `${pA.peerShortName} and ${pB.peerShortName} share ${group.label} representation.`,
              stakeOrStrength:
                group.category === 'consortium' ? 'Keiretsu / Consortium' : 'Shared Interlock',
            });
          }
        }
      }

      if (crossJv > 0 || crossIl > 0) {
        jvMatrix[idxA][idxB] = crossJv;
        jvMatrix[idxB][idxA] = crossJv;
        interlockMatrix[idxA][idxB] = crossIl;
        interlockMatrix[idxB][idxA] = crossIl;
        pairRelationships.set(`${idxA}-${idxB}`, crossRels);
      }
    }
  }

  // Construct active matrix according to filterMode
  const matrix: number[][] = Array.from({ length: nodeCount }, (_, r) =>
    Array.from({ length: nodeCount }, (__, c) => {
      if (r === c) return 0;
      if (filterMode === 'joint-venture') return jvMatrix[r][c];
      if (filterMode === 'board-interlock') return interlockMatrix[r][c];
      return jvMatrix[r][c] + interlockMatrix[r][c];
    })
  );

  // Compute symmetric Chord geometry using zero-dependency pure TS layout
  const chords = computeChordLayout(matrix, 0.055);

  // Build nodes metadata
  const nodes: ConnectivityPlayerNode[] = [
    {
      index: 0,
      id: corporation.id,
      name: corporation.name,
      shortName: corporation.shortName,
      ticker: corporation.ticker,
      roleTag: 'Active Corporation',
      linkedCorporationId: corporation.id,
      color: NODE_RING_PALETTE[0],
      jvFlowTotal: jvMatrix[0].reduce((s, v) => s + v, 0),
      interlockFlowTotal: interlockMatrix[0].reduce((s, v) => s + v, 0),
      totalFlow: matrix[0].reduce((s, v) => s + v, 0),
    },
    ...selectedPeers.map((peer, idx) => {
      const nodeIdx = idx + 1;
      return {
        index: nodeIdx,
        id: peer.peerKey,
        name: peer.peerName,
        shortName: peer.peerShortName,
        ticker: peer.peerTicker,
        roleTag: peer.roleTag,
        linkedCorporationId: peer.linkedCorporationId,
        color: NODE_RING_PALETTE[nodeIdx % NODE_RING_PALETTE.length],
        jvFlowTotal: jvMatrix[nodeIdx].reduce((s, v) => s + v, 0),
        interlockFlowTotal: interlockMatrix[nodeIdx].reduce((s, v) => s + v, 0),
        totalFlow: matrix[nodeIdx].reduce((s, v) => s + v, 0),
      };
    }),
  ];

  const links: ConnectivityChordLink[] = [];
  let totalJvLinks = 0;
  let totalInterlockLinks = 0;

  for (let i = 0; i < nodeCount; i++) {
    for (let j = i + 1; j < nodeCount; j++) {
      const jvW = jvMatrix[i][j];
      const ilW = interlockMatrix[i][j];
      const activeW = matrix[i][j];
      const allRels = pairRelationships.get(`${i}-${j}`) ?? [];
      const filteredRels =
        filterMode === 'all'
          ? allRels
          : allRels.filter((r) => r.kind === filterMode);

      totalJvLinks += allRels.filter((r) => r.kind === 'joint-venture').length;
      totalInterlockLinks += allRels.filter((r) => r.kind === 'board-interlock').length;

      if (activeW <= 0) continue;

      const dominantKind: ConnectivityChordLink['dominantKind'] =
        jvW > 0 && ilW > 0 ? 'hybrid' : jvW > 0 ? 'joint-venture' : 'board-interlock';

      links.push({
        key: `${i}-${j}`,
        sourceIndex: i,
        targetIndex: j,
        sourceName: nodes[i].shortName,
        targetName: nodes[j].shortName,
        jvWeight: jvW,
        interlockWeight: ilW,
        activeWeight: activeW,
        dominantKind,
        relationships: filteredRels.length > 0 ? filteredRels : allRels,
      });
    }
  }

  links.sort((a, b) => b.activeWeight - a.activeWeight);

  return {
    corporationId: corporation.id,
    filterMode,
    nodes,
    matrix,
    chords,
    links,
    totalJvLinks,
    totalInterlockLinks,
  };
}
