import { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  ChevronDown,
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
import { ContactModal } from '@/components/layout/ContactModal';
import { BrandKitModal } from '@/components/layout/BrandKitModal';
import { ChangelogPage } from '@/components/layout/ChangelogPage';
import { MakebunLogo } from '@/components/ui/MakebunLogo';
import { ToolCard } from '@/components/discovery/ToolCard';
import { CommandPalette } from '@/components/discovery/CommandPalette';
import { ToolPreviewModal } from '@/components/discovery/ToolPreviewModal';
import { UniversalDropCard } from '@/components/discovery/UniversalDropCard';
import { ToolWorkspaceProvider } from '@/components/editor/ToolWorkspaceContext';
import { ToolWorkspaceRouter, WORKING_TOOL_IDS } from '@/tools/ToolWorkspaceRouter';
import { deleteProject, exportProjectFile, listProjects } from '@/engines/storage/db';
import type { MakebunProject } from '@/engines/project-schema/types';
import { ToolIcon } from '@/components/ui/ToolIcon';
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
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [activeView, setActiveView] = useState<string>('explore');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'new' | 'az'>('popular');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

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
  const [showChangelog, setShowChangelog] = useState<boolean>(
    () => /^\/changelog\/?$/i.test(window.location.pathname)
  );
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
      const path = window.location.pathname;
      const isLog = /^\/changelog\/?$/i.test(path);
      setShowChangelog(isLog);
      const match = path.match(/^\/tools\/([a-z0-9-]+)\/?$/i);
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
      setShowChangelog(false);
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
    setShowChangelog(false);
    setHandoffFile(null);
    window.history.pushState({}, '', '/');
  };

  const handleOpenChangelog = () => {
    setActiveEditorTool(null);
    setHandoffFile(null);
    setShowChangelog(true);
    window.history.pushState({}, '', '/changelog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetTool = () => {
    setHandoffFile(null);
    setToolResetCount((c) => c + 1);
  };

  const handleNavigateSection = (sectionId: string) => {
    if (activeEditorTool || showChangelog) {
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
        onSelectCategory={(catId) => {
          if (activeEditorTool || showChangelog) handleExitTool();
          setActiveView(catId);
        }}
        onNavigateSection={handleNavigateSection}
        onOpenChangelog={handleOpenChangelog}
        isChangelogActive={showChangelog}
      />

      <div className="flex-1 flex flex-col">

        {showChangelog ? (
          <ChangelogPage onBack={handleExitTool} />
        ) : activeEditorTool ? (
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
        <main className="flex-1 min-w-0 w-full">
          {/* EDITORIAL SWISS 2-COLUMN HERO */}
          <section className="border-b-[1.5px] border-[var(--bun-border)]">
            <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12">
              {/* Left Column */}
              <div className="lg:col-span-5 p-5 sm:p-8 lg:p-10 border-b-[1.5px] lg:border-b-0 lg:border-r-[1.5px] border-[var(--bun-border)] flex flex-col justify-between gap-4 sm:gap-6">
                <div className="space-y-2.5 sm:space-y-4">
                  <div className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--bun-text-secondary)]">
                    100% CLIENT-SIDE · ZERO SERVER UPLOADS
                  </div>
                  <h1 className="font-display font-extrabold text-[2rem] sm:text-5xl lg:text-[3.5rem] leading-[1.02] tracking-[-0.04em]">
                    One studio.
                    <br />
                    <span className="text-[#059669]">{TOOL_REGISTRY.length} tools.</span>
                    <br />
                    Zero servers.
                  </h1>
                  <p className="text-xs sm:text-base text-[var(--bun-text-secondary)] max-w-xl leading-relaxed font-medium">
                    Merge &amp; redact PDFs, run local OCR, strip EXIF GPS, edit video, and build 3D mockups — all locally in your browser.
                  </p>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('all');
                        handleNavigateSection('tools-grid');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2.5 sm:py-3 bg-[#059669] text-white text-xs sm:text-sm font-bold hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Explore {TOOL_REGISTRY.length} Tools
                      <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    </button>
                    <a
                      href="https://github.com/CoderSufiyan/makebun.site"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-5 py-2.5 sm:py-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-xs sm:text-sm font-bold transition-colors"
                    >
                      <Github className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      <span>GitHub (MIT)</span>
                      {stars !== null && (
                        <span className="inline-flex items-center gap-0.5 text-[#059669] font-extrabold">
                          <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#059669]" />
                          {stars.toLocaleString()}
                        </span>
                      )}
                    </a>
                  </div>

                  {/* Quick 1-Click Links (Desktop/Tablet only to keep mobile clutter-free) */}
                  <div className="hidden sm:flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--bun-text-secondary)] mr-1">
                      Quick:
                    </span>
                    {[
                      { id: 'secret-sanitizer', label: 'Secret Sanitizer' },
                      { id: 'pdf-unlock', label: 'Unlock PDF' },
                      { id: 'local-ocr', label: 'Local OCR' },
                      { id: 'pdf-redact', label: 'Search & Blackout' },
                      { id: 'exif-metadata-remover', label: 'Strip EXIF GPS' },
                      { id: 'merge-pdf', label: 'Merge PDF' },
                    ].map((quick) => {
                      const t = TOOL_REGISTRY.find((x) => x.id === quick.id);
                      if (!t) return null;
                      return (
                        <button
                          key={quick.id}
                          type="button"
                          onClick={() => handleSelectTool(t)}
                          className="px-2.5 py-1 border border-[var(--bun-border)]/35 bg-[var(--bun-surface-solid)] hover:border-[#059669] hover:text-[#059669] font-mono text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          {quick.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Instant File Inspector (Larger primary workspace) */}
              <div className="lg:col-span-7 bg-[var(--bun-surface-muted)] p-5 sm:p-8 lg:p-10">
                <UniversalDropCard
                  onSelectTool={handleSelectTool}
                  fileInputRef={dropFileInputRef}
                  externalFile={droppedGlobalFile}
                />
              </div>
            </div>
          </section>

          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-8 space-y-10">

          {/* NEW & RECENTLY ADDED TOOLS */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3 flex-wrap border-b border-[var(--bun-border)]/25 pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                  00 / NEW &amp; RECENTLY ADDED
                </div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl mt-0.5">
                  Just Shipped
                </h2>
              </div>
              <button
                type="button"
                onClick={handleOpenChangelog}
                className="font-mono text-xs font-bold uppercase px-3 py-1.5 bg-[var(--bun-surface-solid)] border-[1.5px] border-[var(--bun-border)] hover:border-[#059669] hover:text-[#059669] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                Full Changelog
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {['heic-converter', 'video-subtitle-burner', 'pdf-form-filler', 'jwt-inspector']
                .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
                .filter((t): t is ToolDefinition => Boolean(t))
                .map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    isFavorite={favorites.includes(tool.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onSelect={handleSelectTool}
                  />
                ))}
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
                  placeholder={`Filter all ${TOOL_REGISTRY.length} tools by task (e.g. "unlock pdf", "blur secrets", "ocr", "video")...`}
                  className="w-full pl-10 pr-9 py-2.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-sm font-medium focus:outline-none focus:border-[#059669]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 hover:bg-[var(--bun-surface-muted)]"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="relative flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSortMenuOpen((o) => !o)}
                  aria-label="Sort tools"
                  aria-expanded={sortMenuOpen}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] font-mono text-xs font-bold uppercase focus:outline-none cursor-pointer transition-colors"
                >
                  <span>
                    SORT: {sortBy === 'popular' ? 'POPULAR' : sortBy === 'new' ? 'NEWEST' : 'A–Z'}
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${sortMenuOpen ? 'rotate-180 text-[#059669]' : ''}`} />
                </button>
                {sortMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setSortMenuOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-1.5 w-44 z-30 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-1 space-y-0.5">
                      {(
                        [
                          { id: 'popular', label: 'POPULAR' },
                          { id: 'new', label: 'NEWEST' },
                          { id: 'az', label: 'A–Z' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSortBy(opt.id);
                            setSortMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 font-mono text-xs font-bold uppercase transition-colors cursor-pointer ${
                            sortBy === opt.id
                              ? 'bg-[#059669] text-white'
                              : 'text-[var(--bun-text)] hover:bg-[var(--bun-surface-muted)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Horizontally scrollable Swiss category tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setActiveView('explore')}
                className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase border-[1.5px] shrink-0 transition-colors cursor-pointer ${
                  activeView === 'explore'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]/40 hover:border-[#059669]'
                }`}
              >
                Featured
              </button>
              <button
                type="button"
                onClick={() => setActiveView('all')}
                className={`px-3 py-1.5 font-mono text-[11px] font-bold uppercase border-[1.5px] shrink-0 transition-colors cursor-pointer ${
                  activeView === 'all'
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]/40 hover:border-[#059669]'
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
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] font-bold uppercase border-[1.5px] shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]/40 hover:border-[#059669]'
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
            <div className="flex items-end justify-between gap-3 flex-wrap border-b border-[var(--bun-border)]/25 pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                  01 / TOOL WORKSPACES
                </div>
                <h2 className="font-display font-extrabold text-xl sm:text-2xl mt-0.5">
                  {activeView === 'explore' && !searchQuery
                    ? 'Featured Local Tools'
                    : activeView === 'all'
                      ? `All ${TOOL_REGISTRY.length} Local Tools`
                      : activeView === 'favorites'
                        ? 'Your Favorites'
                        : activeView === 'recent'
                          ? 'Recently Used'
                          : activeCategoryMeta?.name ?? 'Tools'}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)]">
                  {activeCategoryMeta?.description ??
                    `Showing ${displayedTools.length} of ${filteredTools.length} matching tools — click any tool to launch locally.`}
                </p>
              </div>

              {activeView === 'explore' && !searchQuery && (
                <button
                  type="button"
                  onClick={() => setActiveView('all')}
                  className="font-mono text-xs font-bold uppercase px-3 py-2 bg-[var(--bun-surface-solid)] border-[1.5px] border-[var(--bun-border)] hover:border-[#059669] hover:text-[#059669] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  View all {TOOL_REGISTRY.length} tools
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {displayedTools.length === 0 ? (
              <div className="bun-card p-8 text-center space-y-2">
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
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-[#059669] text-white text-xs font-bold cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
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
            <div className="border-b border-[var(--bun-border)]/25 pb-3">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                02 / CREATIVE STUDIOS
              </div>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl mt-0.5">
                Creative Studios
              </h2>
              <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)]">
                Powered by shared canvas, timeline, 3D, and local AI engines — projects move seamlessly between studios.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {STUDIOS.map((studio, idx) => (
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
                  className="group bun-card bun-card-interactive p-5 cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider">
                      <span className="text-[#059669]">
                        {String(idx + 1).padStart(2, '0')} · {studio.toolCount} TOOLS
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-[#059669] transition-opacity" />
                    </div>
                    <h3 className="font-display font-extrabold text-lg leading-snug group-hover:text-[#059669] transition-colors">
                      {studio.name}
                    </h3>
                    <p className="text-xs font-semibold text-[var(--bun-text)]">
                      {studio.tagline}
                    </p>
                    <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                      {studio.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--bun-border)]/20">
                    {studio.highlights.map((h) => (
                      <span
                        key={h}
                        className="px-2 py-0.5 font-mono bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/25 text-[10px] font-bold text-[var(--bun-text-secondary)]"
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
              <div className="bun-card p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--bun-border)]/20 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-[#059669] fill-[#059669]" />
                    <h3 className="font-display font-bold text-base">Saved Favorites</h3>
                  </div>
                  <span className="font-mono text-[10px] font-bold uppercase text-[var(--bun-text-secondary)]">
                    STORED LOCALLY
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {favoriteTools.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleSelectTool(tool)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 border border-[var(--bun-border)]/40 bg-[var(--bun-surface-solid)] hover:border-[#059669] hover:text-[#059669] text-xs font-bold transition-colors cursor-pointer"
                    >
                      <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                      {tool.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recently Used / Local Projects */}
              <div className="bun-card p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[var(--bun-border)]/20 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#059669]" />
                    <h3 className="font-display font-bold text-base">
                      {savedProjects.length > 0 ? 'Saved Projects (IndexedDB)' : 'Recently Viewed'}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[var(--bun-text-secondary)]">
                    <FolderKanban className="w-3.5 h-3.5" />
                    {savedProjects.length} SAVED
                  </span>
                </div>
                {savedProjects.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {savedProjects.slice(0, 5).map((proj) => {
                      const t = TOOL_REGISTRY.find((item) => item.id === proj.toolId);
                      return (
                        <div
                          key={proj.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 border border-[var(--bun-border)]/40 bg-[var(--bun-surface-solid)] text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => t && handleSelectTool(t)}
                            className="font-bold truncate text-left hover:text-[#059669] flex-1"
                          >
                            {proj.name}
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => exportProjectFile(proj)}
                              className="p-1 hover:text-[#059669]"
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
                              className="p-1 hover:text-[#059669]"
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
                        className="inline-flex items-center gap-2 px-3 py-1.5 border border-[var(--bun-border)]/40 bg-[var(--bun-surface-solid)] hover:border-[#059669] hover:text-[#059669] text-xs font-bold transition-colors cursor-pointer"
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
            <div className="border-b border-[var(--bun-border)]/25 pb-3">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                03 / PRESET COLLECTIONS
              </div>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl mt-0.5">
                Template Collections
              </h2>
              <p className="text-xs sm:text-sm text-[var(--bun-text-secondary)]">
                Start from clean, customizable presets — zero watermarks on export.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {TEMPLATE_COLLECTIONS.map((col, idx) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => {
                    setActiveView(col.category);
                    handleNavigateSection('tools-grid');
                  }}
                  className="group text-left bun-card bun-card-interactive p-4 space-y-3 cursor-pointer"
                >
                  <div className="border border-[var(--bun-border)]/25 bg-[var(--bun-surface-muted)] p-3 space-y-3">
                    <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                      <span className="text-[#059669]">
                        {String(idx + 1).padStart(2, '0')} · {col.count} PRESETS
                      </span>
                      <span className="text-[var(--bun-text-secondary)]">{col.aspect}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#059669]" />
                      <span className="font-display font-extrabold text-sm group-hover:text-[#059669] transition-colors">
                        {col.title}
                      </span>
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
            className="bun-card p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 scroll-mt-20"
          >
            <div className="space-y-2">
              <div className="w-8 h-8 border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] flex items-center justify-center">
                <Lock className="w-4 h-4 text-[#059669]" />
              </div>
              <h3 className="font-display font-extrabold text-base">Zero accounts. Zero paywalls.</h3>
              <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                No login walls, no subscriptions, and no watermarks on your exports. Open any tool and ship.
              </p>
            </div>
            <div className="space-y-2">
              <div className="w-8 h-8 border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] flex items-center justify-center">
                <HardDrive className="w-4 h-4 text-[#059669]" />
              </div>
              <h3 className="font-display font-extrabold text-base">Your files stay on your device</h3>
              <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                All OCR, PDF redaction, image, video, audio, and local AI processing runs inside your browser tab.
              </p>
            </div>
            <div className="space-y-2">
              <div className="w-8 h-8 border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] flex items-center justify-center">
                <Github className="w-4 h-4 text-[#059669]" />
              </div>
              <h3 className="font-display font-extrabold text-base">Open source &amp; transparent</h3>
              <p className="text-xs leading-relaxed text-[var(--bun-text-secondary)]">
                MIT licensed on{' '}
                <a
                  href="https://github.com/CoderSufiyan/makebun.site"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline underline-offset-2 hover:text-[#059669]"
                >
                  GitHub
                </a>
                . Inspect every line, self-host anywhere, or contribute a new browser-local tool.
              </p>
            </div>
          </section>

          {/* BIG OPEN SOURCE CALLOUT BANNER */}
          <section className="bun-card bg-[var(--bun-surface-muted)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#059669] flex items-center gap-1.5">
                <Github className="w-3.5 h-3.5" />
                MIT OPEN SOURCE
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
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#141414] text-white text-sm font-bold hover:opacity-90 transition-opacity"
              >
                <Github className="w-4 h-4" />
                <span>Star on GitHub</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#059669] text-white text-xs font-extrabold">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {stars !== null ? stars.toLocaleString() : '0'}
                </span>
              </a>
              <a
                href="https://github.com/CoderSufiyan/makebun.site/blob/main/CONTRIBUTING.md"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-3 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:border-[#059669] text-sm font-bold transition-colors"
              >
                <span>Contribute</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </section>

          {/* FOOTER */}
          <footer className="pt-6 pb-10 border-t-[1.5px] border-[var(--bun-border)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--bun-text-secondary)]">
            <div className="flex items-center gap-2.5">
              <MakebunLogo className="w-5 h-5 border border-[var(--bun-border)]" />
              <span className="font-display font-extrabold text-sm text-[var(--bun-text)]">
                MAKEBUN
              </span>
              <span>·</span>
              <span>100% browser-local creative studio</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={handleOpenChangelog}
                className="font-bold underline underline-offset-2 text-[var(--bun-text)] hover:text-[#059669] cursor-pointer"
              >
                Changelog
              </button>
              <a
                href="https://github.com/CoderSufiyan/makebun.site"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold underline underline-offset-2 text-[var(--bun-text)] hover:text-[#059669]"
              >
                Open Source (MIT)
              </a>
              <button
                type="button"
                onClick={handleOpenContact}
                className="font-bold underline underline-offset-2 text-[var(--bun-text)] hover:text-[#059669] cursor-pointer"
              >
                Contact / DM on X
              </button>
            </div>
          </footer>
          </div>
        </main>
        )}
      </div>

      {/* Global Drag-and-Drop Overlay */}
      {globalDragActive && (
        <div className="fixed inset-0 z-50 bg-[#141414]/80 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="bg-[var(--bun-bg)] border-2 border-[#059669] p-8 sm:p-10 max-w-md text-center space-y-2.5">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#059669]">
              100% BROWSER-LOCAL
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
