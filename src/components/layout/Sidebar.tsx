import React from 'react';
import {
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
  X,
} from 'lucide-react';
import { CATEGORIES, TOOL_REGISTRY } from '@/data/toolRegistry';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';

interface SidebarProps {
  activeView: string;
  onSelectView: (view: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  favoritesCount: number;
  recentCount: number;
}

const PRIMARY_ITEMS = [
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'all', label: 'All tools', icon: Grid },
  { id: 'projects', label: 'My projects', icon: FolderKanban },
  { id: 'collections', label: 'Collections', icon: Layers },
  { id: 'templates', label: 'Templates', icon: Bookmark },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'recent', label: 'Recently used', icon: Clock },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  favoritesCount,
  recentCount,
}) => {
  const handleSelect = (id: string) => {
    onSelectView(id);
    onCloseMobile();
  };

  const renderContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      {/* Top collapse / close row */}
      <div className="flex items-center justify-between px-3 py-3 border-b-[1.5px] border-[var(--bun-border)]">
        {(!collapsed || isMobile) && (
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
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

      {/* Scrollable nav */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {/* Primary navigation */}
        <div className="space-y-1">
          {PRIMARY_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const badge =
              item.id === 'favorites'
                ? favoritesCount
                : item.id === 'recent'
                  ? recentCount
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                title={collapsed && !isMobile ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-semibold transition-all ${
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
          })}
        </div>

        {/* Categories */}
        <div className="space-y-1.5">
          {(!collapsed || isMobile) && (
            <div className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
              Studios & Categories
            </div>
          )}
          <div className="space-y-1">
            {CATEGORIES.map((cat) => {
              const isActive = activeView === cat.id;
              const count = TOOL_REGISTRY.filter((t) => t.category === cat.id).length;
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
          <div className="p-2.5 rounded-xl bg-[#D5EFD8] border-[1.5px] border-[#242424] text-[#171717]">
            <div className="text-[11px] font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#242424]" />
              100% Local Storage
            </div>
            <p className="text-[10px] leading-snug mt-0.5 text-[#171717]/80">
              Favorites & projects stay on this device. No account needed.
            </p>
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
