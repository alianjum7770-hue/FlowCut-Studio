import type { CopyBundle } from '../lib/i18n';
import type { WorkspaceTab } from '../types';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onExportClick: () => void;
  hasProject: boolean;
  copy: CopyBundle;
}

export function TopBar({
  activeTab,
  onSelectTab,
  onExportClick,
  hasProject,
  copy,
}: TopBarProps) {
  const navItems: Array<{ id: WorkspaceTab; label: string }> = [
    { id: 'upload', label: copy.nav.upload },
    { id: 'storyboard', label: copy.nav.storyboard },
    { id: 'timeline', label: copy.nav.timeline },
    { id: 'flow', label: copy.nav.flow },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0C0F]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('upload')}
          className="font-display text-lg font-semibold tracking-tight text-[#F3F4F6] transition-colors hover:text-[#E5A93C] whitespace-nowrap shrink-0 cursor-pointer"
        >
          FlowCut Studio
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#F3F4F6]' : 'text-[#9CA3AF] hover:text-[#E5E7EB]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#E5A93C]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onExportClick}
            disabled={!hasProject}
            className="rounded-lg bg-[#E5A93C] px-4 py-2 text-sm font-semibold text-[#0B0C0F] transition-colors hover:bg-[#F0B850] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.nav.exportBtn}
          </button>
        </div>
      </div>
    </header>
  );
}
