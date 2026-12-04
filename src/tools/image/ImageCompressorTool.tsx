import React, { useEffect, useRef, useState } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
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
  const [sourceCanvas, setSourceCanvas] = useState<HTMLCanvasElement>(() =>
    createSampleScreenshotCanvas()
  );
  const [fileName, setFileName] = useState('sample-image');
  const [originalBytes, setOriginalBytes] = useState<number>(0);
  const [compressedBytes, setCompressedBytes] = useState<number>(0);
  const [compressedBlob, setCompressedBlob] = useState<Blob | null>(null);

  const [format, setFormat] = useState<ImageExportFormat>('webp');
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState(1920);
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
      setStatusMessage(`Loaded ${file.name} (${formatFileSize(file.size)})`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  // Recompute compressed output live
  useEffect(() => {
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

  const handleExport = () => {
    if (!compressedBlob) return;
    const outName = `${fileName}-compressed.${format}`;
    downloadBlob(compressedBlob, outName);
    setStatusMessage(`Downloaded ${outName} (${formatFileSize(compressedBlob.size)})`);
  };

  const controls = (
    <>
      <ControlSection title="Compression Results">
        <div className="p-3 rounded-xl bg-[var(--bun-surface-muted)] border border-[var(--bun-border)]/30 space-y-1.5 text-xs">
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
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={`Download ${format.toUpperCase()}`}
      onExport={handleExport}
      statusMessage={statusMessage}
      controls={controls}
    >
      <canvas
        ref={previewCanvasRef}
        className="max-w-full max-h-[72vh] rounded-xl border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};
