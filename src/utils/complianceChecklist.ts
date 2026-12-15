import type { CorporateEntity, Corporation } from '../types/corporate';
import { computeCorporationEntityEsgMap } from './entityEsgRating';
import { computeEsgPerformance } from './esgPerformance';

export type CompliancePillar = 'ISO' | 'GDPR' | 'ESG';

export type CertificationStatus =
  | 'certified'
  | 'in-progress'
  | 'action-required'
  | 'not-applicable';

export interface ComplianceChecklistItem {
  id: string;
  pillar: CompliancePillar;
  code: string;
  title: string;
  description: string;
  status: CertificationStatus;
  auditorOrBody: string;
  renewalQuarter: string;
  isCustom?: boolean;
}

export interface EntityComplianceOverride {
  statusOverrides: Record<string, CertificationStatus>;
  customItems: ComplianceChecklistItem[];
}

export type ComplianceChecklistStore = Record<string, EntityComplianceOverride>;

export const COMPLIANCE_CHECKLIST_STORAGE_KEY =
  'consortia:entity-compliance-checklist-v1';

interface StandardTemplate {
  id: string;
  pillar: CompliancePillar;
  code: string;
  title: string;
  description: string;
  auditorOrBody: string;
  renewalQuarter: string;
}

const BASE_CHECKLIST_TEMPLATES: StandardTemplate[] = [
  // ISO Certifications
  {
    id: 'iso-27001',
    pillar: 'ISO',
    code: 'ISO/IEC 27001:2022',
    title: 'Information Security Management',
    description:
      'Independent audit covering access controls, cloud security governance, and incident response.',
    auditorOrBody: 'BSI / DNV Assurance',
    renewalQuarter: 'Q4 2026',
  },
  {
    id: 'iso-27701',
    pillar: 'ISO',
    code: 'ISO/IEC 27701',
    title: 'Privacy Information Management (PIMS)',
    description:
      'Extension to ISO 27001 verifying PII controller and processor safeguards across operating units.',
    auditorOrBody: 'TÜV Rheinland',
    renewalQuarter: 'Q2 2026',
  },
  {
    id: 'iso-14001',
    pillar: 'ISO',
    code: 'ISO 14001:2015',
    title: 'Environmental Management System',
    description:
      'Operational emissions tracking, waste reduction controls, and energy management compliance.',
    auditorOrBody: 'Bureau Veritas',
    renewalQuarter: 'Q1 2027',
  },
  {
    id: 'iso-37001',
    pillar: 'ISO',
    code: 'ISO 37001',
    title: 'Anti-Bribery Management System',
    description:
      'Third-party due diligence, procurement controls, and whistleblower escalation protocols.',
    auditorOrBody: 'SGS Compliance',
    renewalQuarter: 'Q3 2026',
  },

  // GDPR & Data Privacy
  {
    id: 'gdpr-art30',
    pillar: 'GDPR',
    code: 'GDPR Art. 30',
    title: 'Records of Processing Activities (RoPA)',
    description:
      'Maintained legal-basis register, retention schedules, and DPO oversight for EU/EEA personal data.',
    auditorOrBody: 'Internal DPO / EU Lead SA',
    renewalQuarter: 'Q2 2026',
  },
  {
    id: 'gdpr-scc',
    pillar: 'GDPR',
    code: 'GDPR Ch. V (SCC / DPF)',
    title: 'Cross-Border Transfer Safeguards',
    description:
      'Standard Contractual Clauses, Transfer Impact Assessments, and EU-US Data Privacy Framework checks.',
    auditorOrBody: 'External Privacy Counsel',
    renewalQuarter: 'Q3 2026',
  },
  {
    id: 'gdpr-art28',
    pillar: 'GDPR',
    code: 'GDPR Art. 28 & 33',
    title: 'Processor DPAs & 72h Breach Readiness',
    description:
      'Signed Data Processing Addenda with sub-processors plus tabletop-tested 72-hour regulator reporting.',
    auditorOrBody: 'Privacy Assurance Office',
    renewalQuarter: 'Q4 2026',
  },

  // ESG & Sustainability
  {
    id: 'esg-csrd',
    pillar: 'ESG',
    code: 'EU CSRD / ESRS',
    title: 'Double Materiality & Sustainability Audit',
    description:
      'Limited-assurance reporting on climate, workforce, and governance impacts under ESRS standards.',
    auditorOrBody: 'Big-4 ESG Assurance',
    renewalQuarter: 'Q1 2027',
  },
  {
    id: 'esg-sbti',
    pillar: 'ESG',
    code: 'SBTi / GHG Scope 1-3',
    title: 'Science-Based Decarbonization Targets',
    description:
      'Verified Scope 1, 2, and material Scope 3 greenhouse gas inventory and near-term reduction pathway.',
    auditorOrBody: 'SBTi Validation Services',
    renewalQuarter: 'Q4 2026',
  },
  {
    id: 'esg-ungp',
    pillar: 'ESG',
    code: 'UNGP / OECD Due Diligence',
    title: 'Human Rights & Supply-Chain Due Diligence',
    description:
      'Conflict-zone end-use screening, labor rights verification, and grievance remediation mechanisms.',
    auditorOrBody: 'Independent Human Rights Audit',
    renewalQuarter: 'Q2 2026',
  },
];

function deterministicHash(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function isEuOrUkJurisdiction(jurisdiction: string): boolean {
  return /europe|eu|france|germany|netherlands|ireland|uk|united kingdom|sweden|spain|italy|luxembourg|belgium|switzerland/i.test(
    jurisdiction
  );
}

interface ResolvedEsgScores {
  score: number;
  eScore: number;
  sScore: number;
  gScore: number;
}

function resolveEntityEsgScores(
  entity: CorporateEntity,
  corporation: Corporation
): ResolvedEsgScores {
  const entityRating = computeCorporationEntityEsgMap(corporation).get(entity.id);
  if (entityRating) {
    return {
      score: entityRating.score,
      eScore: entityRating.eScore,
      sScore: entityRating.sScore,
      gScore: entityRating.gScore,
    };
  }
  const parentEsg = computeEsgPerformance(corporation);
  const env = parentEsg.pillars.find((p) => p.key === 'environmental')?.score ?? parentEsg.compositeScore;
  const soc = parentEsg.pillars.find((p) => p.key === 'social')?.score ?? parentEsg.compositeScore;
  const gov = parentEsg.pillars.find((p) => p.key === 'governance')?.score ?? parentEsg.compositeScore;
  return {
    score: parentEsg.compositeScore,
    eScore: env,
    sScore: soc,
    gScore: gov,
  };
}

function resolveBaselineStatus(
  template: StandardTemplate,
  entity: CorporateEntity,
  corporation: Corporation,
  esg: ResolvedEsgScores
): CertificationStatus {
  const euContext =
    isEuOrUkJurisdiction(entity.jurisdiction) ||
    isEuOrUkJurisdiction(corporation.country);
  const h = deterministicHash(`${corporation.id}:${entity.id}:${template.id}`) % 100;

  if (entity.type === 'executive' || entity.type === 'board') {
    if (template.id === 'iso-14001' || template.id === 'esg-sbti') {
      return 'not-applicable';
    }
    if (template.id === 'iso-37001' || template.id === 'esg-ungp' || template.id === 'gdpr-art30') {
      return h < 70 ? 'certified' : 'in-progress';
    }
    return h < 45 ? 'certified' : h < 85 ? 'in-progress' : 'action-required';
  }

  if (template.pillar === 'ISO') {
    if (template.id === 'iso-27001') {
      return h < 78 ? 'certified' : 'in-progress';
    }
    if (template.id === 'iso-14001') {
      return esg.eScore >= 72 ? 'certified' : esg.eScore >= 52 ? 'in-progress' : 'action-required';
    }
    if (template.id === 'iso-37001') {
      return esg.gScore >= 70 ? 'certified' : h < 60 ? 'in-progress' : 'action-required';
    }
    return h < 55 ? 'certified' : h < 85 ? 'in-progress' : 'action-required';
  }

  if (template.pillar === 'GDPR') {
    if (euContext) {
      return h < 76 ? 'certified' : h < 92 ? 'in-progress' : 'action-required';
    }
    return h < 58 ? 'certified' : h < 86 ? 'in-progress' : 'action-required';
  }

  // ESG pillar
  if (template.id === 'esg-sbti') {
    return esg.score >= 74 ? 'certified' : esg.score >= 54 ? 'in-progress' : 'action-required';
  }
  if (template.id === 'esg-ungp') {
    return esg.sScore >= 75 ? 'certified' : esg.sScore >= 55 ? 'in-progress' : 'action-required';
  }
  return euContext || esg.score >= 72
    ? 'certified'
    : h < 65
      ? 'in-progress'
      : 'action-required';
}

export function buildEntityComplianceChecklist(
  entity: CorporateEntity,
  corporation: Corporation,
  store: ComplianceChecklistStore = {}
): ComplianceChecklistItem[] {
  const entityKey = `${corporation.id}::${entity.id}`;
  const override = store[entityKey];
  const esg = resolveEntityEsgScores(entity, corporation);

  const baseItems: ComplianceChecklistItem[] = BASE_CHECKLIST_TEMPLATES.map((tpl) => {
    const overriddenStatus = override?.statusOverrides?.[tpl.id];
    return {
      ...tpl,
      status: overriddenStatus ?? resolveBaselineStatus(tpl, entity, corporation, esg),
    };
  });

  const customItems = (override?.customItems ?? []).map((item) => ({
    ...item,
    status: override?.statusOverrides?.[item.id] ?? item.status,
    isCustom: true,
  }));

  return [...customItems, ...baseItems];
}

export interface ComplianceSummaryMetrics {
  totalApplicable: number;
  certifiedCount: number;
  inProgressCount: number;
  actionRequiredCount: number;
  readinessPct: number;
  byPillar: Record<
    CompliancePillar,
    { certified: number; applicable: number; pct: number }
  >;
}

export function computeComplianceChecklistMetrics(
  items: ComplianceChecklistItem[]
): ComplianceSummaryMetrics {
  const pillars: CompliancePillar[] = ['ISO', 'GDPR', 'ESG'];
  const byPillar: ComplianceSummaryMetrics['byPillar'] = {
    ISO: { certified: 0, applicable: 0, pct: 0 },
    GDPR: { certified: 0, applicable: 0, pct: 0 },
    ESG: { certified: 0, applicable: 0, pct: 0 },
  };

  let totalApplicable = 0;
  let certifiedCount = 0;
  let inProgressCount = 0;
  let actionRequiredCount = 0;

  for (const item of items) {
    if (item.status === 'not-applicable') continue;
    totalApplicable += 1;
    byPillar[item.pillar].applicable += 1;
    if (item.status === 'certified') {
      certifiedCount += 1;
      byPillar[item.pillar].certified += 1;
    } else if (item.status === 'in-progress') {
      inProgressCount += 1;
    } else if (item.status === 'action-required') {
      actionRequiredCount += 1;
    }
  }

  for (const p of pillars) {
    const bucket = byPillar[p];
    bucket.pct =
      bucket.applicable > 0
        ? Math.round((bucket.certified / bucket.applicable) * 100)
        : 100;
  }

  const readinessPct =
    totalApplicable > 0
      ? Math.round(((certifiedCount + inProgressCount * 0.4) / totalApplicable) * 100)
      : 100;

  return {
    totalApplicable,
    certifiedCount,
    inProgressCount,
    actionRequiredCount,
    readinessPct,
    byPillar,
  };
}

export function cycleCertificationStatus(
  current: CertificationStatus
): CertificationStatus {
  switch (current) {
    case 'certified':
      return 'in-progress';
    case 'in-progress':
      return 'action-required';
    case 'action-required':
      return 'certified';
    case 'not-applicable':
      return 'in-progress';
  }
}

export function parseComplianceChecklistStore(
  raw: string | null
): ComplianceChecklistStore {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const clean: ComplianceChecklistStore = {};
    const validStatuses = new Set<CertificationStatus>([
      'certified',
      'in-progress',
      'action-required',
      'not-applicable',
    ]);
    const validPillars = new Set<CompliancePillar>(['ISO', 'GDPR', 'ESG']);

    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value !== 'object' || value === null) continue;
      const rec = value as Record<string, unknown>;
      const statusOverrides: Record<string, CertificationStatus> = {};
      if (rec.statusOverrides && typeof rec.statusOverrides === 'object') {
        for (const [itemId, st] of Object.entries(
          rec.statusOverrides as Record<string, unknown>
        )) {
          if (typeof st === 'string' && validStatuses.has(st as CertificationStatus)) {
            statusOverrides[itemId] = st as CertificationStatus;
          }
        }
      }
      const customItems: ComplianceChecklistItem[] = [];
      if (Array.isArray(rec.customItems)) {
        for (const ci of rec.customItems) {
          if (
            typeof ci === 'object' &&
            ci !== null &&
            typeof (ci as ComplianceChecklistItem).id === 'string' &&
            typeof (ci as ComplianceChecklistItem).code === 'string' &&
            typeof (ci as ComplianceChecklistItem).title === 'string' &&
            validPillars.has((ci as ComplianceChecklistItem).pillar) &&
            validStatuses.has((ci as ComplianceChecklistItem).status)
          ) {
            customItems.push({
              ...(ci as ComplianceChecklistItem),
              isCustom: true,
            });
          }
        }
      }
      clean[key] = { statusOverrides, customItems };
    }
    return clean;
  } catch {
    return {};
  }
}
