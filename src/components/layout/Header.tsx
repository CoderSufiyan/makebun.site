import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Github,
  Menu,
  Moon,
  Search,
  Star,
  Sun,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { BunMascot } from '@/components/mascot/BunMascot';
import { CATEGORIES, STUDIOS } from '@/data/toolRegistry';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';
import { useGitHubStars } from '@/hooks/useGitHubStars';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
  onOpenMobileMenu: () => void;
  onSelectCategory: (categoryId: string) => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenContact: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onOpenCommandPalette,
  onOpenMobileMenu,
  onSelectCategory,
  onNavigateSection,
  onOpenContact,
}) => {
  const [openMenu, setOpenMenu] = useState<'tools' | 'studios' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const stars = useGitHubStars();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      ref={menuRef}
      className="sticky top-0 z-40 h-15 bg-[var(--bun-surface)] backdrop-blur-xl border-b border-[var(--bun-border)]"
    >
      <div className="h-full px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Mobile drawer trigger + Logo + Desktop Nav */}
        <div className="flex items-center gap-2 sm:gap-5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] hover:bg-[var(--bun-surface-muted)]"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectCategory('explore');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2 group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#6366F1] border border-black/10 shadow-sm flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
              <BunMascot pose="waving" className="w-7 h-7" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display font-extrabold text-lg tracking-tight">
                Makebun
              </span>
              <span className="hidden sm:inline-block text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/20">
                OS
              </span>
            </div>
          </a>

          {/* Desktop dropdowns & links */}
          <nav className="hidden xl:flex items-center gap-1 text-sm font-semibold">
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'tools' ? null : 'tools')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)] transition-colors"
              >
                Tools
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {openMenu === 'tools' && (
                <div className="absolute left-0 mt-2 w-[520px] p-4 rounded-2xl bun-card bg-[var(--bun-surface)] grid grid-cols-2 gap-2 z-50">
                  {CATEGORIES.slice(0, 10).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setOpenMenu(null);
                        onNavigateSection('tools-grid');
                      }}
                      className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-[var(--bun-surface-muted)] text-left transition-colors"
                    >
                      <span
                        className={`w-8 h-8 rounded-lg border border-[#242424] flex items-center justify-center shrink-0 text-[#171717] ${ACCENT_BG[cat.color]}`}
                      >
                        <ToolIcon name={cat.icon} className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-xs font-bold">{cat.name}</div>
                        <div className="text-[11px] text-[var(--bun-text-secondary)] line-clamp-1">
                          {cat.description}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'studios' ? null : 'studios')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)] transition-colors"
              >
                Studios
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {openMenu === 'studios' && (
                <div className="absolute left-0 mt-2 w-[380px] p-3 rounded-2xl bun-card bg-[var(--bun-surface)] space-y-1.5 z-50">
                  {STUDIOS.map((studio) => (
                    <button
                      key={studio.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(studio.category);
                        setOpenMenu(null);
                        onNavigateSection('studios-section');
                      }}
                      className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--bun-surface-muted)] text-left transition-colors"
                    >
                      <div>
                        <div className="text-xs font-bold">{studio.name}</div>
                        <div className="text-[11px] text-[var(--bun-text-secondary)]">
                          {studio.tagline}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#242424] text-[#171717] ${ACCENT_BG[studio.color]}`}
                      >
                        {studio.toolCount} tools
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateSection('templates-section')}
              className="px-3 py-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)] transition-colors"
            >
              Templates
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('principles-section')}
              className="px-3 py-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)] transition-colors"
            >
              Resources
            </button>
            <button
              type="button"
              onClick={onOpenContact}
              className="px-3 py-1.5 rounded-lg hover:bg-[var(--bun-surface-muted)] transition-colors"
            >
              Contact
            </button>
          </nav>
        </div>

        {/* Center/Right: Shortcuts + Local badge + Global Search + Theme Switcher + Explore CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden 2xl:flex items-center gap-2 text-[11px] font-semibold text-[var(--bun-text-secondary)] mr-1">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bun-surface-muted)] border border-[var(--bun-border)] text-[var(--bun-text)] font-bold">
                ⌘O
              </kbd>
              open
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bun-surface-muted)] border border-[var(--bun-border)] text-[var(--bun-text)] font-bold">
                ⌘V
              </kbd>
              paste
            </span>
          </div>

          <a
            href="https://github.com/CoderSufiyan/makebun.site"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border border-[var(--bun-border)] text-xs font-semibold hover:border-violet-500/40 transition-colors"
            title="Makebun is open source (MIT) on GitHub"
          >
            <Github className="w-3.5 h-3.5" />
            <span>Open Source</span>
            {stars !== null && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-bold">
                <Star className="w-2.5 h-2.5 fill-current" />
                {stars.toLocaleString()}
              </span>
            )}
          </a>

          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            100% Local
          </span>

          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex items-center gap-2 px-3 py-1.5 sm:w-56 rounded-xl border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] hover:border-violet-500/35 text-xs font-medium text-[var(--bun-text-secondary)] transition-colors"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline truncate flex-1 text-left">
              Search 144 tools...
            </span>
            <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold rounded bg-[var(--bun-surface)] border border-[var(--bun-border)] text-[var(--bun-text)]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-xl border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] hover:border-violet-500/35 transition-colors"
            aria-label="Toggle theme"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4 text-amber-300" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              onNavigateSection('tools-grid');
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            All 144 Tools
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
