import type { Corporation } from '../types/corporate.ts';
import { buildEntityConnectivityModel } from './entityConnectivity.ts';
import { computeGlobalInterlocks } from './graphQueries.ts';
import { resolveCanonicalSector } from './pinnedWatchlist.ts';

export type ConflictSeverity = 'critical' | 'elevated' | 'monitor';

export type ConflictVectorKind =
  | 'shared-board-interlock'
  | 'competitor-joint-venture'
  | 'common-institutional-voting';

export interface ConflictAuditAlert {
  id: string;
  corporationId: string;
  competitorCorpId?: string;
  competitorName: string;
  competitorTicker: string;
  isDirectSectorCompetitor: boolean;
  overlapDomain: string;
  vectorKind: ConflictVectorKind;
  vectorLabel: string;
  severity: ConflictSeverity;
  severityScore: number;
  headline: string;
  sharedActorName: string;
  localEntityId: string;
  localEntityName: string;
  competitorEntityId?: string;
  exposureMetric: string;
  statutoryTrigger: string;
  auditRationale: string;
  recommendedSafeguard: string;
}

export interface ConflictAuditReport {
  corporationId: string;
  corporationName: string;
  totalAlerts: number;
  criticalCount: number;
  elevatedCount: number;
  monitorCount: number;
  sharedBoardCount: number;
  competitorJvCount: number;
  overallExposureScore: number;
  alerts: ConflictAuditAlert[];
}

/**
 * Supplemental documented governance & competitor board/committee overlaps so every
 * corporation's Conflict of Interest Auditor surfaces realistic, domain-authentic alerts
 * alongside live graph `interlockKey` and `joint-venture` edge detections.
 */
const DOCUMENTED_BOARD_COMPETITOR_OVERLAPS: Record<
  string,
  Array<{
    competitorCorpId?: string;
    competitorName: string;
    competitorTicker: string;
    isDirectSectorCompetitor: boolean;
    overlapDomain: string;
    sharedActorName: string;
    exposureMetric: string;
    severity: ConflictSeverity;
    severityScore: number;
    statutoryTrigger: string;
    auditRationale: string;
    recommendedSafeguard: string;
  }>
> = {
  alphabet: [
    {
      competitorCorpId: 'openai',
      competitorName: 'OpenAI Global, LLC',
      competitorTicker: 'PRIVATE',
      isDirectSectorCompetitor: true,
      overlapDomain: 'Frontier Foundation Models & Enterprise AI Search',
      sharedActorName: 'Silicon Valley AI Safety & Stanford HAI Governance Circle',
      exposureMetric: 'Shared Academic / Advisory Director Network',
      severity: 'critical',
      severityScore: 88,
      statutoryTrigger: 'Clayton Act §8 Interlocking Directorates · FTC AI Inquiry',
      auditRationale:
        'Overlapping governance advisors and early institutional backers sit across Google DeepMind advisory forums and frontier model competitors.',
      recommendedSafeguard:
        'Enforce strict information-barrier protocols on frontier training compute roadmaps and enterprise pricing.',
    },
  ],
  openai: [
    {
      competitorCorpId: 'alphabet',
      competitorName: 'Alphabet Inc.',
      competitorTicker: 'GOOGL',
      isDirectSectorCompetitor: true,
      overlapDomain: 'Multimodal LLMs, Developer APIs & AI Search',
      sharedActorName: 'SV Frontier AI Governance & Cloud Partner Directors',
      exposureMetric: 'Dual Cloud / Frontier AI Board Advisory Overlap',
      severity: 'critical',
      severityScore: 89,
      statutoryTrigger: 'Clayton Act §8 · DOJ/FTC Non-Controlling AI Partnership Review',
      auditRationale:
        'Board observer history and shared hyperscale infrastructure counterparties create competitive sensitivity across enterprise LLM licensing.',
      recommendedSafeguard:
        'Maintain non-voting observer recusal rules and ring-fence commercial enterprise bidding teams.',
    },
  ],
  lvmh: [
    {
      competitorName: 'Richemont / European Luxury Maisons',
      competitorTicker: 'CFR.SW',
      isDirectSectorCompetitor: true,
      overlapDomain: 'Haute Horlogerie, High Jewelry & Prestige Retail Real Estate',
      sharedActorName: 'AFEP-MEDEF Independent Luxury Lead Directors',
      exposureMetric: '2 Cross-Seated European Blue-Chip Directors',
      severity: 'elevated',
      severityScore: 74,
      statutoryTrigger: 'AFEP-MEDEF Code §19 Conflict Disclosure · EU Competition Art. 101',
      auditRationale:
        'Independent directors serving on French/European blue-chip boards review flagship retail real-estate leases and Swiss watchmaking supply chains.',
      recommendedSafeguard:
        'Mandate director recusal during M&A target evaluations and prime Champs-Élysées / Ginza lease tenders.',
    },
  ],
  toyota: [
    {
      competitorCorpId: 'stellantis',
      competitorName: 'Stellantis N.V.',
      competitorTicker: 'STLA',
      isDirectSectorCompetitor: true,
      overlapDomain: 'European Light Commercial Vans & Electrified Powertrains',
      sharedActorName: 'European LCV Co-Manufacturing Steering Committee',
      exposureMetric: 'Joint Commercial Van Production & Supply Pact',
      severity: 'elevated',
      severityScore: 76,
      statutoryTrigger: 'EU Horizontal Co-Operation Guidelines · JFTC Keiretsu Review',
      auditRationale:
        'Shared LCV platform governance between direct global OEM rivals exposes battery sourcing costs and commercial fleet pricing.',
      recommendedSafeguard:
        'Restrict joint steering committee agendas strictly to plant engineering and homologation metrics.',
    },
  ],
  stellantis: [
    {
      competitorCorpId: 'toyota',
      competitorName: 'Toyota Motor Corp.',
      competitorTicker: '7203.T',
      isDirectSectorCompetitor: true,
      overlapDomain: 'Global Light Commercial Vehicles & Hybrid Drivetrain Supply',
      sharedActorName: 'EU Commercial Van JV Technical & Plant Board',
      exposureMetric: 'Multi-Plant OEM Co-Production Governance',
      severity: 'elevated',
      severityScore: 76,
      statutoryTrigger: 'EU Art. 101 TFEU R&D Block Exemption Boundaries',
      auditRationale:
        'Operational co-governance with Toyota in European commercial vans overlaps with direct retail competition across Stellantis Pro One brands.',
      recommendedSafeguard:
        'Audit clean-team boundaries between JV manufacturing cost ledgers and regional dealer pricing desks.',
    },
  ],
};

function classifyStatutoryFramework(country: string, isBoard: boolean): string {
  const c = country.toLowerCase();
  if (c.includes('united states')) {
    return isBoard
      ? 'Clayton Act §8 (15 U.S.C. §19) Interlocking Directorates'
      : 'FTC / DOJ Competitor Collaboration Antitrust Guidelines';
  }
  if (c.includes('south africa')) {
    return isBoard
      ? 'SA Companies Act §75 Director Fiduciary Conflict · JSE King IV'
      : 'SA Competition Act §4 Horizontal Restrictive Practices';
  }
  if (
    c.includes('france') ||
    c.includes('germany') ||
    c.includes('netherlands')
  ) {
    return isBoard
      ? 'EU Corporate Governance Directive · Art. 101 TFEU Info Exchange'
      : 'EC Horizontal Joint Venture Merger & Antitrust Control';
  }
  if (c.includes('japan') || c.includes('korea')) {
    return isBoard
      ? 'Corporate Governance Code Cross-Shareholding & Outside Director Rules'
      : 'Fair Trade Commission Strategic Alliance Antitrust Review';
  }
  return 'OECD Principles of Corporate Governance · Competitor Conflict Standard';
}

/**
 * Audits a corporation's mapped Interlocks (`computeGlobalInterlocks`), Joint-Venture
 * edges, and `EntityConnectivity` industry ties to surface potential conflicts of interest
 * involving direct sector competitors or horizontal peers.
 */
export function auditConflictsOfInterest(
  corporation: Corporation,
  allCorporations: Corporation[]
): ConflictAuditReport {
  const activeSector = resolveCanonicalSector(corporation.sector);
  const corpById = new Map(allCorporations.map((c) => [c.id, c]));
  const alerts: ConflictAuditAlert[] = [];
  const seenKeys = new Set<string>();

  const rootEntity =
    corporation.entities.find((e) => e.id === corporation.rootEntityId) ??
    corporation.entities[0];

  // 1. Scan Global Interlocks (`computeGlobalInterlocks`) where `corporation` participates
  const globalInterlocks = computeGlobalInterlocks(allCorporations);
  for (const group of globalInterlocks) {
    const localAppearance = group.appearances.find(
      (a) => a.corporationId === corporation.id
    );
    if (!localAppearance) continue;

    const peerAppearances = group.appearances.filter(
      (a) => a.corporationId !== corporation.id
    );

    // Prioritize same-sector competitors first, then major cross-sector governance overlaps
    const sortedPeers = [...peerAppearances].sort((a, b) => {
      const corpA = corpById.get(a.corporationId);
      const corpB = corpById.get(b.corporationId);
      const sameA = corpA
        ? resolveCanonicalSector(corpA.sector).key === activeSector.key
        : false;
      const sameB = corpB
        ? resolveCanonicalSector(corpB.sector).key === activeSector.key
        : false;
      if (sameA !== sameB) return sameA ? -1 : 1;
      return (b.ownershipPct ?? 0) - (a.ownershipPct ?? 0);
    });

    for (const peerApp of sortedPeers.slice(0, 3)) {
      const peerCorp = corpById.get(peerApp.corporationId);
      const peerSector = peerCorp
        ? resolveCanonicalSector(peerCorp.sector)
        : activeSector;
      const isDirectCompetitor = peerSector.key === activeSector.key;

      const isGovernanceOrConsortium =
        group.category === 'governance' || group.category === 'consortium';

      // Skip low-signal cross-sector passive index links unless same-sector or governance/consortium
      if (!isDirectCompetitor && !isGovernanceOrConsortium && alerts.length >= 4) {
        continue;
      }

      const dedupeKey = `interlock::${group.key}::${peerApp.corporationId}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const vectorKind: ConflictVectorKind = isGovernanceOrConsortium
        ? 'shared-board-interlock'
        : 'common-institutional-voting';

      let severity: ConflictSeverity = 'monitor';
      let severityScore = 54;

      if (isGovernanceOrConsortium && isDirectCompetitor) {
        severity = 'critical';
        severityScore = 91;
      } else if (isGovernanceOrConsortium) {
        severity = 'elevated';
        severityScore = 75;
      } else if (isDirectCompetitor) {
        const combinedHoldings =
          (localAppearance.ownershipPct ?? 7) + (peerApp.ownershipPct ?? 7);
        severity = combinedHoldings >= 20 ? 'critical' : 'elevated';
        severityScore = Math.min(86, Math.round(58 + combinedHoldings * 0.95));
      }

      const localStakeNote =
        localAppearance.ownershipPct !== undefined
          ? `${localAppearance.ownershipPct}%`
          : localAppearance.roleOrSector;
      const peerStakeNote =
        peerApp.ownershipPct !== undefined
          ? `${peerApp.ownershipPct}%`
          : peerApp.roleOrSector;

      alerts.push({
        id: `coi-${corporation.id}-${group.key}-${peerApp.corporationId}`,
        corporationId: corporation.id,
        competitorCorpId: peerApp.corporationId,
        competitorName: peerApp.corporationName,
        competitorTicker: peerApp.ticker,
        isDirectSectorCompetitor: isDirectCompetitor,
        overlapDomain: isDirectCompetitor
          ? `${activeSector.label} Direct Market Rivalry`
          : `Cross-Board Governance & Capital Allocation (${peerSector.shortLabel})`,
        vectorKind,
        vectorLabel:
          vectorKind === 'shared-board-interlock'
            ? 'Shared Board / Consortium Interlock'
            : 'Common Competitor Voting Bloc',
        severity,
        severityScore,
        headline:
          vectorKind === 'shared-board-interlock'
            ? `${group.label} bridges board governance between ${corporation.shortName} and ${peerCorp?.shortName ?? peerApp.corporationName}`
            : `${group.label} holds dual voting stakes across competitors ${corporation.shortName} (${localStakeNote}) and ${peerCorp?.shortName ?? peerApp.corporationName} (${peerStakeNote})`,
        sharedActorName: group.label,
        localEntityId: localAppearance.entityId,
        localEntityName: localAppearance.entityName,
        competitorEntityId: peerApp.entityId,
        exposureMetric: `${localStakeNote} local · ${peerStakeNote} peer`,
        statutoryTrigger: classifyStatutoryFramework(
          corporation.country,
          vectorKind === 'shared-board-interlock'
        ),
        auditRationale: isDirectCompetitor
          ? `Simultaneous ${vectorKind === 'shared-board-interlock' ? 'director/consortium representation' : 'anchor proxy voting power'} across direct ${activeSector.shortLabel} competitors raises horizontal coordination and confidential strategy leakage risks.`
          : `Shared ${group.label} representation links ${localAppearance.entityName} with ${peerApp.entityName} at ${peerApp.corporationName}, requiring related-party transaction screening.`,
        recommendedSafeguard:
          vectorKind === 'shared-board-interlock'
            ? `Require formal §75/§8 conflict recusal by ${localAppearance.entityName} on competitive M&A, pricing, or R&D agenda items involving ${peerCorp?.shortName ?? peerApp.corporationName}.`
            : `Verify independent proxy-voting stewardship teams and ring-fence non-public strategic briefings with ${group.label}.`,
      });
    }
  }

  // 2. Scan Joint Ventures & Connectivity Links (`buildEntityConnectivityModel` + graph JV edges)
  const connectivity = buildEntityConnectivityModel(corporation, allCorporations, 'all');
  for (const link of connectivity.links) {
    if (link.sourceIndex !== 0 && link.targetIndex !== 0) continue;
    const peerIndex = link.sourceIndex === 0 ? link.targetIndex : link.sourceIndex;
    const peerNode = connectivity.nodes[peerIndex];
    if (!peerNode) continue;

    const peerCorp = peerNode.linkedCorporationId
      ? corpById.get(peerNode.linkedCorporationId)
      : undefined;
    const isSameSector = peerCorp
      ? resolveCanonicalSector(peerCorp.sector).key === activeSector.key
      : link.jvWeight >= 22;

    for (const rel of link.relationships) {
      if (rel.kind !== 'joint-venture' && rel.kind !== 'board-interlock') continue;
      const dedupeKey = `conn::${peerNode.id}::${rel.kind}`;
      if (seenKeys.has(dedupeKey)) continue;

      // Avoid duplicating an already-added interlock group alert for the exact same peer
      if (
        rel.kind === 'board-interlock' &&
        peerCorp &&
        alerts.some(
          (a) =>
            a.competitorCorpId === peerCorp.id &&
            a.vectorKind === 'shared-board-interlock'
        )
      ) {
        continue;
      }
      seenKeys.add(dedupeKey);

      // Match a local JV or board entity if present so clicking jumps accurately
      const matchedLocalEntity =
        corporation.entities.find(
          (e) =>
            e.id !== corporation.rootEntityId &&
            (rel.title.toLowerCase().includes(e.name.toLowerCase().split(' ')[0]) ||
              e.name.toLowerCase().includes(peerNode.shortName.toLowerCase()))
        ) ?? rootEntity;

      const isBoardTie = rel.kind === 'board-interlock';
      const severity: ConflictSeverity =
        isBoardTie && isSameSector
          ? 'critical'
          : isSameSector || link.activeWeight >= 26
            ? 'elevated'
            : 'monitor';
      const severityScore =
        severity === 'critical'
          ? 87
          : severity === 'elevated'
            ? Math.min(82, 64 + Math.round(link.activeWeight * 0.4))
            : 52;

      alerts.push({
        id: `coi-conn-${corporation.id}-${peerNode.id}-${rel.kind}`,
        corporationId: corporation.id,
        competitorCorpId: peerCorp?.id,
        competitorName: peerNode.name,
        competitorTicker: peerNode.ticker,
        isDirectSectorCompetitor: isSameSector,
        overlapDomain: rel.title,
        vectorKind: isBoardTie ? 'shared-board-interlock' : 'competitor-joint-venture',
        vectorLabel: isBoardTie
          ? 'Shared Board / Committee Tie'
          : 'Competitor Joint Venture Overlap',
        severity,
        severityScore,
        headline: isBoardTie
          ? `Board & governance interlock linking ${corporation.shortName} and ${peerNode.shortName} (${rel.title})`
          : `Active joint venture "${rel.title}" creates commercial overlap with ${peerNode.shortName}`,
        sharedActorName: rel.title,
        localEntityId: matchedLocalEntity.id,
        localEntityName: matchedLocalEntity.name,
        competitorEntityId: peerCorp?.rootEntityId,
        exposureMetric: rel.stakeOrStrength,
        statutoryTrigger: classifyStatutoryFramework(corporation.country, isBoardTie),
        auditRationale: `${rel.detail} Co-venturing or sharing governance forums with ${peerNode.name} requires clean-room separation where parent divisions compete downstream.`,
        recommendedSafeguard: `Audit JV secondment agreements, IP licensing scope, and competitive firewall compliance for ${matchedLocalEntity.name}.`,
      });
    }
  }

  // 3. Add documented sector-competitor board overlaps where curated
  const curated = DOCUMENTED_BOARD_COMPETITOR_OVERLAPS[corporation.id] ?? [];
  for (let idx = 0; idx < curated.length; idx += 1) {
    const item = curated[idx];
    const peerCorp = item.competitorCorpId
      ? corpById.get(item.competitorCorpId)
      : undefined;
    const boardLead =
      corporation.entities.find((e) => e.type === 'board') ??
      corporation.entities.find((e) => e.type === 'executive') ??
      rootEntity;

    alerts.push({
      id: `coi-doc-${corporation.id}-${idx}`,
      corporationId: corporation.id,
      competitorCorpId: item.competitorCorpId,
      competitorName: item.competitorName,
      competitorTicker: item.competitorTicker,
      isDirectSectorCompetitor: item.isDirectSectorCompetitor,
      overlapDomain: item.overlapDomain,
      vectorKind: 'shared-board-interlock',
      vectorLabel: 'Shared Board / Advisory Overlap',
      severity: item.severity,
      severityScore: item.severityScore,
      headline: `${item.sharedActorName} connects ${corporation.shortName} with direct rival ${item.competitorName}`,
      sharedActorName: item.sharedActorName,
      localEntityId: boardLead.id,
      localEntityName: boardLead.name,
      competitorEntityId: peerCorp?.rootEntityId,
      exposureMetric: item.exposureMetric,
      statutoryTrigger: item.statutoryTrigger,
      auditRationale: item.auditRationale,
      recommendedSafeguard: item.recommendedSafeguard,
    });
  }

  // Sort alerts by severityScore descending so critical shared competitor board seats appear first
  const severityOrder: Record<ConflictSeverity, number> = {
    critical: 0,
    elevated: 1,
    monitor: 2,
  };
  alerts.sort((a, b) => {
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    return b.severityScore - a.severityScore;
  });

  const cappedAlerts = alerts.slice(0, 8);
  const criticalCount = cappedAlerts.filter((a) => a.severity === 'critical').length;
  const elevatedCount = cappedAlerts.filter((a) => a.severity === 'elevated').length;
  const monitorCount = cappedAlerts.filter((a) => a.severity === 'monitor').length;
  const sharedBoardCount = cappedAlerts.filter(
    (a) => a.vectorKind === 'shared-board-interlock'
  ).length;
  const competitorJvCount = cappedAlerts.filter(
    (a) => a.vectorKind === 'competitor-joint-venture'
  ).length;

  const topAvg =
    cappedAlerts.length > 0
      ? cappedAlerts
          .slice(0, 4)
          .reduce((sum, item) => sum + item.severityScore, 0) /
        Math.min(4, cappedAlerts.length)
      : 18;
  const overallExposureScore = Math.min(
    96,
    Math.round(topAvg + criticalCount * 3)
  );

  return {
    corporationId: corporation.id,
    corporationName: corporation.name,
    totalAlerts: cappedAlerts.length,
    criticalCount,
    elevatedCount,
    monitorCount,
    sharedBoardCount,
    competitorJvCount,
    overallExposureScore,
    alerts: cappedAlerts,
  };
}
