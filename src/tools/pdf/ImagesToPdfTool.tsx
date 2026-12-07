import React, { useEffect, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowDown, ArrowUp, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

interface QueuedImage {
  id: string;
  name: string;
  size: number;
  width: number;
  height: number;
  previewUrl: string;
  file: File;
}

type PageSizePreset = 'fit' | 'a4' | 'letter';

export const ImagesToPdfTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [pageSize, setPageSize] = useState<PageSizePreset>('a4');
  const [margin, setMargin] = useState(24);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop multiple PNG, JPG, or WebP images to bundle into one PDF.'
  );

  const addImages = async (files: FileList | File[]) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setStatusMessage('Please select image files (PNG, JPG, WebP).');
      return;
    }
    const added: QueuedImage[] = [];
    for (const file of valid) {
      try {
        const img = await loadImageFromFile(file);
        added.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          size: file.size,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          previewUrl: URL.createObjectURL(file),
          file,
        });
      } catch {
        // skip invalid image
      }
    }
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added]);
      setStatusMessage(`Added ${added.length} image(s) to PDF queue.`);
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void addImages([initialFile]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleExport = async () => {
    if (images.length === 0) {
      setStatusMessage('Add at least one image first.');
      return;
    }
    setIsExporting(true);
    try {
      const pdf = await PDFDocument.create();
      for (const item of images) {
        const img = await loadImageFromFile(item.file);
        const c = document.createElement('canvas');
        c.width = img.naturalWidth || img.width;
        c.height = img.naturalHeight || img.height;
        c.getContext('2d')?.drawImage(img, 0, 0);
        const pngBlob = await canvasToBlob(c, 'png', 1);
        const pngBytes = await pngBlob.arrayBuffer();
        const embedded = await pdf.embedPng(pngBytes);

        let pageW = embedded.width + margin * 2;
        let pageH = embedded.height + margin * 2;
        if (pageSize === 'a4') {
          pageW = 595.28;
          pageH = 841.89;
        } else if (pageSize === 'letter') {
          pageW = 612;
          pageH = 792;
        }

        const page = pdf.addPage([pageW, pageH]);
        const availW = Math.max(20, pageW - margin * 2);
        const availH = Math.max(20, pageH - margin * 2);
        const scale = Math.min(availW / embedded.width, availH / embedded.height);
        const drawW = embedded.width * scale;
        const drawH = embedded.height * scale;

        page.drawImage(embedded, {
          x: (pageW - drawW) / 2,
          y: (pageH - drawH) / 2,
          width: drawW,
          height: drawH,
        });
      }
      const bytes = await pdf.save({ useObjectStreams: true });
      const blob = new Blob([bytes], { type: 'application/pdf' });
      downloadBlob(blob, 'makebun-images.pdf');
      setStatusMessage(`Created PDF with ${images.length} pages (${formatFileSize(blob.size)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Page Size">
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'a4', label: 'A4' },
              { id: 'letter', label: 'Letter' },
              { id: 'fit', label: 'Fit Image' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPageSize(p.id)}
              className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                pageSize === p.id
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </ControlSection>
      <ControlSection title="Margins">
        <RangeControl
          label="Page Margin"
          value={margin}
          min={0}
          max={72}
          unit="px"
          onChange={setMargin}
        />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void addImages([f])}
      acceptFiles="image/*"
      exportLabel={`Export ${images.length || ''} Page PDF`.trim()}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <div className="w-full max-w-2xl bg-[var(--bun-surface)] border-[1.5px] border-[var(--bun-border)] rounded-none p-6 bun-shadow-md space-y-5">
        <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-none border-2 border-dashed border-[var(--bun-border)]/40 bg-[var(--bun-surface-muted)] cursor-pointer hover:border-[var(--bun-border)] transition-colors text-center">
          <Upload className="w-7 h-7" />
          <p className="font-display font-bold text-sm">Drop multiple images to combine into PDF</p>
          <p className="text-xs text-[var(--bun-text-secondary)]">
            PNG, JPG, WebP — reorder pages before downloading
          </p>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void addImages(e.target.files);
              e.target.value = '';
            }}
          />
        </label>

        {images.length > 0 && (
          <div className="space-y-2">
            {images.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.previewUrl}
                    alt={item.name}
                    className="w-10 h-10 rounded-none object-cover border border-[var(--bun-border)]/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[var(--bun-text-secondary)]">
                      Page {idx + 1} · {item.width}×{item.height} · {formatFileSize(item.size)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveImage(idx, -1)}
                    className="p-1.5 rounded-none hover:bg-[var(--bun-surface)]"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveImage(idx, 1)}
                    className="p-1.5 rounded-none hover:bg-[var(--bun-surface)]"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(item.previewUrl);
                      setImages((prev) => prev.filter((x) => x.id !== item.id));
                    }}
                    className="p-1.5 rounded-none hover:bg-red-100 text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </EditorShell>
  );
};
