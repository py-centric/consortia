import { ArrowUpRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, SunburstChart, Tooltip } from 'recharts';
import type { CorporationProducts } from '../data/products';
import type { Corporation } from '../types/corporate';
import {
  buildOwnershipSunburstTree,
  type OwnershipSunburstNode,
} from '../utils/corporationStats';

interface OwnershipSunburstProps {
  corporation: Corporation;
  productCatalog?: CorporationProducts;
  focusedSubsidiaryId: string | null;
  onSelectSubsidiary: (entityId: string | null) => void;
  onInspectEntityOnMap: (entityId: string) => void;
}

interface SunburstTooltipPayload {
  payload?: OwnershipSunburstNode;
}

function CustomSunburstTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: SunburstTooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const node = payload[0]?.payload;
  if (!node) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-md px-3 py-2 shadow-sm text-xs max-w-[240px]">
      <div className="font-semibold text-slate-950 leading-snug">{node.name}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{node.categoryLabel}</div>
      <div className="mt-1.5 flex items-center justify-between gap-3 pt-1.5 border-t border-slate-100">
        <span className="text-slate-500">Ownership</span>
        <span className="font-mono font-semibold text-slate-900 tabular-nums">
          {typeof node.ownershipPct === 'number' ? `${node.ownershipPct}%` : 'Consolidated'}
        </span>
      </div>
    </div>
  );
}

export function OwnershipSunburst({
  corporation,
  productCatalog,
  focusedSubsidiaryId,
  onSelectSubsidiary,
  onInspectEntityOnMap,
}: OwnershipSunburstProps) {
  const tree = useMemo(
    () => buildOwnershipSunburstTree(corporation, productCatalog),
    [corporation, productCatalog]
  );

  const [hoveredNode, setHoveredNode] = useState<OwnershipSunburstNode | null>(null);

  useEffect(() => {
    setHoveredNode(null);
  }, [corporation.id]);

  const directBranches = tree.children ?? [];

  const activeSummaryNode = useMemo(() => {
    if (hoveredNode) return hoveredNode;
    if (focusedSubsidiaryId) {
      const direct = directBranches.find((b) => b.entityId === focusedSubsidiaryId);
      if (direct) return direct;
      for (const branch of directBranches) {
        const nested = branch.children?.find((c) => c.entityId === focusedSubsidiaryId);
        if (nested) return nested;
      }
    }
    return null;
  }, [hoveredNode, focusedSubsidiaryId, directBranches]);

  const handleSliceClick = (node: unknown) => {
    const typed = node as OwnershipSunburstNode | undefined;
    if (!typed?.entityId) return;
    if (focusedSubsidiaryId === typed.entityId) {
      onSelectSubsidiary(null);
    } else {
      onSelectSubsidiary(typed.entityId);
    }
  };

  return (
    <section
      data-testid="ownership-sunburst"
      className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-950">
            Hierarchical Ownership Sunburst
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Inner ring: direct subsidiaries &amp; JVs · Outer ring: sub-units &amp; product divisions
          </p>
        </div>

        {focusedSubsidiaryId && (
          <button
            type="button"
            onClick={() => onSelectSubsidiary(null)}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 underline underline-offset-2 whitespace-nowrap"
          >
            Reset slice
          </button>
        )}
      </div>

      {directBranches.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-500">
          No subsidiary ownership hierarchy available for this corporation.
        </div>
      ) : (
        <div className="mt-3 flex-1 flex flex-col justify-between gap-4">
          {/* Interactive Recharts SunburstChart */}
          <div className="relative w-full h-[270px]" data-testid="chart-ownership-sunburst">
            <ResponsiveContainer width="100%" height="100%">
              <SunburstChart
                data={tree}
                dataKey="value"
                nameKey="name"
                innerRadius={38}
                outerRadius={122}
                padding={2}
                ringPadding={3}
                stroke="#FFFFFF"
                fill="#0369A1"
                label={false}
                onClick={handleSliceClick}
                onMouseEnter={(node) => setHoveredNode(node as OwnershipSunburstNode)}
                onMouseLeave={() => setHoveredNode(null)}
                className="cursor-pointer"
              >
                <Tooltip content={<CustomSunburstTooltip />} />
              </SunburstChart>
            </ResponsiveContainer>

            {/* Center Root Label */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="text-center max-w-[68px] px-1">
                <div className="font-mono text-[10px] font-semibold text-slate-900 leading-tight truncate">
                  {corporation.ticker.split('.')[0]}
                </div>
                <div className="font-mono text-[9px] text-slate-500 tabular-nums mt-0.5">
                  {directBranches.length} units
                </div>
              </div>
            </div>
          </div>

          {/* Contextual Hover / Selection Readout */}
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs min-h-[42px]">
            {activeSummaryNode ? (
              <>
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 truncate">
                    {activeSummaryNode.pathLabel}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    <span>{activeSummaryNode.categoryLabel}</span>
                    {typeof activeSummaryNode.ownershipPct === 'number' && (
                      <>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-sky-800 tabular-nums">
                          {activeSummaryNode.ownershipPct}% ownership
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {activeSummaryNode.entityId && (
                  <button
                    type="button"
                    onClick={() => onInspectEntityOnMap(activeSummaryNode.entityId!)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                  >
                    <span>Map</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            ) : (
              <p className="text-slate-500">
                Click any sunburst arc to filter its operating divisions and offerings.
              </p>
            )}
          </div>

          {/* Compact Branch Legend */}
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
            {directBranches.map((branch) => {
              const isSelected = focusedSubsidiaryId === branch.entityId;
              return (
                <button
                  key={branch.entityId ?? branch.name}
                  type="button"
                  onClick={() =>
                    branch.entityId
                      ? onSelectSubsidiary(isSelected ? null : branch.entityId)
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 text-left transition-colors ${
                    isSelected ? 'text-blue-700 font-semibold' : 'hover:text-slate-950'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: branch.fill }}
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[140px]">{branch.name}</span>
                  {typeof branch.ownershipPct === 'number' && (
                    <span className="font-mono text-slate-400 tabular-nums">
                      {branch.ownershipPct}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
