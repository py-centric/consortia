import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { Corporation, EntityType, NewEntityInput } from '../types/corporate';
import { ENTITY_VISUALS } from '../utils/entityStyles';
import { validateNewEntity } from '../utils/graphQueries';

interface AddEntityModalProps {
  isOpen: boolean;
  corporation: Corporation;
  onClose: () => void;
  onAddEntity: (input: NewEntityInput) => void;
}

const DEFAULT_RELATIONSHIP_LABEL: Record<Exclude<EntityType, 'parent'>, string> = {
  subsidiary: '100% Owned',
  executive: 'Executive Officer',
  board: 'Independent Director',
  partner: 'Strategic Partner',
};

export function AddEntityModal({
  isOpen,
  corporation,
  onClose,
  onAddEntity,
}: AddEntityModalProps) {
  const [form, setForm] = useState<NewEntityInput>({
    name: '',
    type: 'subsidiary',
    roleOrSector: '',
    jurisdiction: corporation.country,
    summary: '',
    parentNodeId: corporation.rootEntityId,
    relationshipLabel: '100% Owned',
    ownershipPct: '100',
    sinceYear: '2026',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof NewEntityInput, string>>>({});

  useEffect(() => {
    if (isOpen) {
      setForm({
        name: '',
        type: 'subsidiary',
        roleOrSector: '',
        jurisdiction: corporation.country,
        summary: '',
        parentNodeId: corporation.rootEntityId,
        relationshipLabel: '100% Owned',
        ownershipPct: '100',
        sinceYear: '2026',
      });
      setErrors({});
    }
  }, [isOpen, corporation.id, corporation.country, corporation.rootEntityId]);

  if (!isOpen) return null;

  const handleTypeChange = (nextType: Exclude<EntityType, 'parent'>) => {
    setForm((prev) => ({
      ...prev,
      type: nextType,
      relationshipLabel: DEFAULT_RELATIONSHIP_LABEL[nextType],
      ownershipPct: nextType === 'subsidiary' ? '100' : nextType === 'partner' ? '25' : '',
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateNewEntity(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    onAddEntity(form);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/30 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-entity-modal-title"
    >
      <div className="m3-glass-modal w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/75 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="add-entity-modal-title"
              className="font-display text-lg font-bold text-slate-950"
            >
              Add Entity to {corporation.shortName}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Map a new subsidiary, executive, board member, or consortium partner into the graph.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-9 h-9 -mr-2 rounded-full text-slate-500 hover:text-slate-950 hover:bg-white/75 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Entity Type Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">Entity Type</span>
            <div className="m3-glass-pill-group grid grid-cols-2 sm:grid-cols-4 gap-1 p-1">
              {(['subsidiary', 'executive', 'board', 'partner'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`py-1.5 px-2.5 text-xs font-semibold rounded-full transition-all duration-150 whitespace-nowrap ${
                    form.type === t
                      ? 'm3-glass-pill-active'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-white/45'
                  }`}
                >
                  {ENTITY_VISUALS[t].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-entity-name" className="block text-xs font-medium text-slate-700 mb-1">
                Name *
              </label>
              <input
                id="new-entity-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={form.type === 'subsidiary' ? 'e.g. Isomorphic Labs' : 'e.g. Claire Dupont'}
                aria-invalid={Boolean(errors.name)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="new-entity-role" className="block text-xs font-medium text-slate-700 mb-1">
                Role or Operating Sector *
              </label>
              <input
                id="new-entity-role"
                type="text"
                value={form.roleOrSector}
                onChange={(e) => setForm((prev) => ({ ...prev, roleOrSector: e.target.value }))}
                placeholder={form.type === 'subsidiary' ? 'e.g. AI Drug Discovery' : 'e.g. Chief Operating Officer'}
                aria-invalid={Boolean(errors.roleOrSector)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              {errors.roleOrSector && (
                <p className="mt-1 text-xs text-red-600">{errors.roleOrSector}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="new-entity-parent" className="block text-xs font-medium text-slate-700 mb-1">
                Connected To *
              </label>
              <select
                id="new-entity-parent"
                value={form.parentNodeId}
                onChange={(e) => setForm((prev) => ({ ...prev, parentNodeId: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              >
                {corporation.entities.map((entity) => (
                  <option key={entity.id} value={entity.id}>
                    {entity.name} ({ENTITY_VISUALS[entity.type].shortLabel})
                  </option>
                ))}
              </select>
              {errors.parentNodeId && (
                <p className="mt-1 text-xs text-red-600">{errors.parentNodeId}</p>
              )}
            </div>

            <div>
              <label htmlFor="new-entity-jurisdiction" className="block text-xs font-medium text-slate-700 mb-1">
                Jurisdiction *
              </label>
              <input
                id="new-entity-jurisdiction"
                type="text"
                value={form.jurisdiction}
                onChange={(e) => setForm((prev) => ({ ...prev, jurisdiction: e.target.value }))}
                placeholder="e.g. London, United Kingdom"
                aria-invalid={Boolean(errors.jurisdiction)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              {errors.jurisdiction && (
                <p className="mt-1 text-xs text-red-600">{errors.jurisdiction}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="new-entity-rel-label" className="block text-xs font-medium text-slate-700 mb-1">
                Edge Label
              </label>
              <input
                id="new-entity-rel-label"
                type="text"
                value={form.relationshipLabel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, relationshipLabel: e.target.value }))
                }
                placeholder="100% Owned"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-entity-stake" className="block text-xs font-medium text-slate-700 mb-1">
                Stake % (Optional)
              </label>
              <input
                id="new-entity-stake"
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={form.ownershipPct ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, ownershipPct: e.target.value }))}
                placeholder="0 - 100"
                aria-invalid={Boolean(errors.ownershipPct)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              {errors.ownershipPct && (
                <p className="mt-1 text-xs text-red-600">{errors.ownershipPct}</p>
              )}
            </div>

            <div>
              <label htmlFor="new-entity-year" className="block text-xs font-medium text-slate-700 mb-1">
                Since Year
              </label>
              <input
                id="new-entity-year"
                type="number"
                min={1800}
                max={2030}
                value={form.sinceYear ?? ''}
                onChange={(e) => setForm((prev) => ({ ...prev, sinceYear: e.target.value }))}
                aria-invalid={Boolean(errors.sinceYear)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none"
              />
              {errors.sinceYear && (
                <p className="mt-1 text-xs text-red-600">{errors.sinceYear}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="new-entity-summary" className="block text-xs font-medium text-slate-700 mb-1">
              Mandate / Overview
            </label>
            <textarea
              id="new-entity-summary"
              rows={2}
              value={form.summary}
              onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
              placeholder="Concise description of operating focus or governance mandate..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:border-blue-700 focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-white/75 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-950 hover:bg-white/70 rounded-full transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="m3-expressive-btn-primary px-5 py-2 text-sm font-semibold"
            >
              Add to Map
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
