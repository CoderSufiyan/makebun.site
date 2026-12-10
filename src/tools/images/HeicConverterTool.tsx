import React, { useEffect, useState } from 'react';
import heic2any from 'heic2any';
import JSZip from 'jszip';
import { CheckCircle2, Download, Image as ImageIcon, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { downloadBlob, formatFileSize } from '@/engines/export-engine/imageExport';

interface ConvertedItem {
  id: string;
  originalName: string;
  originalSize: number;
  outName: string;
  outBlob: Blob;
  previewUrl: string;
}

export const HeicConverterTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [quality, setQuality] = useState(90);
  const [results, setResults] = useState<ConvertedItem[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop iPhone .heic, .heif, or .avif photos to convert locally to JPG, PNG, or WebP.'
  );

  const addFiles = (incoming: File[]) => {
    setFiles((prev) => [...prev, ...incoming]);
    setResults([]);
    setStatusMessage(`Queued ${files.length + incoming.length} file(s). Click Convert All.`);
  };

  useEffect(() => {
    if (initialFile) addFiles([initialFile]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const convertAll = async () => {
    if (files.length === 0) return;
    setIsConverting(true);
    const out: ConvertedItem[] = [];
    const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';

    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        setStatusMessage(`Converting ${i + 1} of ${files.length}: ${f.name}...`);
        const isHeic = /\.(heic|heif)$/i.test(f.name) || f.type.includes('heic') || f.type.includes('heif');
        let blob: Blob;

        if (isHeic) {
          const converted = await heic2any({
            blob: f,
            toType: format === 'image/webp' ? 'image/png' : format,
            quality: quality / 100,
          });
          blob = Array.isArray(converted) ? converted[0] : converted;
          if (format === 'image/webp') {
            // Re-encode PNG blob to WebP via canvas
            const bmp = await createImageBitmap(blob);
            const c = document.createElement('canvas');
            c.width = bmp.width;
            c.height = bmp.height;
            c.getContext('2d')?.drawImage(bmp, 0, 0);
            blob = await new Promise<Blob>((res, rej) =>
              c.toBlob((b) => (b ? res(b) : rej(new Error('WebP encode failed'))), 'image/webp', quality / 100)
            );
          }
        } else {
          // AVIF / WebP / PNG / JPG via browser ImageBitmap + Canvas
          const bmp = await createImageBitmap(f);
          const c = document.createElement('canvas');
          c.width = bmp.width;
          c.height = bmp.height;
          c.getContext('2d')?.drawImage(bmp, 0, 0);
          blob = await new Promise<Blob>((res, rej) =>
            c.toBlob((b) => (b ? res(b) : rej(new Error('Encode failed'))), format, quality / 100)
          );
        }

        out.push({
          id: `${f.name}-${i}-${Date.now()}`,
          originalName: f.name,
          originalSize: f.size,
          outName: f.name.replace(/\.[^.]+$/, '') + `.${ext}`,
          outBlob: blob,
          previewUrl: URL.createObjectURL(blob),
        });
      }

      setResults(out);
      setStatusMessage(`Converted ${out.length} photo(s) locally with EXIF stripped!`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setIsConverting(false);
    }
  };

  const handleExportZip = async () => {
    if (results.length === 0) return;
    if (results.length === 1) {
      downloadBlob(results[0].outBlob, results[0].outName);
      return;
    }
    const zip = new JSZip();
    results.forEach((r) => zip.file(r.outName, r.outBlob));
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, 'converted-photos.zip');
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => addFiles([f])}
      acceptFiles=".heic,.heif,.avif,image/*"
      uploadLabel="Add Photos"
      exportLabel={
        results.length > 0
          ? results.length === 1
            ? 'Download Photo'
            : `Download ZIP (${results.length})`
          : 'Convert All'
      }
      isExporting={isConverting}
      onExport={
        results.length > 0
          ? () => void handleExportZip()
          : files.length > 0
          ? () => void convertAll()
          : undefined
      }
      onReset={
        files.length > 0
          ? () => {
              results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
              setFiles([]);
              setResults([]);
              setStatusMessage('Drop iPhone .heic, .heif, or .avif photos to convert locally.');
            }
          : undefined
      }
      statusMessage={statusMessage}
      controls={
        <div className="space-y-4">
          <ControlSection title="Output Format">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'image/jpeg', label: 'JPG' },
                  { id: 'image/png', label: 'PNG' },
                  { id: 'image/webp', label: 'WebP' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFormat(f.id);
                    setResults([]);
                  }}
                  className={`py-2 border-[1.5px] font-mono text-xs font-bold cursor-pointer ${
                    format === f.id
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-surface-solid)] border-[var(--bun-border)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </ControlSection>

          {format !== 'image/png' && (
            <ControlSection title="Compression Quality">
              <RangeControl
                label="Quality"
                value={quality}
                min={50}
                max={100}
                unit="%"
                onChange={(v) => {
                  setQuality(v);
                  setResults([]);
                }}
              />
            </ControlSection>
          )}
        </div>
      }
    >
      {files.length === 0 ? (
        <div className="p-6 max-w-2xl mx-auto">
          <ToolDropzoneCard
            title="Drop HEIC / HEIF / AVIF Photos"
            subtitle="Batch convert iPhone HEIC or AVIF images into clean JPG, PNG, or WebP 100% locally."
            accept=".heic,.heif,.avif,image/*"
            multiple
            onFileSelect={(f) => addFiles([f])}
            onFilesSelect={addFiles}
          />
        </div>
      ) : (
        <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold uppercase text-[#059669] flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4" /> {files.length} File(s) Queued
            </span>
            <button
              type="button"
              onClick={() => void convertAll()}
              disabled={isConverting}
              className="px-4 py-2 bg-[#059669] text-white font-mono text-xs font-bold uppercase cursor-pointer disabled:opacity-50"
            >
              {isConverting ? 'Converting...' : results.length > 0 ? 'Re-Convert All' : 'Convert All'}
            </button>
          </div>

          {results.length === 0 ? (
            <div className="space-y-2">
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between p-3 border border-[var(--bun-border)] bg-[var(--bun-surface-solid)] font-mono text-xs"
                >
                  <span>{f.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[var(--bun-text-secondary)]">{formatFileSize(f.size)}</span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {results.map((r) => (
                <div
                  key={r.id}
                  className="border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-surface-solid)] p-2.5 space-y-2"
                >
                  <img src={r.previewUrl} alt={r.outName} className="w-full h-36 object-cover bg-black/5" />
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-bold truncate flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                        {r.outName}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--bun-text-secondary)]">
                        {formatFileSize(r.outBlob.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadBlob(r.outBlob, r.outName)}
                      className="p-1.5 border border-[var(--bun-border)] hover:border-[#059669] cursor-pointer"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </EditorShell>
  );
};
