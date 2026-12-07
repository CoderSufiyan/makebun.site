import React, { useEffect, useRef, useState, useCallback } from 'react';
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
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

const SOCIAL_PRESETS = [
  { label: 'IG Square (1080×1080)', w: 1080, h: 1080 },
  { label: 'IG Portrait (1080×1350)', w: 1080, h: 1350 },
  { label: 'YouTube Thumb (1280×720)', w: 1280, h: 720 },
  { label: 'X / LinkedIn (1200×675)', w: 1200, h: 675 },
  { label: 'Story / Reels (1080×1920)', w: 1080, h: 1920 },
];

export const ImageCropperResizerTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);

  // Crop controls (percentage of source)
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(100);
  const [cropH, setCropH] = useState(100);
  const [flipH, setFlipH] = useState(false);

  // Resize controls
  const [targetW, setTargetW] = useState(960);
  const [targetH, setTargetH] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);

  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setTargetW(off.width);
      setTargetH(off.height);
      setCropX(0);
      setCropY(0);
      setCropW(100);
      setCropH(100);
      setStatusMessage(`Loaded ${file.name} (${off.width}×${off.height})`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void handleUpload(initialFile);
    }
  }, [initialFile]);

  const renderCanvas = useCallback(
    (target: HTMLCanvasElement) => {
      if (!source) return;
      const sx = Math.round((cropX / 100) * source.width);
      const sy = Math.round((cropY / 100) * source.height);
      const sw = Math.max(10, Math.round((cropW / 100) * source.width));
      const sh = Math.max(10, Math.round((cropH / 100) * source.height));

      const outW = tool.id === 'image-cropper' ? sw : Math.max(16, targetW);
      const outH = tool.id === 'image-cropper' ? sh : Math.max(16, targetH);

      target.width = outW;
      target.height = outH;
      const ctx = target.getContext('2d')!;
      ctx.save();
      if (flipH) {
        ctx.translate(outW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
      ctx.restore();
    },
    [source, cropX, cropY, cropW, cropH, flipH, targetW, targetH, tool.id]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current);
  }, [renderCanvas]);

  const handleWidthChange = (w: number) => {
    setTargetW(w);
    if (lockAspect && source) {
      setTargetH(Math.max(16, Math.round((w / source.width) * source.height)));
    }
  };

  const handleHeightChange = (h: number) => {
    setTargetH(h);
    if (lockAspect && source) {
      setTargetW(Math.max(16, Math.round((h / source.height) * source.width)));
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const off = document.createElement('canvas');
      renderCanvas(off);
      const res = await exportCanvasImage(off, tool.slug, format, 0.92);
      setStatusMessage(
        `Exported ${res.filename} (${off.width}×${off.height}, ${formatFileSize(res.sizeBytes)})`
      );
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      {tool.id === 'image-cropper' ? (
        <ControlSection title="Crop Region (%)">
          <RangeControl label="Left Offset" value={cropX} min={0} max={80} unit="%" onChange={setCropX} />
          <RangeControl label="Top Offset" value={cropY} min={0} max={80} unit="%" onChange={setCropY} />
          <RangeControl label="Width" value={cropW} min={10} max={100 - cropX} unit="%" onChange={setCropW} />
          <RangeControl label="Height" value={cropH} min={10} max={100 - cropY} unit="%" onChange={setCropH} />
          <button
            type="button"
            onClick={() => setFlipH((f) => !f)}
            className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)]"
          >
            {flipH ? 'Unflip Horizontal' : 'Flip Horizontal'}
          </button>
        </ControlSection>
      ) : (
        <>
          <ControlSection title="Dimensions (px)">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold">Width</label>
                <input
                  type="number"
                  min={16}
                  max={6000}
                  value={targetW}
                  onChange={(e) => handleWidthChange(Number(e.target.value) || 16)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold">Height</label>
                <input
                  type="number"
                  min={16}
                  max={6000}
                  value={targetH}
                  onChange={(e) => handleHeightChange(Number(e.target.value) || 16)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={lockAspect}
                onChange={(e) => setLockAspect(e.target.checked)}
                className="accent-[#FF4F00]"
              />
              Lock aspect ratio
            </label>
          </ControlSection>

          <ControlSection title="Platform Presets">
            <div className="space-y-1.5">
              {SOCIAL_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setLockAspect(false);
                    setTargetW(p.w);
                    setTargetH(p.h);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-none text-xs font-bold border border-[var(--bun-border)]/40 bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)]"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </ControlSection>
        </>
      )}

      <ControlSection title="Export">
        <FormatScaleControls format={format} onFormatChange={setFormat} />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={`Export ${format.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          title="Drop an image to crop or resize"
          subtitle="Crop to exact social ratios, flip horizontally, or resize to custom pixel dimensions."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSampleScreenshotCanvas())}
        />
      ) : (
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
        />
      )}
    </EditorShell>
  );
};
