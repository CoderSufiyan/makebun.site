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
  copyCanvasToClipboard,
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

interface RedactBox {
  x: number;
  y: number;
  w: number;
  h: number;
  mode: 'blur' | 'pixelate' | 'solid';
  intensity: number;
}

export const ScreenshotBlurTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [redoStack, setRedoStack] = useState<RedactBox[]>([]);
  const [mode, setMode] = useState<'blur' | 'pixelate' | 'solid'>('blur');
  const [intensity, setIntensity] = useState(14);
  const [draft, setDraft] = useState<RedactBox | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);

  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drag anywhere on the image to redact sensitive info.'
  );

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setBoxes([]);
      setRedoStack([]);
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
    (target: HTMLCanvasElement, includeDraft = true) => {
      if (!source) return;
      target.width = source.width;
      target.height = source.height;
      const ctx = target.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(source, 0, 0);

      const allBoxes = includeDraft && draft ? [...boxes, draft] : boxes;

      for (const box of allBoxes) {
        const rx = box.w < 0 ? box.x + box.w : box.x;
        const ry = box.h < 0 ? box.y + box.h : box.y;
        const rw = Math.abs(box.w);
        const rh = Math.abs(box.h);
        if (rw < 3 || rh < 3) continue;

        if (box.mode === 'solid') {
          ctx.fillStyle = '#171717';
          ctx.fillRect(rx, ry, rw, rh);
        } else if (box.mode === 'blur') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(rx, ry, rw, rh);
          ctx.clip();
          ctx.filter = `blur(${box.intensity}px)`;
          ctx.drawImage(source, 0, 0);
          ctx.restore();
        } else {
          const block = Math.max(4, Math.round(box.intensity));
          const temp = document.createElement('canvas');
          temp.width = Math.max(1, Math.round(rw / block));
          temp.height = Math.max(1, Math.round(rh / block));
          const tctx = temp.getContext('2d');
          if (tctx) {
            tctx.drawImage(source, rx, ry, rw, rh, 0, 0, temp.width, temp.height);
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(temp, 0, 0, temp.width, temp.height, rx, ry, rw, rh);
            ctx.restore();
          }
        }
      }
    },
    [source, boxes, draft]
  );

  useEffect(() => {
    if (canvasRef.current) renderCanvas(canvasRef.current, true);
  }, [renderCanvas]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCoords(e);
    setDragStart(pt);
    setDraft({ x: pt.x, y: pt.y, w: 0, h: 0, mode, intensity });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStart) return;
    const pt = getCoords(e);
    setDraft({
      x: dragStart.x,
      y: dragStart.y,
      w: pt.x - dragStart.x,
      h: pt.y - dragStart.y,
      mode,
      intensity,
    });
  };

  const handlePointerUp = () => {
    if (draft && Math.abs(draft.w) > 4 && Math.abs(draft.h) > 4) {
      setBoxes((prev) => [...prev, draft]);
      setRedoStack([]);
    }
    setDragStart(null);
    setDraft(null);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const off = document.createElement('canvas');
      renderCanvas(off, false);
      const res = await exportCanvasImage(off, tool.slug, format, 0.92);
      setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!source) return;
    const out = document.createElement('canvas');
    renderCanvas(out, false);
    try {
      await copyCanvasToClipboard(out);
      setCopiedImage(true);
      setStatusMessage('Copied redacted screenshot to clipboard!');
      setTimeout(() => setCopiedImage(false), 1800);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to copy image.');
    }
  };

  const controls = (
    <>
      <ControlSection title="Redaction Mode">
        <div className="grid grid-cols-3 gap-1.5">
          {(['blur', 'pixelate', 'solid'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`py-1.5 rounded-none text-xs font-bold capitalize border-[1.5px] ${
                mode === m
                  ? 'bg-[#059669] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </ControlSection>

      {mode !== 'solid' && (
        <ControlSection title="Strength">
          <RangeControl
            label={mode === 'blur' ? 'Blur Radius' : 'Pixel Size'}
            value={intensity}
            min={4}
            max={36}
            unit="px"
            onChange={setIntensity}
          />
        </ControlSection>
      )}

      <ControlSection title={`Regions (${boxes.length})`}>
        <button
          type="button"
          onClick={() => {
            setBoxes([]);
            setRedoStack([]);
          }}
          className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] hover:bg-[var(--bun-surface-muted)]"
        >
          Clear All Regions
        </button>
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
      onUploadFile={(f) => void handleUpload(f)}
      canUndo={boxes.length > 0}
      canRedo={redoStack.length > 0}
      onUndo={() => {
        const last = boxes[boxes.length - 1];
        if (!last) return;
        setBoxes((b) => b.slice(0, -1));
        setRedoStack((r) => [last, ...r]);
      }}
      onRedo={() => {
        const next = redoStack[0];
        if (!next) return;
        setBoxes((b) => [...b, next]);
        setRedoStack((r) => r.slice(1));
      }}
      exportLabel={`Export ${format.toUpperCase()}`}
      isExporting={isExporting}
      onCopyImage={source ? () => void handleCopyImage() : undefined}
      copiedImage={copiedImage}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          title="Drop a screenshot to blur or redact"
          subtitle="Hide API keys, emails, passwords, or faces with blur, pixelate, or solid redaction boxes."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSampleScreenshotCanvas())}
        />
      ) : (
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md cursor-crosshair touch-none object-contain"
        />
      )}
    </EditorShell>
  );
};
