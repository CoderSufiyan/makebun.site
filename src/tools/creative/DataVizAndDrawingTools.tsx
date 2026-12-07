import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import {
  createSampleScreenshotCanvas,
  drawRoundedRectPath,
} from '@/engines/canvas-engine/canvasHelpers';
import {
  downloadBlob,
  exportCanvasImage,
  formatFileSize,
  loadImageFromFile,
} from '@/engines/export-engine/imageExport';

const CHART_COLORS = ['#C9A7F5', '#FFC5A8', '#FFE58F', '#D5EFD8', '#F8D5E1', '#DCEBFA'];

/**
 * 1 & 2. Bar Chart Maker & Pie/Donut Chart Maker
 */
export const ChartStudioTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPie = tool.id === 'pie-chart-maker';

  const [title, setTitle] = useState(isPie ? 'Traffic by Platform' : 'Monthly Active Creators');
  const [csvText, setCsvText] = useState(
    isPie
      ? 'YouTube, 42\nInstagram, 28\nX, 18\nTikTok, 12'
      : 'Jan, 120\nFeb, 190\nMar, 280\nApr, 410\nMay, 590'
  );
  const [isDonut, setIsDonut] = useState(true);
  const [chartType, setChartType] = useState<'bar' | 'line' | 'area'>('bar');
  const [showGrid, setShowGrid] = useState(true);
  const [darkTheme, setDarkTheme] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const parsedRows = csvText
    .split('\n')
    .map((line) => line.split(','))
    .filter((parts) => parts.length >= 2 && !Number.isNaN(Number(parts[1].trim())))
    .map((parts) => ({ label: parts[0].trim(), value: Math.max(0, Number(parts[1].trim())) }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d')!;
    const bg = darkTheme ? '#17161B' : '#FAF7F2';
    const fg = darkTheme ? '#F7F4ED' : '#171717';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 960, 540);

    ctx.fillStyle = fg;
    ctx.font = '900 32px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 56, 64);

    if (parsedRows.length === 0) return;

    if (isPie) {
      const total = parsedRows.reduce((s, r) => s + r.value, 0) || 1;
      const cx = 310;
      const cy = 300;
      const radius = 165;
      let startAngle = -Math.PI / 2;

      parsedRows.forEach((row, idx) => {
        const slice = (row.value / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, startAngle + slice);
        ctx.closePath();
        ctx.fillStyle = CHART_COLORS[idx % CHART_COLORS.length];
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#242424';
        ctx.stroke();

        // Legend
        const ly = 160 + idx * 46;
        drawRoundedRectPath(ctx, 560, ly, 24, 24, 6);
        ctx.fillStyle = CHART_COLORS[idx % CHART_COLORS.length];
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#171717';
        ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          `${row.label} (${Math.round((row.value / total) * 100)}%)`,
          598,
          ly + 19
        );

        startAngle += slice;
      });

      if (isDonut) {
        ctx.beginPath();
        ctx.arc(cx, cy, 78, 0, Math.PI * 2);
        ctx.fillStyle = '#FAF7F2';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#242424';
        ctx.stroke();
      }
    } else {
      const padL = 80;
      const padR = 60;
      const baseY = 460;
      const chartH = 320;
      const maxVal = Math.max(...parsedRows.map((r) => r.value), 1);
      const slotW = (960 - padL - padR) / parsedRows.length;
      const barW = Math.min(84, slotW * 0.62);

      // Gridlines
      if (showGrid) {
        ctx.strokeStyle = darkTheme ? 'rgba(255,255,255,0.1)' : 'rgba(36,36,36,0.1)';
        ctx.lineWidth = 1.5;
        for (let g = 1; g <= 4; g++) {
          const gy = baseY - (chartH * g) / 4;
          ctx.beginPath();
          ctx.moveTo(padL, gy);
          ctx.lineTo(960 - padR, gy);
          ctx.stroke();
        }
      }

      // Baseline
      ctx.strokeStyle = fg;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(padL, baseY);
      ctx.lineTo(960 - padR, baseY);
      ctx.stroke();

      if (chartType === 'line' || chartType === 'area') {
        const pts = parsedRows.map((row, idx) => ({
          x: padL + idx * slotW + slotW / 2,
          y: baseY - (row.value / maxVal) * chartH,
          row,
        }));

        if (chartType === 'area') {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, baseY);
          pts.forEach((p) => ctx.lineTo(p.x, p.y));
          ctx.lineTo(pts[pts.length - 1].x, baseY);
          ctx.closePath();
          ctx.fillStyle = 'rgba(201, 167, 245, 0.45)';
          ctx.fill();
        }

        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = '#C9A7F5';
        ctx.lineWidth = 5;
        ctx.stroke();

        pts.forEach((p) => {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
          ctx.fillStyle = '#FFE58F';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#242424';
          ctx.stroke();

          ctx.fillStyle = fg;
          ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(p.row.value), p.x, p.y - 16);
          ctx.fillText(p.row.label, p.x, baseY + 26);
        });
      } else {
        parsedRows.forEach((row, idx) => {
          const bh = (row.value / maxVal) * chartH;
          const bx = padL + idx * slotW + (slotW - barW) / 2;
          const by = baseY - bh;

          drawRoundedRectPath(ctx, bx, by, barW, bh, 12);
          ctx.fillStyle = CHART_COLORS[idx % CHART_COLORS.length];
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#242424';
          ctx.stroke();

          ctx.fillStyle = fg;
          ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(row.value), bx + barW / 2, by - 10);
          ctx.fillText(row.label, bx + barW / 2, baseY + 26);
        });
      }
    }
  }, [title, csvText, isPie, isDonut, chartType, showGrid, darkTheme, parsedRows]);

  const handleExport = async () => {
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      <ControlSection title="Chart Title">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-bold"
        />
      </ControlSection>
      <ControlSection title="Data (Label, Value)">
        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-none border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)] text-xs font-mono"
        />
      </ControlSection>
      <ControlSection title="Chart Style">
        {!isPie ? (
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {(['bar', 'line', 'area'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setChartType(t)}
                className={`py-1.5 rounded-none text-xs font-bold capitalize border-[1.5px] ${
                  chartType === t ? 'bg-[#059669] text-white border-[var(--bun-border)]' : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        ) : (
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer mb-1.5">
            <input
              type="checkbox"
              checked={isDonut}
              onChange={(e) => setIsDonut(e.target.checked)}
              className="accent-[#059669]"
            />
            Donut cutout
          </label>
        )}
        <div className="space-y-1.5">
          {!isPie && (
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} className="accent-[#059669]" />
              Show gridlines
            </label>
          )}
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={darkTheme} onChange={(e) => setDarkTheme(e.target.checked)} className="accent-[#059669]" />
            Dark chart theme
          </label>
        </div>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      exportLabel="Export PNG"
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
      />
    </EditorShell>
  );
};

/**
 * 3. Digital Whiteboard (freehand pen, highlighter, eraser -> PNG)
 */
interface Stroke {
  points: { x: number; y: number }[];
  color: string;
  size: number;
  alpha: number;
}

export const DigitalWhiteboardTool: React.FC<{
  tool: ToolDefinition;
  onBack: () => void;
}> = ({ tool, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
  const [color, setColor] = useState('#171717');
  const [size, setSize] = useState(5);
  const [mode, setMode] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Draw freely with mouse, trackpad, or touch.'
  );

  const redraw = useCallback(
    (target: HTMLCanvasElement, active: Stroke | null) => {
      target.width = 1200;
      target.height = 750;
      const ctx = target.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, target.width, target.height);

      const all = active ? [...strokes, active] : strokes;
      for (const s of all) {
        if (s.points.length < 2) continue;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(s.points[0].x, s.points[0].y);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x, s.points[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
    },
    [strokes]
  );

  useEffect(() => {
    if (canvasRef.current) redraw(canvasRef.current, currentStroke);
  }, [redraw, currentStroke]);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * c.width,
      y: ((e.clientY - r.top) / r.height) * c.height,
    };
  };

  const handleExport = async () => {
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      <ControlSection title="Tool">
        <div className="grid grid-cols-3 gap-1.5">
          {(['pen', 'highlighter', 'eraser'] as const).map((m) => (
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
      <ControlSection title="Ink & Size">
        <div className="flex gap-2 flex-wrap">
          {['#171717', '#7C3AED', '#EF4444', '#10B981', '#2563EB', '#F59E0B'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`w-7 h-7 rounded-full border-[1.5px] ${
                color === c ? 'border-[var(--bun-border)] ring-2 ring-[#059669]' : 'border-[var(--bun-border)]'
              }`}
              aria-label={c}
            />
          ))}
        </div>
        <RangeControl label="Stroke Width" value={size} min={2} max={32} unit="px" onChange={setSize} />
        <button
          type="button"
          onClick={() => {
            setStrokes([]);
            setRedoStack([]);
          }}
          className="w-full py-1.5 rounded-none text-xs font-bold border-[1.5px] border-[var(--bun-border)] bg-[var(--bun-bg)]"
        >
          Clear Board
        </button>
      </ControlSection>
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      canUndo={strokes.length > 0}
      canRedo={redoStack.length > 0}
      onUndo={() => {
        const last = strokes[strokes.length - 1];
        if (!last) return;
        setStrokes((s) => s.slice(0, -1));
        setRedoStack((r) => [last, ...r]);
      }}
      onRedo={() => {
        const next = redoStack[0];
        if (!next) return;
        setStrokes((s) => [...s, next]);
        setRedoStack((r) => r.slice(1));
      }}
      exportLabel="Export PNG"
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          const pt = getPt(e);
          setCurrentStroke({
            points: [pt],
            color: mode === 'eraser' ? '#FFFFFF' : color,
            size: mode === 'highlighter' ? size * 3 : mode === 'eraser' ? size * 2.5 : size,
            alpha: mode === 'highlighter' ? 0.35 : 1,
          });
        }}
        onPointerMove={(e) => {
          if (!currentStroke) return;
          const pt = getPt(e);
          setCurrentStroke((s) => (s ? { ...s, points: [...s.points, pt] } : null));
        }}
        onPointerUp={() => {
          if (currentStroke) {
            setStrokes((s) => [...s, currentStroke]);
            setRedoStack([]);
          }
          setCurrentStroke(null);
        }}
        className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md cursor-crosshair touch-none bg-white object-contain"
      />
    </EditorShell>
  );
};

/**
 * 4, 5 & 6. Pixel Art Converter, ASCII Art Generator, and Duotone Effects
 */
export const ImageEffectsStudio: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPixel = tool.id === 'pixel-art-converter';
  const isAscii = tool.id === 'ascii-art';

  const [source, setSource] = useState<HTMLCanvasElement | null>(null);
  const [pixelSize, setPixelSize] = useState(12);
  const [duotoneLight, setDuotoneLight] = useState('#FFE58F');
  const [duotoneDark, setDuotoneDark] = useState('#4C1D95');
  const [asciiText, setAsciiText] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    try {
      const img = await loadImageFromFile(file);
      const off = document.createElement('canvas');
      off.width = img.naturalWidth || img.width;
      off.height = img.naturalHeight || img.height;
      off.getContext('2d')?.drawImage(img, 0, 0);
      setSource(off);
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

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  };

  useEffect(() => {
    if (!source) return;
    if (isAscii) {
      const cols = 90;
      const rows = Math.max(12, Math.round((cols * source.height) / source.width * 0.5));
      const temp = document.createElement('canvas');
      temp.width = cols;
      temp.height = rows;
      const tctx = temp.getContext('2d')!;
      tctx.drawImage(source, 0, 0, cols, rows);
      const data = tctx.getImageData(0, 0, cols, rows).data;
      const ramp = '@%#*+=-:. ';
      let out = '';
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
          out += ramp[Math.min(ramp.length - 1, Math.floor(lum * (ramp.length - 1)))];
        }
        out += '\n';
      }
      setAsciiText(out);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d')!;

    if (isPixel) {
      const sw = Math.max(8, Math.round(source.width / pixelSize));
      const sh = Math.max(8, Math.round(source.height / pixelSize));
      const temp = document.createElement('canvas');
      temp.width = sw;
      temp.height = sh;
      temp.getContext('2d')!.drawImage(source, 0, 0, sw, sh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(temp, 0, 0, sw, sh, 0, 0, canvas.width, canvas.height);
    } else {
      // Duotone mapping
      ctx.drawImage(source, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      const [dr, dg, db] = hexToRgb(duotoneDark);
      const [lr, lg, lb] = hexToRgb(duotoneLight);
      for (let i = 0; i < data.length; i += 4) {
        const lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        data[i] = Math.round(dr + (lr - dr) * lum);
        data[i + 1] = Math.round(dg + (lg - dg) * lum);
        data[i + 2] = Math.round(db + (lb - db) * lum);
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }, [source, isPixel, isAscii, pixelSize, duotoneLight, duotoneDark]);

  const handleExport = async () => {
    if (isAscii) {
      downloadBlob(new Blob([asciiText], { type: 'text/plain' }), 'makebun-ascii.txt');
      setStatusMessage('Downloaded makebun-ascii.txt');
      return;
    }
    if (!canvasRef.current) return;
    const res = await exportCanvasImage(canvasRef.current, tool.slug, 'png');
    setStatusMessage(`Exported ${res.filename} (${formatFileSize(res.sizeBytes)})`);
  };

  const controls = (
    <>
      {isPixel && (
        <ControlSection title="Pixel Block Size">
          <RangeControl label="Pixel Size" value={pixelSize} min={4} max={40} unit="px" onChange={setPixelSize} />
        </ControlSection>
      )}
      {!isPixel && !isAscii && (
        <ControlSection title="Duotone Colors">
          <div className="grid grid-cols-2 gap-2 text-xs font-bold">
            <label className="flex items-center gap-2">
              <input type="color" value={duotoneDark} onChange={(e) => setDuotoneDark(e.target.value)} />
              Shadows
            </label>
            <label className="flex items-center gap-2">
              <input type="color" value={duotoneLight} onChange={(e) => setDuotoneLight(e.target.value)} />
              Highlights
            </label>
          </div>
        </ControlSection>
      )}
      {isAscii && (
        <ControlSection title="ASCII Output">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(asciiText);
              setStatusMessage('Copied ASCII art to clipboard!');
            }}
            className="w-full py-2 rounded-none bg-[#059669] text-white text-xs font-extrabold bun-btn"
          >
            Copy ASCII Text
          </button>
        </ControlSection>
      )}
    </>
  );

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      onUploadFile={(f) => void handleUpload(f)}
      exportLabel={isAscii ? 'Download .TXT' : 'Export PNG'}
      onExport={() => void handleExport()}
      statusMessage={statusMessage}
      controls={controls}
    >
      {!source ? (
        <ToolDropzoneCard
          title={`Drop an image for ${tool.name}`}
          subtitle="Convert photos into pixel art, ASCII text art, or custom duotone prints locally."
          accept="image/*"
          onFileSelect={(f) => void handleUpload(f)}
          onUseSample={() => setSource(createSampleScreenshotCanvas())}
        />
      ) : isAscii ? (
        <pre className="bun-card rounded-none p-4 text-[9px] sm:text-[11px] leading-[1.05] font-mono overflow-auto max-w-full max-h-[72vh] bg-[#17161B] text-[#FFE58F]">
          {asciiText}
        </pre>
      ) : (
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-[72vh] rounded-none border-[1.5px] border-[var(--bun-border)] bun-shadow-md object-contain"
        />
      )}
    </EditorShell>
  );
};
