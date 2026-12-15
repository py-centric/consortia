import { jsPDF } from 'jspdf';
import type { CorporateEdge, CorporateEntity, Corporation, EntityType } from '../types/corporate';
import {
  calculateAggregatedJurisdictionRisk,
  type AggregatedCorporationRisk,
} from './aggregatedRisk';
import {
  BATCH_RISK_CATEGORY_BY_ID,
  COMPLIANCE_FRAMEWORK_BY_ID,
  getEntityComplianceTag,
  summarizeCorporationComplianceTags,
  type BatchComplianceTagStore,
  type BatchRiskCategory,
  type ComplianceFrameworkId,
} from './batchComplianceTagging';
import { ENTITY_VISUALS } from './entityStyles';
import { computeJurisdictionHeatMap } from './graphColoring';
import { buildNestedHierarchyIndex } from './nestedStructure';

export interface NestedHierarchyReportRow {
  entity: CorporateEntity;
  depth: number;
  parentEntityId: string | null;
  parentEntityName: string | null;
  relationshipLabel: string;
  directOwnershipPct: number | null;
  effectiveOwnershipPct: number | null;
  directChildCount: number;
  totalDescendantCount: number;
  lineageNames: string[];
  riskScore: number;
  riskBandLabel: string;
  complianceFrameworks: ComplianceFrameworkId[];
  complianceFrameworksLabel: string;
  assignedRiskCategory: BatchRiskCategory | null;
  assignedRiskCategoryLabel: string | null;
}

export interface HierarchyTierSummaryRow {
  depth: number;
  tierLabel: string;
  description: string;
  entityCount: number;
  averageRiskScore: number;
  averageEffectiveStakePct: number | null;
  taggedCount: number;
}

export interface GovernanceAndStakeholderRow {
  entity: CorporateEntity;
  categoryLabel: string;
  relationshipLabel: string;
  connectedToName: string;
  riskScore: number;
  complianceFrameworksLabel: string;
  assignedRiskCategoryLabel: string | null;
}

export interface FullNestedHierarchyReportData {
  referenceCode: string;
  generatedAtIso: string;
  generatedDateLabel: string;
  corporation: Corporation;
  aggregatedRisk: AggregatedCorporationRisk;
  maxHierarchyDepth: number;
  totalEntitiesCount: number;
  treeEntitiesCount: number;
  subsidiaryAndJvCount: number;
  expandableBranchesCount: number;
  taggedEntitiesCount: number;
  highRiskEntitiesCount: number;
  tierSummaries: HierarchyTierSummaryRow[];
  nestedTreeRows: NestedHierarchyReportRow[];
  governanceAndStakeholderRows: GovernanceAndStakeholderRow[];
  complianceFrameworkCounts: Array<{
    id: ComplianceFrameworkId;
    shortLabel: string;
    fullName: string;
    count: number;
  }>;
}

function roundOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u20AC/g, 'EUR ')
    .replace(/\u00A5/g, 'JPY ')
    .replace(/\u20A9/g, 'KRW ')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u00D7/g, 'x')
    .replace(/[\u00EB\u00E9\u00E8\u00EA]/g, 'e')
    .replace(/[\u00FC\u00FB\u00F9]/g, 'u')
    .replace(/[\u00E0\u00E2\u00E4]/g, 'a')
    .replace(/[\u00F6\u00F4]/g, 'o')
    .replace(/[\u00EE\u00EF]/g, 'i')
    .replace(/[\u00E7]/g, 'c')
    .replace(/\u00B0/g, ' No.')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function getTierDescriptor(depth: number): { tierLabel: string; description: string } {
  if (depth === 0) {
    return {
      tierLabel: 'Tier 0 · Ultimate Parent',
      description: 'Top-level statutory holding corporation and consolidated group anchor',
    };
  }
  if (depth === 1) {
    return {
      tierLabel: 'Tier 1 · Core Divisions',
      description: 'Direct regional holdings, flagship operating groups, and primary JVs',
    };
  }
  if (depth === 2) {
    return {
      tierLabel: 'Tier 2 · Operating Marques & Units',
      description: 'Second-level brand subsidiaries and specialized commercial entities',
    };
  }
  if (depth === 3) {
    return {
      tierLabel: 'Tier 3 · Sub-Divisions & Ventures',
      description: 'Third-level motorsport, R&D, regional sister marques, and fleet arms',
    };
  }
  return {
    tierLabel: `Tier ${depth} · Specialized Sub-Units`,
    description: 'Deep-tier engineering labs, workshops, and dedicated technology units',
  };
}

export function buildNestedHierarchyReportFilename(corporation: Corporation): string {
  const slug = corporation.shortName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || corporation.id}-full-nested-hierarchy-report.pdf`;
}

/**
 * Builds deterministic, pre-order traversed multi-tier nested hierarchy report data
 * covering every tier of the corporation's ownership tree, governance roster,
 * jurisdiction risk ratings, and batch-assigned compliance framework tags.
 */
export function buildFullNestedHierarchyReportData(
  corporation: Corporation,
  tagStore: BatchComplianceTagStore = {},
  aggregatedRisk?: AggregatedCorporationRisk,
  now: Date = new Date()
): FullNestedHierarchyReportData {
  const hierarchyIndex = buildNestedHierarchyIndex(
    corporation.entities,
    corporation.edges,
    corporation.rootEntityId
  );
  const heatMap = computeJurisdictionHeatMap(corporation);
  const resolvedAggRisk =
    aggregatedRisk ?? calculateAggregatedJurisdictionRisk(corporation);
  const tagSummary = summarizeCorporationComplianceTags(tagStore, corporation);

  const entityMap = new Map<string, CorporateEntity>(
    corporation.entities.map((e) => [e.id, e])
  );

  // Lookup edge connecting parent -> child for ownership/joint-venture edges
  const incomingOwnershipEdgeMap = new Map<string, CorporateEdge>();
  for (const edge of corporation.edges) {
    if (edge.kind !== 'owns' && edge.kind !== 'joint-venture') continue;
    const assignedParent = hierarchyIndex.parentByEntityId.get(edge.target);
    if (assignedParent === edge.source) {
      incomingOwnershipEdgeMap.set(edge.target, edge);
    } else if (!incomingOwnershipEdgeMap.has(edge.target)) {
      incomingOwnershipEdgeMap.set(edge.target, edge);
    }
  }

  const nestedTreeRows: NestedHierarchyReportRow[] = [];
  const visitedInTree = new Set<string>();

  const typeOrder: Record<EntityType, number> = {
    parent: 0,
    subsidiary: 1,
    partner: 2,
    executive: 3,
    board: 4,
  };

  const traverseTree = (
    entityId: string,
    parentEffectiveOwnershipPct: number | null
  ) => {
    if (visitedInTree.has(entityId)) return;
    const entity = entityMap.get(entityId);
    if (!entity) return;
    visitedInTree.add(entityId);

    const depth = hierarchyIndex.depthByEntityId.get(entityId) ?? 0;
    const parentId = hierarchyIndex.parentByEntityId.get(entityId) ?? null;
    const parentEntity = parentId ? entityMap.get(parentId) ?? null : null;
    const incomingEdge = incomingOwnershipEdgeMap.get(entityId);

    const directOwnershipPct =
      entityId === corporation.rootEntityId
        ? 100
        : incomingEdge?.ownershipPct ?? entity.ownershipPct ?? null;

    let effectiveOwnershipPct: number | null = null;
    if (entityId === corporation.rootEntityId) {
      effectiveOwnershipPct = 100;
    } else if (directOwnershipPct !== null && parentEffectiveOwnershipPct !== null) {
      effectiveOwnershipPct = roundOneDecimal(
        (parentEffectiveOwnershipPct * directOwnershipPct) / 100
      );
    } else if (directOwnershipPct !== null) {
      effectiveOwnershipPct = directOwnershipPct;
    }

    const directChildren = [...(hierarchyIndex.childrenByEntityId.get(entityId) ?? [])].sort(
      (a, b) =>
        typeOrder[a.type] - typeOrder[b.type] ||
        (b.ownershipPct ?? -1) - (a.ownershipPct ?? -1) ||
        a.name.localeCompare(b.name)
    );
    const descendants = hierarchyIndex.descendantIdsByEntityId.get(entityId) ?? [];
    const lineage = hierarchyIndex.lineageByEntityId.get(entityId) ?? [entity];

    const heat = heatMap.byEntityId.get(entityId);
    const riskScore = heat?.riskScore ?? 30;
    const riskBandLabel = heat?.heatLabel ?? 'Low Heat';

    const tagRecord = getEntityComplianceTag(tagStore, corporation.id, entity.id);
    const complianceFrameworks = tagRecord?.frameworkIds ?? [];
    const complianceFrameworksLabel = complianceFrameworks
      .map((fwId) => COMPLIANCE_FRAMEWORK_BY_ID[fwId]?.shortLabel ?? fwId)
      .join(', ');
    const assignedRiskCategory = tagRecord ? tagRecord.riskCategory : null;
    const assignedRiskCategoryLabel = assignedRiskCategory
      ? BATCH_RISK_CATEGORY_BY_ID[assignedRiskCategory]?.shortLabel ?? assignedRiskCategory
      : null;

    nestedTreeRows.push({
      entity,
      depth,
      parentEntityId: parentId,
      parentEntityName: parentEntity?.name ?? null,
      relationshipLabel:
        entityId === corporation.rootEntityId
          ? 'Ultimate Parent Holding'
          : incomingEdge?.label ??
            (directOwnershipPct !== null ? `${directOwnershipPct}% Stake` : 'Operating Unit'),
      directOwnershipPct,
      effectiveOwnershipPct,
      directChildCount: directChildren.length,
      totalDescendantCount: descendants.length,
      lineageNames: lineage.map((item) => item.name),
      riskScore,
      riskBandLabel,
      complianceFrameworks,
      complianceFrameworksLabel,
      assignedRiskCategory,
      assignedRiskCategoryLabel,
    });

    for (const child of directChildren) {
      traverseTree(child.id, effectiveOwnershipPct);
    }
  };

  traverseTree(corporation.rootEntityId, 100);

  // Also include any subsidiary/partner nodes that did not have a directed path from root
  for (const entity of corporation.entities) {
    if (
      !visitedInTree.has(entity.id) &&
      (entity.type === 'parent' || entity.type === 'subsidiary')
    ) {
      traverseTree(entity.id, 100);
    }
  }

  // Remaining entities (executives, board members, upstream institutional shareholders/partners)
  const governanceAndStakeholderRows: GovernanceAndStakeholderRow[] = corporation.entities
    .filter((entity) => !visitedInTree.has(entity.id))
    .sort(
      (a, b) =>
        typeOrder[a.type] - typeOrder[b.type] || a.name.localeCompare(b.name)
    )
    .map((entity) => {
      const linkedEdge = corporation.edges.find(
        (e) => e.source === entity.id || e.target === entity.id
      );
      const peerId = linkedEdge
        ? linkedEdge.source === entity.id
          ? linkedEdge.target
          : linkedEdge.source
        : corporation.rootEntityId;
      const peerName = entityMap.get(peerId)?.name ?? corporation.name;
      const heat = heatMap.byEntityId.get(entity.id);
      const tagRecord = getEntityComplianceTag(tagStore, corporation.id, entity.id);

      return {
        entity,
        categoryLabel: ENTITY_VISUALS[entity.type].label,
        relationshipLabel: linkedEdge?.label ?? entity.roleOrSector,
        connectedToName: peerName,
        riskScore: heat?.riskScore ?? 25,
        complianceFrameworksLabel: tagRecord
          ? tagRecord.frameworkIds
              .map((fwId) => COMPLIANCE_FRAMEWORK_BY_ID[fwId]?.shortLabel ?? fwId)
              .join(', ')
          : '',
        assignedRiskCategoryLabel: tagRecord
          ? BATCH_RISK_CATEGORY_BY_ID[tagRecord.riskCategory]?.shortLabel ?? null
          : null,
      };
    });

  // Compute tier distribution summary across nestedTreeRows
  const maxTreeDepth = nestedTreeRows.reduce(
    (max, r) => Math.max(max, r.depth),
    0
  );

  const tierSummaries: HierarchyTierSummaryRow[] = [];
  for (let d = 0; d <= maxTreeDepth; d += 1) {
    const rowsAtDepth = nestedTreeRows.filter((r) => r.depth === d);
    if (rowsAtDepth.length === 0) continue;

    const avgRisk = roundOneDecimal(
      rowsAtDepth.reduce((acc, r) => acc + r.riskScore, 0) / rowsAtDepth.length
    );
    const stakes = rowsAtDepth
      .map((r) => r.effectiveOwnershipPct)
      .filter((v): v is number => v !== null);
    const avgStake =
      stakes.length > 0
        ? roundOneDecimal(stakes.reduce((acc, v) => acc + v, 0) / stakes.length)
        : null;
    const taggedCount = rowsAtDepth.filter(
      (r) => r.complianceFrameworks.length > 0
    ).length;
    const descriptor = getTierDescriptor(d);

    tierSummaries.push({
      depth: d,
      tierLabel: descriptor.tierLabel,
      description: descriptor.description,
      entityCount: rowsAtDepth.length,
      averageRiskScore: avgRisk,
      averageEffectiveStakePct: avgStake,
      taggedCount,
    });
  }

  const tickerClean =
    corporation.ticker.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'CORP';
  const generatedAtIso = now.toISOString();
  const year = generatedAtIso.slice(0, 4);
  const referenceCode = `CNS-${tickerClean}-HIER-${year}`;
  const generatedDateLabel = now.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });

  const highRiskEntitiesCount = corporation.entities.filter(
    (e) => (heatMap.byEntityId.get(e.id)?.riskScore ?? 0) >= 75
  ).length;

  const subsidiaryAndJvCount = corporation.entities.filter(
    (e) => e.type === 'subsidiary' || e.type === 'partner'
  ).length;

  const complianceFrameworkCounts = (
    Object.keys(tagSummary.countsByFramework) as ComplianceFrameworkId[]
  )
    .map((id) => ({
      id,
      shortLabel: COMPLIANCE_FRAMEWORK_BY_ID[id].shortLabel,
      fullName: COMPLIANCE_FRAMEWORK_BY_ID[id].fullName,
      count: tagSummary.countsByFramework[id],
    }))
    .filter((item) => item.count > 0);

  return {
    referenceCode,
    generatedAtIso,
    generatedDateLabel,
    corporation,
    aggregatedRisk: resolvedAggRisk,
    maxHierarchyDepth: maxTreeDepth,
    totalEntitiesCount: corporation.entities.length,
    treeEntitiesCount: nestedTreeRows.length,
    subsidiaryAndJvCount,
    expandableBranchesCount: hierarchyIndex.expandableParentIds.length,
    taggedEntitiesCount: tagSummary.totalTaggedEntities,
    highRiskEntitiesCount,
    tierSummaries,
    nestedTreeRows,
    governanceAndStakeholderRows,
    complianceFrameworkCounts,
  };
}

/**
 * Builds the jsPDF document for the corporation's full nested hierarchy report.
 * Separated from DOM download mechanics so unit tests can inspect raw PDF bytes and pages.
 */
export function createNestedHierarchyReportPdfDoc(
  report: FullNestedHierarchyReportData
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  let y = 0;

  const ensureSpace = (requiredMm: number) => {
    if (y + requiredMm > pageHeight - 18) {
      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        sanitizePdfText(
          `${report.corporation.name} (${report.corporation.ticker})  |  Full Nested Hierarchy Report`
        ),
        marginX,
        10.5
      );
      doc.text(sanitizePdfText(report.referenceCode), pageWidth - marginX, 10.5, {
        align: 'right',
      });
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(marginX, 13, pageWidth - marginX, 13);
      y = 19;
    }
  };

  const drawSectionHeading = (title: string, rightMeta?: string) => {
    ensureSpace(14);
    y += 3.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(title.toUpperCase()), marginX, y);
    if (rightMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(sanitizePdfText(rightMeta), pageWidth - marginX, y, { align: 'right' });
    }
    y += 2;
    doc.setDrawColor(199, 210, 254);
    doc.setLineWidth(0.4);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4.8;
  };

  // Page 1 Architectural Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 40, 'F');
  doc.setFillColor(109, 40, 217);
  doc.rect(0, 40, pageWidth, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(196, 181, 253);
  doc.text(
    'CONSORTIA CORPORATE STRUCTURE INTELLIGENCE  |  MULTI-TIER HIERARCHY DOSSIER',
    marginX,
    9.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(148, 163, 184);
  doc.text(
    sanitizePdfText(`Ref: ${report.referenceCode}  |  ${report.generatedDateLabel}`),
    pageWidth - marginX,
    9.5,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text(
    sanitizePdfText(`${report.corporation.name} - Nested Hierarchy Report`),
    marginX,
    20
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    sanitizePdfText(
      `${report.corporation.ticker} (${report.corporation.exchange})  |  ${report.corporation.structureType}  |  HQ: ${report.corporation.headquarters}`
    ),
    marginX,
    27
  );

  doc.setFontSize(8.2);
  doc.setTextColor(165, 180, 252);
  doc.text(
    sanitizePdfText(
      `Annual Revenue: ${report.corporation.annualRevenue}  |  Workforce: ${report.corporation.employees}  |  Sector: ${report.corporation.sector}`
    ),
    marginX,
    33.5
  );

  y = 47;

  // Corporate Overview Paragraph
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const descLines = doc.splitTextToSize(
    sanitizePdfText(report.corporation.description),
    contentWidth
  );
  doc.text(descLines, marginX, y);
  y += descLines.length * 4.2 + 3.5;

  // 4-Column Executive KPI Strip
  const kpis: Array<{
    label: string;
    value: string;
    subtext: string;
    accent?: [number, number, number];
  }> = [
    {
      label: 'Mapped Entities',
      value: `${report.totalEntitiesCount} Total`,
      subtext: `${report.subsidiaryAndJvCount} Subsidiaries & JVs`,
    },
    {
      label: 'Nesting Depth',
      value: `${report.maxHierarchyDepth + 1} Levels (T0-T${report.maxHierarchyDepth})`,
      subtext: `${report.expandableBranchesCount} Expandable Branches`,
      accent: [109, 40, 217],
    },
    {
      label: 'Group Agg. Risk',
      value: `${report.aggregatedRisk.aggregatedScore.toFixed(1)} / 100`,
      subtext: `${report.aggregatedRisk.bandLabel} (${report.highRiskEntitiesCount} elevated)`,
      accent:
        report.aggregatedRisk.band === 'elevated'
          ? [185, 28, 28]
          : report.aggregatedRisk.band === 'moderate'
            ? [180, 83, 9]
            : [21, 128, 61],
    },
    {
      label: 'Compliance Tagged',
      value: `${report.taggedEntitiesCount} Categorized`,
      subtext:
        report.complianceFrameworkCounts.length > 0
          ? `${report.complianceFrameworkCounts.length} Active Frameworks`
          : 'Ready for batch tagging',
    },
  ];

  const boxGap = 3;
  const boxW = (contentWidth - boxGap * 3) / 4;
  ensureSpace(20);
  kpis.forEach((kpi, idx) => {
    const bx = marginX + idx * (boxW + boxGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(bx, y, boxW, 17.5, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(kpi.label), bx + 2.5, y + 4.8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    const col = kpi.accent ?? [15, 23, 42];
    doc.setTextColor(col[0], col[1], col[2]);
    doc.text(
      doc.splitTextToSize(sanitizePdfText(kpi.value), boxW - 5)[0] ?? '',
      bx + 2.5,
      y + 10.5
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      doc.splitTextToSize(sanitizePdfText(kpi.subtext), boxW - 5)[0] ?? '',
      bx + 2.5,
      y + 15
    );
  });
  y += 21.5;

  // Section 1: Structural Tier Summary
  drawSectionHeading(
    '1. Multi-Tier Structural Summary',
    `${report.tierSummaries.length} active tiers across ownership tree`
  );

  ensureSpace(16);
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, y, contentWidth, 6.4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text('HIERARCHY TIER', marginX + 2.5, y + 4.3);
  doc.text('STRUCTURAL ROLE', marginX + 52, y + 4.3);
  doc.text('UNITS', marginX + 135, y + 4.3, { align: 'right' });
  doc.text('AVG STAKE', marginX + 157, y + 4.3, { align: 'right' });
  doc.text('AVG RISK', pageWidth - marginX - 2.5, y + 4.3, { align: 'right' });
  y += 6.4;

  report.tierSummaries.forEach((tier, idx) => {
    ensureSpace(7);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, contentWidth, 6.6, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 6.6, pageWidth - marginX, y + 6.6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(30, 41, 59);
    doc.text(sanitizePdfText(tier.tierLabel), marginX + 2.5, y + 4.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    doc.text(
      doc.splitTextToSize(sanitizePdfText(tier.description), 75)[0] ?? '',
      marginX + 52,
      y + 4.5
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(String(tier.entityCount), marginX + 135, y + 4.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text(
      tier.averageEffectiveStakePct !== null
        ? `${tier.averageEffectiveStakePct}%`
        : '--',
      marginX + 157,
      y + 4.5,
      { align: 'right' }
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(
      tier.averageRiskScore >= 75 ? 185 : 30,
      tier.averageRiskScore >= 75 ? 28 : 41,
      tier.averageRiskScore >= 75 ? 28 : 59
    );
    doc.text(`${tier.averageRiskScore}`, pageWidth - marginX - 2.5, y + 4.5, {
      align: 'right',
    });
    y += 6.6;
  });
  y += 3;

  // Section 2: Complete Indented Multi-Tier Ownership Tree
  drawSectionHeading(
    '2. Complete Nested Ownership & Subsidiary Schedule',
    `${report.nestedTreeRows.length} hierarchical operating nodes (pre-order tree)`
  );

  const drawTreeTableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y, contentWidth, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text('TIER & NESTED ENTITY LINEAGE', marginX + 2, y + 4.4);
    doc.text('JURISDICTION', marginX + 94, y + 4.4);
    doc.text('EFF. STAKE', marginX + 148, y + 4.4, { align: 'right' });
    doc.text('RISK', pageWidth - marginX - 2, y + 4.4, { align: 'right' });
    y += 6.5;
  };

  ensureSpace(16);
  drawTreeTableHeader();

  report.nestedTreeRows.forEach((row, idx) => {
    const hasTags = row.complianceFrameworks.length > 0;
    const rowHeight = hasTags ? 10.6 : 7.4;

    if (y + rowHeight > pageHeight - 18) {
      ensureSpace(rowHeight + 8);
      drawTreeTableHeader();
    }

    if (row.depth === 0) {
      doc.setFillColor(238, 242, 255);
      doc.rect(marginX, y, contentWidth, rowHeight, 'F');
    } else if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, contentWidth, rowHeight, 'F');
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + rowHeight, pageWidth - marginX, y + rowHeight);

    const indentMm = Math.min(row.depth * 4.5, 22);
    const treePrefix =
      row.depth === 0 ? '[T0] ' : `${'|  '.repeat(Math.max(0, row.depth - 1))}+- [T${row.depth}] `;

    doc.setFont('helvetica', row.depth <= 1 ? 'bold' : 'normal');
    doc.setFontSize(row.depth === 0 ? 8.2 : 7.8);
    doc.setTextColor(15, 23, 42);

    const childSuffix =
      row.directChildCount > 0 ? ` (+${row.totalDescendantCount} nested)` : '';
    const rawName = sanitizePdfText(`${treePrefix}${row.entity.name}${childSuffix}`);
    const availableNameW = Math.max(40, 89 - indentMm);
    const nameLine = doc.splitTextToSize(rawName, availableNameW)[0] ?? rawName;
    doc.text(nameLine, marginX + 2 + indentMm * 0.35, y + 4.6);

    // Jurisdiction
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    const jurText =
      doc.splitTextToSize(sanitizePdfText(row.entity.jurisdiction), 38)[0] ?? '';
    doc.text(jurText, marginX + 94, y + 4.6);

    // Effective Stake
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(30, 41, 59);
    const stakeLabel =
      row.depth === 0
        ? 'Parent'
        : row.effectiveOwnershipPct !== null
          ? `${row.effectiveOwnershipPct}%`
          : 'JV/Unit';
    doc.text(stakeLabel, marginX + 148, y + 4.6, { align: 'right' });

    // Risk Score
    const isHigh = row.riskScore >= 75;
    const isMod = row.riskScore >= 40 && row.riskScore < 75;
    doc.setTextColor(
      isHigh ? 185 : isMod ? 180 : 21,
      isHigh ? 28 : isMod ? 83 : 128,
      isHigh ? 28 : isMod ? 9 : 61
    );
    doc.text(`${row.riskScore}/100`, pageWidth - marginX - 2, y + 4.6, {
      align: 'right',
    });

    // Optional second sub-line showing Batch Compliance Frameworks & Assigned Risk Posture
    if (hasTags) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.7);
      doc.setTextColor(109, 40, 217);
      const tagLine = sanitizePdfText(
        `Compliance [${row.assignedRiskCategoryLabel ?? 'Tagged'}]: ${row.complianceFrameworksLabel}`
      );
      doc.text(
        doc.splitTextToSize(tagLine, contentWidth - 10)[0] ?? tagLine,
        marginX + 5 + indentMm * 0.35,
        y + 8.7
      );
    }

    y += rowHeight;
  });
  y += 3.5;

  // Section 3: Batch Compliance Framework Categorization Summary (when tags exist or overview)
  if (report.taggedEntitiesCount > 0) {
    drawSectionHeading(
      '3. Batch Compliance Framework Categorizations',
      `${report.taggedEntitiesCount} categorized entities`
    );

    report.complianceFrameworkCounts.forEach((fw) => {
      ensureSpace(7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(15, 23, 42);
      doc.text(sanitizePdfText(`${fw.shortLabel} - ${fw.fullName}`), marginX + 2, y + 3.5);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(109, 40, 217);
      doc.text(
        `${fw.count} ${fw.count === 1 ? 'entity' : 'entities'}`,
        pageWidth - marginX - 2,
        y + 3.5,
        { align: 'right' }
      );
      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 5.2, pageWidth - marginX, y + 5.2);
      y += 6.2;
    });
    y += 2.5;
  }

  // Section 4 (or 3): Executive Leadership, Board Governance & Institutional Stakeholders
  if (report.governanceAndStakeholderRows.length > 0) {
    const secNumber = report.taggedEntitiesCount > 0 ? '4' : '3';
    drawSectionHeading(
      `${secNumber}. Executive Leadership, Board & Institutional Stakeholders`,
      `${report.governanceAndStakeholderRows.length} governance & stakeholder records`
    );

    report.governanceAndStakeholderRows.forEach((item) => {
      ensureSpace(7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(15, 23, 42);
      const leftLabel = sanitizePdfText(
        `${item.entity.name} (${item.categoryLabel})  |  ${item.entity.roleOrSector}`
      );
      doc.text(doc.splitTextToSize(leftLabel, 118)[0] ?? '', marginX + 2, y + 3.6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(100, 116, 139);
      const rightLabel = sanitizePdfText(
        `${item.relationshipLabel}  |  ${item.entity.jurisdiction}`
      );
      doc.text(
        doc.splitTextToSize(rightLabel, 60)[0] ?? '',
        pageWidth - marginX - 2,
        y + 3.6,
        { align: 'right' }
      );
      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 5.4, pageWidth - marginX, y + 5.4);
      y += 6.2;
    });
  }

  // Stamp running footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13.5, pageWidth - marginX, pageHeight - 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(
        `Consortia Multi-Tier Corporate Hierarchy Report  |  ${report.corporation.name} (${report.corporation.ticker})  |  ${report.referenceCode}`
      ),
      marginX,
      pageHeight - 8.5
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
      align: 'right',
    });
  }

  return doc;
}

/**
 * Generates and downloads the corporation's full nested hierarchy PDF report
 * via an anchor Blob download (safe inside sandboxed iframes without window.open).
 */
export function downloadFullNestedHierarchyReportPdf(
  corporation: Corporation,
  tagStore: BatchComplianceTagStore = {},
  aggregatedRisk?: AggregatedCorporationRisk
): {
  filename: string;
  report: FullNestedHierarchyReportData;
  pageCount: number;
} {
  const report = buildFullNestedHierarchyReportData(
    corporation,
    tagStore,
    aggregatedRisk
  );
  const filename = buildNestedHierarchyReportFilename(corporation);
  const doc = createNestedHierarchyReportPdfDoc(report);
  const pageCount = doc.getNumberOfPages();

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const pdfArrayBuffer = doc.output('arraybuffer');
    const blob = new Blob([pdfArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  return {
    filename,
    report,
    pageCount,
  };
}
