import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Redo2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { ToolIcon } from '@/components/ui/ToolIcon';
import { useToolWorkspace } from './ToolWorkspaceContext';

interface EditorShellProps {
  tool: ToolDefinition;
  onBack: () => void;
  onUploadFile?: (file: File) => void;
  acceptFiles?: string;
  uploadLabel?: string;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  exportLabel?: string;
  isExporting?: boolean;
  onExport?: () => void;
  onCopyImage?: () => void;
  copyImageLabel?: string;
  copiedImage?: boolean;
  statusMessage?: string | null;
  savedIndicator?: string | null;
  onReset?: () => void;
  controls: React.ReactNode;
  children: React.ReactNode;
}

export const EditorShell: React.FC<EditorShellProps> = ({
  tool,
  onBack,
  onUploadFile,
  acceptFiles = 'image/*',
  uploadLabel = 'Upload Image',
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  exportLabel = 'Export',
  isExporting = false,
  onExport,
  onCopyImage,
  copyImageLabel = 'Copy Image',
  copiedImage = false,
  statusMessage,
  savedIndicator,
  onReset,
  controls,
  children,
}) => {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [justExported, setJustExported] = useState(false);
  const { resetTool, openSearch } = useToolWorkspace();

  const handleReset = () => {
    setJustExported(false);
    if (onReset) onReset();
    else resetTool();
  };

  const handleExportClick = async () => {
    if (!onExport) return;
    await Promise.resolve(onExport());
    setJustExported(true);
  };

  return (
    <div className="bun-workspace min-h-[calc(100vh-4rem)] flex flex-col bg-[var(--bun-bg)] text-[var(--bun-text)]">
      {/* Top Studio Bar */}
      <header className="sticky top-[58px] z-20 h-14 px-3 sm:px-6 bg-[var(--bun-surface-solid)] border-b border-[var(--bun-border)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-lg border border-[var(--bun-border)] bg-[var(--bun-bg)] hover:border-[#059669] hover:text-[#059669] shrink-0 transition-colors cursor-pointer"
            aria-label="Back to Makebun home"
            title="Back to all tools"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="w-8 h-8 rounded-lg border border-[var(--bun-border)] bg-[var(--bun-surface-muted)] flex items-center justify-center shrink-0 text-[#059669]">
            <ToolIcon name={tool.icon} className="w-4 h-4" />
          </div>

          <div className="min-w-0">
            <h1 className="font-display font-bold text-sm sm:text-base truncate">
              {tool.name}
            </h1>
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium text-[var(--bun-text-secondary)]">
              <span>100% Browser-Local</span>
              {savedIndicator && (
                <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold">
                  <Check className="w-3 h-3" /> {savedIndicator}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {(onUndo || onRedo) && (
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="p-2 rounded-lg border border-[var(--bun-border)] bg-[var(--bun-bg)] disabled:opacity-35 hover:border-[#059669] cursor-pointer"
                aria-label="Undo"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                className="p-2 rounded-lg border border-[var(--bun-border)] bg-[var(--bun-bg)] disabled:opacity-35 hover:border-[#059669] cursor-pointer"
                aria-label="Redo"
                title="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {onUploadFile && (
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bun-bg)] border border-[var(--bun-border)] hover:border-[#059669] text-xs font-semibold cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{uploadLabel}</span>
              <input
                type="file"
                accept={acceptFiles}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadFile(f);
                  e.target.value = '';
                }}
              />
            </label>
          )}

          {/* Mobile settings trigger */}
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className="lg:hidden p-2 rounded-lg border border-[var(--bun-border)] bg-[#059669] text-white"
            aria-label="Open editor settings"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={openSearch}
            className="hidden md:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--bun-bg)] border border-[var(--bun-border)] hover:border-[#059669] text-xs font-semibold transition-colors cursor-pointer"
            title="Switch tool (⌘K)"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Switch</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-[var(--bun-bg)] border border-[var(--bun-border)] hover:border-[#059669] text-xs font-semibold transition-colors cursor-pointer"
            title="Start over / clear current file"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Start Over</span>
          </button>

          {onCopyImage && (
            <button
              type="button"
              onClick={onCopyImage}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-[var(--bun-surface-solid)] border border-[var(--bun-border)] hover:border-[#059669] hover:text-[#059669] text-xs font-semibold transition-colors cursor-pointer"
              title="Copy redacted image to clipboard"
            >
              {copiedImage ? (
                <Check className="w-3.5 h-3.5 text-[#059669]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedImage ? 'Copied!' : copyImageLabel}</span>
            </button>
          )}

          {onExport && (
            <button
              type="button"
              onClick={() => void handleExportClick()}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#059669] text-white text-xs font-bold hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Exporting...' : exportLabel}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Center Canvas Area */}
        <div className="flex-1 min-w-0 p-3 sm:p-6 flex flex-col items-center justify-center bun-dot-grid relative overflow-auto">
          {justExported && (
            <div className="mb-3 flex flex-wrap items-center gap-2.5 px-4 py-2 rounded-xl bg-[var(--bun-surface-solid)] border border-[#16A34A] text-xs font-semibold shadow-sm">
              <Check className="w-4 h-4 text-[#16A34A]" />
              <span>Done! File downloaded.</span>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] text-white px-2.5 py-1 text-[11px] font-semibold hover:opacity-90 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Start New / Reset
              </button>
            </div>
          )}
          {statusMessage && (
            <div className="mb-4 px-4 py-1.5 rounded-full bg-[var(--bun-surface-solid)] border border-[var(--bun-border)] text-xs font-medium text-[var(--bun-text-secondary)] shadow-sm">
              {statusMessage}
            </div>
          )}
          <div className="w-full flex items-center justify-center">{children}</div>
        </div>

        {/* Desktop Right Inspector */}
        <aside className="hidden lg:block w-80 xl:w-88 shrink-0 border-l border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-5 overflow-y-auto max-h-[calc(100vh-3.5rem)]">
          <div className="space-y-4">{controls}</div>
        </aside>
      </div>

      {/* Mobile Bottom Sheet for Settings */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div className="relative z-10 rounded-t-2xl bg-[var(--bun-surface-solid)] border-t border-[var(--bun-border)] p-5 max-h-[78vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <span className="font-display font-extrabold text-base">
                Editor Settings
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1.5 hover:bg-[var(--bun-surface-muted)]"
                aria-label="Close settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-4">{controls}</div>
          </div>
        </div>
      )}
    </div>
  );
};
