import { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  FolderKanban,
  Github,
  HardDrive,
  Heart,
  Layers,
  Lock,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useGitHubStars } from '@/hooks/useGitHubStars';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { ContactModal } from '@/components/layout/ContactModal';
import { BrandKitModal } from '@/components/layout/BrandKitModal';
import { BunMascot } from '@/components/mascot/BunMascot';
import { ToolCard } from '@/components/discovery/ToolCard';
import { CommandPalette } from '@/components/discovery/CommandPalette';
import { ToolPreviewModal } from '@/components/discovery/ToolPreviewModal';
import { UniversalDropCard } from '@/components/discovery/UniversalDropCard';
import { ToolWorkspaceProvider } from '@/components/editor/ToolWorkspaceContext';
import { ToolWorkspaceRouter, WORKING_TOOL_IDS } from '@/tools/ToolWorkspaceRouter';
import { deleteProject, exportProjectFile, listProjects } from '@/engines/storage/db';
import type { MakebunProject } from '@/engines/project-schema/types';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';
import {
  CATEGORIES,
  STUDIOS,
  TEMPLATE_COLLECTIONS,
  TOOL_REGISTRY,
  searchTools,
} from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import {
  loadFavorites,
  loadRecentTools,
  loadTheme,
  recordRecentTool,
  saveFavorites,
  saveTheme,
} from '@/lib/localPreferences';

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [activeView, setActiveView] = useState<string>('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'new' | 'az'>('popular');

  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [recentIds, setRecentIds] = useState<string[]>(() => loadRecentTools());
  const [selectedTool, setSelectedTool] = useState<ToolDefinition | null>(null);
  const [contactOpen, setContactOpen] = useState<boolean>(false);
  const stars = useGitHubStars();
  const [brandKitOpen, setBrandKitOpen] = useState<boolean>(false);
  const [activeEditorTool, setActiveEditorTool] = useState<ToolDefinition | null>(() => {
    const match = window.location.pathname.match(/^\/tools\/([a-z0-9-]+)\/?$/i);
    if (!match) return null;
    const found = TOOL_REGISTRY.find((t) => t.slug === match[1]);
    return found && WORKING_TOOL_IDS.has(found.id) ? found : null;
  });
  const [toolResetCount, setToolResetCount] = useState(0);
  const [handoffFile, setHandoffFile] = useState<File | null>(null);
  const [droppedGlobalFile, setDroppedGlobalFile] = useState<File | null>(null);
  const [globalDragActive, setGlobalDragActive] = useState(false);
  const [savedProjects, setSavedProjects] = useState<MakebunProject[]>([]);
  const dropFileInputRef = useRef<HTMLInputElement | null>(null);

  // Global drag-and-drop listener when browsing tools (not inside an editor)
  useEffect(() => {
    if (activeEditorTool) {
      setGlobalDragActive(false);
      return;
    }
    let dragCounter = 0;
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      dragCounter += 1;
      setGlobalDragActive(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) setGlobalDragActive(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      dragCounter = 0;
      setGlobalDragActive(false);
      const file = e.dataTransfer.files[0];
      if (file) {
        setDroppedGlobalFile(file);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [activeEditorTool]);

  // Sync dynamic per-tool SEO title, canonical, OpenGraph & meta description
  useEffect(() => {
    const defaultTitle = 'Makebun: One creative studio. A world of tools.';
    const defaultDesc = `Make cool stuff. For free. ${TOOL_REGISTRY.length}+ browser-local creative, PDF, video, image, and AI tools. No signup, no watermarks, files stay on your device.`;
    const pageTitle = activeEditorTool
      ? `${activeEditorTool.name} — Free Browser-Local Tool | Makebun`
      : defaultTitle;
    const pageDesc = activeEditorTool
      ? `${activeEditorTool.description} 100% free, no signup, no watermarks.`
      : defaultDesc;
    const pageUrl = activeEditorTool
      ? `https://makebun.site/tools/${activeEditorTool.slug}`
      : 'https://makebun.site/';

    document.title = pageTitle;
    const setMeta = (selector: string, val: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', val);
    };
    setMeta('meta[name="description"]', pageDesc);
    setMeta('meta[property="og:title"]', pageTitle);
    setMeta('meta[property="og:description"]', pageDesc);
    setMeta('meta[property="og:url"]', pageUrl);
    setMeta('meta[name="twitter:title"]', pageTitle);
    setMeta('meta[name="twitter:description"]', pageDesc);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.setAttribute('href', pageUrl);
  }, [activeEditorTool]);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const match = window.location.pathname.match(/^\/tools\/([a-z0-9-]+)\/?$/i);
      if (!match) {
        setActiveEditorTool(null);
        return;
      }
      const found = TOOL_REGISTRY.find((t) => t.slug === match[1]);
      setActiveEditorTool(found && WORKING_TOOL_IDS.has(found.id) ? found : null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load saved IndexedDB projects when on landing page
  useEffect(() => {
    if (!activeEditorTool) {
      void listProjects().then(setSavedProjects);
    }
  }, [activeEditorTool]);

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
  }, [theme]);

  // Dynamic SEO title & meta description per active tool route
  useEffect(() => {
    const descMeta = document.querySelector('meta[name="description"]');
    if (activeEditorTool) {
      document.title = `${activeEditorTool.name}: Free Browser Tool · Makebun`;
      if (descMeta) {
        descMeta.setAttribute('content', activeEditorTool.description);
      }
    } else {
      document.title = 'Makebun: One creative studio. A world of tools.';
      if (descMeta) {
        descMeta.setAttribute(
          'content',
          'Make cool stuff. For free. Create videos, animations, designs, presentations, mockups and more — all in your browser.'
        );
      }
    }
  }, [activeEditorTool]);

  // Global Cmd/Ctrl + K and Cmd/Ctrl + O shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        dropFileInputRef.current?.click();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleToggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      saveFavorites(next);
      return next;
    });
  };

  const handleSelectTool = (tool: ToolDefinition, file?: File) => {
    setRecentIds(recordRecentTool(tool.id));
    if (WORKING_TOOL_IDS.has(tool.id)) {
      setSelectedTool(null);
      setHandoffFile(file ?? null);
      setActiveEditorTool(tool);
      window.history.pushState({}, '', `/tools/${tool.slug}`);
      window.scrollTo({ top: 0 });
    } else {
      setSelectedTool(tool);
    }
  };

  const handleExitTool = () => {
    setActiveEditorTool(null);
    setHandoffFile(null);
    window.history.pushState({}, '', '/');
  };

  const handleResetTool = () => {
    setHandoffFile(null);
    setToolResetCount((c) => c + 1);
  };

  const handleNavigateSection = (sectionId: string) => {
    if (activeEditorTool) {
      handleExitTool();
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenContact = () => {
    setContactOpen(true);
  };

  const handleSidebarSelect = (view: string) => {
    if (view === 'contact') {
      handleOpenContact();
      return;
    }
    if (view === 'brand-kit') {
      setBrandKitOpen(true);
      return;
    }
    if (activeEditorTool) {
      handleExitTool();
    }
    setActiveView(view);
    if (view === 'templates') {
      handleNavigateSection('templates-section');
    } else if (view === 'studios') {
      handleNavigateSection('studios-section');
    } else if (view === 'projects') {
      handleNavigateSection('projects-section');
    } else if (view !== 'explore') {
      handleNavigateSection('tools-grid');
    }
  };

  const filteredTools = useMemo(
    () => searchTools(searchQuery, activeView, sortBy, favorites, recentIds),
    [searchQuery, activeView, sortBy, favorites, recentIds]
  );

  const displayedTools =
    activeView === 'explore' && !searchQuery.trim()
      ? filteredTools.slice(0, 12)
      : filteredTools;

  const favoriteTools = useMemo(
    () => TOOL_REGISTRY.filter((t) => favorites.includes(t.id)),
    [favorites]
  );

  const recentTools = useMemo(
    () =>
      recentIds
        .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [recentIds]
  );

  const activeCategoryMeta = CATEGORIES.find((c) => c.id === activeView);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--bun-bg)] text-[var(--bun-text)]">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onSelectCategory={(catId) => {
          if (activeEditorTool) handleExitTool();
          setActiveView(catId);
        }}
        onNavigateSection={handleNavigateSection}
        onOpenContact={handleOpenContact}
      />

      <div className="flex flex-1">
        <Sidebar
          activeView={activeEditorTool ? activeEditorTool.category : activeView}
          onSelectView={handleSidebarSelect}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          favoritesCount={favorites.length}
          recentCount={recentIds.length}
        />

        {activeEditorTool ? (
          <div className="flex-1 min-w-0 flex flex-col">
            <ToolWorkspaceProvider
              onReset={handleResetTool}
              onOpenSearch={() => setCommandPaletteOpen(true)}
            >
              <ToolWorkspaceRouter
                key={`${activeEditorTool.id}-${toolResetCount}`}
                tool={activeEditorTool}
                initialFile={handoffFile}
                onBack={handleExitTool}
              />
            </ToolWorkspaceProvider>
            <section
              aria-label={`About ${activeEditorTool.name}`}
              className="border-t-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] px-4 sm:px-8 py-8 space-y-6"
            >
              <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h2 className="font-display font-extrabold text-lg">
                    Free {activeEditorTool.name} — 100% Browser-Local
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)] leading-relaxed">
                    {activeEditorTool.description} Runs directly inside your browser with zero file uploads, zero accounts, and zero watermarks.
                  </p>
                  <p className="text-xs font-semibold text-[var(--bun-text-secondary)]">
                    Supports: {activeEditorTool.inputFormats.join(', ')} → {activeEditorTool.outputFormats.join(', ')}
                  </p>
                </div>
                <div className="space-y-2 text-xs">
                  <h3 className="font-display font-bold text-sm">Frequently Asked Questions</h3>
                  <div>
                    <p className="font-bold">Are my files uploaded to a server?</p>
                    <p className="text-[var(--bun-text-secondary)]">
                      No. Everything in {activeEditorTool.name} executes locally on your device.
                    </p>
                  </div>
                  <div>
                    <p className="font-bold">Is there any watermark or signup wall?</p>
                    <p className="text-[var(--bun-text-secondary)]">
                      Never. Every export is completely free and watermark-free.
                    </p>
                  </div>
                </div>
              </div>
              {activeEditorTool.relatedTools.length > 0 && (
                <div className="max-w-5xl mx-auto pt-4 border-t border-[var(--bun-border)]/20 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--bun-text-secondary)] mr-1">
                    Related Tools:
                  </span>
                  {activeEditorTool.relatedTools
                    .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
                    .filter((t): t is ToolDefinition => Boolean(t))
                    .map((rel) => (
                      <a
                        key={rel.id}
                        href={`/tools/${rel.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleSelectTool(rel);
                        }}
                        className="px-3 py-1 rounded-full text-xs font-bold border border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-yellow)] transition-colors"
                      >
                        {rel.name}
                      </a>
                    ))}
                </div>
              )}
            </section>
          </div>
        ) : (
        /* Main Content Area */
        <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-8 max-w-[1440px] mx-auto">
          {/* OS SPOTLIGHT HERO */}
          <section className="pt-2 pb-2 text-center space-y-5 max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bun-surface)] border border-[var(--bun-border)] text-xs font-semibold text-emerald-700 dark:text-emerald-300 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                100% Browser-Local · Zero Uploads
              </span>
              <a
                href="https://github.com/CoderSufiyan/makebun.site"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bun-surface)] border border-[var(--bun-border)] hover:border-violet-500/40 text-xs font-bold text-[var(--bun-text)] shadow-sm transition-colors"
              >
                <Github className="w-3.5 h-3.5" />
                <span>100% Open Source (MIT)</span>
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[11px] font-extrabold">
                  <Star className="w-3 h-3 fill-current" />
                  {stars !== null ? stars.toLocaleString() : 'Star'}
                </span>
              </a>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display font-extrabold text-3xl sm:text-5xl tracking-tight leading-[1.08] text-[var(--bun-text)]">
                What are we making today?
              </h1>
              <p className="text-sm sm:text-base text-[var(--bun-text-secondary)] max-w-2xl mx-auto font-medium leading-relaxed">
                {TOOL_REGISTRY.length} local PDF, OCR, image privacy, video, 3D mockup &amp; on-device AI tools. Zero servers, zero signups, zero watermarks.
              </p>
            </div>

            {/* Unified Spotlight Search + Drop Bar */}
            <div className="bun-card rounded-2xl p-2 sm:p-2.5 max-w-3xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 flex items-center gap-2.5 px-3 py-1.5">
                <Search className="w-4 h-4 shrink-0 text-[var(--bun-text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value.trim() && activeView === 'explore') {
                      setActiveView('all');
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleNavigateSection('tools-grid');
                  }}
                  placeholder={`Search ${TOOL_REGISTRY.length} tools, or drop / paste ⌘V any file to inspect...`}
                  className="w-full bg-transparent text-sm font-medium text-[var(--bun-text)] outline-none placeholder:text-[var(--bun-text-secondary)]"
                />
              </div>
              <div className="flex items-center gap-2 px-1 sm:px-0">
                <button
                  type="button"
                  onClick={() => dropFileInputRef.current?.click()}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  + Drop File
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigateSection('tools-grid')}
                  className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-xl bg-[var(--bun-surface-muted)] border border-[var(--bun-border)] text-xs font-bold text-[var(--bun-text)] hover:border-violet-500/40 transition-colors"
                >
                  Explore
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 1-Click Popular Task Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[
                { id: 'local-ocr', label: 'Local OCR' },
                { id: 'pdf-redact', label: 'PDF Search & Blackout' },
                { id: 'exif-metadata-remover', label: 'Strip EXIF GPS' },
                { id: 'merge-pdf', label: 'Merge PDF' },
                { id: 'sign-pdf', label: 'Sign PDF' },
                { id: 'background-remover', label: 'Remove BG' },
                { id: 'video-editor', label: 'Video Studio' },
                { id: 'screen-recorder', label: 'Record Screen' },
              ].map((quick) => {
                const t = TOOL_REGISTRY.find((x) => x.id === quick.id);
                if (!t) return null;
                return (
                  <button
                    key={quick.id}
                    type="button"
                    onClick={() => handleSelectTool(t)}
                    className="rounded-full border border-[var(--bun-border)] bg-[var(--bun-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bun-text)] hover:border-violet-500/45 hover:text-violet-600 dark:hover:text-violet-300 shadow-sm transition-all"
                  >
                    {quick.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* INSTANT FILE INSPECTOR + COMPACT OS METRICS */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-8">
              <UniversalDropCard
                onSelectTool={handleSelectTool}
                fileInputRef={dropFileInputRef}
                externalFile={droppedGlobalFile}
              />
            </div>

            <div className="lg:col-span-4 grid grid-cols-3 lg:grid-cols-1 gap-3">
              <div className="bun-card rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                    Browser Tools
                  </span>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl">
                    {TOOL_REGISTRY.length}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-500/12 text-violet-700 dark:text-violet-300">
                  {CATEGORIES.length} Studios
                </span>
              </div>

              <div className="bun-card rounded-2xl p-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                    Server Uploads
                  </span>
                  <div className="font-display font-extrabold text-2xl sm:text-3xl text-emerald-600 dark:text-emerald-400">
                    0 KB
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                  100% Local
                </span>
              </div>

              <a
                href="https://github.com/CoderSufiyan/makebun.site"
                target="_blank"
                rel="noopener noreferrer"
                className="bun-card bun-card-interactive rounded-2xl p-4 flex items-center justify-between"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)]">
                    Open Source
                  </span>
                  <div className="font-display font-extrabold text-xl sm:text-2xl">
                    MIT
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Star className="w-3 h-3 fill-current" />
                  {stars !== null ? stars.toLocaleString() : 'GitHub'}
                </span>
              </a>
            </div>
          </section>

          {/* INSTANT SEARCH & CATEGORY FILTER BAR */}
          <section className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--bun-text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='Search tools by task, e.g. "remove photo background", "trim video", "mockup"...'
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#C9A7F5] bun-shadow-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-[var(--bun-surface-muted)]"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'popular' | 'new' | 'az')}
                  aria-label="Sort tools"
                  className="px-3 py-2.5 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface)] text-xs font-bold focus:outline-none bun-shadow-sm"
                >
                  <option value="popular">Sort: Popular</option>
                  <option value="new">Sort: Recently added</option>
                  <option value="az">Sort: A–Z</option>
                </select>
              </div>
            </div>

            {/* Horizontally scrollable category pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setActiveView('explore')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border-[1.5px] shrink-0 transition-all ${
                  activeView === 'explore'
                    ? 'bg-[#242424] text-white border-[#242424]'
                    : 'bg-[var(--bun-surface)] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)]'
                }`}
              >
                Featured
              </button>
              <button
                type="button"
                onClick={() => setActiveView('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border-[1.5px] shrink-0 transition-all ${
                  activeView === 'all'
                    ? 'bg-[#242424] text-white border-[#242424]'
                    : 'bg-[var(--bun-surface)] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)]'
                }`}
              >
                All ({TOOL_REGISTRY.length})
              </button>
              {CATEGORIES.map((cat) => {
                const isActive = activeView === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveView(cat.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border-[1.5px] shrink-0 transition-all ${
                      isActive
                        ? `${ACCENT_BG[cat.color]} text-[#171717] border-[#242424] bun-shadow-sm`
                        : 'bg-[var(--bun-surface)] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)]'
                    }`}
                  >
                    <ToolIcon name={cat.icon} className="w-3.5 h-3.5" />
                    {cat.shortName}
                  </button>
                );
              })}
            </div>
          </section>

          {/* TOOLS GRID */}
          <section id="tools-grid" className="space-y-4 scroll-mt-20">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                  {activeView === 'explore' && !searchQuery
                    ? 'Popular & Launch Tools'
                    : activeView === 'all'
                      ? 'All Launch-Day Tools'
                      : activeView === 'favorites'
                        ? 'Your Favorites'
                        : activeView === 'recent'
                          ? 'Recently Used'
                          : activeCategoryMeta?.name ?? 'Tools'}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)]">
                  {activeCategoryMeta?.description ??
                    `Showing ${displayedTools.length} of ${filteredTools.length} matching tools — click any tool to inspect specs.`}
                </p>
              </div>

              {activeView === 'explore' && !searchQuery && (
                <button
                  type="button"
                  onClick={() => setActiveView('all')}
                  className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] hover:bg-[var(--bun-surface-muted)] inline-flex items-center gap-1"
                >
                  View all {TOOL_REGISTRY.length} tools
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {displayedTools.length === 0 ? (
              <div className="bun-card rounded-2xl p-8 text-center space-y-2">
                <p className="font-display font-bold text-lg">No matching tools found</p>
                <p className="text-sm text-[var(--bun-text-secondary)]">
                  Try clearing your search or switching back to all tools.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveView('all');
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFE58F] text-[#171717] text-xs font-bold bun-btn"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {displayedTools.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isFavorite={favorites.includes(tool.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onSelect={handleSelectTool}
                  />
                ))}
              </div>
            )}
          </section>

          {/* STUDIO CARDS */}
          <section id="studios-section" className="space-y-4 scroll-mt-20">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                  Creative Studios
                </h2>
                <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)]">
                  Powered by shared canvas, timeline, 3D, and local AI engines — projects move seamlessly between studios.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {STUDIOS.map((studio) => (
                <div
                  key={studio.id}
                  onClick={() => {
                    setActiveView(studio.category);
                    handleNavigateSection('tools-grid');
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveView(studio.category);
                      handleNavigateSection('tools-grid');
                    }
                  }}
                  className={`bun-card bun-card-interactive rounded-2xl p-5 cursor-pointer flex flex-col justify-between gap-4 text-[#171717] ${ACCENT_BG[studio.color]}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#242424]">
                        {studio.toolCount} tools
                      </span>
                      <h3 className="font-display font-extrabold text-lg leading-snug">
                        {studio.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#171717]/80">
                        {studio.tagline}
                      </p>
                    </div>
                    <BunMascot pose={studio.mascotPose} className="w-16 h-16 shrink-0" />
                  </div>

                  <p className="text-xs leading-relaxed text-[#171717]/85">
                    {studio.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {studio.highlights.map((h) => (
                      <span
                        key={h}
                        className="px-2 py-0.5 rounded-md bg-white/85 border border-[#242424] text-[10px] font-bold"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* FAVORITES & RECENTLY USED */}
          {(favoriteTools.length > 0 || recentTools.length > 0) && (
            <section id="projects-section" className="grid grid-cols-1 lg:grid-cols-2 gap-4 scroll-mt-20">
              {/* Favorites */}
              <div className="bun-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#F8D5E1] border border-[#242424] flex items-center justify-center text-[#171717]">
                      <Heart className="w-3.5 h-3.5 fill-[#171717]" />
                    </span>
                    <h3 className="font-display font-bold text-base">Saved Favorites</h3>
                  </div>
                  <span className="text-[11px] font-semibold text-[var(--bun-text-secondary)]">
                    Stored locally
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {favoriteTools.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleSelectTool(tool)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)] text-xs font-bold transition-colors"
                    >
                      <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                      {tool.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recently Used / Local Projects */}
              <div className="bun-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#DCEBFA] border border-[#242424] flex items-center justify-center text-[#171717]">
                      <Clock className="w-3.5 h-3.5" />
                    </span>
                    <h3 className="font-display font-bold text-base">
                      {savedProjects.length > 0 ? 'Saved Projects (IndexedDB)' : 'Recently Viewed'}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--bun-text-secondary)]">
                    <FolderKanban className="w-3.5 h-3.5" />
                    {savedProjects.length} saved
                  </span>
                </div>
                {savedProjects.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {savedProjects.slice(0, 5).map((proj) => {
                      const t = TOOL_REGISTRY.find((item) => item.id === proj.toolId);
                      return (
                        <div
                          key={proj.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => t && handleSelectTool(t)}
                            className="font-bold truncate text-left hover:underline flex-1"
                          >
                            {proj.name}
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => exportProjectFile(proj)}
                              className="p-1 rounded hover:bg-[var(--bun-surface-muted)]"
                              title="Export .makebun.json"
                              aria-label="Export project file"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void deleteProject(proj.id).then(() =>
                                  setSavedProjects((p) => p.filter((x) => x.id !== proj.id))
                                );
                              }}
                              className="p-1 rounded hover:bg-[#F8D5E1] text-[#171717]"
                              title="Delete project"
                              aria-label="Delete project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {recentTools.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelectTool(tool)}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)] text-xs font-bold transition-colors"
                      >
                        <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                        {tool.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TEMPLATE COLLECTIONS */}
          <section id="templates-section" className="space-y-4 scroll-mt-20">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                  Template Collections
                </h2>
                <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)]">
                  Start from clean, customizable presets — zero watermarks on export.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {TEMPLATE_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setActiveView(col.category);
                    handleNavigateSection('tools-grid');
                  }}
                  className="text-left bun-card bun-card-interactive rounded-2xl p-4 space-y-3"
                >
                  <div
                    className={`h-24 rounded-xl border-[1.5px] border-[#242424] p-3 flex flex-col justify-between text-[#171717] ${ACCENT_BG[col.color]}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[#242424] text-[10px] font-bold">
                        {col.count} templates
                      </span>
                      <span className="text-[10px] font-bold opacity-75">{col.aspect}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-4 h-4" />
                      <span className="font-display font-bold text-sm">{col.title}</span>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--bun-text-secondary)] leading-relaxed">
                    {col.subtitle}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* PRIVACY & NON-NEGOTIABLE PRINCIPLES */}
          <section
            id="principles-section"
            className="bun-card rounded-3xl p-6 sm:p-7 grid grid-cols-1 md:grid-cols-3 gap-6 scroll-mt-20"
          >
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/20 flex items-center justify-center">
                <Lock className="w-4 h-4" />
              </div>
              <h3 className="font-display font-extrabold text-base">Zero accounts. Zero paywalls.</h3>
              <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                No login walls, no subscriptions, and no watermarks on your exports. Open any tool and ship.
              </p>
            </div>
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 flex items-center justify-center">
                <HardDrive className="w-4 h-4" />
              </div>
              <h3 className="font-display font-extrabold text-base">Your files stay on your device</h3>
              <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                All OCR, PDF redaction, image, video, audio, and local AI processing runs inside your browser tab.
              </p>
            </div>
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/20 flex items-center justify-center">
                <Github className="w-4 h-4" />
              </div>
              <h3 className="font-display font-extrabold text-base">Open source &amp; transparent</h3>
              <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                MIT licensed on{' '}
                <a
                  href="https://github.com/CoderSufiyan/makebun.site"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline underline-offset-2 hover:text-violet-500"
                >
                  GitHub
                </a>
                . Inspect every line, self-host anywhere, or contribute a new browser-local tool.
              </p>
            </div>
          </section>

          {/* BIG OPEN SOURCE CALLOUT BANNER */}
          <section className="bun-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-gradient-to-r from-violet-500/10 via-indigo-500/10 to-emerald-500/10">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25 text-[11px] font-bold uppercase tracking-wider">
                <Github className="w-3.5 h-3.5" />
                MIT Open Source
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight leading-tight">
                Makebun is 100% Open Source.
              </h2>
              <p className="text-sm font-medium text-[var(--bun-text-secondary)] leading-relaxed">
                Every tool runs locally in your browser with zero hidden servers. Star the repo, fork it, self-host it, or open a PR to add your own browser-local tool.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="https://github.com/CoderSufiyan/makebun.site"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-bold shadow-sm hover:opacity-90 transition-opacity"
              >
                <Github className="w-4 h-4" />
                <span>Star on GitHub</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-violet-500 text-white text-xs font-extrabold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {stars !== null ? stars.toLocaleString() : '0'}
                </span>
              </a>
              <a
                href="https://github.com/CoderSufiyan/makebun.site/blob/main/CONTRIBUTING.md"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[var(--bun-surface)] border border-[var(--bun-border)] text-sm font-bold hover:border-violet-500/40 transition-colors"
              >
                <span>Contribute</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="pt-4 pb-8 border-t border-[var(--bun-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--bun-text-secondary)]">
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-sm text-[var(--bun-text)]">
                Makebun
              </span>
              <span>·</span>
              <span>Creative OS Workbench</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <span>makebun.site · 100% browser-local</span>
              <a
                href="https://github.com/CoderSufiyan/makebun.site"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline underline-offset-2 text-[var(--bun-text)] hover:text-violet-500"
              >
                Open Source (MIT)
              </a>
              <button
                type="button"
                onClick={handleOpenContact}
                className="font-bold underline underline-offset-2 text-[var(--bun-text)] hover:text-violet-500"
              >
                Contact / DM on X
              </button>
            </div>
          </footer>

          {/* FLOATING OS CATEGORY DOCK */}
          <nav
            aria-label="Workspace Dock"
            className="hidden md:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bun-card rounded-2xl px-3 py-2 items-center gap-1.5 shadow-xl"
          >
            {[
              { id: 'explore', label: 'Launcher' },
              { id: 'pdf', label: 'PDF & OCR' },
              { id: 'images', label: 'Images' },
              { id: 'video', label: 'Video' },
              { id: 'audio', label: 'Audio' },
              { id: 'mockups', label: 'Mockups' },
              { id: 'ai-tools', label: 'Local AI' },
            ].map((dockItem) => {
              const isActive = activeView === dockItem.id;
              return (
                <button
                  key={dockItem.id}
                  type="button"
                  onClick={() => {
                    setActiveView(dockItem.id);
                    if (dockItem.id === 'explore') {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    } else {
                      handleNavigateSection('tools-grid');
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-[var(--bun-text-secondary)] hover:bg-[var(--bun-surface-muted)] hover:text-[var(--bun-text)]'
                  }`}
                >
                  {dockItem.label}
                </button>
              );
            })}
            <span className="w-px h-4 bg-[var(--bun-border)] mx-0.5" />
            <a
              href="https://github.com/CoderSufiyan/makebun.site"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-[var(--bun-text-secondary)] hover:bg-[var(--bun-surface-muted)] hover:text-[var(--bun-text)] transition-colors"
            >
              GitHub ↗
            </a>
          </nav>
        </main>
        )}
      </div>

      {/* Global Drag-and-Drop Overlay */}
      {globalDragActive && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="bun-card rounded-3xl p-8 sm:p-10 max-w-md text-center space-y-2.5 border border-violet-500/40">
            <div className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 inline-block">
              100% Browser-Local
            </div>
            <h3 className="font-display font-extrabold text-2xl sm:text-3xl">
              Drop anywhere to inspect
            </h3>
            <p className="text-xs sm:text-sm font-medium text-[var(--bun-text-secondary)]">
              Instant specs, EXIF/GPS privacy check, OCR detection &amp; 1-click tools.
            </p>
          </div>
        </div>
      )}

      {/* Cmd/Ctrl + K Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onSelectTool={handleSelectTool}
        onSelectCategory={(catId) => {
          setActiveView(catId);
          handleNavigateSection('tools-grid');
        }}
      />

      {/* Tool Spec Preview Modal */}
      <ToolPreviewModal
        tool={selectedTool}
        isFavorite={selectedTool ? favorites.includes(selectedTool.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedTool(null)}
        onSelectRelated={handleSelectTool}
      />

      {/* Contact Popover / Modal */}
      <ContactModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
      />

      {/* Global Brand Kit Modal */}
      <BrandKitModal
        open={brandKitOpen}
        onClose={() => setBrandKitOpen(false)}
      />
    </div>
  );
}

export default App;
