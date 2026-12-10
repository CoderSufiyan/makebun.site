import React, { useRef, useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clipboard,
  FileUp,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { TOOL_REGISTRY } from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import { ToolIcon } from '@/components/ui/ToolIcon';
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

  // Global paste listener so Cmd/Ctrl+V works anywhere on the page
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
      className="h-full flex flex-col justify-between gap-4"
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {/* Inspector Header */}
      <div className="flex items-center justify-between text-xs font-semibold border-b border-[var(--bun-border)] pb-2.5">
        <span>Instant File Inspector</span>
        <span className="hidden sm:inline font-mono text-[11px] text-[#059669]">⌘V to paste</span>
        <span className="sm:hidden text-[11px] text-[#059669]">Tap to attach</span>
      </div>

      {!inspection ? (
        <div
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--bun-border)] bg-[var(--bun-surface-solid)] px-6 py-10 sm:p-10 text-center space-y-4 transition-colors cursor-pointer ${
            isDragging ? 'border-[#059669] bg-[#059669]/5' : 'hover:border-[#059669]'
          }`}
        >
          <div className="space-y-1.5">
            <h3 className="font-display font-extrabold text-xl sm:text-lg">
              {isInspecting ? 'Inspecting Locally...' : 'Drop or attach any file'}
            </h3>
            <p className="text-xs text-[var(--bun-text-secondary)] max-w-sm mx-auto leading-relaxed">
              Instant EXIF/GPS check, PDF metadata, OCR scan &amp; 1-click tools — 0 KB uploaded.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center justify-center gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-lg bg-[#059669] text-white text-xs font-bold hover:opacity-95 transition-opacity cursor-pointer shadow-sm"
            >
              <FileUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              Attach / Choose File
            </button>

            <button
              type="button"
              onClick={handlePasteClick}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] text-xs font-semibold hover:border-[#059669] transition-colors cursor-pointer"
            >
              <Clipboard className="w-3.5 h-3.5" />
              Paste ⌘V
            </button>
          </div>

          {pasteHint && (
            <p className="text-[11px] font-semibold text-[#059669]">{pasteHint}</p>
          )}
        </div>
      ) : (
        <div className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {inspection.previewUrl && (
                <img
                  src={inspection.previewUrl}
                  alt={inspection.name}
                  className="w-12 h-12 border border-[var(--bun-border)] object-cover shrink-0 bg-white"
                />
              )}
              <div className="min-w-0 space-y-1.5">
                <div className="text-xs font-extrabold truncate">{inspection.name}</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 font-mono text-[10px] font-bold border border-[var(--bun-border)]/30 bg-[var(--bun-surface-muted)]">
                    {inspection.kindLabel}
                  </span>
                  {inspection.specs.map((spec) => (
                    <span
                      key={spec}
                      className="px-1.5 py-0.5 font-mono text-[10px] font-bold border border-[var(--bun-border)]/30 bg-[var(--bun-surface-muted)]"
                    >
                      {spec}
                    </span>
                  ))}
                  {inspection.warnings.map((w) => (
                    <span
                      key={w}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#059669] text-white font-mono text-[10px] font-bold"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      {w}
                    </span>
                  ))}
                  {inspection.cleanBadge && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-600 text-white font-mono text-[10px] font-bold">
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
              className="p-1.5 border border-[var(--bun-border)]/30 hover:border-[#059669] shrink-0 cursor-pointer"
              aria-label="Clear file"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--bun-border)]/20">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 text-[#059669]">
              <Sparkles className="w-3 h-3" />
              1-Click Actions for this file:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestedTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool, inspection.file)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] hover:bg-[#059669] hover:text-white hover:border-[#059669] text-xs font-bold transition-colors cursor-pointer"
                >
                  <ToolIcon name={tool.icon} className="w-3.5 h-3.5" />
                  {tool.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom 3-Column Monospace Metrics */}
      <div className="grid grid-cols-3 border-t border-[var(--bun-border)] pt-3 font-mono">
        <div>
          <div className="text-lg sm:text-xl font-extrabold">{TOOL_REGISTRY.length}</div>
          <div className="text-[10px] uppercase text-[var(--bun-text-secondary)]">Tools Ready</div>
        </div>
        <div>
          <div className="text-lg sm:text-xl font-extrabold">0 KB</div>
          <div className="text-[10px] uppercase text-[var(--bun-text-secondary)]">Uploaded</div>
        </div>
        <div>
          <div className="text-lg sm:text-xl font-extrabold text-[#059669]">MIT</div>
          <div className="text-[10px] uppercase text-[var(--bun-text-secondary)]">Open Source</div>
        </div>
      </div>
    </div>
  );
};
