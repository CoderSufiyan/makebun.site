import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  Clock,
  Compass,
  FolderKanban,
  Github,
  Grid,
  Heart,
  Layers,
  MessageCircle,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import { CATEGORIES, TOOL_REGISTRY } from '@/data/toolRegistry';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';

interface SidebarProps {
  activeView: string;
  onSelectView: (view: string) => void;
  onOpenCommandPalette: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  favoritesCount: number;
  recentCount: number;
}

const DISCOVER_ITEMS = [
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'all', label: 'All Tools', icon: Grid },
  { id: 'studios', label: 'Creative Studios', icon: Layers },
  { id: 'templates', label: 'Templates', icon: Bookmark },
];

const LIBRARY_ITEMS = [
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'recent', label: 'Recently Used', icon: Clock },
  { id: 'brand-kit', label: 'Global Brand Kit', icon: Palette },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  onOpenCommandPalette,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  favoritesCount,
  recentCount,
}) => {
  const [catSort, setCatSort] = useState<'count' | 'az'>('count');

  const handleSelect = (id: string) => {
    onSelectView(id);
    onCloseMobile();
  };

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of TOOL_REGISTRY) {
      map[t.category] = (map[t.category] ?? 0) + 1;
    }
    return map;
  }, []);

  const filteredCategories = useMemo(() => {
    return [...CATEGORIES].sort((a, b) => {
      if (catSort === 'az') return a.name.localeCompare(b.name);
      return (categoryCounts[b.id] ?? 0) - (categoryCounts[a.id] ?? 0);
    });
  }, [catSort, categoryCounts]);

  const renderNavButton = (
    item: { id: string; label: string; icon: React.ComponentType<{ className?: string }> },
    isMobile: boolean,
    badge: number | null = null
  ) => {
    const Icon = item.icon;
    const isActive = activeView === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        title={collapsed && !isMobile ? item.label : undefined}
        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-none text-[13px] font-semibold transition-all ${
          isActive
            ? 'bg-[#059669] text-white border-[1.5px] border-[var(--bun-border)] bun-shadow-sm'
            : 'hover:bg-[var(--bun-surface-muted)] border-[1.5px] border-transparent'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        {(!collapsed || isMobile) && (
          <>
            <span className="flex-1 text-left truncate">{item.label}</span>
            {badge !== null && badge > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--bun-surface)] border border-[var(--bun-border)]">
                {badge}
              </span>
            )}
          </>
        )}
      </button>
    );
  };

  const renderContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      {/* Top Workspace Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b-[1.5px] border-[var(--bun-border)]">
        {(!collapsed || isMobile) && (
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
            Workspace
          </span>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1.5 rounded-none hover:bg-[var(--bun-surface-muted)]"
            aria-label="Close navigation drawer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-none hover:bg-[var(--bun-surface-muted)] ml-auto"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Sidebar Top Search (opens global Command Palette) */}
      {(!collapsed || isMobile) && (
        <div className="px-2.5 pt-2.5 pb-1">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenCommandPalette();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)] text-xs font-semibold text-[var(--bun-text-secondary)] transition-colors"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 text-left truncate">Search tools...</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-[var(--bun-surface)] border border-[var(--bun-border)]">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Scrollable nav */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
        {/* Discover */}
        <div className="space-y-1">
          {(!collapsed || isMobile) && (
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Discover
            </div>
          )}
          {DISCOVER_ITEMS.map((item) =>
            renderNavButton(
              item,
              isMobile,
              item.id === 'all' ? TOOL_REGISTRY.length : null
            )
          )}
        </div>

        {/* Your Library */}
        <div className="space-y-1">
          {(!collapsed || isMobile) && (
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Your Library
            </div>
          )}
          {LIBRARY_ITEMS.map((item) =>
            renderNavButton(
              item,
              isMobile,
              item.id === 'favorites'
                ? favoritesCount
                : item.id === 'recent'
                  ? recentCount
                  : null
            )
          )}
        </div>

        {/* Categories */}
        <div className="space-y-1.5">
          {(!collapsed || isMobile) && (
            <div className="px-2 flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                Categories ({filteredCategories.length})
              </span>
              <button
                type="button"
                onClick={() => setCatSort((s) => (s === 'count' ? 'az' : 'count'))}
                className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md hover:bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]"
                title="Toggle category sort"
              >
                <ArrowUpDown className="w-2.5 h-2.5" />
                {catSort === 'count' ? 'Top' : 'A–Z'}
              </button>
            </div>
          )}
          <div className="space-y-1">
            {filteredCategories.map((cat) => {
              const isActive = activeView === cat.id;
              const count = categoryCounts[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelect(cat.id)}
                  title={collapsed && !isMobile ? cat.name : undefined}
                  className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-none text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#059669] text-white border-[1.5px] border-[var(--bun-border)] bun-shadow-sm'
                      : 'hover:bg-[var(--bun-surface-muted)] border-[1.5px] border-transparent'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-none border border-[var(--bun-border)] flex items-center justify-center shrink-0 text-[#171717] ${ACCENT_BG[cat.color]}`}
                  >
                    <ToolIcon name={cat.icon} className="w-3.5 h-3.5" />
                  </span>
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="flex-1 truncate text-left">{cat.name}</span>
                      {count > 0 && (
                        <span className="text-[10px] font-bold opacity-65">
                          {count}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Local-first status pill + Contact */}
      {(!collapsed || isMobile) && (
        <div className="p-3 border-t border-[var(--bun-border)] space-y-2">
          <button
            type="button"
            onClick={() => handleSelect('contact')}
            className="w-full py-2 px-3 rounded-none bg-[var(--bun-surface-muted)] hover:border-violet-500/35 text-[var(--bun-text)] text-xs font-bold border border-[var(--bun-border)] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Contact / DM on X
          </button>
          <a
            href="https://github.com/CoderSufiyan/makebun.site"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-2.5 py-2 rounded-none bg-violet-500/12 border border-violet-500/25 text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 transition-colors flex items-center justify-between gap-1.5"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
              <Github className="w-3.5 h-3.5 shrink-0" />
              Open Source (MIT)
            </span>
            <span className="text-[10px] font-bold opacity-80">GitHub ↗</span>
          </a>
          <div className="px-2.5 py-2 rounded-none bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-[11px] font-bold">100% Browser-Local</span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-15 h-[calc(100vh-3.75rem)] border-r border-[var(--bun-border)] bg-[var(--bun-surface)] backdrop-blur-xl transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-[var(--bun-surface)] border-r-[1.5px] border-[var(--bun-border)] z-10">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
