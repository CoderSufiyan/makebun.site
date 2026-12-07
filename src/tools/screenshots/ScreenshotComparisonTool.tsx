import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import {
  BackdropPicker,
  ControlSection,
  FormatScaleControls,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  BACKDROP_PRESETS,
  createSampleScreenshotCanvas,
  drawRoundedRectPath,
  paintBackdrop,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

function createAfterSample(): HTMLCanvasElement {
  const c = createSampleScreenshotCanvas();
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#C9A7F5';
  ctx.fillRect(256, 36, 220, 32);
  ctx.fillStyle = '#171717';
  ctx.font = '800 18px sans-serif';
  ctx.fillText('AFTER POLISH', 270, 58);
  return c;
}

export const ScreenshotComparisonTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [beforeImg, setBeforeImg] = useState<HTMLCanvasElement | null>(null);
  const [afterImg, setAfterImg] = useState<HTMLCanvasElement | null>(null);
  const [layout, setLayout] = useState<'split' | 'side-by-side'>('split');
  const [splitPct, setSplitPct] = useState(50);
  const [beforeLabel, setBeforeLabel] = useState('Before');
  const [afterLabel, setAfterLabel] = useState('After');
  const [backdropId, setBackdropId] = useState('lavender-dream');
  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadSlot = async (file: File, which: 'before' | 'after') => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      if (which === 'before') setBeforeImg(off);
      else setAfterImg(off);
      setStatusMessage(`Loaded ${which} image: ${file.name}`);
    } catch (e) {
      setStatusMessage(e instanceof Error ? e.message : 'Failed to load image');
    }
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void loadSlot(initialFile, 'before');
    }
  }, [initialFile]);

  const renderCanvas = useCallback(
    (target: HTMLCanvasElement) => {
      if (!beforeImg || !afterImg) return;
      const backdrop =
        BACKDROP_PRESETS.find((b) => b.id === backdropId) ?? BACKDROP_PRESETS[0];
      const pad = 48;
      const w = 960;
      const h = 600;

      if (layout === 'split') {
        target.width = w + pad * 2;
        target.height = h + pad * 2;
        const ctx = target.getContext('2d')!;
        paintBackdrop(ctx, target.width, target.height, backdrop);

        ctx.save();
        drawRoundedRectPath(ctx, pad, pad, w, h, 18);
        ctx.clip();

        // After full
        ctx.drawImage(afterImg, pad, pad, w, h);

        // Before clipped
        const splitX = pad + (w * splitPct) / 100;
        ctx.save();
        ctx.beginPath();
        ctx.rect(pad, pad, splitX - pad, h);
        ctx.clip();
        ctx.drawImage(beforeImg, pad, pad, w, h);
        ctx.restore();

        // Divider line
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(splitX - 2, pad, 4, h);
        ctx.beginPath();
        ctx.arc(splitX, pad + h / 2, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#FFE58F';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        // Labels
        ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#171717';
        ctx.fillRect(pad + 16, pad + 16, 76, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(beforeLabel, pad + 26, pad + 35);

        ctx.fillStyle = '#171717';
        ctx.fillRect(pad + w - 92, pad + 16, 76, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(afterLabel, pad + w - 80, pad + 35);

        ctx.restore();
      } else {
        const cellW = 540;
        const cellH = 380;
        const gap = 24;
        target.width = cellW * 2 + gap + pad * 2;
        target.height = cellH + pad * 2 + 36;
        const ctx = target.getContext('2d')!;
        paintBackdrop(ctx, target.width, target.height, backdrop);

        const drawSlot = (img: HTMLCanvasElement, x: number, label: string) => {
          ctx.save();
          drawRoundedRectPath(ctx, x, pad, cellW, cellH, 16);
          ctx.clip();
          ctx.drawImage(img, x, pad, cellW, cellH);
          ctx.restore();

          ctx.fillStyle = '#171717';
          ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(label, x + cellW / 2, pad + cellH + 28);
        };

        drawSlot(beforeImg, pad, beforeLabel);
        drawSlot(afterImg, pad + cellW + gap, afterLabel);
      }
    },
    [beforeImg, afterImg, layout, splitPct, beforeLabel, afterLabel, backdropId]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current);
  }, [renderCanvas]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const off = document.createElement('canvas');
      renderCanvas(off);
      const res = await exportCanvasImage(off, tool.slug, format, 0.92);
      setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const controls = (
    <>
      <ControlSection title="Images">
        <div className="grid grid-cols-2 gap-2">
          <label className="py-2 px-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold text-center cursor-pointer hover:bg-[var(--bun-surface-muted)]">
            Upload Before
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void loadSlot(f, 'before');
              }}
            />
          </label>
          <label className="py-2 px-2 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold text-center cursor-pointer hover:bg-[var(--bun-surface-muted)]">
            Upload After
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void loadSlot(f, 'after');
              }}
            />
          </label>
        </div>
      </ControlSection>

      <ControlSection title="Comparison Layout">
        <div className="grid grid-cols-2 gap-2">
          {(['split', 'side-by-side'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLayout(l)}
              className={`py-1.5 rounded-none text-xs font-bold capitalize border-[1.5px] ${
                layout === l
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {l.replace('-', ' ')}
            </button>
          ))}
        </div>
        {layout === 'split' && (
          <RangeControl
            label="Split Position"
            value={splitPct}
            min={10}
            max={90}
            unit="%"
            onChange={setSplitPct}
          />
        )}
      </ControlSection>

      <ControlSection title="Labels & Backdrop">
        <div className="grid grid-cols-2 gap-2 mb-2">
          <input
            type="text"
            value={beforeLabel}
            onChange={(e) => setBeforeLabel(e.target.value)}
            className="px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
          <input
            type="text"
            value={afterLabel}
            onChange={(e) => setAfterLabel(e.target.value)}
            className="px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
        </div>
        <BackdropPicker value={backdropId} onChange={setBackdropId} />
      </ControlSection>

      <ControlSection title="Export">
        <FormatScaleControls format={format} onFormatChange={setFormat} />
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void loadSlot(f, 'before')}
      uploadLabel="Upload Before"
      exportLabel={`Export ${format.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!beforeImg || !afterImg ? (
        <ToolDropzoneCard
          title="Drop Before & After screenshots"
          subtitle="Upload your Before image (then After in the right panel) for a crisp split or side-by-side comparison."
          accept="image/*"
          onFileSelect={(f) => {
            void loadSlot(f, 'before');
            void loadSlot(f, 'after');
          }}
          onUseSample={() => {
            setBeforeImg(createSampleScreenshotCanvas());
            setAfterImg(createAfterSample());
          }}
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
