import type { CorporateEntity, Corporation } from '../types/corporate';

export type ComplianceFrameworkId =
  | 'oecd-pillar-two'
  | 'fatf-aml-ubo'
  | 'eu-csrd-lksg'
  | 'ofac-eu-sanctions'
  | 'sec-sox-404'
  | 'gdpr-eu-ai-act';

export type BatchRiskCategory =
  | 'critical'
  | 'elevated'
  | 'standard'
  | 'ring-fenced';

export interface ComplianceFrameworkMeta {
  id: ComplianceFrameworkId;
  shortLabel: string;
  fullName: string;
  authority: string;
  scopeSummary: string;
}

export interface BatchRiskCategoryMeta {
  id: BatchRiskCategory;
  label: string;
  shortLabel: string;
  description: string;
  textClass: string;
}

export const COMPLIANCE_FRAMEWORKS: ComplianceFrameworkMeta[] = [
  {
    id: 'oecd-pillar-two',
    shortLabel: 'OECD Pillar Two',
    fullName: 'OECD BEPS Pillar Two (15% Global MinTax)',
    authority: 'OECD / G20 Inclusive Framework',
    scopeSummary: 'Jurisdictional effective tax rate floor & QDMTT top-up reporting',
  },
  {
    id: 'fatf-aml-ubo',
    shortLabel: 'FATF AML / UBO',
    fullName: 'FATF AML/CFT & Beneficial Ownership Registry',
    authority: 'Financial Action Task Force',
    scopeSummary: 'Cross-border beneficial ownership verification & grey-list screening',
  },
  {
    id: 'eu-csrd-lksg',
    shortLabel: 'EU CSRD / LkSG',
    fullName: 'EU CSRD Sustainability & Supply Chain Due Diligence',
    authority: 'EFRAG / European Commission',
    scopeSummary: 'Double-materiality ESRS disclosures & Tier-N value-chain human rights audit',
  },
  {
    id: 'ofac-eu-sanctions',
    shortLabel: 'OFAC / EU Sanctions',
    fullName: 'OFAC SDN & EU Consolidated Sanctions Perimeter',
    authority: 'US Treasury OFAC / EU Council',
    scopeSummary: '50% ownership aggregation rule & restricted counterparty controls',
  },
  {
    id: 'sec-sox-404',
    shortLabel: 'SEC / SOX 404',
    fullName: 'SEC Statutory Disclosure & SOX Section 404 ICFR',
    authority: 'US SEC / PCAOB',
    scopeSummary: 'Internal controls over financial reporting for consolidated subsidiaries',
  },
  {
    id: 'gdpr-eu-ai-act',
    shortLabel: 'GDPR / EU AI Act',
    fullName: 'EU GDPR Data Residency & High-Risk AI Act Governance',
    authority: 'EDPB / European AI Office',
    scopeSummary: 'Cross-border data transfer safeguards & conformity assessment obligations',
  },
];

export const COMPLIANCE_FRAMEWORK_BY_ID: Record<
  ComplianceFrameworkId,
  ComplianceFrameworkMeta
> = Object.fromEntries(
  COMPLIANCE_FRAMEWORKS.map((fw) => [fw.id, fw])
) as Record<ComplianceFrameworkId, ComplianceFrameworkMeta>;

export const BATCH_RISK_CATEGORIES: BatchRiskCategoryMeta[] = [
  {
    id: 'critical',
    label: 'Critical Audit',
    shortLabel: 'Critical Audit',
    description: 'Immediate statutory audit or remediation plan required',
    textClass: 'text-red-700',
  },
  {
    id: 'elevated',
    label: 'Enhanced Due Diligence',
    shortLabel: 'Enhanced DD',
    description: 'Heightened quarterly supervisory & filing review',
    textClass: 'text-amber-700',
  },
  {
    id: 'standard',
    label: 'Verified Compliant',
    shortLabel: 'Compliant',
    description: 'Controls attested within active regulatory review cycle',
    textClass: 'text-emerald-700',
  },
  {
    id: 'ring-fenced',
    label: 'Ring-Fenced Scope',
    shortLabel: 'Ring-Fenced',
    description: 'Isolated jurisdictional perimeter or minority carve-out',
    textClass: 'text-indigo-700',
  },
];

export const BATCH_RISK_CATEGORY_BY_ID: Record<
  BatchRiskCategory,
  BatchRiskCategoryMeta
> = Object.fromEntries(
  BATCH_RISK_CATEGORIES.map((cat) => [cat.id, cat])
) as Record<BatchRiskCategory, BatchRiskCategoryMeta>;

export interface EntityComplianceTagRecord {
  corporationId: string;
  entityId: string;
  frameworkIds: ComplianceFrameworkId[];
  riskCategory: BatchRiskCategory;
  updatedAtIso: string;
}

export type BatchComplianceTagStore = Record<string, EntityComplianceTagRecord>;

export const BATCH_COMPLIANCE_STORAGE_KEY = 'consortia.batchComplianceTags.v1';

const VALID_FRAMEWORK_IDS = new Set<string>(COMPLIANCE_FRAMEWORKS.map((f) => f.id));
const VALID_RISK_CATEGORIES = new Set<string>(BATCH_RISK_CATEGORIES.map((c) => c.id));
const CANONICAL_FRAMEWORK_ORDER = new Map<ComplianceFrameworkId, number>(
  COMPLIANCE_FRAMEWORKS.map((f, idx) => [f.id, idx])
);

export function makeEntityTagKey(corporationId: string, entityId: string): string {
  return `${corporationId}::${entityId}`;
}

export function getEntityComplianceTag(
  store: BatchComplianceTagStore,
  corporationId: string,
  entityId: string
): EntityComplianceTagRecord | undefined {
  return store[makeEntityTagKey(corporationId, entityId)];
}

export function normalizeFrameworkIds(
  frameworkIds: readonly ComplianceFrameworkId[]
): ComplianceFrameworkId[] {
  const unique = Array.from(
    new Set(frameworkIds.filter((id) => VALID_FRAMEWORK_IDS.has(id)))
  );
  return unique.sort(
    (a, b) =>
      (CANONICAL_FRAMEWORK_ORDER.get(a) ?? 99) -
      (CANONICAL_FRAMEWORK_ORDER.get(b) ?? 99)
  );
}

export interface ApplyBatchTagsInput {
  corporationId: string;
  entityIds: readonly string[];
  frameworkIds: readonly ComplianceFrameworkId[];
  riskCategory: BatchRiskCategory;
  mode?: 'merge' | 'replace';
  nowIso?: string;
}

/**
 * Categorizes multiple subsidiaries/entities simultaneously under specific
 * compliance frameworks and an assigned risk classification.
 */
export function applyBatchComplianceTags(
  store: BatchComplianceTagStore,
  input: ApplyBatchTagsInput
): BatchComplianceTagStore {
  const normalizedIncoming = normalizeFrameworkIds(input.frameworkIds);
  const cleanEntityIds = Array.from(
    new Set(input.entityIds.map((id) => id.trim()).filter(Boolean))
  );
  if (cleanEntityIds.length === 0 || normalizedIncoming.length === 0) {
    return store;
  }

  const mode = input.mode ?? 'merge';
  const updatedAtIso = input.nowIso ?? new Date().toISOString();
  const next: BatchComplianceTagStore = { ...store };

  for (const entityId of cleanEntityIds) {
    const key = makeEntityTagKey(input.corporationId, entityId);
    const existing = next[key];
    const combinedFrameworks =
      mode === 'merge' && existing
        ? normalizeFrameworkIds([...existing.frameworkIds, ...normalizedIncoming])
        : normalizedIncoming;

    next[key] = {
      corporationId: input.corporationId,
      entityId,
      frameworkIds: combinedFrameworks,
      riskCategory: input.riskCategory,
      updatedAtIso,
    };
  }

  return next;
}

/**
 * Removes specific compliance framework tags from a batch of selected entities.
 * If an entity has zero frameworks left after removal, its tag record is removed.
 */
export function removeBatchComplianceFrameworks(
  store: BatchComplianceTagStore,
  input: {
    corporationId: string;
    entityIds: readonly string[];
    frameworkIds: readonly ComplianceFrameworkId[];
    nowIso?: string;
  }
): BatchComplianceTagStore {
  const toRemove = new Set(input.frameworkIds);
  const cleanEntityIds = Array.from(
    new Set(input.entityIds.map((id) => id.trim()).filter(Boolean))
  );
  if (cleanEntityIds.length === 0 || toRemove.size === 0) {
    return store;
  }

  const updatedAtIso = input.nowIso ?? new Date().toISOString();
  const next: BatchComplianceTagStore = { ...store };

  for (const entityId of cleanEntityIds) {
    const key = makeEntityTagKey(input.corporationId, entityId);
    const existing = next[key];
    if (!existing) continue;

    const remaining = existing.frameworkIds.filter((fw) => !toRemove.has(fw));
    if (remaining.length === 0) {
      delete next[key];
    } else {
      next[key] = {
        ...existing,
        frameworkIds: remaining,
        updatedAtIso,
      };
    }
  }

  return next;
}

/**
 * Clears all compliance framework tags and risk categorizations for the given entity IDs.
 */
export function clearBatchComplianceTags(
  store: BatchComplianceTagStore,
  corporationId: string,
  entityIds: readonly string[]
): BatchComplianceTagStore {
  if (entityIds.length === 0) return store;
  const next: BatchComplianceTagStore = { ...store };
  let changed = false;

  for (const entityId of entityIds) {
    const key = makeEntityTagKey(corporationId, entityId);
    if (key in next) {
      delete next[key];
      changed = true;
    }
  }

  return changed ? next : store;
}

export interface CorporationComplianceTagSummary {
  totalTaggedEntities: number;
  taggedSubsidiariesCount: number;
  countsByFramework: Record<ComplianceFrameworkId, number>;
  countsByRiskCategory: Record<BatchRiskCategory, number>;
  taggedRecords: Array<{
    entity: CorporateEntity;
    record: EntityComplianceTagRecord;
  }>;
}

export function summarizeCorporationComplianceTags(
  store: BatchComplianceTagStore,
  corporation: Corporation
): CorporationComplianceTagSummary {
  const countsByFramework: Record<ComplianceFrameworkId, number> = {
    'oecd-pillar-two': 0,
    'fatf-aml-ubo': 0,
    'eu-csrd-lksg': 0,
    'ofac-eu-sanctions': 0,
    'sec-sox-404': 0,
    'gdpr-eu-ai-act': 0,
  };

  const countsByRiskCategory: Record<BatchRiskCategory, number> = {
    critical: 0,
    elevated: 0,
    standard: 0,
    'ring-fenced': 0,
  };

  const taggedRecords: Array<{
    entity: CorporateEntity;
    record: EntityComplianceTagRecord;
  }> = [];
  let taggedSubsidiariesCount = 0;

  for (const entity of corporation.entities) {
    const record = getEntityComplianceTag(store, corporation.id, entity.id);
    if (!record || record.frameworkIds.length === 0) continue;

    taggedRecords.push({ entity, record });
    if (entity.type === 'subsidiary') {
      taggedSubsidiariesCount += 1;
    }
    countsByRiskCategory[record.riskCategory] =
      (countsByRiskCategory[record.riskCategory] ?? 0) + 1;
    for (const fwId of record.frameworkIds) {
      if (fwId in countsByFramework) {
        countsByFramework[fwId] += 1;
      }
    }
  }

  return {
    totalTaggedEntities: taggedRecords.length,
    taggedSubsidiariesCount,
    countsByFramework,
    countsByRiskCategory,
    taggedRecords,
  };
}

export function formatEntityComplianceFrameworksLabel(
  record: EntityComplianceTagRecord | undefined
): string {
  if (!record || record.frameworkIds.length === 0) return '';
  return record.frameworkIds
    .map((id) => COMPLIANCE_FRAMEWORK_BY_ID[id]?.shortLabel ?? id)
    .join('; ');
}

export function formatEntityRiskCategoryLabel(
  record: EntityComplianceTagRecord | undefined
): string {
  if (!record || record.frameworkIds.length === 0) return '';
  return BATCH_RISK_CATEGORY_BY_ID[record.riskCategory]?.label ?? record.riskCategory;
}

export function parseBatchComplianceTagStoreJson(
  rawJson: string | null
): BatchComplianceTagStore {
  if (!rawJson) return {};
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }

    const result: BatchComplianceTagStore = {};
    for (const [, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const obj = val as Record<string, unknown>;
      const corporationId =
        typeof obj.corporationId === 'string' ? obj.corporationId.trim() : '';
      const entityId = typeof obj.entityId === 'string' ? obj.entityId.trim() : '';
      const riskCategoryRaw =
        typeof obj.riskCategory === 'string' ? obj.riskCategory : '';
      const rawFrameworks = Array.isArray(obj.frameworkIds) ? obj.frameworkIds : [];

      if (
        !corporationId ||
        !entityId ||
        !VALID_RISK_CATEGORIES.has(riskCategoryRaw)
      ) {
        continue;
      }

      const validFrameworks = normalizeFrameworkIds(
        rawFrameworks.filter(
          (item): item is ComplianceFrameworkId =>
            typeof item === 'string' && VALID_FRAMEWORK_IDS.has(item)
        )
      );
      if (validFrameworks.length === 0) continue;

      const key = makeEntityTagKey(corporationId, entityId);
      result[key] = {
        corporationId,
        entityId,
        frameworkIds: validFrameworks,
        riskCategory: riskCategoryRaw as BatchRiskCategory,
        updatedAtIso:
          typeof obj.updatedAtIso === 'string'
            ? obj.updatedAtIso
            : new Date(0).toISOString(),
      };
    }
    return result;
  } catch {
    return {};
  }
}
