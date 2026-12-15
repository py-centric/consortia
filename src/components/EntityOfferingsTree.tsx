import { ArrowUpRight, ChevronDown, ChevronRight, Cpu, Layers, Server, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  EntityOfferingsTreeResult,
  ProductMacroCategory,
} from '../utils/productPortfolioMetrics';

interface EntityOfferingsTreeProps {
  tree: EntityOfferingsTreeResult;
  compact?: boolean;
  onInspectEntityOnMap?: (entityId: string) => void;
  testIdPrefix?: string;
}

function CategoryGlyph({ category }: { category: ProductMacroCategory }) {
  switch (category) {
    case 'Software':
      return <Server className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />;
    case 'Hardware':
      return <Cpu className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />;
    case 'Services':
      return <Wrench className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />;
  }
}

export function EntityOfferingsTree({
  tree,
  compact = false,
  onInspectEntityOnMap,
  testIdPrefix = 'entity-tree',
}: EntityOfferingsTreeProps) {
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [expandedDivisions, setExpandedDivisions] = useState<Record<string, boolean>>({});

  // Default: expand all top-level macro categories & the first division in each for immediate scannability
  useEffect(() => {
    const nextCats: Record<string, boolean> = {};
    const nextDivs: Record<string, boolean> = {};
    tree.categories.forEach((cat) => {
      nextCats[cat.category] = true;
      cat.divisions.forEach((div, divIdx) => {
        nextDivs[`${cat.category}:${div.divisionId}`] = divIdx === 0;
      });
    });
    setExpandedCategories(nextCats);
    setExpandedDivisions(nextDivs);
  }, [tree]);

  const toggleCategory = (category: ProductMacroCategory) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const toggleDivision = (key: string) => {
    setExpandedDivisions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const expandAll = () => {
    const nextCats: Record<string, boolean> = {};
    const nextDivs: Record<string, boolean> = {};
    tree.categories.forEach((cat) => {
      nextCats[cat.category] = true;
      cat.divisions.forEach((div) => {
        nextDivs[`${cat.category}:${div.divisionId}`] = true;
      });
    });
    setExpandedCategories(nextCats);
    setExpandedDivisions(nextDivs);
  };

  const collapseAll = () => {
    const nextCats: Record<string, boolean> = {};
    const nextDivs: Record<string, boolean> = {};
    tree.categories.forEach((cat) => {
      nextCats[cat.category] = false;
      cat.divisions.forEach((div) => {
        nextDivs[`${cat.category}:${div.divisionId}`] = false;
      });
    });
    setExpandedCategories(nextCats);
    setExpandedDivisions(nextDivs);
  };

  if (tree.categories.length === 0) {
    return (
      <div className="py-6 text-xs text-slate-500 text-center">
        No product or service offerings categorized for this entity.
      </div>
    );
  }

  return (
    <div data-testid={`${testIdPrefix}-container`} className="space-y-2.5">
      {/* Scope & Expand/Collapse Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          <Layers className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{tree.scopeLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums shrink-0">{tree.totalOfferings} lines</span>
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid={`${testIdPrefix}-expand-all`}
            onClick={expandAll}
            className="text-indigo-700 hover:text-indigo-900 font-medium hover:underline whitespace-nowrap"
          >
            Expand all
          </button>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <button
            type="button"
            data-testid={`${testIdPrefix}-collapse-all`}
            onClick={collapseAll}
            className="text-slate-600 hover:text-slate-900 font-medium hover:underline whitespace-nowrap"
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* Level 1: Macro Categories (Software, Hardware, Services) */}
      <ul
        data-testid={`${testIdPrefix}-list`}
        className="divide-y divide-slate-200/80 border border-slate-200/85 rounded-lg bg-white/75"
      >
        {tree.categories.map((catGroup) => {
          const isCatOpen = Boolean(expandedCategories[catGroup.category]);
          return (
            <li key={catGroup.category} className="overflow-hidden">
              <button
                type="button"
                data-testid={`${testIdPrefix}-cat-${catGroup.category.toLowerCase()}`}
                aria-expanded={isCatOpen}
                onClick={() => toggleCategory(catGroup.category)}
                className={`w-full text-left flex items-center justify-between gap-2 hover:bg-slate-50/90 transition-colors ${
                  compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {isCatOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <CategoryGlyph category={catGroup.category} />
                  <span className="text-xs font-semibold text-slate-950 truncate">
                    {catGroup.category}
                  </span>
                </div>

                <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  <span>{catGroup.offeringCount}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="text-slate-700 font-medium">
                    {catGroup.totalRevenueSharePct.toFixed(1)}%
                  </span>
                </div>
              </button>

              {/* Level 2: Operating Divisions / Sub-categories */}
              {isCatOpen && (
                <ul className="border-t border-slate-100 bg-slate-50/45 divide-y divide-slate-100">
                  {catGroup.divisions.map((divGroup) => {
                    const divKey = `${catGroup.category}:${divGroup.divisionId}`;
                    const isDivOpen = Boolean(expandedDivisions[divKey]);

                    return (
                      <li key={divKey}>
                        <button
                          type="button"
                          data-testid={`${testIdPrefix}-div-${catGroup.category.toLowerCase()}-${divGroup.divisionId}`}
                          aria-expanded={isDivOpen}
                          onClick={() => toggleDivision(divKey)}
                          className={`w-full text-left flex items-center justify-between gap-2 hover:bg-white/80 transition-colors ${
                            compact ? 'pl-6 pr-3 py-2' : 'pl-8 pr-3.5 py-2.5'
                          }`}
                        >
                          <div className="min-w-0 flex items-start gap-1.5">
                            {isDivOpen ? (
                              <ChevronDown
                                className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-slate-900 truncate">
                                {divGroup.divisionName}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {divGroup.subsidiaryName}
                                <span className="mx-1 text-slate-300" aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {divGroup.offerings.length}{' '}
                                  {divGroup.offerings.length === 1 ? 'line' : 'lines'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {divGroup.segmentRevenue && (
                            <span className="font-mono text-[11px] font-medium text-slate-700 tabular-nums shrink-0">
                              {divGroup.segmentRevenue}
                            </span>
                          )}
                        </button>

                        {/* Level 3: Product & Service Line Items */}
                        {isDivOpen && (
                          <ul
                            className={`border-t border-slate-100 bg-white divide-y divide-slate-100 ${
                              compact ? 'pl-9 pr-3' : 'pl-12 pr-3.5'
                            }`}
                          >
                            {divGroup.offerings.map((item) => (
                              <li key={item.offering.id} className="py-2.5">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                                  <span className="text-xs font-semibold text-slate-950">
                                    {item.offering.name}
                                  </span>
                                  <span className="font-mono text-[11px] font-medium text-indigo-700 tabular-nums shrink-0">
                                    {item.offering.scaleMetric}
                                  </span>
                                </div>

                                <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                                  <span>{item.offering.category}</span>
                                  <span className="text-slate-300" aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {item.revenueSharePct.toFixed(1)}% rev share
                                  </span>
                                  {item.offering.launched && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <span className="font-mono tabular-nums">
                                        Est. {item.offering.launched}
                                      </span>
                                    </>
                                  )}
                                  {onInspectEntityOnMap && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">·</span>
                                      <button
                                        type="button"
                                        onClick={() => onInspectEntityOnMap(divGroup.subsidiaryEntityId)}
                                        className="text-indigo-700 hover:text-indigo-900 font-medium hover:underline inline-flex items-center gap-0.5"
                                      >
                                        <span>Inspect unit</span>
                                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                      </button>
                                    </>
                                  )}
                                </div>

                                <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">
                                  {item.offering.summary}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
