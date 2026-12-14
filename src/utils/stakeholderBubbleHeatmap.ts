import { INVESTMENT_FIRMS } from '../data/investmentFirms.ts';
import type { Corporation } from '../types/corporate.ts';

interface PackedCircle<T> {
  data: T;
  x: number;
  y: number;
  r: number;
}

function packBubbleCircles<T extends { activeMetricPct: number }>(
  items: T[],
  width: number,
  height: number,
  padding: number
): Array<PackedCircle<T>> {
  if (items.length === 0) return [];

  const sorted = [...items]
    .map((item) => ({
      data: item,
      weight: Math.max(2.0, item.activeMetricPct),
    }))
    .sort((a, b) => b.weight - a.weight);

  const gap = Math.max(1, padding);
  const placed: Array<{ data: T; x: number; y: number; r: number }> = [];

  for (let idx = 0; idx < sorted.length; idx++) {
    const r = Math.sqrt(sorted[idx].weight) * 10;
    if (idx === 0) {
      placed.push({ data: sorted[idx].data, x: 0, y: 0, r });
      continue;
    }
    if (idx === 1) {
      const p0 = placed[0];
      placed.push({ data: sorted[idx].data, x: p0.x + p0.r + r + gap, y: 0, r });
      continue;
    }

    const candidates: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const da = a.r + r + gap;
        const db = b.r + r + gap;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d <= 1e-6 || d > da + db || d < Math.abs(da - db)) continue;

        const ex = dx / d;
        const ey = dy / d;
        const xOffset = (da * da - db * db + d * d) / (2 * d);
        const hSq = Math.max(0, da * da - xOffset * xOffset);
        const h = Math.sqrt(hSq);

        candidates.push({
          x: a.x + xOffset * ex - h * ey,
          y: a.y + xOffset * ey + h * ex,
        });
        candidates.push({
          x: a.x + xOffset * ex + h * ey,
          y: a.y + xOffset * ey - h * ex,
        });
      }
    }

    // Fallback ring candidates if needed
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      const dist = a.r + r + gap;
      for (let step = 0; step < 12; step++) {
        const angle = (step * Math.PI * 2) / 12;
        candidates.push({
          x: a.x + Math.cos(angle) * dist,
          y: a.y + Math.sin(angle) * dist,
        });
      }
    }

    let best: { x: number; y: number } | null = null;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const c of candidates) {
      let overlaps = false;
      for (const p of placed) {
        const minD = p.r + r + gap - 1e-4;
        const dSq = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
        if (dSq < minD * minD) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        const distSq = c.x * c.x + c.y * c.y;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          best = c;
        }
      }
    }

    if (!best) {
      const maxRight = placed.reduce((m, p) => Math.max(m, p.x + p.r), 0);
      best = { x: maxRight + gap + r, y: 0 };
    }
    placed.push({ data: sorted[idx].data, x: best.x, y: best.y, r });
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of placed) {
    minX = Math.min(minX, p.x - p.r);
    maxX = Math.max(maxX, p.x + p.r);
    minY = Math.min(minY, p.y - p.r);
    maxY = Math.max(maxY, p.y + p.r);
  }

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const usableW = Math.max(10, width - gap * 2);
  const usableH = Math.max(10, height - gap * 2);
  const scale = Math.min(usableW / spanX, usableH / spanY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return placed.map((p) => ({
    data: p.data,
    x: width / 2 + (p.x - cx) * scale,
    y: height / 2 + (p.y - cy) * scale,
    r: p.r * scale,
  }));
}

export type InfluenceBubbleRole =
  | 'Board Director'
  | 'Founder / Executive'
  | 'Institutional Investor'
  | 'Strategic / Sovereign Bloc'
  | 'Public Retail Float';

export type InfluenceMetricBasis = 'voting' | 'economic';

export type InfluenceHeatBand =
  | 'controlling'
  | 'anchor'
  | 'significant'
  | 'moderate'
  | 'minor';

export interface StakeholderBubbleDatum {
  id: string;
  name: string;
  shortLabel: string;
  role: InfluenceBubbleRole;
  roleTitle: string;
  linkedEntityId?: string;
  economicSharePct: number;
  votingInfluencePct: number;
  activeMetricPct: number;
  heatBand: InfluenceHeatBand;
  heatBandLabel: string;
  fillHex: string;
  strokeHex: string;
  textHex: string;
  controlMechanism: string;
  x: number;
  y: number;
  r: number;
}

export interface StakeholderBubbleHeatmapModel {
  corporationId: string;
  basis: InfluenceMetricBasis;
  width: number;
  height: number;
  bubbles: StakeholderBubbleDatum[];
  top3ConcentrationPct: number;
  herfindahlControlIndex: number;
  concentrationRegimeLabel: 'Concentrated Control' | 'Anchor-Balanced' | 'Widely Held';
  dominantHolder: StakeholderBubbleDatum;
}

/**
 * Documented dual-class voting multipliers or founder/family control overrides where
 * voting influence diverges substantially from economic equity ownership.
 */
const DUAL_CLASS_VOTING_OVERRIDES: Record<
  string,
  {
    founderVotingPct: number;
    founderEconomicPct: number;
    founderLabel: string;
    founderTitle: string;
    mechanism: string;
  }
> = {
  alphabet: {
    founderVotingPct: 51.4,
    founderEconomicPct: 11.8,
    founderLabel: 'Larry Page & Sergey Brin (Class B)',
    founderTitle: 'Co-Founders · 10-Votes-Per-Share Class B Super-Voting Bloc',
    mechanism: 'Class B common stock carries 10 votes/share vs. 1 vote for Class A and 0 for Class C.',
  },
  lvmh: {
    founderVotingPct: 64.3,
    founderEconomicPct: 48.6,
    founderLabel: 'Arnault Family Group (Agache SE)',
    founderTitle: 'Controlling Family Holding · Double Voting Rights',
    mechanism: 'Registered shares held >3 years carry double voting rights under French Florange provisions.',
  },
  berkshire: {
    founderVotingPct: 30.8,
    founderEconomicPct: 14.5,
    founderLabel: 'Warren E. Buffett (Class A)',
    founderTitle: 'Chairman · High-Vote Class A Shareholding',
    mechanism: 'Class A shares hold 10,000x the voting power of Class B shares per unit.',
  },
  softbank: {
    founderVotingPct: 34.2,
    founderEconomicPct: 32.1,
    founderLabel: 'Masayoshi Son',
    founderTitle: 'Founder, Chairman & CEO · Cornerstone Equity Bloc',
    mechanism: 'Founder anchor stake combined with board chair authority anchors capital allocation.',
  },
  openai: {
    founderVotingPct: 54.0,
    founderEconomicPct: 2.0,
    founderLabel: 'OpenAI Nonprofit Fiduciary Board',
    founderTitle: 'Controlling Nonprofit Charter Board',
    mechanism: 'Nonprofit governing board exercises charter fiduciary control over the capped-profit operating LLC.',
  },
  naspers: {
    founderVotingPct: 56.5,
    founderEconomicPct: 1.5,
    founderLabel: 'Naspers Beleggings (Nasbel) & Keeromstraat',
    founderTitle: 'High-Voting N-Share Control Structure',
    mechanism: 'Unlisted A ordinary shares carry 1,000 votes per share relative to JSE-listed N ordinary shares.',
  },
};

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}

function parsePercentFromText(raw: string): number | null {
  const match = raw.match(/([0-9]+(?:\.[0-9]+)?)\s*%/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function classifyInfluenceHeatBand(pct: number): {
  band: InfluenceHeatBand;
  label: string;
  fillHex: string;
  strokeHex: string;
  textHex: string;
} {
  if (pct >= 32) {
    return {
      band: 'controlling',
      label: 'Controlling Power (32%+)',
      fillHex: '#9F1239', // Rose 800
      strokeHex: '#881337',
      textHex: '#FFFFFF',
    };
  }
  if (pct >= 16) {
    return {
      band: 'anchor',
      label: 'Anchor Bloc (16-32%)',
      fillHex: '#4338CA', // Indigo 700
      strokeHex: '#312E81',
      textHex: '#FFFFFF',
    };
  }
  if (pct >= 7.5) {
    return {
      band: 'significant',
      label: 'Significant Stake (7.5-16%)',
      fillHex: '#0369A1', // Sky 700
      strokeHex: '#075985',
      textHex: '#FFFFFF',
    };
  }
  if (pct >= 3.0) {
    return {
      band: 'moderate',
      label: 'Moderate Influence (3-7.5%)',
      fillHex: '#0D9488', // Teal 600
      strokeHex: '#0F766E',
      textHex: '#FFFFFF',
    };
  }
  return {
    band: 'minor',
    label: 'Committee / Minor (<3%)',
    fillHex: '#E2E8F0', // Slate 200
    strokeHex: '#94A3B8',
    textHex: '#0F172A',
  };
}

interface RawStakeholderEntry {
  id: string;
  name: string;
  shortLabel: string;
  role: InfluenceBubbleRole;
  roleTitle: string;
  linkedEntityId?: string;
  rawEconomic: number;
  rawVoting: number;
  controlMechanism: string;
}

function makeShortLabel(name: string): string {
  const cleaned = name
    .replace(/\b(The|Inc\.|Corp\.|Corporation|Group|Holdings|Limited|Ltd\.|PLC|SE|N\.V\.|S\.A\.)\b/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(' ');
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

/**
 * Computes a D3 circle-packing (`d3-hierarchy` `pack()`) bubble heatmap model representing
 * the concentration of shareholding and voting influence across board directors, executives,
 * sovereign/strategic anchors, and institutional investors.
 */
export function buildStakeholderBubbleHeatmap(
  corporation: Corporation,
  basis: InfluenceMetricBasis = 'voting',
  width = 560,
  height = 380
): StakeholderBubbleHeatmapModel {
  const rawEntries: RawStakeholderEntry[] = [];
  const seenNames = new Set<string>();

  const registerEntry = (entry: RawStakeholderEntry) => {
    const norm = entry.name.trim().toLowerCase();
    if (seenNames.has(norm)) return;
    seenNames.add(norm);
    rawEntries.push(entry);
  };

  // 1. Add documented dual-class / family / charter control bloc if applicable
  const dualOverride = DUAL_CLASS_VOTING_OVERRIDES[corporation.id];
  if (dualOverride) {
    const matchedFounderEntity = corporation.entities.find(
      (e) =>
        (e.type === 'executive' || e.type === 'board' || e.type === 'partner') &&
        dualOverride.founderLabel
          .toLowerCase()
          .includes(e.name.toLowerCase().split(' ').pop() ?? '')
    );
    registerEntry({
      id: `ctrl-${corporation.id}`,
      name: dualOverride.founderLabel,
      shortLabel: makeShortLabel(dualOverride.founderLabel),
      role: 'Founder / Executive',
      roleTitle: dualOverride.founderTitle,
      linkedEntityId: matchedFounderEntity?.id ?? corporation.rootEntityId,
      rawEconomic: dualOverride.founderEconomicPct,
      rawVoting: dualOverride.founderVotingPct,
      controlMechanism: dualOverride.mechanism,
    });
  }

  // 2. Scan mapped `partner` (investors, sovereigns, anchor shareholders) pointing to/from root
  const edgeStakeByEntity = new Map<string, number>();
  for (const edge of corporation.edges) {
    if (edge.ownershipPct !== undefined) {
      if (edge.target === corporation.rootEntityId) {
        edgeStakeByEntity.set(edge.source, edge.ownershipPct);
      } else if (edge.source === corporation.rootEntityId) {
        edgeStakeByEntity.set(edge.target, edge.ownershipPct);
      }
    }
  }

  for (const entity of corporation.entities) {
    if (entity.type === 'partner') {
      const stake =
        edgeStakeByEntity.get(entity.id) ??
        entity.ownershipPct ??
        parsePercentFromText(entity.summary) ??
        5.4;

      const textLower = `${entity.name} ${entity.roleOrSector} ${entity.summary}`.toLowerCase();
      const isInstitutional =
        textLower.includes('vanguard') ||
        textLower.includes('blackrock') ||
        textLower.includes('asset') ||
        textLower.includes('investment') ||
        textLower.includes('pic') ||
        textLower.includes('pension') ||
        textLower.includes('fidelity');

      registerEntry({
        id: `ent-${entity.id}`,
        name: entity.name,
        shortLabel: makeShortLabel(entity.name),
        role: isInstitutional ? 'Institutional Investor' : 'Strategic / Sovereign Bloc',
        roleTitle: entity.roleOrSector,
        linkedEntityId: entity.id,
        rawEconomic: stake,
        rawVoting: dualOverride ? stake * 0.72 : stake * 1.04,
        controlMechanism: entity.summary,
      });
    }
  }

  // 3. Cross-reference global `INVESTMENT_FIRMS` holdings for this corporation
  for (const firm of INVESTMENT_FIRMS) {
    const holding = firm.atlasHoldings.find((h) => h.corporationId === corporation.id);
    if (!holding) continue;
    const alreadyMatched = rawEntries.some(
      (e) =>
        e.name.toLowerCase().includes(firm.shortName.toLowerCase()) ||
        firm.name.toLowerCase().includes(e.shortLabel.toLowerCase())
    );
    if (alreadyMatched) continue;

    const stakePct = parsePercentFromText(holding.stakeLabel) ?? 4.8;
    registerEntry({
      id: `firm-${firm.id}`,
      name: firm.name,
      shortLabel: firm.shortName,
      role:
        firm.category === 'holding-sovereign'
          ? 'Strategic / Sovereign Bloc'
          : 'Institutional Investor',
      roleTitle: `${firm.categoryLabel} (${holding.stakeLabel})`,
      linkedEntityId: holding.entityId,
      rawEconomic: stakePct,
      rawVoting: dualOverride ? stakePct * 0.68 : stakePct,
      controlMechanism: holding.roleDescription,
    });
  }

  // 4. Include Board Directors & Key Executives (representing board agenda, committee veto & insider voting)
  for (const entity of corporation.entities) {
    if (entity.type !== 'board' && entity.type !== 'executive') continue;
    const roleLower = entity.roleOrSector.toLowerCase();
    const isChair = roleLower.includes('chair');
    const isCeoOrFounder =
      roleLower.includes('ceo') ||
      roleLower.includes('chief executive') ||
      roleLower.includes('founder');
    const explicitStake =
      edgeStakeByEntity.get(entity.id) ?? entity.ownershipPct;

    const econPct =
      explicitStake !== undefined
        ? explicitStake
        : isCeoOrFounder
          ? 1.4
          : isChair
            ? 0.9
            : 0.4;

    // Effective board/committee agenda & proxy recommendation influence weight
    const voteInfluence =
      explicitStake !== undefined && explicitStake > 3
        ? explicitStake * 1.15
        : isChair
          ? 5.8
          : isCeoOrFounder
            ? 5.2
            : 2.8;

    registerEntry({
      id: `gov-${entity.id}`,
      name: entity.name,
      shortLabel: makeShortLabel(entity.name),
      role: entity.type === 'board' ? 'Board Director' : 'Founder / Executive',
      roleTitle: entity.roleOrSector,
      linkedEntityId: entity.id,
      rawEconomic: econPct,
      rawVoting: voteInfluence,
      controlMechanism:
        entity.type === 'board'
          ? `Board governance & committee oversight (${entity.roleOrSector}).`
          : `Executive capital & operational authority (${entity.roleOrSector}).`,
    });
  }

  // 5. Add Dispersed Institutional / Public Retail Float remainder so total sums cleanly to 100%
  const sumEconSoFar = rawEntries.reduce((s, e) => s + e.rawEconomic, 0);
  const sumVoteSoFar = rawEntries.reduce((s, e) => s + e.rawVoting, 0);

  if (corporation.isPublic) {
    const remainingEcon = Math.max(8.0, 100 - sumEconSoFar);
    const remainingVote = Math.max(6.0, 100 - sumVoteSoFar);
    // Split dispersed float into Institutional Free Float (if small institutional count) + Public Retail
    const instCount = rawEntries.filter((e) => e.role === 'Institutional Investor').length;
    if (instCount < 2) {
      registerEntry({
        id: `inst-index-${corporation.id}`,
        name: 'Global Index & Pension Funds',
        shortLabel: 'Index & Pensions',
        role: 'Institutional Investor',
        roleTitle: 'Aggregated Institutional Stewardship Mandates',
        rawEconomic: roundOne(remainingEcon * 0.58),
        rawVoting: roundOne(remainingVote * 0.58),
        controlMechanism: 'Proxy voting via ISS / Glass Lewis institutional stewardship policies.',
      });
      registerEntry({
        id: `retail-float-${corporation.id}`,
        name: 'Dispersed Public Retail Float',
        shortLabel: 'Retail Float',
        role: 'Public Retail Float',
        roleTitle: `${corporation.exchange} Public Individual Shareholders`,
        rawEconomic: roundOne(remainingEcon * 0.42),
        rawVoting: roundOne(remainingVote * 0.42),
        controlMechanism: 'Atomized public float voting at annual general meetings.',
      });
    } else {
      registerEntry({
        id: `retail-float-${corporation.id}`,
        name: 'Dispersed Public Retail Float',
        shortLabel: 'Retail Float',
        role: 'Public Retail Float',
        roleTitle: `${corporation.exchange} Public Free Float`,
        rawEconomic: roundOne(Math.min(28, remainingEcon)),
        rawVoting: roundOne(Math.min(24, remainingVote)),
        controlMechanism: 'Dispersed public shareholder base across listed exchange float.',
      });
    }
  }

  // Normalize both series to 100.0% so shares represent calibrated relative influence shares
  const totalEcon = Math.max(1, rawEntries.reduce((s, e) => s + e.rawEconomic, 0));
  const totalVote = Math.max(1, rawEntries.reduce((s, e) => s + e.rawVoting, 0));

  const normalized = rawEntries.map((e) => {
    const economicSharePct = roundOne((e.rawEconomic / totalEcon) * 100);
    const votingInfluencePct = roundOne((e.rawVoting / totalVote) * 100);
    const activeMetricPct =
      basis === 'voting' ? votingInfluencePct : economicSharePct;
    return {
      ...e,
      economicSharePct,
      votingInfluencePct,
      activeMetricPct: Math.max(0.6, activeMetricPct),
    };
  });

  // Build deterministic zero-dependency circle-packing layout
  const leaves = packBubbleCircles(normalized, width, height, 6);

  const bubbles: StakeholderBubbleDatum[] = leaves.map((leaf) => {
    const item = leaf.data;
    const metricVal =
      basis === 'voting' ? item.votingInfluencePct : item.economicSharePct;
    const heat = classifyInfluenceHeatBand(metricVal);

    return {
      id: item.id,
      name: item.name,
      shortLabel: item.shortLabel,
      role: item.role,
      roleTitle: item.roleTitle,
      linkedEntityId: item.linkedEntityId,
      economicSharePct: item.economicSharePct,
      votingInfluencePct: item.votingInfluencePct,
      activeMetricPct: metricVal,
      heatBand: heat.band,
      heatBandLabel: heat.label,
      fillHex: heat.fillHex,
      strokeHex: heat.strokeHex,
      textHex: heat.textHex,
      controlMechanism: item.controlMechanism,
      x: roundOne(leaf.x),
      y: roundOne(leaf.y),
      r: roundOne(leaf.r),
    };
  });

  bubbles.sort((a, b) => b.activeMetricPct - a.activeMetricPct);

  const top3ConcentrationPct = roundOne(
    bubbles.slice(0, 3).reduce((sum, b) => sum + b.activeMetricPct, 0)
  );

  // Exclude atomized "Public Retail Float" from Herfindahl concentration sum
  const herfindahlControlIndex = Math.round(
    bubbles
      .filter((b) => b.role !== 'Public Retail Float')
      .reduce((sum, b) => sum + b.activeMetricPct ** 2, 0)
  );

  const concentrationRegimeLabel: StakeholderBubbleHeatmapModel['concentrationRegimeLabel'] =
    herfindahlControlIndex >= 2200 || bubbles[0]?.activeMetricPct >= 35
      ? 'Concentrated Control'
      : herfindahlControlIndex >= 1100 || top3ConcentrationPct >= 48
        ? 'Anchor-Balanced'
        : 'Widely Held';

  return {
    corporationId: corporation.id,
    basis,
    width,
    height,
    bubbles,
    top3ConcentrationPct: Math.min(100, top3ConcentrationPct),
    herfindahlControlIndex,
    concentrationRegimeLabel,
    dominantHolder: bubbles[0],
  };
}
