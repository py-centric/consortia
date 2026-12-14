import type { EntityReportData } from './entityReport.ts';

export interface JsPdfDocumentLike {
  internal: { pageSize: { getWidth(): number; getHeight(): number } };
  addPage(): void;
  setFont(fontName: string, fontStyle?: string): void;
  setFontSize(size: number): void;
  setTextColor(r: number, g: number, b: number): void;
  setDrawColor(r: number, g: number, b: number): void;
  setFillColor(r: number, g: number, b: number): void;
  setLineWidth(width: number): void;
  line(x1: number, y1: number, x2: number, y2: number): void;
  rect(x: number, y: number, w: number, h: number, style?: string): void;
  roundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    rx: number,
    ry: number,
    style?: string
  ): void;
  text(
    text: string | string[],
    x: number,
    y: number,
    options?: { align?: 'left' | 'center' | 'right' }
  ): void;
  splitTextToSize(text: string, maxWidth: number): string[];
  getNumberOfPages(): number;
  setPage(pageNumber: number): void;
  save(filename: string): void;
}

export type JsPdfConstructor = new (options: {
  orientation: 'portrait' | 'landscape';
  unit: 'mm' | 'pt' | 'px';
  format: 'a4' | string;
}) => JsPdfDocumentLike;

export type CirculationPresetKey =
  | 'executive-briefing'
  | 'board-circulation'
  | 'regulatory-due-diligence';

export interface CirculationPresetConfig {
  key: CirculationPresetKey;
  label: string;
  stampText: string;
  distributionNotice: string;
  accentHex: string;
  accentRgb: [number, number, number];
}

export const CIRCULATION_PRESETS: Record<CirculationPresetKey, CirculationPresetConfig> = {
  'executive-briefing': {
    key: 'executive-briefing',
    label: 'Executive Briefing',
    stampText: 'FOR PROFESSIONAL CIRCULATION · EXECUTIVE BRIEFING',
    distributionNotice:
      'Prepared for executive strategy, corporate development, and institutional counterparty review.',
    accentHex: '#4F46E5',
    accentRgb: [79, 70, 229],
  },
  'board-circulation': {
    key: 'board-circulation',
    label: 'Board & Audit Pack',
    stampText: 'BOARD & AUDIT COMMITTEE CIRCULATION',
    distributionNotice:
      'Structured governance, subsidiary ownership, and risk oversight pack for board committee distribution.',
    accentHex: '#0F766E',
    accentRgb: [15, 118, 110],
  },
  'regulatory-due-diligence': {
    key: 'regulatory-due-diligence',
    label: 'Regulatory Filing',
    stampText: 'REGULATORY & COMPLIANCE DUE DILIGENCE RECORD',
    distributionNotice:
      'Cross-border statutory domicile, ultimate parent chain, and jurisdictional risk assessment record.',
    accentHex: '#1D4ED8',
    accentRgb: [29, 78, 216],
  },
};

export function buildDossierReferenceCode(report: EntityReportData): string {
  const tickerClean = report.corporation.ticker.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'CORP';
  const entityToken = report.entity.id
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6);
  const year = report.generatedAtIso.slice(0, 4);
  return `CNS-${tickerClean}-${entityToken}-${year}`;
}

/**
 * Builds a complete, standalone HTML document containing `#printable-entity-report`
 * paired with the application's compiled stylesheets and `@media print` A4 rules
 * so an isolated same-origin iframe can render a clean, styled PDF document.
 */
export function buildPrintReadyReportHtmlDocument(options: {
  reportOuterHtml: string;
  documentTitle: string;
  headStyleMarkup: string;
}): string {
  const safeTitle = options.documentTitle
    .replace(/\.pdf$/i, '')
    .replace(/[<>&"]/g, '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  ${options.headStyleMarkup}
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #0f172a !important;
      height: auto !important;
      overflow: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    #printable-entity-report,
    #printable-entity-report * {
      visibility: visible !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    #printable-entity-report {
      position: static !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      box-shadow: none !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 6px !important;
      background: #ffffff !important;
    }
    .print-avoid-break,
    #printable-entity-report tr,
    #printable-entity-report li {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .print-keep-with-next,
    #printable-entity-report h2,
    #printable-entity-report h3 {
      break-after: avoid;
      page-break-after: avoid;
    }
  </style>
</head>
<body>
  ${options.reportOuterHtml}
</body>
</html>`;
}

/**
 * Collects active `<style>` and `<link rel="stylesheet" | "preconnect">` tags from `document.head`
 * so the isolated print iframe inherits exact typography, Tailwind classes, and `@media print` CSS.
 */
function collectHeadStylesMarkup(doc: Document): string {
  const nodes = Array.from(
    doc.head.querySelectorAll('style, link[rel="stylesheet"], link[rel="preconnect"]')
  );
  return nodes.map((node) => node.outerHTML).join('\n');
}

/**
 * Exports the rendered `#printable-entity-report` DOM node using the codebase's print-ready CSS styles
 * inside a hidden same-origin iframe (never calling `window.open`), triggering the browser's native
 * Save-as-PDF / Print engine with exact color preservation and pre-filled PDF filename.
 */
export async function exportEntityReportViaPrintCss(
  reportElement: HTMLElement,
  filename: string
): Promise<void> {
  const ownerDoc = reportElement.ownerDocument;
  const htmlMarkup = buildPrintReadyReportHtmlDocument({
    reportOuterHtml: reportElement.outerHTML,
    documentTitle: filename,
    headStyleMarkup: collectHeadStylesMarkup(ownerDoc),
  });

  const iframe = ownerDoc.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('title', 'Entity Dossier PDF Print Frame');
  iframe.className = 'fixed w-0 h-0 opacity-0 pointer-events-none border-0';
  ownerDoc.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 800);
  };

  try {
    const frameDoc = iframe.contentDocument;
    const frameWin = iframe.contentWindow;
    if (!frameDoc || !frameWin) {
      window.print();
      cleanup();
      return;
    }

    frameDoc.open();
    frameDoc.write(htmlMarkup);
    frameDoc.close();

    // Wait briefly for cloned stylesheet links & web fonts to settle before invoking print-to-PDF
    if (frameDoc.fonts && typeof frameDoc.fonts.ready?.then === 'function') {
      await Promise.race([
        frameDoc.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 350)),
      ]);
    } else {
      await new Promise((resolve) => window.setTimeout(resolve, 180));
    }

    frameWin.focus();
    frameWin.print();
  } finally {
    cleanup();
  }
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
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

/**
 * Generates a clean, styled multi-page A4 PDF dossier mirroring `#printable-entity-report`'s
 * visual hierarchy (dark architectural header, circulation classification, KPI cards,
 * tabular subsidiary/JV schedule, governance roster, and risk callouts) and triggers a direct download.
 */
export async function downloadEntityReportPdf(
  report: EntityReportData,
  filename: string,
  presetKey: CirculationPresetKey = 'executive-briefing',
  jsPdfCtor?: JsPdfConstructor
): Promise<void> {
  const preset = CIRCULATION_PRESETS[presetKey];
  const refCode = buildDossierReferenceCode(report);

  let PdfCtor = jsPdfCtor;
  if (!PdfCtor) {
    const jspdfModule = (await import('jspdf')) as unknown as {
      jsPDF: JsPdfConstructor;
    };
    PdfCtor = jspdfModule.jsPDF;
  }

  const doc = new PdfCtor({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2;
  let y = 0;

  const ensureSpace = (requiredMm: number) => {
    if (y + requiredMm > pageHeight - 19) {
      doc.addPage();
      // Subtle top continuation header on subsequent pages
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        sanitizePdfText(`${report.entity.name}  |  ${refCode}`),
        marginX,
        11
      );
      doc.text(sanitizePdfText(preset.label), pageWidth - marginX, 11, { align: 'right' });
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(marginX, 13.5, pageWidth - marginX, 13.5);
      y = 20;
    }
  };

  const drawSectionHeading = (title: string, rightMeta?: string) => {
    ensureSpace(14);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(title.toUpperCase()), marginX, y);
    if (rightMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(sanitizePdfText(rightMeta), pageWidth - marginX, y, { align: 'right' });
    }
    y += 2.2;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
  };

  // Architectural Dark Header Band + Circulation Accent Strip
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setFillColor(preset.accentRgb[0], preset.accentRgb[1], preset.accentRgb[2]);
  doc.rect(0, 38, pageWidth, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(165, 180, 252);
  doc.text(sanitizePdfText(preset.stampText), marginX, 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    sanitizePdfText(`Ref: ${refCode}  |  ${report.generatedDateLabel}`),
    pageWidth - marginX,
    9.5,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    sanitizePdfText(
      `CONSORTIA ENTITY DOSSIER  |  ${report.corporation.name} (${report.corporation.ticker})`
    ),
    marginX,
    15.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(255, 255, 255);
  doc.text(sanitizePdfText(report.entity.name), marginX, 24.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(203, 213, 225);
  doc.text(
    sanitizePdfText(
      `${report.entity.typeLabel}  |  ${report.entity.roleOrSector}  |  ${report.entity.jurisdiction}`
    ),
    marginX,
    31.5
  );

  if (report.riskProfile.isHighRisk) {
    doc.setFillColor(127, 29, 29);
    doc.roundedRect(pageWidth - marginX - 42, 20, 42, 7, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(254, 202, 202);
    doc.text('HIGH JURISDICTION RISK', pageWidth - marginX - 21, 24.6, { align: 'center' });
  }

  y = 46;

  // Executive Summary
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(sanitizePdfText(report.entity.summary), contentWidth);
  doc.text(summaryLines, marginX, y);
  y += summaryLines.length * 4.5 + 4;

  // 4-Column KPI Strip
  const effStakeText =
    report.hierarchy.ownershipPath.effectiveOwnershipPct !== null
      ? `${report.hierarchy.ownershipPath.effectiveOwnershipPct}%`
      : report.entity.ownershipPct !== undefined
        ? `${report.entity.ownershipPct}%`
        : 'Non-Equity';

  const metrics: Array<{ label: string; value: string; accent?: [number, number, number] }> = [
    {
      label: 'Effective Stake',
      value: effStakeText,
    },
    {
      label: 'Unit Risk Score',
      value: `${report.riskProfile.entityRiskScore} / 100 (${report.riskProfile.entityRiskLabel})`,
      accent: report.riskProfile.isHighRisk
        ? [185, 28, 28]
        : report.riskProfile.entityRiskTier === 'risk-moderate'
          ? [180, 83, 9]
          : [21, 128, 61],
    },
    {
      label: 'Corp. Agg. Risk',
      value: `${report.riskProfile.corporationAggregatedRisk.aggregatedScore.toFixed(1)} / 100`,
    },
    {
      label: report.entity.revenue ? 'Annual Revenue' : 'Mapped Links',
      value: report.entity.revenue
        ? report.entity.revenue
        : `${report.hierarchy.totalConnections} connections`,
    },
  ];

  const boxGap = 3;
  const boxWidth = (contentWidth - boxGap * 3) / 4;
  ensureSpace(20);
  metrics.forEach((metric, idx) => {
    const bx = marginX + idx * (boxWidth + boxGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(bx, y, boxWidth, 16, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(metric.label), bx + 2.8, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    const color = metric.accent ?? [15, 23, 42];
    doc.setTextColor(color[0], color[1], color[2]);
    const valLines = doc.splitTextToSize(sanitizePdfText(metric.value), boxWidth - 5.5);
    doc.text(valLines[0] ?? '', bx + 2.8, y + 11.8);
  });
  y += 21;

  // Section 1: Ownership Hierarchy & Structural Position
  const hopMeta = report.hierarchy.ownershipPath.isRoot
    ? 'Global Parent (0 hops)'
    : `${report.hierarchy.ownershipPath.hops} ${
        report.hierarchy.ownershipPath.hops === 1 ? 'hop' : 'hops'
      } from parent`;
  drawSectionHeading('1. Ownership Hierarchy & Structural Position', hopMeta);

  const path = report.hierarchy.ownershipPath;
  if (path.hasPath && path.steps.length > 0) {
    for (let i = 0; i < path.steps.length; i += 1) {
      ensureSpace(10);
      const step = path.steps[i];
      const isTarget = i === path.steps.length - 1;
      doc.setFillColor(isTarget ? 239 : 248, isTarget ? 246 : 250, isTarget ? 255 : 252);
      doc.setDrawColor(isTarget ? 37 : 226, isTarget ? 99 : 232, isTarget ? 235 : 240);
      doc.setLineWidth(isTarget ? 0.4 : 0.25);
      doc.roundedRect(marginX, y - 3.2, contentWidth, 7.6, 1.2, 1.2, 'FD');

      doc.setFont('helvetica', isTarget ? 'bold' : 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(isTarget ? 30 : 30, isTarget ? 58 : 41, isTarget ? 138 : 59);

      const leftText = `${String(i + 1).padStart(2, '0')}  ${step.entity.name}  (${step.entity.jurisdiction})`;
      doc.text(sanitizePdfText(leftText), marginX + 2.5, y + 1.8);

      const rightNotes: string[] = [];
      if (step.incomingEdge) rightNotes.push(step.incomingEdge.label);
      if (step.cumulativeOwnershipPct !== undefined) {
        rightNotes.push(`${step.cumulativeOwnershipPct}% eff.`);
      }
      if (rightNotes.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text(sanitizePdfText(rightNotes.join('  |  ')), pageWidth - marginX - 2.5, y + 1.8, {
          align: 'right',
        });
      }
      y += 9;
    }
    y += 1.5;
  }

  if (report.hierarchy.childUnits.length > 0) {
    ensureSpace(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(71, 85, 105);
    doc.text(
      sanitizePdfText(
        `Direct Subsidiaries & Downstream Joint Ventures (${report.hierarchy.childUnits.length})`
      ),
      marginX,
      y
    );
    y += 3;

    // Table Header
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y, contentWidth, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('OPERATING UNIT', marginX + 2.5, y + 4.4);
    doc.text('JURISDICTION', marginX + 86, y + 4.4);
    doc.text('RELATIONSHIP', pageWidth - marginX - 2.5, y + 4.4, { align: 'right' });
    y += 6.5;

    report.hierarchy.childUnits.forEach((child, idx) => {
      ensureSpace(7.5);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y, contentWidth, 6.8, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y + 6.8, pageWidth - marginX, y + 6.8);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(15, 23, 42);
      const unitTitle = sanitizePdfText(`${child.name} (${child.typeLabel})`);
      doc.text(doc.splitTextToSize(unitTitle, 80)[0] ?? '', marginX + 2.5, y + 4.6);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(
        doc.splitTextToSize(sanitizePdfText(child.jurisdiction), 56)[0] ?? '',
        marginX + 86,
        y + 4.6
      );

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text(sanitizePdfText(child.relationshipLabel), pageWidth - marginX - 2.5, y + 4.6, {
        align: 'right',
      });
      y += 6.8;
    });
    y += 3;
  }

  // Section 2: Key Executives & Board Governance
  drawSectionHeading('2. Key Executives & Board Governance');

  const renderLeaderGroup = (
    heading: string,
    leaders: EntityReportData['leadership']['directLeaders']
  ) => {
    if (leaders.length === 0) return;
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(71, 85, 105);
    doc.text(sanitizePdfText(heading), marginX, y);
    y += 4.5;

    for (const leader of leaders) {
      ensureSpace(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.6);
      doc.setTextColor(15, 23, 42);
      const leftPart = sanitizePdfText(`${leader.name}  |  ${leader.roleOrSector}`);
      doc.text(doc.splitTextToSize(leftPart, 112)[0] ?? '', marginX + 2, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      const rightPart = sanitizePdfText(
        `${leader.category}  |  ${leader.jurisdiction}${
          leader.sinceYear ? `  |  Since ${leader.sinceYear}` : ''
        }`
      );
      doc.text(rightPart, pageWidth - marginX - 2, y, { align: 'right' });
      doc.setDrawColor(241, 245, 249);
      doc.line(marginX, y + 1.8, pageWidth - marginX, y + 1.8);
      y += 5.6;
    }
    y += 2;
  };

  if (
    report.leadership.directLeaders.length === 0 &&
    report.leadership.parentLeaders.length === 0
  ) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text('No executives or board directors directly mapped.', marginX, y);
    y += 6;
  } else {
    renderLeaderGroup(
      `Direct Entity Leadership (${report.leadership.directLeaders.length})`,
      report.leadership.directLeaders
    );
    renderLeaderGroup(
      `Parent Holding Executive & Board Oversight (${report.leadership.parentLeaders.length})`,
      report.leadership.parentLeaders
    );
  }

  // Section 3: Jurisdiction & Concentration Risk Profile
  drawSectionHeading('3. Jurisdiction & Concentration Risk Profile');
  ensureSpace(28);

  const colGap = 4;
  const colW = (contentWidth - colGap) / 2;
  const leftRationale = doc.splitTextToSize(
    sanitizePdfText(report.riskProfile.entityRiskRationale),
    colW - 6
  );
  const rightRationale = doc.splitTextToSize(
    sanitizePdfText(report.riskProfile.concentrationRationale),
    colW - 6
  );
  const cardH = Math.max(leftRationale.length, rightRationale.length) * 4.1 + 17;
  ensureSpace(cardH + 4);

  // Left Risk Card
  if (report.riskProfile.isHighRisk) {
    doc.setFillColor(254, 242, 242);
    doc.setDrawColor(254, 202, 202);
  } else {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
  }
  doc.roundedRect(marginX, y, colW, cardH, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.3);
  doc.setTextColor(51, 65, 85);
  doc.text('Entity Jurisdiction Rating', marginX + 3, y + 5.5);
  doc.setTextColor(
    report.riskProfile.isHighRisk ? 185 : 15,
    report.riskProfile.isHighRisk ? 28 : 23,
    report.riskProfile.isHighRisk ? 28 : 42
  );
  doc.text(
    sanitizePdfText(`${report.riskProfile.entityRiskScore} / 100`),
    marginX + colW - 3,
    y + 5.5,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(leftRationale, marginX + 3, y + 11);
  if (report.riskProfile.unitContribution) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    doc.text(
      sanitizePdfText(
        `Corp. Impact: +${report.riskProfile.unitContribution.weightedContribution.toFixed(1)} pts (${report.riskProfile.unitContribution.weightPct.toFixed(1)}% weight)`
      ),
      marginX + 3,
      y + cardH - 3.2
    );
  }

  // Right Concentration Card
  const rx = marginX + colW + colGap;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(rx, y, colW, cardH, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.3);
  doc.setTextColor(51, 65, 85);
  doc.text('Ownership Concentration', rx + 3, y + 5.5);
  doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(report.riskProfile.concentrationDetail), rx + colW - 3, y + 5.5, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(rightRationale, rx + 3, y + 11);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    sanitizePdfText(
      `Group Agg. Risk: ${report.riskProfile.corporationAggregatedRisk.aggregatedScore.toFixed(1)} / 100 (${report.riskProfile.corporationAggregatedRisk.bandLabel})`
    ),
    rx + 3,
    y + cardH - 3.2
  );
  y += cardH + 4;

  // Section 4: Products & Operating Offerings (if present)
  if (report.productDivisions.length > 0) {
    drawSectionHeading('4. Products, Platforms & Offerings');
    for (const div of report.productDivisions) {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(15, 23, 42);
      const revTag = div.segmentRevenue ? ` (${div.segmentRevenue})` : '';
      doc.text(sanitizePdfText(`${div.divisionName}${revTag}`), marginX, y);
      y += 4.5;

      for (const offering of div.offerings) {
        ensureSpace(7);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.3);
        doc.setTextColor(51, 65, 85);
        const line = `- ${offering.name} [${offering.scaleMetric}]: ${offering.summary}`;
        const wrapped = doc.splitTextToSize(sanitizePdfText(line), contentWidth - 4);
        doc.text(wrapped, marginX + 2, y);
        y += wrapped.length * 4.0 + 0.8;
      }
      y += 2;
    }
  }

  // Running Footer with Circulation Notice & Page Numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14.5, pageWidth - marginX, pageHeight - 14.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(sanitizePdfText(preset.distributionNotice), marginX, pageHeight - 10.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      sanitizePdfText(
        `Consortia Corporate Intelligence  |  ${report.corporation.name}  |  ${refCode}`
      ),
      marginX,
      pageHeight - 6.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 6.5, {
      align: 'right',
    });
  }

  doc.save(filename);
}
