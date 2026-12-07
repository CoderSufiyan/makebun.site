import React, { useRef, useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  FileUp,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { TOOL_REGISTRY } from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';
import { inspectFileLocally, type FileInspection } from '@/engines/inspector/fileInspector';

interface UniversalDropCardProps {
  onSelectTool: (tool: ToolDefinition, file?: File) => void;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
  externalFile?: File | null;
}

export const UniversalDropCard: React.FC<UniversalDropCardProps> = ({
  onSelectTool,
  fileInputRef: externalRef,
  externalFile,
}) => {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const inputRef = externalRef ?? internalRef;

  const [isDragging, setIsDragging] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspection, setInspection] = useState<FileInspection | null>(null);
  const [pasteHint, setPasteHint] = useState<string | null>(null);

  const clearInspection = () => {
    if (inspection?.previewUrl) {
      URL.revokeObjectURL(inspection.previewUrl);
    }
    setInspection(null);
  };

  useEffect(() => {
    return () => {
      if (inspection?.previewUrl) URL.revokeObjectURL(inspection.previewUrl);
    };
  }, [inspection]);

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setPasteHint(null);
    setIsInspecting(true);
    try {
      const result = await inspectFileLocally(file);
      setInspection((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return result;
      });
    } finally {
      setIsInspecting(false);
    }
  };

  useEffect(() => {
    if (externalFile) {
      void handleFile(externalFile);
    }
  }, [externalFile]);

  // Global paste listener so Cmd/Ctrl+V works anywhere on the landing page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) {
            void handleFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const handlePasteClick = async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const ext = imgType.split('/')[1] || 'png';
            void handleFile(new File([blob], `clipboard.${ext}`, { type: imgType }));
            return;
          }
        }
      }
      setPasteHint('Press ⌘V / Ctrl+V with an image or file copied');
    } catch {
      setPasteHint('Press ⌘V / Ctrl+V to paste directly from clipboard');
    }
  };

  const suggestedTools = inspection
    ? inspection.suggestedToolIds
        .map((id) => TOOL_REGISTRY.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t))
    : [];

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFile(e.dataTransfer.files?.[0]);
      }}
      className={`bun-card rounded-2xl p-5 sm:p-6 relative transition-all ${
        isDragging ? 'scale-[1.01] ring-2 ring-violet-500 border-violet-500/50' : ''
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {/* Top right badge */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div
          className={`w-11 h-11 rounded-2xl bg-violet-600 text-white shadow-sm flex items-center justify-center transition-transform ${
            isDragging ? 'scale-110' : ''
          }`}
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </div>

        <span className="px-2.5 py-1 rounded-full bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/20 text-[10px] font-bold uppercase tracking-wider">
          Instant Local Inspector
        </span>
      </div>

      {!inspection ? (
        <div className="space-y-3">
          <div>
            <h3 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight">
              {isInspecting ? 'Inspecting Locally...' : 'Drop Anything or Press ⌘V'}
            </h3>
            <p className="text-xs sm:text-sm font-medium text-[var(--bun-text-secondary)] mt-1">
              Instant EXIF/GPS leak scan, PDF metadata &amp; OCR check, and 1-click studio actions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
              + Drop File
            </button>

            <button
              type="button"
              onClick={handlePasteClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bun-surface-muted)] text-[var(--bun-text)] border border-[var(--bun-border)] text-xs font-bold hover:border-violet-500/40 transition-colors"
            >
              <Clipboard className="w-3.5 h-3.5" />
              Paste
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bun-surface)] border border-[var(--bun-border)] text-[10px]">
                ⌘V
              </kbd>
            </button>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 sm:ml-auto">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              0 KB uploaded
            </span>
          </div>

          {pasteHint && (
            <p className="text-[11px] font-bold text-[#171717]/80 pt-0.5">{pasteHint}</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3 bg-white border-[1.5px] border-[#242424] rounded-xl p-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {inspection.previewUrl && (
                <img
                  src={inspection.previewUrl}
                  alt={inspection.name}
                  className="w-12 h-12 rounded-lg border border-[#242424] object-cover shrink-0 bg-[#FAF7F2]"
                />
              )}
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-extrabold truncate">{inspection.name}</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#242424]/30 text-[10px] font-bold">
                    {inspection.kindLabel}
                  </span>
                  {inspection.specs.map((spec) => (
                    <span
                      key={spec}
                      className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#242424]/30 text-[10px] font-bold"
                    >
                      {spec}
                    </span>
                  ))}
                  {inspection.warnings.map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FED7AA] border border-[#242424] text-[10px] font-extrabold text-[#9A3412]"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      {w}
                    </span>
                  ))}
                  {inspection.cleanBadge && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#D5EFD8] border border-[#242424] text-[10px] font-extrabold text-[#166534]">
                      <CheckCircle2 className="w-3 h-3" />
                      {inspection.cleanBadge}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearInspection}
              className="p-1.5 rounded-lg hover:bg-[#FAF7F2] border border-[#242424]/30 shrink-0"
              aria-label="Clear file"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              1-Click Actions for this file:
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestedTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool, inspection.file)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-[1.5px] border-[#242424] text-xs font-bold bun-btn ${ACCENT_BG[tool.color]}`}
                >
                  <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                  {tool.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
