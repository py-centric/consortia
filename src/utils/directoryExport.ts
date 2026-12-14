import type { CorporateEntity, Corporation, EntityType } from '../types/corporate.ts';
import { ENTITY_VISUALS } from './entityStyles.ts';
import { computeJurisdictionHeatMap } from './graphColoring.ts';

const FORMULA_INJECTION_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

/**
 * RFC 4180 compliant CSV cell encoder with spreadsheet formula injection guard.
 * Preserves pure numeric literals (including negative numbers like -4.2) while
 * neutralizing potentially executable spreadsheet formulas.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);

  // Guard against CSV formula injection (skip valid pure numbers like -12.5)
  const isPureNumber = /^-?\d+(\.\d+)?$/.test(str.trim());
  if (
    !isPureNumber &&
    str.length > 0 &&
    FORMULA_INJECTION_PREFIXES.includes(str[0])
  ) {
    str = `'${str}`;
  }

  const needsQuoting =
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r') ||
    /^\s|\s$/.test(str);

  if (needsQuoting) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export const DIRECTORY_CSV_HEADERS = [
  'Corporation',
  'Ticker',
  'Entity ID',
  'Entity Name',
  'Category',
  'Role / Operating Sector',
  'Jurisdiction',
  'Jurisdiction Risk Score',
  'Risk Tier',
  'Ownership Stake (%)',
  'Since Year',
  'Annual Revenue',
  'Summary',
] as const;

/**
 * Generates a UTF-8 BOM-prefixed RFC 4180 CSV export for the currently visible
 * directory rows (preserving active filters and sort order) enriched with each
 * entity's live jurisdiction risk rating.
 */
export function buildDirectoryCsv(
  corporation: Corporation,
  visibleRows: CorporateEntity[]
): string {
  const heatSummary = computeJurisdictionHeatMap(corporation);
  const lines: string[] = [
    DIRECTORY_CSV_HEADERS.map((h) => escapeCsvCell(h)).join(','),
  ];

  for (const entity of visibleRows) {
    const visual = ENTITY_VISUALS[entity.type];
    const heat = heatSummary.byEntityId.get(entity.id);
    const riskScore = heat ? heat.riskScore : '';
    const riskTier = heat ? heat.heatLabel : '';

    const cells = [
      corporation.name,
      corporation.ticker,
      entity.id,
      entity.name,
      visual.label,
      entity.roleOrSector,
      entity.jurisdiction,
      riskScore,
      riskTier,
      entity.ownershipPct !== undefined ? entity.ownershipPct : '',
      entity.sinceYear !== undefined ? entity.sinceYear : '',
      entity.revenue ?? '',
      entity.summary,
    ];

    lines.push(cells.map((c) => escapeCsvCell(c)).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

const FILTER_SLUG: Record<'all' | EntityType, string> = {
  all: 'all-entities',
  parent: 'parent',
  subsidiary: 'subsidiaries',
  executive: 'executives',
  board: 'board',
  partner: 'partners',
};

export function buildDirectoryCsvFilename(
  corporation: Corporation,
  typeFilter: 'all' | EntityType,
  searchQuery: string
): string {
  const corpSlug = corporation.shortName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filterSlug = FILTER_SLUG[typeFilter] ?? 'entities';
  const filteredSuffix = searchQuery.trim().length > 0 ? '-filtered' : '';
  return `${corpSlug || 'corporation'}-${filterSlug}${filteredSuffix}-directory.csv`;
}

/**
 * Triggers a browser file download for a generated CSV string without using
 * popups or window.open (safe inside sandboxed iframes).
 */
export function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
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
  }, 1000);
}
