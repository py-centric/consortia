import type { CorporateEntity, EntityType } from '../types/corporate.ts';

export interface EntityLogoPromptInput {
  entityName: string;
  roleOrSector: string;
  corporationSector?: string;
  entityType?: EntityType;
  jurisdiction?: string;
}

const ENTITY_TYPE_STYLE_HINT: Record<EntityType, string> = {
  parent: 'global holding corporation emblem',
  subsidiary: 'operating division and subsidiary corporate mark',
  executive: 'executive leadership monogram crest',
  board: 'corporate governance and board seal emblem',
  partner: 'institutional consortium partner brand mark',
};

/**
 * Builds a concise, brand-safe prompt for generating a professional
 * placeholder corporate logo from an entity's name and sector.
 */
export function buildEntityLogoPrompt(input: EntityLogoPromptInput): string {
  const cleanName = input.entityName.replace(/[\r\n]+/g, ' ').trim() || 'Corporate Entity';
  const rawRoleSector = input.roleOrSector.replace(/[\r\n]+/g, ' ').trim();
  const rawCorpSector = (input.corporationSector ?? '').replace(/[\r\n]+/g, ' ').trim();

  const sectorDescriptor =
    rawRoleSector && rawCorpSector && rawRoleSector.toLowerCase() !== rawCorpSector.toLowerCase()
      ? `${rawRoleSector} (${rawCorpSector})`
      : rawRoleSector || rawCorpSector || 'Global Enterprise';

  const typeHint = input.entityType
    ? ENTITY_TYPE_STYLE_HINT[input.entityType]
    : 'corporate institutional mark';

  return [
    `Minimalist, high-contrast vector-style ${typeHint} and placeholder logo for "${cleanName}" in the ${sectorDescriptor} sector.`,
    'Centered geometric monogram or architectural symbol, crisp Swiss corporate identity typography-inspired geometry, balanced slate-indigo and metallic silver palette on a clean solid off-white background.',
    'Flat modern institutional design, sharp edges, no photorealistic scenes, no lens flares, no clutter.',
  ].join(' ');
}

/**
 * Extracts a 1-2 character monogram from an entity name for the unbranded
 * fallback emblem slot before a logo is generated.
 */
export function extractEntityMonogram(entityName: string): string {
  const words = entityName
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 0 &&
        !new Set(['inc', 'llc', 'ltd', 'plc', 'corp', 'co', 'sa', 'nv', 'ag', 'gmbh', 'the', 'of', 'and']).has(
          w.toLowerCase()
        )
    );

  if (words.length === 0) {
    const fallback = entityName.trim().slice(0, 2).toUpperCase();
    return fallback || 'CO';
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

/**
 * Returns true when an entity lacks both an embedded brand image and a generated session logo.
 */
export function shouldGeneratePlaceholderLogo(
  entity: Pick<CorporateEntity, 'brandImageUrl'>,
  generatedLogoUrl?: string
): boolean {
  const hasEntityBrand =
    typeof entity.brandImageUrl === 'string' && entity.brandImageUrl.trim().length > 0;
  const hasGenerated =
    typeof generatedLogoUrl === 'string' && generatedLogoUrl.trim().length > 0;
  return !hasEntityBrand && !hasGenerated;
}

const sessionEntityLogoCache = new Map<string, string>();

export function getSessionEntityLogo(entityId: string): string | undefined {
  return sessionEntityLogoCache.get(entityId);
}

export function setSessionEntityLogo(entityId: string, imageUrl: string): void {
  sessionEntityLogoCache.set(entityId, imageUrl);
}

export function getAllSessionEntityLogos(): Record<string, string> {
  return Object.fromEntries(sessionEntityLogoCache.entries());
}

