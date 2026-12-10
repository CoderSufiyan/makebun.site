import React from 'react';
import { Github, Moon, Search, Star, Sun } from 'lucide-react';
import { useGitHubStars } from '@/hooks/useGitHubStars';
import { MakebunLogo } from '@/components/ui/MakebunLogo';
import { TOOL_REGISTRY } from '@/data/toolRegistry';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
  onSelectCategory: (categoryId: string) => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenChangelog: () => void;
  isChangelogActive?: boolean;
}

const NAV_ITEMS = [
  { id: 'all', label: `${TOOL_REGISTRY.length} Tools` },
  { id: 'pdf', label: 'PDF & OCR' },
  { id: 'images', label: 'Images' },
  { id: 'video', label: 'Video' },
  { id: 'screen-recording', label: 'Screen Rec' },
  { id: 'ai-tools', label: 'Local AI' },
];

export const Header: React.FC<HeaderProps> = ({
  theme,
  onToggleTheme,
  onOpenCommandPalette,
  onSelectCategory,
  onNavigateSection,
  onOpenChangelog,
  isChangelogActive = false,
}) => {
  const stars = useGitHubStars();

  return (
    <header className="sticky top-0 z-40 h-[58px] bg-[var(--bun-bg)] border-b-[1.5px] border-[var(--bun-border)]">
      <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-8 flex items-center justify-between gap-4">
        {/* Left: Swiss Geometric M Logo + MAKEBUN */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectCategory('explore');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 shrink-0 group"
        >
          <MakebunLogo className="w-7 h-7 border border-[var(--bun-border)] shrink-0" />
          <span className="font-display font-extrabold text-base sm:text-lg tracking-tight uppercase group-hover:text-[#059669] transition-colors">
            MAKEBUN
          </span>
        </a>

        {/* Center: Clean Swiss Uppercase Links */}
        <nav className="hidden lg:flex items-center gap-6 text-[11px] font-bold uppercase tracking-[0.08em]">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectCategory(item.id);
                onNavigateSection('tools-grid');
              }}
              className="text-[var(--bun-text)] hover:text-[#059669] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenChangelog}
            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isChangelogActive
                ? 'text-[#059669]'
                : 'text-[var(--bun-text)] hover:text-[#059669]'
            }`}
          >
            <span>Changelog</span>
            <span className="px-1.5 py-0.5 bg-[#059669] text-white font-mono text-[9px] font-extrabold uppercase tracking-wider">
              What&apos;s New
            </span>
          </button>
        </nav>

        {/* Right: Global Search (⌘K) + MIT Open Source + Theme */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="flex items-center gap-2 px-3 py-1.5 sm:w-56 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs font-medium text-[var(--bun-text-secondary)] transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline truncate flex-1 text-left">
              Global search...
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 text-[var(--bun-text)]">
              ⌘K
            </kbd>
          </button>

          <a
            href="https://github.com/CoderSufiyan/makebun.site"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-[11px] font-bold uppercase tracking-wide transition-colors"
            title="Makebun is MIT Open Source on GitHub"
          >
            <Github className="w-3.5 h-3.5" />
            <span>MIT Open Source</span>
            <span className="inline-flex items-center gap-0.5 text-[#059669] font-extrabold">
              <Star className="w-3 h-3 fill-[#059669]" />
              {stars !== null ? stars.toLocaleString() : 'GitHub'}
            </span>
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] transition-colors cursor-pointer"
            aria-label="Toggle theme"
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-[#059669]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
