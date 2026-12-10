import React, { useEffect, useRef, useState } from 'react';
import { pipeline } from '@huggingface/transformers';
import { Cpu, EyeOff, Trash2 } from 'lucide-react';
import type { ToolDefinition } from '@/types/tool';
import { EditorShell } from '@/components/editor/EditorShell';
import { ToolDropzoneCard } from '@/components/editor/ToolDropzoneCard';
import { ControlSection, RangeControl } from '@/components/editor/SharedControls';
import { copyCanvasToClipboard, downloadBlob } from '@/engines/export-engine/imageExport';

interface BlurBox {
  id: string;
  x: number; // %
  y: number;
  w: number;
  h: number;
  label?: string;
}

interface DetectionItem {
  label: string;
  score: number;
  box: { xmin: number; ymin: number; xmax: number; ymax: number };
}

export const FaceAndPlateBlurTool: React.FC<{
  tool: ToolDefinition;
  initialFile?: File | null;
  onBack: () => void;
}> = ({ tool, initialFile, onBack }) => {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [boxes, setBoxes] = useState<BlurBox[]>([]);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [blurPeople, setBlurPeople] = useState(true);
  const [blurVehicles, setBlurVehicles] = useState(true);
  const [focusHeadPlate, setFocusHeadPlate] = useState(true);
  const [blurStyle, setBlurStyle] = useState<'blur' | 'pixelate' | 'blackout'>('blur');
  const [blurRadius, setBlurRadius] = useState(22);
  const [isDetecting, setIsDetecting] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Drop a photo — on-device AI auto-detects faces/people & vehicles/plates to blur locally.'
  );
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleReset = () => {
    if (imgSrc) URL.revokeObjectURL(imgSrc);
    setImgSrc(null);
    setDims({ w: 0, h: 0 });
    setBoxes([]);
    setDraft(null);
    setStatusMessage(
      'Drop a photo — on-device AI auto-detects faces/people & vehicles/plates to blur locally.'
    );
  };

  useEffect(() => {
    return () => {
      if (imgSrc) URL.revokeObjectURL(imgSrc);
    };
  }, [imgSrc]);

  const runDetection = async (url: string, imgW: number, imgH: number) => {
    setIsDetecting(true);
    setStatusMessage('Loading on-device AI detector (Xenova/detr-resnet-50)...');
    try {
      const detector = await pipeline('object-detection', 'Xenova/detr-resnet-50');
      setStatusMessage('Scanning photo locally for people & vehicles...');
      const results = (await detector(url, { threshold: 0.45 })) as DetectionItem[];

      const autoBoxes: BlurBox[] = [];
      for (const item of results) {
        const lbl = item.label.toLowerCase();
        const isPerson = lbl === 'person';
        const isVehicle = ['car', 'truck', 'bus', 'motorcycle'].includes(lbl);
        if ((isPerson && !blurPeople) || (isVehicle && !blurVehicles) || (!isPerson && !isVehicle)) {
          continue;
        }

        const xmin = (item.box.xmin / imgW) * 100;
        const xmax = (item.box.xmax / imgW) * 100;
        const ymin = (item.box.ymin / imgH) * 100;
        const ymax = (item.box.ymax / imgH) * 100;
        const bw = xmax - xmin;
        const bh = ymax - ymin;

        if (focusHeadPlate && isPerson) {
          // Focus on upper head/face region (~top 28% of person bounding box)
          autoBoxes.push({
            id: `ai-${autoBoxes.length}-${Date.now()}`,
            x: Math.max(0, xmin + bw * 0.15),
            y: Math.max(0, ymin),
            w: Math.min(100, bw * 0.7),
            h: Math.min(100, bh * 0.3),
            label: `Face (${Math.round(item.score * 100)}%)`,
          });
        } else if (focusHeadPlate && isVehicle) {
          // Focus on lower bumper / license plate zone
          autoBoxes.push({
            id: `ai-${autoBoxes.length}-${Date.now()}`,
            x: Math.max(0, xmin + bw * 0.2),
            y: Math.max(0, ymin + bh * 0.55),
            w: Math.min(100, bw * 0.6),
            h: Math.min(100, bh * 0.32),
            label: `Plate/Vehicle (${Math.round(item.score * 100)}%)`,
          });
        } else {
          autoBoxes.push({
            id: `ai-${autoBoxes.length}-${Date.now()}`,
            x: Math.max(0, xmin),
            y: Math.max(0, ymin),
            w: Math.min(100, bw),
            h: Math.min(100, bh),
            label: `${item.label} (${Math.round(item.score * 100)}%)`,
          });
        }
      }

      setBoxes(autoBoxes);
      setStatusMessage(
        autoBoxes.length > 0
          ? `Detected & blurred ${autoBoxes.length} region(s). Drag to add more or click any box to remove.`
          : 'No people/vehicles detected above threshold — drag manually over any area to blur.'
      );
    } catch {
      setStatusMessage('AI model unavailable offline — drag manually on the image to blur areas.');
    } finally {
      setIsDetecting(false);
    }
  };

  const loadFile = async (file: File) => {
    const url = URL.createObjectURL(file);
    setImgSrc((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setBoxes([]);
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej();
      img.src = url;
    });
    const w = img.naturalWidth || 1200;
    const h = img.naturalHeight || 800;
    setDims({ w, h });
    void runDetection(url, w, h);
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith('image/')) {
      void loadFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  const toPct = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - r.top) / r.height) * 100)),
    };
  };

  const renderBlurredCanvas = async (): Promise<HTMLCanvasElement | null> => {
    if (!imgSrc || !dims.w) return null;
    const img = new Image();
    await new Promise<void>((res) => {
      img.onload = () => res();
      img.src = imgSrc;
    });
    const canvas = document.createElement('canvas');
    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    for (const b of boxes) {
      const bx = (b.x / 100) * dims.w;
      const by = (b.y / 100) * dims.h;
      const bw = Math.max(4, (b.w / 100) * dims.w);
      const bh = Math.max(4, (b.h / 100) * dims.h);

      if (blurStyle === 'blackout') {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(bx, by, bw, bh);
      } else if (blurStyle === 'pixelate') {
        const pxSize = Math.max(8, Math.round(blurRadius * 0.8));
        const sw = Math.max(1, Math.floor(bw / pxSize));
        const sh = Math.max(1, Math.floor(bh / pxSize));
        const tmp = document.createElement('canvas');
        tmp.width = sw;
        tmp.height = sh;
        const tctx = tmp.getContext('2d');
        if (tctx) {
          tctx.drawImage(canvas, bx, by, bw, bh, 0, 0, sw, sh);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tmp, 0, 0, sw, sh, bx, by, bw, bh);
          ctx.imageSmoothingEnabled = true;
        }
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, by, bw, bh);
        ctx.clip();
        ctx.filter = `blur(${blurRadius}px)`;
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      }
    }
    return canvas;
  };

  const handleExport = async () => {
    const canvas = await renderBlurredCanvas();
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, 'face-plate-blurred.png');
        setStatusMessage('Exported clean PNG with EXIF stripped & blurred regions.');
      }
    }, 'image/png');
  };

  const handleCopyImage = async () => {
    const canvas = await renderBlurredCanvas();
    if (!canvas) return;
    try {
      await copyCanvasToClipboard(canvas);
      setCopiedImage(true);
      setStatusMessage('Copied clean redacted PNG to clipboard!');
      setTimeout(() => setCopiedImage(false), 1800);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to copy image.');
    }
  };

  return (
    <EditorShell
      tool={tool}
      onBack={onBack}
      statusMessage={statusMessage}
      acceptFiles="image/*"
      uploadLabel="Upload Photo"
      onUploadFile={(f) => void loadFile(f)}
      exportLabel="Download Clean PNG"
      onExport={imgSrc && !isDetecting ? () => void handleExport() : undefined}
      onCopyImage={imgSrc && !isDetecting ? () => void handleCopyImage() : undefined}
      copiedImage={copiedImage}
      onReset={imgSrc ? handleReset : undefined}
      controls={
        <div className="space-y-4">
          <ControlSection title="AI Targets">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={blurPeople}
                  onChange={(e) => setBlurPeople(e.target.checked)}
                  className="accent-[#059669]"
                />
                Detect Faces / People
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={blurVehicles}
                  onChange={(e) => setBlurVehicles(e.target.checked)}
                  className="accent-[#059669]"
                />
                Detect Vehicles / Plates
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={focusHeadPlate}
                  onChange={(e) => setFocusHeadPlate(e.target.checked)}
                  className="accent-[#059669]"
                />
                Focus Face &amp; Plate Zones
              </label>
            </div>
            {imgSrc && (
              <button
                type="button"
                disabled={isDetecting}
                onClick={() => void runDetection(imgSrc, dims.w, dims.h)}
                className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 py-2 bg-[#059669] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5" />
                {isDetecting ? 'Scanning...' : 'Re-Run AI Detection'}
              </button>
            )}
          </ControlSection>

          <ControlSection title="Privacy Effect">
            <div className="grid grid-cols-3 gap-1">
              {(['blur', 'pixelate', 'blackout'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBlurStyle(st)}
                  className={`py-1.5 text-[11px] font-bold capitalize border-[1.5px] cursor-pointer ${
                    blurStyle === st
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-[var(--bun-bg)] border-[var(--bun-border)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            {blurStyle !== 'blackout' && (
              <div className="pt-2">
                <RangeControl
                  label="Strength"
                  value={blurRadius}
                  min={8}
                  max={48}
                  unit="px"
                  onChange={setBlurRadius}
                />
              </div>
            )}
            {boxes.length > 0 && (
              <button
                type="button"
                onClick={() => setBoxes([])}
                className="mt-2 w-full inline-flex items-center justify-center gap-1 py-1.5 border border-[var(--bun-border)] text-xs font-bold text-red-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Boxes ({boxes.length})
              </button>
            )}
          </ControlSection>
        </div>
      }
    >
      {!imgSrc ? (
        <ToolDropzoneCard
          accept="image/*"
          title="Drop a photo to auto-blur faces & license plates"
          subtitle="Uses on-device AI (Transformers.js) to detect & blur people and vehicles — zero uploads."
          onFileSelect={(f) => void loadFile(f)}
        />
      ) : (
        <div className="space-y-3 flex flex-col items-center">
          {isDetecting && (
            <div className="px-4 py-2 border-[1.5px] border-[#059669] bg-[var(--bun-surface-solid)] font-mono text-xs font-bold text-[#059669] inline-flex items-center gap-2">
              <EyeOff className="w-4 h-4 animate-pulse" />
              Running on-device AI detection...
            </div>
          )}
          <div
            ref={stageRef}
            onPointerDown={(e) => {
              const pt = toPct(e.clientX, e.clientY);
              setDraft({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
            }}
            onPointerMove={(e) => {
              if (!draft) return;
              const pt = toPct(e.clientX, e.clientY);
              setDraft({ ...draft, x1: pt.x, y1: pt.y });
            }}
            onPointerUp={() => {
              if (!draft) return;
              const x = Math.min(draft.x0, draft.x1);
              const y = Math.min(draft.y0, draft.y1);
              const w = Math.abs(draft.x1 - draft.x0);
              const h = Math.abs(draft.y1 - draft.y0);
              if (w > 1.5 && h > 1.5) {
                setBoxes((prev) => [...prev, { id: `m-${Date.now()}`, x, y, w, h }]);
              }
              setDraft(null);
            }}
            className="relative max-w-3xl cursor-crosshair select-none border-[1.5px] border-[var(--bun-border)] bg-white overflow-hidden"
          >
            <img src={imgSrc} alt="Target" draggable={false} className="block w-full" />
            {boxes.map((b) => (
              <div
                key={b.id}
                title={b.label ? `${b.label} (click to remove)` : 'Click to remove'}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setBoxes((prev) => prev.filter((item) => item.id !== b.id));
                }}
                style={{
                  left: `${b.x}%`,
                  top: `${b.y}%`,
                  width: `${b.w}%`,
                  height: `${b.h}%`,
                  backdropFilter:
                    blurStyle !== 'blackout'
                      ? `blur(${Math.max(8, Math.round(blurRadius / 2))}px)`
                      : undefined,
                }}
                className={`absolute cursor-pointer border border-[#059669] ${
                  blurStyle === 'blackout' ? 'bg-[#0F172A]' : 'bg-white/20'
                }`}
              />
            ))}
            {draft && (
              <div
                style={{
                  left: `${Math.min(draft.x0, draft.x1)}%`,
                  top: `${Math.min(draft.y0, draft.y1)}%`,
                  width: `${Math.abs(draft.x1 - draft.x0)}%`,
                  height: `${Math.abs(draft.y1 - draft.y0)}%`,
                }}
                className="absolute border-2 border-[#059669] bg-[#059669]/25"
              />
            )}
          </div>
        </div>
      )}
    </EditorShell>
  );
};
