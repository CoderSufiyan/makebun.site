import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import {
  ControlSection,
  FormatScaleControls,
  RangeControl,
} from '@/components/editor/SharedControls';
import { createSampleScreenshotCanvas } from '@/engines/canvas-engine/canvasHelpers';
import {
  canvasToBlob,
  downloadBlob,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

export const ImageCompressorTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState('sample-image');
  const [originalBytes, setOriginalBytes] = useState<number>(0);
  const [compressedBytes, setCompressedBytes] = useState<number>(0);
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);

  const [format, setFormat] = useState<ImageExportFormat>('webp');
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState(1920);
  const [targetKb, setTargetKb] = useState<number | null>(null);
  const [isTargeting, setIsTargeting] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [showCompare, setShowCompare] = useState(false);
  const [originalUrl, setOriginalUrl] = useState<string>('');
  const [compressedUrl, setCompressedUrl] = useState<string>('');
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [isBatchExporting, setIsBatchExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSourceCanvas(off);
      setFileName(file.name.replace(/\.[a-z0-9]+$/i, ''));
      setOriginalBytes(file.size);
      setBatchFiles([]);
      setStatusMessage(`Loaded ${file.name} (${formatFileSize(file.size)})`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  const handleBatchSelect = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    if (imgs.length === 1) {
      await handleUpload(imgs[0]);
      return;
    }
    setBatchFiles(imgs);
    await handleUpload(imgs[0]);
    setBatchFiles(imgs);
    setStatusMessage(`Batch ready: ${imgs.length} images queued — click Download Batch (.zip).`);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  // Recompute compressed output live
  useEffect(() => {
    if (!sourceCanvas) return;
    let cancelled = false;
    const run = async () => {
      const targetW = Math.min(sourceCanvas.width, maxWidth);
      const targetH = Math.round((targetW / sourceCanvas.width) * sourceCanvas.height);

      const off = document.createElement('canvas');
      off.width = targetW;
      off.height = targetH;
      off.getContext('2d')?.drawImage(sourceCanvas, 0, 0, targetW, targetH);

      if (previewCanvasRef.current) {
        previewCanvasRef.current.width = targetW;
        previewCanvasRef.current.height = targetH;
        previewCanvasRef.current.getContext('2d')?.drawImage(off, 0, 0);
      }

      if (originalBytes === 0) {
        const baseline = await canvasToBlob(sourceCanvas, 'png', 1);
        if (!cancelled) setOriginalBytes(baseline.size);
      }

      const blob = await canvasToBlob(off, format, quality / 100);
      if (!cancelled) {
        setCompressedBlob(blob);
        setCompressedBytes(blob.size);
        setOriginalUrl(sourceCanvas.toDataURL('image/png'));
        setCompressedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [sourceCanvas, format, quality, maxWidth, originalBytes]);

  const savingsPct =
    originalBytes > 0
      ? Math.round(((originalBytes - compressedBytes) / originalBytes) * 100)
      : 0;

  const applyTargetKb = async (kb: number) => {
    if (!sourceCanvas) {
      setStatusMessage('Upload an image first.');
      return;
    }
    setIsTargeting(true);
    setTargetKb(kb);
    const targetBytes = kb * 1024;
    const outFormat: ImageExportFormat = format === 'png' ? 'webp' : format;
    if (format === 'png') setFormat('webp');

    try {
      let currentWidth = Math.min(sourceCanvas.width, maxWidth);
      let bestBlob: Blob | null = null;
      let bestQuality = 80;

      for (let scaleStep = 0; scaleStep < 4; scaleStep++) {
        const targetH = Math.round((currentWidth / sourceCanvas.width) * sourceCanvas.height);
        const off = document.createElement('canvas');
        off.width = currentWidth;
        off.height = targetH;
        off.getContext('2d')?.drawImage(sourceCanvas, 0, 0, currentWidth, targetH);

        let low = 8;
        let high = 96;
        for (let i = 0; i < 7; i++) {
          const mid = Math.round((low + high) / 2);
          const blob = await canvasToBlob(off, outFormat, mid / 100);
          if (blob.size <= targetBytes) {
            bestBlob = blob;
            bestQuality = mid;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }

        if (bestBlob && bestBlob.size <= targetBytes) {
          setMaxWidth(currentWidth);
          setQuality(bestQuality);
          setCompressedBlob(bestBlob);
          setCompressedBytes(bestBlob.size);
          setStatusMessage(
            `Hit ${formatFileSize(bestBlob.size)} (under ${kb} KB) at ${bestQuality}% quality.`
          );
          return;
        }
        currentWidth = Math.max(320, Math.round(currentWidth * 0.72));
      }

      setStatusMessage(`Compressed as small as possible — try lowering Max Width for < ${kb} KB.`);
    } finally {
      setIsTargeting(false);
    }
  };

  const handleExport = async () => {
    if (batchFiles.length > 1) {
      setIsBatchExporting(true);
      try {
        const zip = new JSZip();
        let totalIn = 0;
        let totalOut = 0;
        for (const f of batchFiles) {
          totalIn += f.size;
          const img = await loadImageFromFile(f);
          const iw = img.naturalWidth || img.width;
          const ih = img.naturalHeight || img.height;
          const tw = Math.min(iw, maxWidth);
          const th = Math.round((tw / iw) * ih);
          const off = document.createElement('canvas');
          off.width = tw;
          off.height = th;
          off.getContext('2d')?.drawImage(img, 0, 0, tw, th);
          const blob = await canvasToBlob(off, format, quality / 100);
          totalOut += blob.size;
          const base = f.name.replace(/\.[a-z0-9]+$/i, '') || 'image';
          zip.file(`${base}.${format}`, blob);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(zipBlob, `makebun-batch-${batchFiles.length}-images.zip`);
        setStatusMessage(
          `Batch compressed ${batchFiles.length} images: ${formatFileSize(totalIn)} → ${formatFileSize(totalOut)}`
        );
      } finally {
        setIsBatchExporting(false);
      }
      return;
    }
    if (!compressedBlob) return;
    const outName = `${fileName}-compressed.${format}`;
    downloadBlob(compressedBlob, outName);
    setStatusMessage(`Downloaded ${outName} (${formatFileSize(compressedBlob.size)})`);
  };

  const controls = (
    <>
      <ControlSection title="Compression Results">
        <div className="p-3 rounded-none bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Original</span>
            <span className="font-bold">{formatFileSize(originalBytes)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--bun-text-secondary)]">Compressed</span>
            <span className="font-bold">{formatFileSize(compressedBytes)}</span>
          </div>
          <div className="flex justify-between pt-1 border-t border-[var(--bun-border)]/20">
            <span className="font-bold">Savings</span>
            <span
              className={`font-extrabold ${
                savingsPct > 0 ? 'text-[#16A34A]' : 'text-[var(--bun-text)]'
              }`}
            >
              {savingsPct > 0 ? `-${savingsPct}%` : `${Math.abs(savingsPct)}% larger`}
            </span>
          </div>
        </div>
      </ControlSection>

      <ControlSection title="Target File Size (1-Click)">
        <div className="grid grid-cols-4 gap-1.5">
          {[50, 100, 200, 500].map((kb) => (
            <button
              key={kb}
              type="button"
              disabled={isTargeting}
              onClick={() => void applyTargetKb(kb)}
              className={`py-1.5 rounded-none text-[11px] font-bold border-[1.5px] transition-colors ${
                targetKb === kb
                  ? 'bg-[var(--bun-yellow)] border-[var(--bun-border)] text-[var(--bun-text)]'
                  : 'bg-[var(--bun-surface)] border-[var(--bun-border)]/30 text-[var(--bun-text-secondary)] hover:border-[var(--bun-border)]'
              }`}
            >
              &lt;{kb}KB
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[var(--bun-text-secondary)] mt-1.5">
          EXIF &amp; GPS metadata are automatically stripped on export.
        </p>
      </ControlSection>

      <ControlSection title="Output Format">
        <FormatScaleControls format={format} onFormatChange={setFormat} />
      </ControlSection>

      <ControlSection title="Quality & Max Width">
        {format !== 'png' ? (
          <RangeControl
            label="Quality"
            value={quality}
            min={10}
            max={100}
            unit="%"
            onChange={setQuality}
          />
        ) : (
          <p className="text-[11px] text-[var(--bun-text-secondary)]">
            PNG is lossless. Switch to WebP or JPEG for smaller file sizes.
          </p>
        )}
        <RangeControl
          label="Max Width"
          value={maxWidth}
          min={320}
          max={4096}
          step={80}
          unit="px"
          onChange={setMaxWidth}
        />
      </ControlSection>
      <ControlSection title="Preview Comparison">
        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={showCompare}
            onChange={(e) => setShowCompare(e.target.checked)}
            className="rounded"
          />
          Before / After split slider
        </label>
        {showCompare && (
          <RangeControl
            label="Split Position"
            value={splitPct}
            min={5}
            max={95}
            unit="%"
            onChange={setSplitPct}
          />
        )}
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={
        batchFiles.length > 1
          ? isBatchExporting
            ? 'Zipping...'
            : `Download ${batchFiles.length} (.zip)`
          : `Download ${format.toUpperCase()}`
      }
      isExporting={isBatchExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!sourceCanvas ? (
        <ToolDropzoneCard
          title="Drop 1 or 20+ images to compress"
          subtitle="Shrink PNG, JPEG, or WebP to an exact KB target with automatic EXIF stripping — or drop multiple for Batch .zip."
          accept="image/*"
          multiple
          onFileSelect={(f) => void handleUpload(f)}
          onFilesSelect={(files) => void handleBatchSelect(files)}
          onUseSample={() => {
            setSourceCanvas(createSampleScreenshotCanvas());
            setFileName('sample-image');
            setOriginalBytes(0);
          }}
        />
      ) : showCompare && originalUrl && compressedUrl ? (
        <div className="relative max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md overflow-hidden select-none">
          <img
            src={compressedUrl}
            alt="Compressed"
            className="max-w-full max-h-[72vh] object-contain block"
          />
          <img
            src={originalUrl}
            alt="Original"
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
          <div
            style={{ left: `${splitPct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--bun-yellow)] shadow-[0_0_0_1px_#171717]"
          />
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#171717]/80 text-white">
            Original
          </span>
          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#171717]/80 text-white">
            {format.toUpperCase()}
          </span>
        </div>
      ) : (
        <canvas
          ref={previewCanvasRef}
          className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
        />
      )}
    </EditorShell>
  );
};
