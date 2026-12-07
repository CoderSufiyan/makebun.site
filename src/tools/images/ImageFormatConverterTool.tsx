import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import { Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  canvasToBlob,
  downloadBlob,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

interface QueuedImg {
  id: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

export const ImageFormatConverterTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [items, setItems] = useState<QueuedImg[]>([]);
  const [targetFormat, setTargetFormat] = useState<'image/webp' | 'image/png' | 'image/jpeg'>('image/webp');
  const [quality, setQuality] = useState(88);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop 1 or 20+ images to convert between PNG, JPEG, and WebP locally.'
  );

  const addFiles = async (files: File[]) => {
    const valid = files.filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) return;
    const loaded: QueuedImg[] = [];
    for (const file of valid) {
      try {
        const img = await loadImageFromFile(file);
        loaded.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
        });
      } catch {
        // skip invalid image
      }
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded]);
      setStatusMessage(`Queued ${loaded.length} image(s) for batch conversion.`);
    }
  };

  useEffect(() => {
    if (initialFile) void addFiles([initialFile]);
  }, [initialFile]);

  const ext = targetFormat === 'image/png' ? 'png' : targetFormat === 'image/jpeg' ? 'jpg' : 'webp';

  const convertOne = async (item: QueuedImg): Promise<Blob> => {
    const img = await loadImageFromFile(item.file);
    const canvas = document.createElement('canvas');
    canvas.width = item.width;
    canvas.height = item.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    if (targetFormat === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    return canvasToBlob(canvas, targetFormat === 'image/png' ? 'png' : targetFormat === 'image/jpeg' ? 'jpeg' : 'webp', quality / 100);
  };

  const handleExportAll = async () => {
    if (items.length === 0) return;
    setIsExporting(true);
    try {
      if (items.length === 1) {
        const blob = await convertOne(items[0]);
        const base = items[0].file.name.replace(/\.[^.]+$/, '');
        downloadBlob(blob, `${base}.${ext}`);
        setStatusMessage(`Converted ${base}.${ext} (${formatFileSize(blob.size)}).`);
      } else {
        const zip = new JSZip();
        for (const it of items) {
          const blob = await convertOne(it);
          const base = it.file.name.replace(/\.[^.]+$/, '');
          zip.file(`${base}.${ext}`, blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, `converted-${ext}-bundle.zip`);
        setStatusMessage(`Exported ${items.length} ${ext.toUpperCase()} images as ZIP.`);
      }
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      onUploadFile={(file) => void addFiles([file])}
      exportLabel={items.length > 1 ? `Download All as ZIP (${items.length})` : `Download .${ext.toUpperCase()}`}
      isExporting={isExporting}
      onExport={items.length > 0 ? handleExportAll : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="Target Format">
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'image/webp', label: 'WebP' },
                { id: 'image/png', label: 'PNG' },
                { id: 'image/jpeg', label: 'JPEG' },
              ] as const).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setTargetFormat(fmt.id)}
                  className={`rounded-none border py-2 text-xs font-bold ${
                    targetFormat === fmt.id
                      ? 'border-[var(--bun-border)] bg-[#111111] text-white'
                      : 'border-[#E4E4E2] bg-white text-[#111111]'
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
            {targetFormat !== 'image/png' && (
              <div className="mt-3">
                <RangeControl
                  label="Quality"
                  value={quality}
                  min={40}
                  max={100}
                  onChange={setQuality}
                  unit="%"
                />
              </div>
            )}
          </ControlSection>
        </div>
      }
    >
      {items.length === 0 ? (
        <ToolDropzoneCard
          accept="image/*"
          multiple
          title="Drop images to convert formats"
          subtitle="Convert 20+ PNG, JPEG, or WebP files at once and download as a ZIP."
          onFileSelect={(file) => void addFiles([file])}
          onFilesSelect={(files) => void addFiles(files)}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#111111]">{items.length} image(s) queued</span>
            <label className="cursor-pointer rounded-none border border-[var(--bun-border)] bg-white px-3 py-1.5 text-xs font-bold text-[#111111]">
              + Add More Images
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && void addFiles(Array.from(e.target.files))}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-center gap-3 rounded-none border-2 border-[var(--bun-border)] bg-white p-2.5 shadow-[2px_2px_0px_0px_#111111]"
              >
                <img
                  src={it.previewUrl}
                  alt={it.file.name}
                  className="h-12 w-12 rounded-none object-cover border border-[#E4E4E2]"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-[#111111]">{it.file.name}</div>
                  <div className="font-mono text-[10px] text-[#666666]">
                    {it.width}×{it.height} · {formatFileSize(it.file.size)} → .{ext}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                  className="p-1 text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
