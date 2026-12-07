import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import {
  ControlSection,
  FormatScaleControls,
  RangeControl,
} from '@/components/editor/SharedControls';
import {
  createSampleScreenshotCanvas,
  drawArrow,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
  type ImageExportFormat,
} from '@/engines/export-engine/imageExport';

type AnnotationKind = 'arrow' | 'rect' | 'circle' | 'callout' | 'text';

interface AnnotationItem {
  kind: AnnotationKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  strokeWidth: number;
  label?: string;
  number?: number;
}

const COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#171717'];

export const ScreenshotAnnotationsTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [items, setItems] = useState<AnnotationItem[]>([]);
  const [redoStack, setRedoStack] = useState<AnnotationItem[]>([]);
  const [kind, setKind] = useState<AnnotationKind>('arrow');
  const [color, setColor] = useState('#EF4444');
  const [strokeWidth, setStrokeWidth] = useState(5);
  const [textLabel, setTextLabel] = useState('Look here!');
  const [draft, setDraft] = useState<AnnotationItem | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);

  const [format, setFormat] = useState<ImageExportFormat>('png');
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Select a shape and drag/click on the canvas to annotate.'
  );

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
      setItems([]);
      setRedoStack([]);
      setStatusMessage(`Loaded ${file.name}`);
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

      const all = includeDraft && draft ? [...items, draft] : items;
      for (const item of all) {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.fillStyle = item.color;
        ctx.lineWidth = item.strokeWidth;

        if (item.kind === 'arrow') {
          drawArrow(ctx, item.x1, item.y1, item.x2, item.y2, item.color, item.strokeWidth);
        } else if (item.kind === 'rect') {
          ctx.strokeRect(
            item.x1,
            item.y1,
            item.x2 - item.x1,
            item.y2 - item.y1
          );
        } else if (item.kind === 'circle') {
          const rx = Math.abs(item.x2 - item.x1) / 2;
          const ry = Math.abs(item.y2 - item.y1) / 2;
          const cx = (item.x1 + item.x2) / 2;
          const cy = (item.y1 + item.y2) / 2;
          ctx.beginPath();
          ctx.ellipse(cx, cy, Math.max(2, rx), Math.max(2, ry), 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (item.kind === 'callout') {
          const r = 20;
          ctx.beginPath();
          ctx.arc(item.x1, item.y1, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(item.number ?? 1), item.x1, item.y1 + 1);
        } else if (item.kind === 'text') {
          ctx.font = `800 ${Math.max(18, item.strokeWidth * 4.5)}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = item.color;
          ctx.fillText(item.label ?? 'Note', item.x1, item.y1);
        }
        ctx.restore();
      }
    },
    [source, items, draft]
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
    if (kind === 'callout') {
      const nextNum = items.filter((i) => i.kind === 'callout').length + 1;
      setItems((prev) => [
        ...prev,
        { kind, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, color, strokeWidth, number: nextNum },
      ]);
      setRedoStack([]);
      return;
    }
    if (kind === 'text') {
      setItems((prev) => [
        ...prev,
        { kind, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, color, strokeWidth, label: textLabel },
      ]);
      setRedoStack([]);
      return;
    }
    setDragStart(pt);
    setDraft({ kind, x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y, color, strokeWidth });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStart) return;
    const pt = getCoords(e);
    setDraft({
      kind,
      x1: dragStart.x,
      y1: dragStart.y,
      x2: pt.x,
      y2: pt.y,
      color,
      strokeWidth,
    });
  };

  const handlePointerUp = () => {
    if (draft) {
      const dist = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1);
      if (dist > 6) {
        setItems((prev) => [...prev, draft]);
        setRedoStack([]);
      }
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

  const controls = (
    <>
      <ControlSection title="Annotation Tool">
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['arrow', 'Arrow'],
              ['rect', 'Box'],
              ['circle', 'Circle'],
              ['callout', '# Badge'],
              ['text', 'Text'],
            ] as [AnnotationKind, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              className={`py-1.5 rounded-none text-xs font-bold border-[1.5px] ${
                kind === id
                  ? 'bg-[#FF4F00] text-white border-[var(--bun-border)]'
                  : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {kind === 'text' && (
          <input
            type="text"
            value={textLabel}
            onChange={(e) => setTextLabel(e.target.value)}
            placeholder="Label text..."
            className="mt-2 w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-medium"
          />
        )}
      </ControlSection>

      <ControlSection title="Color & Stroke">
        <div className="flex items-center gap-2 flex-wrap">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`w-7 h-7 rounded-full border-[1.5px] ${
                color === c ? 'border-[var(--bun-border)] ring-2 ring-[#FF4F00] scale-110' : 'border-[var(--bun-border)]'
              }`}
              aria-label={`Color ${c}`}
            />
          ))}
        </div>
        <RangeControl
          label="Thickness / Size"
          value={strokeWidth}
          min={2}
          max={14}
          unit="px"
          onChange={setStrokeWidth}
        />
      </ControlSection>

      <ControlSection title={`Annotations (${items.length})`}>
        <button
          type="button"
          onClick={() => {
            setItems([]);
            setRedoStack([]);
          }}
          className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)]"
        >
          Clear All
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
      canUndo={items.length > 0}
      canRedo={redoStack.length > 0}
      onUndo={() => {
        const last = items[items.length - 1];
        if (!last) return;
        setItems((i) => i.slice(0, -1));
        setRedoStack((r) => [last, ...r]);
      }}
      onRedo={() => {
        const next = redoStack[0];
        if (!next) return;
        setItems((i) => [...i, next]);
        setRedoStack((r) => r.slice(1));
      }}
      exportLabel={`Export ${format.toUpperCase()}`}
      isExporting={isExporting}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          title="Drop a screenshot to annotate"
          subtitle="Draw crisp arrows, callout boxes, highlights, and text labels locally."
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
