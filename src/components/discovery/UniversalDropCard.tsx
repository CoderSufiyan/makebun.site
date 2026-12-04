import React, { useRef, useState, useEffect } from 'react';
import { Clipboard, FileUp, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { TOOL_REGISTRY } from '@/data/toolRegistry';
import type { ToolDefinition } from '@/types/tool';
import { ACCENT_BG, ToolIcon } from '@/components/ui/ToolIcon';

interface UniversalDropCardProps {
  onSelectTool: (tool: ToolDefinition, file?: File) => void;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
}

interface DetectedFile {
  file: File;
  name: string;
  sizeLabel: string;
  kindLabel: string;
  suggestedTools: ToolDefinition[];
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function detectToolsForFile(file: File): DetectedFile {
  const type = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  let ids: string[] = [];
  let kindLabel = 'Creative File';

  if (type === 'application/pdf' || ext === 'pdf') {
    kindLabel = 'PDF Document';
    ids = ['merge-pdf', 'pdf-to-images', 'split-pdf', 'sign-pdf'];
  } else if (type === 'image/svg+xml' || ext === 'svg') {
    kindLabel = 'SVG Vector';
    ids = ['favicon-pack-generator', 'logo-animator', 'screenshot-beautifier', 'gradient-text'];
  } else if (type.startsWith('image/')) {
    kindLabel = ext ? `${ext.toUpperCase()} Image` : 'Image';
    ids = [
      'image-compressor',
      'screenshot-blur',
      'carousel-splitter',
      'favicon-pack-generator',
    ];
  } else if (type.startsWith('video/') || ['mp4', 'webm', 'mov'].includes(ext)) {
    kindLabel = ext ? `${ext.toUpperCase()} Video` : 'Video';
    ids = [
      'video-compressor',
      'video-trimmer',
      'video-to-gif',
      'animated-captions',
    ];
  } else if (type.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg'].includes(ext)) {
    kindLabel = ext ? `${ext.toUpperCase()} Audio` : 'Audio';
    ids = ['automatic-transcription', 'subtitle-editor'];
  } else {
    ids = ['screenshot-beautifier', 'presentation-maker', 'video-trimmer'];
  }

  const suggestedTools = TOOL_REGISTRY.filter((t) => ids.includes(t.id));

  return {
    file,
    name: file.name || 'Pasted asset',
    sizeLabel: formatBytes(file.size),
    kindLabel,
    suggestedTools,
  };
}

export const UniversalDropCard: React.FC<UniversalDropCardProps> = ({
  onSelectTool,
  fileInputRef: externalRef,
}) => {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const inputRef = externalRef ?? internalRef;

  const [isDragging, setIsDragging] = useState(false);
  const [detected, setDetected] = useState<DetectedFile | null>(null);
  const [pasteHint, setPasteHint] = useState<string | null>(null);

  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    setPasteHint(null);
    setDetected(detectToolsForFile(file));
  };

  // Global paste listener so Cmd/Ctrl+V works anywhere on the landing page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) {
            handleFile(file);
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
            handleFile(new File([blob], `clipboard.${ext}`, { type: imgType }));
            return;
          }
        }
      }
      setPasteHint('Press ⌘V / Ctrl+V with an image or file copied');
    } catch {
      setPasteHint('Press ⌘V / Ctrl+V to paste directly from clipboard');
    }
  };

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
        handleFile(e.dataTransfer.files?.[0]);
      }}
      className={`bun-card bun-stripes rounded-2xl p-5 sm:p-6 bg-[#FFE58F] text-[#171717] relative transition-transform ${
        isDragging ? 'scale-[1.01] ring-4 ring-[#C9A7F5]' : ''
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {/* Top right badge */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div
          className={`w-12 h-12 rounded-xl bg-white border-[1.5px] border-[#242424] bun-shadow-sm flex items-center justify-center transition-transform ${
            isDragging ? 'rotate-0 scale-110' : '-rotate-3'
          }`}
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </div>

        <span className="px-2.5 py-1 rounded-lg bg-white border-[1.5px] border-[#242424] text-[10px] font-extrabold uppercase tracking-wider bun-shadow-sm">
          Universal Drop
        </span>
      </div>

      {!detected ? (
        <div className="space-y-3">
          <div>
            <h3 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight uppercase">
              Drop Anything
            </h3>
            <p className="text-xs sm:text-sm font-semibold text-[#171717]/80 mt-0.5">
              Screenshots, videos, audio, or SVGs — we’ll route you to the right studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#242424] text-white text-xs font-bold bun-btn"
            >
              <FileUp className="w-3.5 h-3.5" />
              Choose file
            </button>

            <button
              type="button"
              onClick={handlePasteClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#171717] text-xs font-bold bun-btn"
            >
              <Clipboard className="w-3.5 h-3.5" />
              Paste
              <kbd className="px-1 py-0.5 rounded bg-[#FAF7F2] border border-[#242424]/40 text-[10px]">
                ⌘V
              </kbd>
            </button>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#171717]/75 sm:ml-auto">
              <span className="w-2 h-2 rounded-full bg-[#242424]" />
              Nothing leaves this device
            </span>
          </div>

          {pasteHint && (
            <p className="text-[11px] font-bold text-[#171717]/80 pt-0.5">
              {pasteHint}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 bg-white border-[1.5px] border-[#242424] rounded-xl p-2.5">
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate">{detected.name}</div>
              <div className="text-[11px] font-semibold text-[#626262]">
                {detected.kindLabel} · {detected.sizeLabel} · Inspected locally
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDetected(null)}
              className="p-1.5 rounded-lg hover:bg-[#FAF7F2] border border-[#242424]/30 shrink-0"
              aria-label="Clear file"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Best tools for this file:
            </div>
            <div className="flex flex-wrap gap-2">
              {detected.suggestedTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectTool(tool, detected.file)}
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
