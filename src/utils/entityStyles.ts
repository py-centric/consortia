import type { EntityType, RelationshipKind } from '../types/corporate.ts';

export interface EntityVisualSpec {
  label: string;
  pluralLabel: string;
  shortLabel: string;
  accentHex: string;
  accentBgClass: string;
  accentTextClass: string;
  borderHex: string;
}

export const ENTITY_VISUALS: Record<EntityType, EntityVisualSpec> = {
  parent: {
    label: 'Parent Holding',
    pluralLabel: 'Parent',
    shortLabel: 'Holding',
    accentHex: '#0F172A',
    accentBgClass: 'bg-slate-900',
    accentTextClass: 'text-slate-900',
    borderHex: '#0F172A',
  },
  subsidiary: {
    label: 'Subsidiary',
    pluralLabel: 'Subsidiaries',
    shortLabel: 'Subsidiary',
    accentHex: '#0369A1',
    accentBgClass: 'bg-sky-700',
    accentTextClass: 'text-sky-800',
    borderHex: '#CBD5E1',
  },
  executive: {
    label: 'Executive',
    pluralLabel: 'Executives',
    shortLabel: 'Executive',
    accentHex: '#1D4ED8',
    accentBgClass: 'bg-blue-700',
    accentTextClass: 'text-blue-800',
    borderHex: '#CBD5E1',
  },
  board: {
    label: 'Board Director',
    pluralLabel: 'Board',
    shortLabel: 'Board',
    accentHex: '#B45309',
    accentBgClass: 'bg-amber-700',
    accentTextClass: 'text-amber-800',
    borderHex: '#CBD5E1',
  },
  partner: {
    label: 'Consortium & Stakeholder',
    pluralLabel: 'Partners & JVs',
    shortLabel: 'Partner',
    accentHex: '#0F766E',
    accentBgClass: 'bg-teal-700',
    accentTextClass: 'text-teal-800',
    borderHex: '#94A3B8',
  },
};

export const EDGE_VISUALS: Record<
  RelationshipKind,
  { stroke: string; activeStroke: string; dashed: boolean; label: string }
> = {
  owns: {
    stroke: '#94A3B8',
    activeStroke: '#0369A1',
    dashed: false,
    label: 'Ownership',
  },
  leads: {
    stroke: '#94A3B8',
    activeStroke: '#1D4ED8',
    dashed: false,
    label: 'Executive Leadership',
  },
  governs: {
    stroke: '#CBD5E1',
    activeStroke: '#B45309',
    dashed: true,
    label: 'Board Governance',
  },
  'joint-venture': {
    stroke: '#94A3B8',
    activeStroke: '#0F766E',
    dashed: true,
    label: 'Consortium / Joint Venture',
  },
  stakeholder: {
    stroke: '#94A3B8',
    activeStroke: '#0F766E',
    dashed: true,
    label: 'Major Shareholder',
  },
};

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/,.*$/, '')
    .replace(/\b(Inc|LLC|SE|AG|Co|Ltd|Corp|SAS|GmbH)\b\.?/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
