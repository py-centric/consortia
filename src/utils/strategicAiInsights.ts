import type { Corporation } from '../types/corporate.ts';
import { calculateAggregatedJurisdictionRisk } from './aggregatedRisk.ts';
import { computeCorporationSummary } from './corporationStats.ts';
import { computeEsgPerformance } from './esgPerformance.ts';
import { computeGovernanceMaturity } from './governanceMaturity.ts';
import { resolveCanonicalSector } from './pinnedWatchlist.ts';

export type StrategicPosture =
  | 'Offensive Expansion'
  | 'Resilient Compounder'
  | 'Governance Turnaround'
  | 'Defensive Consolidation';

export type OpportunityHorizon = 'Near-Term' | 'Medium-Term' | 'Long-Term';
export type OpportunityImpact = 'High' | 'Moderate';
export type ThreatSeverity = 'Critical' | 'Elevated' | 'Watch';

export interface GrowthOpportunityItem {
  id: string;
  title: string;
  detail: string;
  horizon: OpportunityHorizon;
  impactLevel: OpportunityImpact;
}

export interface GovernanceThreatItem {
  id: string;
  title: string;
  detail: string;
  severity: ThreatSeverity;
  governancePillar: string;
}

export interface StrategicAiInsightsResponse {
  corporationId: string;
  corporationName: string;
  ticker: string;
  strategicPosture: StrategicPosture;
  executiveSummary: string;
  growthOpportunities: GrowthOpportunityItem[];
  governanceThreats: GovernanceThreatItem[];
  boardActionPriorities: string[];
  modelUsed: string;
  generatedAt: string;
}

export interface CorporateStrategicDossier {
  corporationId: string;
  corporationName: string;
  shortName: string;
  ticker: string;
  exchange: string;
  country: string;
  sector: string;
  founded: number;
  annualRevenue: string;
  employees: string;
  marketSharePct: number;
  marketShareSegment: string;
  marketCap: string;
  operatingMarginPct: number | null;
  subsidiaryCount: number;
  whollyOwnedSubsidiaries: number;
  partnerCount: number;
  executiveCount: number;
  boardCount: number;
  governanceScore: number;
  governanceTier: string;
  strongestGovernancePillar: string;
  weakestGovernancePillar: string;
  jurisdictionRiskScore: number;
  jurisdictionRiskBand: string;
  highestRiskUnits: string[];
  esgCompositeScore: number;
  topSubsidiaries: string[];
  keyBoardAndExecs: string[];
}

/**
 * Extracts a compact, factual corporate telemetry dossier from the active corporation
 * to pass into a provider-agnostic CorporateIntelligenceAiPort adapter.
 */
export function buildCorporateStrategicDossier(
  corporation: Corporation,
  allCorporations: Corporation[]
): CorporateStrategicDossier {
  const stats = computeCorporationSummary(corporation);
  const gov = computeGovernanceMaturity(corporation, allCorporations);
  const risk = calculateAggregatedJurisdictionRisk(corporation);
  const esg = computeEsgPerformance(corporation, allCorporations);
  const canonicalSector = resolveCanonicalSector(corporation.sector);

  const highestRiskUnits = risk.contributions
    .slice(0, 4)
    .map(
      (u) =>
        `${u.entityName} (${u.jurisdiction}, risk ${u.individualRiskScore.toFixed(0)}/100)`
    );

  const topSubsidiaries = corporation.entities
    .filter((e) => e.type === 'subsidiary')
    .slice(0, 6)
    .map((e) => `${e.name} - ${e.roleOrSector} (${e.jurisdiction})`);

  const keyBoardAndExecs = corporation.entities
    .filter((e) => e.type === 'executive' || e.type === 'board')
    .slice(0, 6)
    .map((e) => `${e.name}: ${e.roleOrSector}`);

  return {
    corporationId: corporation.id,
    corporationName: corporation.name,
    shortName: corporation.shortName,
    ticker: corporation.ticker,
    exchange: corporation.exchange,
    country: corporation.country,
    sector: canonicalSector.label,
    founded: corporation.founded,
    annualRevenue: corporation.annualRevenue,
    employees: corporation.employees,
    marketSharePct: corporation.marketSharePct,
    marketShareSegment: corporation.marketShareSegment,
    marketCap:
      corporation.isPublic && corporation.publicMarketData
        ? corporation.publicMarketData.marketCap
        : 'Private / Unlisted',
    operatingMarginPct:
      corporation.isPublic && corporation.publicMarketData
        ? corporation.publicMarketData.operatingMarginPct
        : null,
    subsidiaryCount: stats.totalSubsidiaries,
    whollyOwnedSubsidiaries: stats.whollyOwnedSubsidiaries,
    partnerCount: stats.partnerCount,
    executiveCount: stats.executiveCount,
    boardCount: stats.boardCount,
    governanceScore: gov.overallScore,
    governanceTier: gov.maturityTier,
    strongestGovernancePillar: `${gov.strongestAxis.indicator} (${gov.strongestAxis.score}/100)`,
    weakestGovernancePillar: `${gov.priorityGapAxis.indicator} (${gov.priorityGapAxis.score}/100)`,
    jurisdictionRiskScore: risk.aggregatedScore,
    jurisdictionRiskBand: risk.bandLabel,
    highestRiskUnits,
    esgCompositeScore: esg.compositeScore,
    topSubsidiaries,
    keyBoardAndExecs,
  };
}

function normalizePosture(raw: unknown): StrategicPosture {
  const val = String(raw ?? '').toLowerCase();
  if (val.includes('offensive') || val.includes('expansion')) return 'Offensive Expansion';
  if (val.includes('turnaround') || val.includes('remediation')) return 'Governance Turnaround';
  if (val.includes('defensive') || val.includes('consolidation')) return 'Defensive Consolidation';
  return 'Resilient Compounder';
}

function normalizeHorizon(raw: unknown): OpportunityHorizon {
  const val = String(raw ?? '').toLowerCase();
  if (val.includes('near') || val.includes('short')) return 'Near-Term';
  if (val.includes('long')) return 'Long-Term';
  return 'Medium-Term';
}

function normalizeImpact(raw: unknown): OpportunityImpact {
  const val = String(raw ?? '').toLowerCase();
  return val.includes('high') ? 'High' : 'Moderate';
}

function normalizeSeverity(raw: unknown): ThreatSeverity {
  const val = String(raw ?? '').toLowerCase();
  if (val.includes('crit') || val.includes('high')) return 'Critical';
  if (val.includes('watch') || val.includes('low') || val.includes('mod')) return 'Watch';
  return 'Elevated';
}

function tryExtractJsonObject(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [fenced?.[1]?.trim(), cleaned].filter((s): s is string =>
    Boolean(s)
  );

  for (const str of candidates) {
    const startIdx = str.indexOf('{');
    const endIdx = str.lastIndexOf('}');
    if (startIdx === -1 || endIdx <= startIdx) continue;
    try {
      const parsed: unknown = JSON.parse(str.slice(startIdx, endIdx + 1));
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

/**
 * Validates and normalizes structured AI JSON output into a Strategic Outlook
 * report containing growth opportunities, governance threats, and board priorities.
 */
export function parseStrategicInsightsResponse(
  rawText: string,
  meta: {
    corporationId: string;
    corporationName: string;
    ticker: string;
    modelUsed: string;
  }
): StrategicAiInsightsResponse | null {
  const obj = tryExtractJsonObject(rawText);
  if (!obj) return null;

  const rawOpps = Array.isArray(obj.growthOpportunities) ? obj.growthOpportunities : [];
  const rawThreats = Array.isArray(obj.governanceThreats) ? obj.governanceThreats : [];
  const rawPriorities = Array.isArray(obj.boardActionPriorities)
    ? obj.boardActionPriorities
    : [];

  const growthOpportunities: GrowthOpportunityItem[] = rawOpps
    .map((item, idx): GrowthOpportunityItem | null => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const title = String(rec.title ?? '').trim().slice(0, 110);
      const detail = String(rec.detail ?? '').trim().slice(0, 320);
      if (!title || !detail) return null;
      return {
        id: `opp-${idx + 1}`,
        title,
        detail,
        horizon: normalizeHorizon(rec.horizon),
        impactLevel: normalizeImpact(rec.impactLevel),
      };
    })
    .filter((item): item is GrowthOpportunityItem => item !== null)
    .slice(0, 4);

  const governanceThreats: GovernanceThreatItem[] = rawThreats
    .map((item, idx): GovernanceThreatItem | null => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const title = String(rec.title ?? '').trim().slice(0, 110);
      const detail = String(rec.detail ?? '').trim().slice(0, 320);
      if (!title || !detail) return null;
      const governancePillar =
        String(rec.governancePillar ?? 'Board Oversight').trim().slice(0, 60) ||
        'Board Oversight';
      return {
        id: `threat-${idx + 1}`,
        title,
        detail,
        severity: normalizeSeverity(rec.severity),
        governancePillar,
      };
    })
    .filter((item): item is GovernanceThreatItem => item !== null)
    .slice(0, 4);

  const boardActionPriorities = rawPriorities
    .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
    .map((p) => p.trim().slice(0, 240))
    .slice(0, 3);

  if (growthOpportunities.length === 0 && governanceThreats.length === 0) {
    return null;
  }

  const executiveSummary =
    typeof obj.executiveSummary === 'string' && obj.executiveSummary.trim()
      ? obj.executiveSummary.trim().slice(0, 460)
      : `Strategic Outlook for ${meta.corporationName} balancing commercial expansion levers against structural governance oversight priorities.`;

  return {
    corporationId: meta.corporationId,
    corporationName: meta.corporationName,
    ticker: meta.ticker,
    strategicPosture: normalizePosture(obj.strategicPosture),
    executiveSummary,
    growthOpportunities,
    governanceThreats,
    boardActionPriorities,
    modelUsed: meta.modelUsed,
    generatedAt: new Date().toISOString(),
  };
}
