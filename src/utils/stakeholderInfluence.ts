import { INVESTMENT_FIRMS } from '../data/investmentFirms.ts';
import type { CorporateEntity, Corporation } from '../types/corporate.ts';

export type StakeholderCategoryKey =
  | 'institutional'
  | 'privateEquity'
  | 'retail'
  | 'government'
  | 'management';

export interface StakeholderInfluenceDatum {
  key: StakeholderCategoryKey;
  category: string;
  shortLabel: string;
  influenceScore: number;
  peerAverageScore: number;
  estimatedSharePct: number;
  drivers: string[];
}

export interface StakeholderInfluenceProfile {
  corporationId: string;
  axes: StakeholderInfluenceDatum[];
  dominantStakeholder: StakeholderInfluenceDatum;
  concentrationIndex: number;
  governanceModelNote: string;
}

const STAKEHOLDER_META: Array<{
  key: StakeholderCategoryKey;
  category: string;
  shortLabel: string;
}> = [
  { key: 'institutional', category: 'Institutional Investors', shortLabel: 'Institutional' },
  { key: 'privateEquity', category: 'Private Equity', shortLabel: 'Private Equity' },
  { key: 'retail', category: 'Retail', shortLabel: 'Retail' },
  { key: 'government', category: 'Government', shortLabel: 'Government' },
  { key: 'management', category: 'Management', shortLabel: 'Management' },
];

const clamp = (val: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, val));

function classifyPartnerStakeholder(entity: CorporateEntity): StakeholderCategoryKey {
  const text = `${entity.name} ${entity.roleOrSector} ${entity.summary} ${(entity.affiliations ?? []).join(' ')}`.toLowerCase();

  if (
    text.includes('state') ||
    text.includes('sovereign') ||
    text.includes('government') ||
    text.includes('sogepa') ||
    text.includes('gzbv') ||
    text.includes('sepi') ||
    text.includes('bpifrance') ||
    text.includes('ministry') ||
    text.includes('pension')
  ) {
    return 'government';
  }

  if (
    text.includes('vanguard') ||
    text.includes('blackrock') ||
    text.includes('asset manager') ||
    text.includes('institutional') ||
    text.includes('bank') ||
    text.includes('mufg') ||
    text.includes('index')
  ) {
    return 'institutional';
  }

  // Family holdings, strategic buyout/anchor vehicles, cross-holding industrial sponsors, JVs
  return 'privateEquity';
}

interface RawInfluenceResult {
  scores: Record<StakeholderCategoryKey, number>;
  drivers: Record<StakeholderCategoryKey, string[]>;
  governanceModelNote: string;
}

function computeRawInfluence(corporation: Corporation): RawInfluenceResult {
  const rootId = corporation.rootEntityId;
  const entityMap = new Map(corporation.entities.map((e) => [e.id, e]));
  const structureLower = corporation.structureType.toLowerCase();
  const descLower = corporation.description.toLowerCase();
  const freeFloat = corporation.publicMarketData?.freeFloatPct ?? 55;

  const drivers: Record<StakeholderCategoryKey, string[]> = {
    institutional: [],
    privateEquity: [],
    retail: [],
    government: [],
    management: [],
  };

  let institutionalStake = 0;
  let privateEquityStake = 0;
  let governmentStake = 0;
  let managementVotingBoost = 0;

  // 1. Inspect mapped stakeholder / partner relationships pointing into the parent holding
  for (const edge of corporation.edges) {
    const isIntoRoot = edge.target === rootId;
    const isFromRoot = edge.source === rootId;
    if (!isIntoRoot && !isFromRoot) continue;

    const otherId = isIntoRoot ? edge.source : edge.target;
    const other = entityMap.get(otherId);
    if (!other) continue;

    const stake = edge.ownershipPct ?? other.ownershipPct ?? 0;
    const labelLower = `${edge.label} ${other.roleOrSector}`.toLowerCase();

    if (other.type === 'partner' && isIntoRoot) {
      const bucket = classifyPartnerStakeholder(other);
      const formatted = stake > 0 ? `${other.name} (${stake}%)` : other.name;
      if (!drivers[bucket].includes(formatted)) {
        drivers[bucket].push(formatted);
      }
      if (bucket === 'government') {
        governmentStake += stake > 0 ? stake : 6;
      } else if (bucket === 'institutional') {
        institutionalStake += stake > 0 ? stake : 5;
      } else {
        privateEquityStake += stake > 0 ? stake : 7;
      }
    } else if (other.type === 'partner' && edge.kind === 'joint-venture') {
      // Strategic co-investment / joint-venture partners add modest private/strategic sponsor influence
      privateEquityStake += Math.min(4, (stake || 25) * 0.06);
    } else if ((other.type === 'board' || other.type === 'executive') && isIntoRoot) {
      if (
        labelLower.includes('voting') ||
        labelLower.includes('vote') ||
        labelLower.includes('controlling') ||
        labelLower.includes('founder') ||
        labelLower.includes('family') ||
        labelLower.includes('executive chair')
      ) {
        managementVotingBoost += stake > 0 ? stake : 12;
        const formatted = stake > 0 ? `${other.name} (${stake}% vote)` : `${other.name} (${other.roleOrSector})`;
        if (!drivers.management.includes(formatted)) {
          drivers.management.push(formatted);
        }
      }
    }
  }

  // 2. Cross-reference mapped institutional / sovereign firms from INVESTMENT_FIRMS
  for (const firm of INVESTMENT_FIRMS) {
    const holding = firm.atlasHoldings.find((h) => h.corporationId === corporation.id);
    if (!holding) continue;

    if (firm.id === 'nbim') {
      governmentStake += 3.5;
      const label = `${firm.shortName} (${holding.stakeLabel})`;
      if (!drivers.government.includes(label)) drivers.government.push(label);
    } else if (firm.category === 'asset-manager') {
      institutionalStake += 3.0;
      const label = `${firm.shortName} (${holding.stakeLabel})`;
      if (!drivers.institutional.some((d) => d.startsWith(firm.shortName) || d.includes(firm.shortName))) {
        drivers.institutional.push(label);
      }
    } else if (firm.category === 'hedge-fund' || firm.category === 'quant-market-maker') {
      institutionalStake += 2.0;
      privateEquityStake += 2.5;
      const label = `${firm.shortName} (${holding.stakeLabel})`;
      if (!drivers.privateEquity.some((d) => d.startsWith(firm.shortName))) {
        drivers.privateEquity.push(label);
      }
    } else if (firm.category === 'holding-sovereign') {
      privateEquityStake += 5.0;
      const label = `${firm.shortName} (${holding.stakeLabel})`;
      if (!drivers.privateEquity.some((d) => d.startsWith(firm.shortName))) {
        drivers.privateEquity.push(label);
      }
    }
  }

  // 3. Structural governance signals from corporation metadata & board/executive composition
  const executives = corporation.entities.filter((e) => e.type === 'executive');
  const board = corporation.entities.filter((e) => e.type === 'board');
  const subsidiaries = corporation.entities.filter((e) => e.type === 'subsidiary');

  const isDualClass = descLower.includes('dual-class') || structureLower.includes('dual-class');
  const isFamilyControlled =
    structureLower.includes('family') ||
    descLower.includes('arnault') ||
    descLower.includes('agnelli') ||
    descLower.includes('lee family');
  const isSovereignConsortium =
    structureLower.includes('sovereign') || structureLower.includes('consortium');
  const isKeiretsuOrChaebol =
    structureLower.includes('keiretsu') || structureLower.includes('chaebol');
  const isConglomerate =
    structureLower.includes('conglomerate') || structureLower.includes('berkshire');

  // Institutional Investors Influence Score (0-100)
  const rawInstitutional = clamp(
    Math.round(
      freeFloat * 0.62 +
        institutionalStake * 2.1 +
        (corporation.isPublic ? 12 : -20) -
        (isFamilyControlled ? 10 : 0) -
        (isSovereignConsortium ? 4 : 0)
    ),
    12,
    92
  );
  if (drivers.institutional.length === 0) {
    drivers.institutional.push(`Global passive & active funds (${freeFloat.toFixed(1)}% float)`);
  }

  // Private Equity / Strategic Holdings & Sponsor Capital Score (0-100)
  const rawPrivateEquity = clamp(
    Math.round(
      14 +
        privateEquityStake * 1.9 +
        (isKeiretsuOrChaebol ? 22 : 0) +
        (isFamilyControlled ? 16 : 0) +
        (isConglomerate ? 14 : 0) +
        (corporation.id === 'stellantis' ? 14 : 0) +
        subsidiaries.filter((s) => (s.ownershipPct ?? 100) < 100).length * 4
    ),
    10,
    90
  );
  if (drivers.privateEquity.length === 0) {
    drivers.privateEquity.push(
      isConglomerate
        ? 'Wholly-owned operating subsidiaries & private co-investors'
        : 'Strategic co-investors, JV sponsors & private venture arms'
    );
  }

  // Retail Investor Influence Score (0-100)
  const retailAffinityBonus =
    corporation.id === 'berkshire'
      ? 24
      : corporation.id === 'samsung'
        ? 22
        : corporation.id === 'alphabet'
          ? 16
          : corporation.id === 'toyota'
            ? 14
            : 6;
  const rawRetail = clamp(
    Math.round(
      (corporation.isPublic ? freeFloat * 0.42 : 6) +
        retailAffinityBonus -
        (isDualClass ? 6 : 0) -
        (isSovereignConsortium ? 8 : 0)
    ),
    8,
    78
  );
  drivers.retail.push(
    corporation.isPublic
      ? `Public free float (${freeFloat.toFixed(1)}% on ${corporation.exchange})`
      : 'Unlisted equity (no public retail float)'
  );
  if (corporation.id === 'berkshire') {
    drivers.retail.push('Large individual Class B & long-term retail shareholder base');
  } else if (corporation.id === 'samsung') {
    drivers.retail.push('Broad Korean domestic retail equity ownership');
  }

  // Government & Regulatory / Sovereign Influence Score (0-100)
  const regulatorySectorBoost =
    corporation.id === 'airbus'
      ? 28
      : corporation.id === 'stellantis'
        ? 18
        : corporation.id === 'alphabet'
          ? 16
          : corporation.id === 'samsung'
            ? 20
            : corporation.id === 'toyota'
              ? 12
              : 8;
  const rawGovernment = clamp(
    Math.round(
      6 +
        governmentStake * 2.35 +
        regulatorySectorBoost +
        (isSovereignConsortium ? 14 : 0)
    ),
    8,
    94
  );
  if (drivers.government.length === 0) {
    drivers.government.push(
      corporation.id === 'alphabet'
        ? 'Antitrust, AI & cross-border digital market oversight'
        : corporation.id === 'samsung'
          ? 'Korean industrial policy & National Pension Service stewardship'
          : 'National regulatory & trade compliance oversight'
    );
  }

  // Management & Board Insider Influence Score (0-100)
  const rawManagement = clamp(
    Math.round(
      34 +
        managementVotingBoost * 1.15 +
        executives.length * 3.5 +
        board.length * 2.5 +
        (isDualClass ? 18 : 0) +
        (isFamilyControlled ? 16 : 0)
    ),
    28,
    96
  );
  if (drivers.management.length === 0) {
    const topExec = executives[0];
    const topChair = board[0];
    if (topExec) drivers.management.push(`${topExec.name} (${topExec.roleOrSector})`);
    if (topChair) drivers.management.push(`${topChair.name} (${topChair.roleOrSector})`);
  }

  let governanceModelNote = `${corporation.structureType} balancing institutional stewardship and executive execution.`;
  if (isSovereignConsortium && governmentStake >= 15) {
    governanceModelNote =
      'Sovereign shareholder pact grants European state stakeholders decisive strategic governance leverage.';
  } else if (isDualClass) {
    governanceModelNote =
      'Dual-class voting structure concentrates strategic control with founders and executive leadership.';
  } else if (isFamilyControlled) {
    governanceModelNote =
      'Controlling family holding and anchor voting blocks anchor long-term board and strategic direction.';
  } else if (isKeiretsuOrChaebol) {
    governanceModelNote =
      'Cross-shareholding affiliates and executive leadership reinforce long-horizon industrial governance.';
  }

  return {
    scores: {
      institutional: rawInstitutional,
      privateEquity: rawPrivateEquity,
      retail: rawRetail,
      government: rawGovernment,
      management: rawManagement,
    },
    drivers,
    governanceModelNote,
  };
}

function normalizeToHundredPct(
  scores: Record<StakeholderCategoryKey, number>
): Record<StakeholderCategoryKey, number> {
  const keys = STAKEHOLDER_META.map((m) => m.key);
  const total = keys.reduce((sum, k) => sum + Math.max(1, scores[k]), 0);
  const raw = keys.map((k) => Math.round((Math.max(1, scores[k]) / total) * 100));
  const diff = 100 - raw.reduce((a, b) => a + b, 0);
  if (diff !== 0) {
    let maxIdx = 0;
    for (let i = 1; i < raw.length; i++) {
      if (raw[i] > raw[maxIdx]) maxIdx = i;
    }
    raw[maxIdx] = Math.max(1, raw[maxIdx] + diff);
  }
  return {
    institutional: raw[0],
    privateEquity: raw[1],
    retail: raw[2],
    government: raw[3],
    management: raw[4],
  };
}

export function computeStakeholderInfluence(
  corporation: Corporation,
  allCorporations: Corporation[] = [corporation]
): StakeholderInfluenceProfile {
  const peerPool = allCorporations.length > 0 ? allCorporations : [corporation];
  const rawByCorp = new Map<string, RawInfluenceResult>();

  for (const corp of peerPool) {
    rawByCorp.set(corp.id, computeRawInfluence(corp));
  }

  const activeRaw = rawByCorp.get(corporation.id) ?? computeRawInfluence(corporation);
  const sharePcts = normalizeToHundredPct(activeRaw.scores);

  const axes: StakeholderInfluenceDatum[] = STAKEHOLDER_META.map((meta) => {
    const peerSum = peerPool.reduce((sum, corp) => {
      const r = rawByCorp.get(corp.id);
      return sum + (r ? r.scores[meta.key] : 0);
    }, 0);
    const peerAverageScore = Math.round(peerSum / peerPool.length);

    return {
      key: meta.key,
      category: meta.category,
      shortLabel: meta.shortLabel,
      influenceScore: activeRaw.scores[meta.key],
      peerAverageScore,
      estimatedSharePct: sharePcts[meta.key],
      drivers: activeRaw.drivers[meta.key].slice(0, 3),
    };
  });

  const dominantStakeholder = axes.reduce(
    (best, item) => (item.influenceScore > best.influenceScore ? item : best),
    axes[0]
  );

  // Normalized Herfindahl-Hirschman concentration index across the 5 stakeholder shares (0-100)
  const hhi = axes.reduce((sum, a) => {
    const p = a.estimatedSharePct / 100;
    return sum + p * p;
  }, 0);
  // Min HHI for 5 equal categories is 0.20, max is 1.00 -> rescale to 0..100
  const concentrationIndex = clamp(Math.round(((hhi - 0.2) / 0.8) * 100), 0, 100);

  return {
    corporationId: corporation.id,
    axes,
    dominantStakeholder,
    concentrationIndex,
    governanceModelNote: activeRaw.governanceModelNote,
  };
}
