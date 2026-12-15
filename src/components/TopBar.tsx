import { Menu, Plus } from 'lucide-react';
import type { Corporation, WorkspaceView } from '../types/corporate';
import type { VoiceImpactSimulationAction } from '../utils/voiceCommandMatcher';
import { Tooltip } from './Tooltip';
import { VoiceSearchControl } from './VoiceSearchControl';

interface TopBarProps {
  corporations: Corporation[];
  activeCorporation: Corporation;
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  onSelectCorporation: (corporationId: string) => void;
  onJumpToEntity: (corporationId: string, entityId: string) => void;
  onTriggerImpactSimulation?: (action: VoiceImpactSimulationAction) => void;
  onOpenAddModal: () => void;
  onOpenMobileSidebar: () => void;
  calmMode?: boolean;
  onToggleCalmMode?: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceView; label: string; mobileLabel: string }> = [
  { id: 'map', label: 'Map', mobileLabel: 'Map' },
  { id: 'summary', label: 'Summary', mobileLabel: 'Summary' },
  { id: 'timeline', label: 'Timeline', mobileLabel: 'Timeline' },
  { id: 'investors', label: 'Investors', mobileLabel: 'Investors' },
  { id: 'ipo-calendar', label: 'IPO Calendar', mobileLabel: 'IPOs' },
  { id: 'offices', label: 'Offices', mobileLabel: 'Offices' },
  { id: 'directory', label: 'Directory', mobileLabel: 'Directory' },
  { id: 'interlocks', label: 'Interlocks', mobileLabel: 'Interlocks' },
  { id: 'conflict-watch', label: 'Conflict Watch', mobileLabel: 'Conflict' },
];

export function TopBar({
  corporations,
  activeCorporation,
  activeView,
  onSelectView,
  onSelectCorporation,
  onJumpToEntity,
  onTriggerImpactSimulation,
  onOpenAddModal,
  onOpenMobileSidebar,
  calmMode = false,
  onToggleCalmMode,
}: TopBarProps) {
  return (
    <div
      data-testid="workspace-top-bar"
      className="m3-glass-chrome lg:rounded-[22px] border-b lg:border shrink-0 z-20"
    >
      <header className="h-12 sm:h-11 md:h-14 px-3 sm:px-4 lg:px-5 flex items-center justify-between gap-2 sm:gap-3 lg:gap-4">
        {/* Zone 1: Brand wordmark + contextual breadcrumb */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          {activeView !== 'investors' &&
            activeView !== 'ipo-calendar' &&
            activeView !== 'offices' &&
            activeView !== 'conflict-watch' && (
            <button
              type="button"
              data-testid="mobile-open-corporations-btn"
              onClick={onOpenMobileSidebar}
              aria-label="Open corporations menu"
              className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] -ml-1.5 rounded-full text-slate-700 hover:text-purple-950 hover:bg-white/60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600 shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectView('map')}
            className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600 rounded-full px-1 transition-colors hover:text-purple-700"
          >
            Consortia
          </button>

          <span className="hidden md:inline text-slate-400/70 select-none" aria-hidden="true">
            /
          </span>

          <span className="hidden md:inline text-sm font-medium text-slate-600 truncate max-w-[120px] xl:max-w-[155px]">
            {activeView === 'investors'
              ? 'Institutional Firms'
              : activeView === 'ipo-calendar'
                ? 'IPO Calendar'
                : activeView === 'offices'
                  ? 'Offices & Hubs'
                  : activeView === 'conflict-watch'
                    ? 'Conflict Watch'
                    : activeCorporation.shortName}
          </span>
        </div>

        {/* Zone 2: Clean single-line navigation links (visible on sm+ including mobile landscape 844×390 so landscape uses 1 compact row) */}
        <nav
          aria-label="Workspace views"
          className="hidden sm:flex items-center gap-0.5 xl:gap-1 overflow-x-auto max-w-full min-w-0 py-0.5"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`top-nav-${item.id}`}
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative px-2 xl:px-2.5 py-1.5 rounded-full text-xs xl:text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600 active:scale-[0.97] cursor-pointer ${
                  isActive
                    ? 'bg-purple-600/12 text-purple-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_4px_rgba(124,58,237,0.14)] ring-1 ring-purple-500/22'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white/55'
                }`}
              >
                <span className="xl:hidden">{item.mobileLabel}</span>
                <span className="hidden xl:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Voice Search utility + Primary Add Entity CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <VoiceSearchControl
            corporations={corporations}
            activeCorporation={activeCorporation}
            onSelectCorporation={onSelectCorporation}
            onJumpToEntity={onJumpToEntity}
            onTriggerImpactSimulation={onTriggerImpactSimulation}
          />
          {onToggleCalmMode && (
            <button
              type="button"
              data-testid="topbar-calm-toggle"
              aria-pressed={calmMode}
              onClick={onToggleCalmMode}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                calmMode
                  ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-800'
                  : 'bg-white/75 border-slate-200/80 text-slate-700 hover:bg-white'
              }`}
            >
              {calmMode ? 'Calm: On' : 'Calm'}
            </button>
          )}
          <Tooltip
            content="Add entity to structure"
            detail={`Create a new subsidiary, executive, board member, or JV under ${activeCorporation.shortName}`}
            placement="bottom"
          >
            <button
              type="button"
              onClick={onOpenAddModal}
              className="m3-expressive-btn-primary inline-flex items-center gap-1.5 px-3 sm:px-3.5 md:px-4 py-1.5 sm:py-1.5 md:py-2 text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span className="md:hidden">Add</span>
              <span className="hidden md:inline">Add Entity</span>
            </button>
          </Tooltip>
        </div>
      </header>

      {/* Mobile portrait-only compact view tabs (hidden on sm+ landscape so landscape height stays 44px <= 15% of 390px) */}
      <nav
        aria-label="Mobile workspace views"
        className="sm:hidden flex items-center justify-start h-10 border-t border-white/60 px-2 overflow-x-auto gap-0.5"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`mobile-nav-${item.id}`}
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`px-2 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all ${
                isActive
                  ? 'bg-purple-600/14 text-purple-950 ring-1 ring-purple-500/25 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {item.mobileLabel}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
