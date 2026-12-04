import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  Clock,
  Compass,
  FolderKanban,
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
import { CATEGORIES, TOOL_REGISTRY, searchTools } from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';

interface SidebarProps {
  activeView: string;
  onSelectView: (view: string) => void;
  onSelectTool?: (tool: ToolDefinition) => void;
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
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  onSelectTool,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  favoritesCount,
  recentCount,
}) => {
  const [sidebarQuery, setSidebarQuery] = useState('');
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
    const q = sidebarQuery.trim().toLowerCase();
    const list = q
      ? CATEGORIES.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.shortName.toLowerCase().includes(q) ||
            c.description.toLowerCase().includes(q)
        )
      : [...CATEGORIES];

    return list.sort((a, b) => {
      if (catSort === 'az') return a.name.localeCompare(b.name);
      return (categoryCounts[b.id] ?? 0) - (categoryCounts[a.id] ?? 0);
    });
  }, [sidebarQuery, catSort, categoryCounts]);

  const matchingTools = useMemo(() => {
    const q = sidebarQuery.trim();
    if (!q) return [];
    return searchTools(q, 'all', 'popular').slice(0, 6);
  }, [sidebarQuery]);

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
        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all ${
          isActive
            ? 'bg-[#E8DAFA] text-[#171717] border-[1.5px] border-[#242424] bun-shadow-sm'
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
            className="p-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)]"
            aria-label="Close navigation drawer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)] ml-auto"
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

      {/* Sidebar Top Search */}
      {(!collapsed || isMobile) && (
        <div className="px-2.5 pt-2.5 pb-1">
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-[var(--bun-text-secondary)] absolute left-2.5 pointer-events-none" />
            <input
              type="text"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder="Search tools & categories..."
              aria-label="Search sidebar tools and categories"
              className="w-full pl-8 pr-7 py-1.5 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-semibold placeholder:text-[var(--bun-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[#C9A7F5]"
            />
            {sidebarQuery && (
              <button
                type="button"
                onClick={() => setSidebarQuery('')}
                className="absolute right-2 p-0.5 rounded hover:bg-[var(--bun-surface-muted)] text-[var(--bun-text-secondary)]"
                aria-label="Clear sidebar search"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable nav */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
        {/* Instant Matching Tools when searching */}
        {(!collapsed || isMobile) && matchingTools.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Quick Launch ({matchingTools.length})
            </div>
            {matchingTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  onSelectTool?.(tool);
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-xl text-xs font-semibold hover:bg-[var(--bun-surface-muted)] border border-transparent hover:border-[var(--bun-border)]/40 transition-all text-left"
              >
                <span
                  className={`w-5 h-5 rounded-md border border-[#242424] flex items-center justify-center shrink-0 text-[#171717] ${ACCENT_BG[tool.color]}`}
                >
                  <ToolIcon name={tool.icon} className="w-3 h-3" />
                </span>
                <span className="flex-1 truncate">{tool.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Discover */}
        {!sidebarQuery.trim() && (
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
        )}

        {/* Your Library */}
        {!sidebarQuery.trim() && (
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
        )}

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
                  className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#FFE58F] text-[#171717] border-[1.5px] border-[#242424] bun-shadow-sm'
                      : 'hover:bg-[var(--bun-surface-muted)] border-[1.5px] border-transparent'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg border border-[#242424] flex items-center justify-center shrink-0 text-[#171717] ${ACCENT_BG[cat.color]}`}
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
            {filteredCategories.length === 0 && matchingTools.length === 0 && (
              <p className="px-2 py-2 text-[11px] text-[var(--bun-text-secondary)]">
                No tools or categories match "{sidebarQuery}".
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Local-first status pill + Brand Kit + Contact */}
      {(!collapsed || isMobile) && (
        <div className="p-3 border-t-[1.5px] border-[var(--bun-border)] space-y-2">
          <button
            type="button"
            onClick={() => handleSelect('brand-kit')}
            className="w-full py-2 px-3 rounded-xl bg-[var(--bun-surface-muted)] border-[1.5px] border-[var(--bun-border)] text-xs font-extrabold hover:bg-[var(--bun-lavender)] transition-colors inline-flex items-center justify-center gap-1.5"
          >
            <Palette className="w-3.5 h-3.5" />
            Global Brand Kit
          </button>
          <button
            type="button"
            onClick={() => handleSelect('contact')}
            className="w-full py-2 px-3 rounded-xl bg-[#FFE58F] text-[#171717] text-xs font-extrabold bun-btn inline-flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Contact / DM on X
          </button>
          <div className="px-2.5 py-2 rounded-xl bg-[#D5EFD8] border-[1.5px] border-[#242424] text-[#171717] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#242424] shrink-0" />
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
        className={`hidden lg:block shrink-0 sticky top-16 h-[calc(100vh-4rem)] border-r-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] transition-[width] duration-200 ${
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
