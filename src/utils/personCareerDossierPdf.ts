import { jsPDF } from 'jspdf';
import {
  resolveSocialHandlesForEntity,
  resolveSocialHandlesForPersonName,
  SOCIAL_PLATFORM_LABELS,
  type SocialMediaHandle,
} from '../data/socialHandles';
import type { CorporateEntity, Corporation } from '../types/corporate';
import {
  resolvePersonCareerProfile,
  type ResolvedPersonHistory,
} from './entityHistory';

export interface PersonCareerDossierPdfData {
  referenceCode: string;
  generatedAtIso: string;
  generatedDateLabel: string;
  personHistory: ResolvedPersonHistory;
  roleTypeLabel: string;
  jurisdiction: string;
  corporationName: string;
  corporationTicker: string;
  socialHandles: SocialMediaHandle[];
  filename: string;
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u20AC/g, 'EUR ')
    .replace(/\u00A5/g, 'JPY ')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u00D7/g, 'x')
    .replace(/[\u00EB\u00E9\u00E8\u00EA]/g, 'e')
    .replace(/[\u00FC\u00FB\u00F9]/g, 'u')
    .replace(/[\u00E0\u00E2\u00E4]/g, 'a')
    .replace(/[\u00F6\u00F4]/g, 'o')
    .replace(/[\u00EE\u00EF]/g, 'i')
    .replace(/[\u00E7]/g, 'c')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function slugifyName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'executive'
  );
}

/**
 * Builds structured dossier data for an executive or board member's connected companies
 * and chronological career timeline, ready for standalone PDF generation.
 */
export function buildPersonCareerDossierData(options: {
  personHistory: ResolvedPersonHistory;
  selectedEntity?: CorporateEntity;
  corporation?: Corporation;
  now?: Date;
}): PersonCareerDossierPdfData {
  const { personHistory, selectedEntity, corporation } = options;
  const now = options.now ?? new Date();
  const generatedAtIso = now.toISOString();
  const generatedDateLabel = now.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const token = personHistory.fullName
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const referenceCode = `CNS-EXEC-${token || 'LEAD'}-${generatedAtIso.slice(0, 4)}`;

  const roleTypeLabel =
    selectedEntity?.type === 'board'
      ? 'Board Director / Governance'
      : selectedEntity?.type === 'executive'
        ? 'Executive Officer'
        : 'Corporate Leader';

  const jurisdiction =
    selectedEntity?.jurisdiction ??
    personHistory.nationality ??
    corporation?.country ??
    'Global';

  const socialHandles = selectedEntity
    ? resolveSocialHandlesForEntity(selectedEntity.name, corporation?.id, false)
    : resolveSocialHandlesForPersonName(personHistory.fullName);

  const filename = `consortia-${slugifyName(personHistory.fullName)}-career-dossier.pdf`;

  return {
    referenceCode,
    generatedAtIso,
    generatedDateLabel,
    personHistory,
    roleTypeLabel,
    jurisdiction,
    corporationName: corporation?.name ?? personHistory.primaryAffiliation,
    corporationTicker: corporation?.ticker ?? 'GLOBAL',
    socialHandles,
    filename,
  };
}

/**
 * Convenience builder directly from an entity + corporation pair.
 */
export function buildPersonCareerDossierFromEntity(
  entity: CorporateEntity,
  corporation: Corporation,
  allCorporations: Corporation[],
  now?: Date
): PersonCareerDossierPdfData {
  const personHistory = resolvePersonCareerProfile(entity, corporation, allCorporations);
  return buildPersonCareerDossierData({
    personHistory,
    selectedEntity: entity,
    corporation,
    now,
  });
}

/**
 * Renders a crisp, multi-section A4 standalone PDF dossier for an executive or board member
 * covering biography, official social channels, connected companies, and chronological career timeline.
 */
export function generatePersonCareerDossierPdfDocument(
  dossier: PersonCareerDossierPdfData
): { doc: jsPDF; pageCount: number; filename: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const footerReserved = 16;
  let y = 16;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - footerReserved) {
      doc.addPage();
      y = 18;
    }
  };

  // Header Banner
  doc.setFillColor(21, 34, 74); // Deep executive navy
  doc.roundedRect(marginX, y, contentWidth, 34, 3, 3, 'F');

  doc.setTextColor(199, 210, 254);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    sanitizePdfText(
      `CONSORTIA INTELLIGENCE  |  EXECUTIVE & BOARD CAREER DOSSIER  |  ${dossier.referenceCode}`
    ),
    marginX + 6,
    y + 8
  );

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(sanitizePdfText(dossier.personHistory.fullName), marginX + 6, y + 17.5);

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const subtitleLines = doc.splitTextToSize(
    sanitizePdfText(
      `${dossier.personHistory.headline}  |  ${dossier.roleTypeLabel}  |  ${dossier.jurisdiction}`
    ),
    contentWidth - 12
  );
  doc.text(subtitleLines.slice(0, 2), marginX + 6, y + 24);

  y += 40;

  // Profile Summary & Official Social Handles
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Executive Profile & Affiliations', marginX, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const bioLines = doc.splitTextToSize(
    sanitizePdfText(dossier.personHistory.bio),
    contentWidth
  );
  doc.text(bioLines, marginX, y);
  y += bioLines.length * 4.4 + 2.5;

  if (dossier.socialHandles.length > 0) {
    const socialSummary = dossier.socialHandles
      .map((s) => `${SOCIAL_PLATFORM_LABELS[s.platform].label}: ${s.handle}`)
      .join('   |   ');
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(marginX, y, contentWidth, 8.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(55, 48, 163);
    doc.text('Official Handles:', marginX + 3, y + 5.4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 41, 59);
    doc.text(sanitizePdfText(socialSummary), marginX + 31, y + 5.4);
    y += 12;
  }

  // 4-Box KPI Strip
  const kpis = [
    {
      label: 'Connected Companies',
      value: String(dossier.personHistory.stats.connectedCount),
    },
    {
      label: 'Active Positions',
      value: String(dossier.personHistory.stats.activeCount),
    },
    {
      label: 'Exits / Past Roles',
      value: String(dossier.personHistory.stats.exitsAndSellOffsCount),
    },
    {
      label: 'Career Horizon',
      value: dossier.personHistory.stats.spanLabel,
    },
  ];
  const kpiGap = 3;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const kx = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(kx, y, kpiW, 15, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(kpi.label), kx + 3, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(kpi.value), kx + 3, y + 12);
  });
  y += 21;

  // Section 1: Connected Companies Table
  ensureSpace(22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `1. Connected Companies & Corporate Roles (${dossier.personHistory.connectedCompanies.length})`,
    marginX,
    y
  );
  y += 5;

  // Table header
  doc.setFillColor(238, 242, 255);
  doc.rect(marginX, y, contentWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(49, 46, 129);
  doc.text('Company', marginX + 2.5, y + 4.8);
  doc.text('Role / Capacity', marginX + 54, y + 4.8);
  doc.text('Period', marginX + 122, y + 4.8);
  doc.text('Status', marginX + 152, y + 4.8);
  y += 8.5;

  for (const company of dossier.personHistory.connectedCompanies) {
    const roleLines = doc.splitTextToSize(sanitizePdfText(company.role), 64);
    const summaryLines = doc.splitTextToSize(
      sanitizePdfText(company.summary),
      contentWidth - 5
    );
    const rowHeight = Math.max(7, roleLines.length * 3.8) + summaryLines.length * 3.6 + 5;
    ensureSpace(rowHeight + 2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const compTitle = company.ticker
      ? `${company.companyName} (${company.ticker})`
      : company.companyName;
    doc.text(sanitizePdfText(compTitle).slice(0, 32), marginX + 2.5, y + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(roleLines.slice(0, 2), marginX + 54, y + 3.5);
    doc.text(sanitizePdfText(company.periodLabel), marginX + 122, y + 3.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(79, 70, 229);
    doc.text(sanitizePdfText(company.status.toUpperCase()), marginX + 152, y + 3.5);

    const summaryY = y + Math.max(5.5, roleLines.slice(0, 2).length * 3.8 + 1.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(summaryLines.slice(0, 2), marginX + 2.5, summaryY);

    y += rowHeight;
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y - 1.5, marginX + contentWidth, y - 1.5);
  }

  y += 5;

  // Section 2: Chronological Career & Deal Timeline
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `2. Chronological Career & Transaction Timeline (${dossier.personHistory.timelineEvents.length})`,
    marginX,
    y
  );
  y += 6;

  const sortedTimeline = [...dossier.personHistory.timelineEvents].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  for (const ev of sortedTimeline) {
    const summaryLines = doc.splitTextToSize(
      sanitizePdfText(ev.summary),
      contentWidth - 10
    );
    const outcomeLines = ev.outcome
      ? doc.splitTextToSize(sanitizePdfText(`Outcome: ${ev.outcome}`), contentWidth - 10)
      : [];
    const blockHeight = 11 + summaryLines.length * 3.8 + outcomeLines.length * 3.6 + 3;
    ensureSpace(blockHeight + 2);

    // Subtle vertical timeline marker dot
    doc.setFillColor(79, 70, 229);
    doc.circle(marginX + 2.5, y + 2.5, 1.3, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(79, 70, 229);
    doc.text(
      sanitizePdfText(`${ev.displayDate}  |  ${ev.kind.toUpperCase()}  |  ${ev.companyName}`),
      marginX + 7,
      y + 3.2
    );

    if (ev.dealValue) {
      doc.setTextColor(126, 34, 206);
      doc.text(
        sanitizePdfText(ev.dealValue),
        marginX + contentWidth,
        y + 3.2,
        { align: 'right' }
      );
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(ev.roleOrTitle), marginX + 7, y + 7.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(51, 65, 85);
    doc.text(summaryLines, marginX + 7, y + 12);

    let nextY = y + 12 + summaryLines.length * 3.8;
    if (outcomeLines.length > 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(outcomeLines, marginX + 7, nextY + 0.5);
      nextY += outcomeLines.length * 3.6 + 1;
    }

    y = nextY + 3.5;
  }

  // Page Footers across all pages
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 11, marginX + contentWidth, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      sanitizePdfText(
        `Consortia Executive Dossier  |  ${dossier.personHistory.fullName}  |  Generated ${dossier.generatedDateLabel}`
      ),
      marginX,
      pageHeight - 6.5
    );
    doc.text(`Page ${p} of ${pageCount}`, marginX + contentWidth, pageHeight - 6.5, {
      align: 'right',
    });
  }

  return { doc, pageCount, filename: dossier.filename };
}

/**
 * Generates and downloads the executive/board member standalone PDF dossier in the browser.
 */
export function downloadPersonCareerDossierPdf(
  dossier: PersonCareerDossierPdfData
): { filename: string; pageCount: number; connectedCount: number; eventCount: number } {
  const { doc, pageCount, filename } = generatePersonCareerDossierPdfDocument(dossier);
  doc.save(filename);
  return {
    filename,
    pageCount,
    connectedCount: dossier.personHistory.connectedCompanies.length,
    eventCount: dossier.personHistory.timelineEvents.length,
  };
}
