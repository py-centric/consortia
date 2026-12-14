import type { CorporateEntity, Corporation, InterlockGroup } from '../types/corporate.ts';
import { computeGlobalInterlocks, findShortestPath } from './graphQueries.ts';

export type InterlockStrengthTier = 'none' | 'low' | 'moderate' | 'strong' | 'direct';

export interface InterlockMatrixColumn {
  key: string;
  label: string;
  shortLabel: string;
  category: InterlockGroup['category'];
  description: string;
  appearanceCount: number;
  corporationNames: string[];
}

export interface InterlockMatrixRow {
  rowId: string;
  entityId: string;
  entityName: string;
  roleOrSector: string;
  entityType: CorporateEntity['type'];
  corporationId: string;
  corporationShortName: string;
  jurisdiction: string;
  directInterlockKey?: string;
  peakStrength: number;
  avgStrength: number;
}

export interface InterlockMatrixCell {
  rowId: string;
  columnKey: string;
  strength: number;
  tier: InterlockStrengthTier;
  rationale: string;
  sharedCorporations: string[];
  directMatch: boolean;
}

export interface BoardInterlockMatrix {
  scope: 'active' | 'global';
  rows: InterlockMatrixRow[];
  columns: InterlockMatrixColumn[];
  cells: Record<string, InterlockMatrixCell>;
  maxStrength: number;
  strongLinkCount: number;
  averageStrength: number;
}

const SHORT_INTERLOCK_LABELS: Record<string, string> = {
  'vanguard-group': 'Vanguard Group',
  'blackrock-inc': 'BlackRock, Inc.',
  'european-bluechip-governance': 'EU Blue-Chip Gov.',
  'independent-audit-network': 'Audit Network',
  'silicon-valley-governance': 'SV Governance',
  'japan-mobility-keiretsu': 'Japan Keiretsu',
  'pic-south-africa': 'PIC South Africa',
  'jse-bluechip-governance': 'JSE Blue-Chip Gov.',
};

const EUROPEAN_REGEX =
  /\b(france|germany|netherlands|italy|spain|united kingdom|denmark|switzerland|belgium|europe|european)\b/i;

const US_TECH_REGEX =
  /\b(california|stanford|silicon valley|alphabet|google|deepmind|artificial intelligence|software|cloud)\b/i;

const JAPAN_REGEX = /\b(japan|tokyo|aichi|keiretsu|toyota)\b/i;

const AUDIT_REGEX = /\b(audit|risk|finance|cfo|compliance|lead independent)\b/i;

export function classifyInterlockStrengthTier(strength: number): InterlockStrengthTier {
  if (strength >= 80) return 'direct';
  if (strength >= 55) return 'strong';
  if (strength >= 32) return 'moderate';
  if (strength >= 12) return 'low';
  return 'none';
}

function getSeniorityBonus(entity: CorporateEntity): number {
  const role = entity.roleOrSector.toLowerCase();
  if (role.includes('chair')) return 12;
  if (role.includes('lead') || role.includes('senior') || role.includes('vice')) return 8;
  if (role.includes('audit') || role.includes('founder')) return 6;
  return 2;
}

function textBlob(entity: CorporateEntity, corp: Corporation): string {
  return [
    entity.name,
    entity.roleOrSector,
    entity.jurisdiction,
    entity.summary,
    entity.interlockOrg ?? '',
    ...(entity.affiliations ?? []),
    corp.country,
    corp.sector,
  ]
    .join(' ')
    .toLowerCase();
}

function selectBoardCandidates(corporation: Corporation): CorporateEntity[] {
  const boardMembers = corporation.entities.filter((e) => e.type === 'board');
  // Include chair/CEO executives if board count is small so every corporation has a rich governance matrix
  const executiveChairs = corporation.entities.filter(
    (e) =>
      e.type === 'executive' &&
      (e.roleOrSector.toLowerCase().includes('chair') ||
        e.roleOrSector.toLowerCase().includes('ceo') ||
        Boolean(e.interlockKey))
  );

  const combined: CorporateEntity[] = [...boardMembers];
  for (const exec of executiveChairs) {
    if (combined.length >= 5) break;
    if (!combined.some((m) => m.id === exec.id)) {
      combined.push(exec);
    }
  }
  return combined;
}

function computeCellScore(
  member: CorporateEntity,
  corp: Corporation,
  interlock: InterlockGroup
): InterlockMatrixCell {
  const rowId = `${corp.id}::${member.id}`;
  const blob = textBlob(member, corp);
  const seniority = getSeniorityBonus(member);
  const sharedCorps = Array.from(new Set(interlock.appearances.map((a) => a.corporationName)));

  // 1. Direct repository match via interlockKey
  if (member.interlockKey && member.interlockKey === interlock.key) {
    const breadthBonus = Math.min(14, interlock.appearances.length * 4);
    const strength = Math.min(99, 76 + breadthBonus + Math.round(seniority * 0.6));
    return {
      rowId,
      columnKey: interlock.key,
      strength,
      tier: classifyInterlockStrengthTier(strength),
      rationale: `Direct board/governance interlock logged in repository (${interlock.appearances.length} tracked seats across ${sharedCorps.join(', ')}).`,
      sharedCorporations: sharedCorps,
      directMatch: true,
    };
  }

  let score = 0;
  const reasons: string[] = [];

  // 2. Co-presence in the same corporation (e.g., Vanguard/BlackRock institutional holder or co-board member)
  const sameCorpAppearances = interlock.appearances.filter((a) => a.corporationId === corp.id);
  if (sameCorpAppearances.length > 0) {
    let bestHopScore = 0;
    let bestStake = 0;
    let peerName = sameCorpAppearances[0].entityName;

    for (const app of sameCorpAppearances) {
      if (app.ownershipPct && app.ownershipPct > bestStake) {
        bestStake = app.ownershipPct;
        peerName = app.entityName;
      }
      const path = findShortestPath(corp.entities, corp.edges, member.id, app.entityId);
      const hops = path.length > 1 ? path.length - 1 : 0;
      if (hops === 1) {
        bestHopScore = Math.max(bestHopScore, 44);
        peerName = app.entityName;
      } else if (hops === 2) {
        bestHopScore = Math.max(bestHopScore, 34);
      } else if (hops >= 3) {
        bestHopScore = Math.max(bestHopScore, 22);
      } else {
        bestHopScore = Math.max(bestHopScore, 26);
      }
    }

    const stakeBoost = bestStake > 0 ? Math.min(18, Math.round(bestStake * 1.9)) : 10;
    const coScore = bestHopScore + stakeBoost + Math.round(seniority * 0.7);
    score += coScore;

    if (interlock.category === 'institutional') {
      reasons.push(
        `Shared governance oversight with ${peerName}${bestStake > 0 ? ` (${bestStake}% stake)` : ''} at ${corp.shortName}.`
      );
    } else {
      reasons.push(`Co-serves on ${corp.shortName} governance structure alongside ${peerName}.`);
    }
  }

  // 3. Thematic / committee / regional mandate alignment with the external interlock
  if (interlock.key === 'independent-audit-network' && AUDIT_REGEX.test(blob)) {
    const add = sameCorpAppearances.length > 0 ? 14 : 36 + seniority;
    score += add;
    reasons.push('Holds audit, risk, or lead independent oversight mandate aligned with audit network.');
  }

  if (interlock.key === 'european-bluechip-governance' && EUROPEAN_REGEX.test(blob)) {
    const add = sameCorpAppearances.length > 0 ? 12 : 30 + Math.round(seniority * 0.8);
    score += add;
    reasons.push(`European board/supervisory domicile (${member.jurisdiction}) overlaps EU blue-chip governance circle.`);
  }

  if (interlock.key === 'silicon-valley-governance' && US_TECH_REGEX.test(blob)) {
    const add = sameCorpAppearances.length > 0 ? 10 : 28 + Math.round(seniority * 0.8);
    score += add;
    reasons.push('Technology/AI governance leadership aligned with Silicon Valley board network.');
  }

  if (interlock.key === 'japan-mobility-keiretsu' && JAPAN_REGEX.test(blob)) {
    const add = sameCorpAppearances.length > 0 ? 14 : 38 + Math.round(seniority * 0.8);
    score += add;
    reasons.push('Cross-shareholding & mobility governance alignment with Japanese keiretsu circle.');
  }

  // 4. Cross-market institutional exposure for public-board directors when not directly held
  if (
    score === 0 &&
    interlock.category === 'institutional' &&
    corp.isPublic &&
    (corp.publicMarketData?.freeFloatPct ?? 0) >= 60
  ) {
    const base = Math.round(((corp.publicMarketData?.freeFloatPct ?? 60) - 50) * 0.35) + Math.round(seniority * 0.5);
    score = Math.max(8, Math.min(26, base));
    reasons.push(
      `Indirect index-stewardship exposure via ${corp.publicMarketData?.freeFloatPct.toFixed(1)}% public free float.`
    );
  }

  const bounded = Math.max(0, Math.min(92, Math.round(score)));

  return {
    rowId,
    columnKey: interlock.key,
    strength: bounded,
    tier: classifyInterlockStrengthTier(bounded),
    rationale:
      reasons.length > 0
        ? reasons.join(' ')
        : `No direct board seat or institutional co-governance link recorded between ${member.name} and ${interlock.label}.`,
    sharedCorporations: sharedCorps,
    directMatch: false,
  };
}

/**
 * Builds a deterministic Board Member × External Interlocks relationship strength
 * heat map matrix using the existing global interlocks repository.
 */
export function buildBoardInterlockMatrix(
  activeCorporation: Corporation,
  allCorporations: Corporation[],
  scope: 'active' | 'global' = 'active'
): BoardInterlockMatrix {
  const interlockGroups = computeGlobalInterlocks(allCorporations);

  const columns: InterlockMatrixColumn[] = interlockGroups.map((group) => ({
    key: group.key,
    label: group.label,
    shortLabel: SHORT_INTERLOCK_LABELS[group.key] ?? group.label,
    category: group.category,
    description: group.description,
    appearanceCount: group.appearances.length,
    corporationNames: Array.from(new Set(group.appearances.map((a) => a.corporationName))),
  }));

  const targetCorps = scope === 'active' ? [activeCorporation] : allCorporations;
  const cells: Record<string, InterlockMatrixCell> = {};
  const rows: InterlockMatrixRow[] = [];

  for (const corp of targetCorps) {
    const candidates = selectBoardCandidates(corp);
    for (const member of candidates) {
      const rowId = `${corp.id}::${member.id}`;
      let peak = 0;
      let sum = 0;

      for (const group of interlockGroups) {
        const cell = computeCellScore(member, corp, group);
        cells[`${rowId}|${group.key}`] = cell;
        if (cell.strength > peak) peak = cell.strength;
        sum += cell.strength;
      }

      rows.push({
        rowId,
        entityId: member.id,
        entityName: member.name,
        roleOrSector: member.roleOrSector,
        entityType: member.type,
        corporationId: corp.id,
        corporationShortName: corp.shortName,
        jurisdiction: member.jurisdiction,
        directInterlockKey: member.interlockKey,
        peakStrength: peak,
        avgStrength: columns.length > 0 ? Math.round((sum / columns.length) * 10) / 10 : 0,
      });
    }
  }

  // Sort rows by peak strength descending so strongest interlock connectors surface first
  rows.sort((a, b) => b.peakStrength - a.peakStrength || b.avgStrength - a.avgStrength);

  // Cap global view to top 12 board leaders for crisp matrix legibility
  const visibleRows = scope === 'global' ? rows.slice(0, 12) : rows;
  const visibleRowIds = new Set(visibleRows.map((r) => r.rowId));

  let maxStrength = 0;
  let strongLinkCount = 0;
  let totalScore = 0;
  let totalCells = 0;

  for (const row of visibleRows) {
    for (const col of columns) {
      const cell = cells[`${row.rowId}|${col.key}`];
      if (!cell) continue;
      if (cell.strength > maxStrength) maxStrength = cell.strength;
      if (cell.strength >= 55) strongLinkCount += 1;
      totalScore += cell.strength;
      totalCells += 1;
    }
  }

  // Filter cells map to only visible rows
  const filteredCells: Record<string, InterlockMatrixCell> = {};
  for (const [k, cell] of Object.entries(cells)) {
    if (visibleRowIds.has(cell.rowId)) {
      filteredCells[k] = cell;
    }
  }

  return {
    scope,
    rows: visibleRows,
    columns,
    cells: filteredCells,
    maxStrength,
    strongLinkCount,
    averageStrength: totalCells > 0 ? Math.round((totalScore / totalCells) * 10) / 10 : 0,
  };
}
